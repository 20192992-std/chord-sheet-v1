import http from "node:http";
import https from "node:https";
import type { LookupFunction } from "node:net";
import zlib from "node:zlib";
import type { ImportPreview } from "../../../../shared/types";
import { HttpError } from "../../shared/errors";
import { extractChartText, extractTitle } from "./extract";
import { assertImportableUrl, assertPublicHostname, safeLookup } from "./urlSafety";

const MAX_RAW_BYTES = 2 * 1024 * 1024;
const MAX_DECOMPRESSED_BYTES = 4 * 1024 * 1024;
const MAX_TEXT_BYTES = 50 * 1024;
const MAX_REDIRECTS = 3;
const REQUEST_TIMEOUT_MS = 10_000;
const USER_AGENT = "ChordSheetImporter/1.0 (local chord-sheet formatter)";
const ALLOWED_TYPES = new Set([
  "text/html",
  "application/xhtml+xml",
  "text/plain",
]);

interface PageResponse {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: Buffer;
  contentType: string;
  redirect: URL | null;
}

function requestPage(url: URL): Promise<PageResponse> {
  return new Promise((resolve, reject) => {
    const secure = url.protocol === "https:";
    const transport = secure ? https : http;
    const hostname = url.hostname.replace(/^\[|\]$/g, "");

    let settled = false;
    let timer: NodeJS.Timeout | undefined;

    const succeed = (value: PageResponse) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      resolve(value);
    };
    const fail = (error: Error) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      reject(error);
    };

    const request = transport.request(
      {
        hostname,
        port: url.port || (secure ? 443 : 80),
        path: `${url.pathname}${url.search}`,
        method: "GET",
        headers: {
          "user-agent": USER_AGENT,
          accept:
            "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.1",
          "accept-encoding": "gzip, deflate, br",
          "cache-control": "no-cache",
        },
        lookup: safeLookup as unknown as LookupFunction,
      },
      (response) => {
        const status = response.statusCode ?? 0;
        const headers = response.headers;

        if (status >= 300 && status < 400) {
          response.resume();
          const rawLocation = Array.isArray(headers.location)
            ? headers.location[0]
            : headers.location;
          if (!rawLocation) {
            fail(new HttpError(502, "The page redirected without a destination."));
            return;
          }
          let next: URL;
          try {
            next = new URL(rawLocation, url);
          } catch {
            fail(new HttpError(502, "The page redirected somewhere invalid."));
            return;
          }
          succeed({
            status,
            headers,
            body: Buffer.alloc(0),
            contentType: "",
            redirect: next,
          });
          return;
        }

        if (status < 200 || status >= 300) {
          response.resume();
          fail(
            new HttpError(502, `That page could not be loaded (status ${status}).`),
          );
          return;
        }

        const contentType = String(headers["content-type"] ?? "").toLowerCase();
        const mime = contentType.split(";")[0].trim();
        if (!ALLOWED_TYPES.has(mime)) {
          response.resume();
          fail(new HttpError(415, "Only HTML or plain-text pages can be imported."));
          return;
        }

        const declaredLength = Number(headers["content-length"] ?? 0);
        if (Number.isFinite(declaredLength) && declaredLength > MAX_RAW_BYTES) {
          response.destroy();
          fail(new HttpError(413, "That page is too large to import (2 MB limit)."));
          return;
        }

        const chunks: Buffer[] = [];
        let received = 0;

        response.on("data", (chunk: Buffer) => {
          received += chunk.length;
          if (received > MAX_RAW_BYTES) {
            response.destroy();
            fail(new HttpError(413, "That page is too large to import (2 MB limit)."));
            return;
          }
          chunks.push(chunk);
        });
        response.on("end", () => {
          succeed({
            status,
            headers,
            body: Buffer.concat(chunks),
            contentType,
            redirect: null,
          });
        });
        response.on("error", () => {
          fail(new HttpError(502, "The page connection failed."));
        });
      },
    );

    timer = setTimeout(() => {
      request.destroy();
      fail(new HttpError(504, "That page took too long to respond."));
    }, REQUEST_TIMEOUT_MS);

    request.on("timeout", () => {
      request.destroy();
      fail(new HttpError(504, "That page took too long to respond."));
    });
    request.on("error", () => {
      fail(new HttpError(502, "Could not reach that page."));
    });
    request.end();
  });
}

function decodeBody(body: Buffer, headers: http.IncomingHttpHeaders, contentType: string): string {
  const encodings = String(headers["content-encoding"] ?? "")
    .toLowerCase()
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  const encoding = encodings[encodings.length - 1] ?? "identity";

  let decoded = body;
  try {
    if (encoding === "gzip" || encoding === "x-gzip") {
      decoded = zlib.gunzipSync(body, { maxOutputLength: MAX_DECOMPRESSED_BYTES });
    } else if (encoding === "deflate") {
      decoded = zlib.inflateSync(body, { maxOutputLength: MAX_DECOMPRESSED_BYTES });
    } else if (encoding === "br") {
      decoded = zlib.brotliDecompressSync(body, {
        maxOutputLength: MAX_DECOMPRESSED_BYTES,
      });
    } else if (encoding !== "identity") {
      throw new HttpError(415, "That page uses an unsupported compression format.");
    }
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(502, "That page's content could not be decoded.");
  }

  const charset = /charset\s*=\s*"?([^";\s]+)/i.exec(contentType)?.[1]?.toLowerCase();
  const decoder: BufferEncoding =
    charset && /^(latin1|iso-8859-1|windows-1252)$/.test(charset) ? "latin1" : "utf8";
  return decoded.toString(decoder);
}

function truncateToBytes(text: string, maxBytes: number): { text: string; truncated: boolean } {
  if (Buffer.byteLength(text, "utf8") <= maxBytes) {
    return { text, truncated: false };
  }

  let low = 0;
  let high = text.length;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (Buffer.byteLength(text.slice(0, middle), "utf8") <= maxBytes) {
      low = middle;
    } else {
      high = middle - 1;
    }
  }

  let cut = low;
  const lastNewline = text.lastIndexOf("\n", cut);
  if (lastNewline > cut * 0.8) cut = lastNewline;

  return { text: text.slice(0, cut).trimEnd(), truncated: true };
}

/** Fetches one user-specified public page and returns plain text only. */
export async function fetchPage(rawUrl: string): Promise<ImportPreview> {
  let current = assertImportableUrl(rawUrl);

  for (let hop = 0; ; hop += 1) {
    await assertPublicHostname(current.hostname);
    const response = await requestPage(current);

    if (response.redirect) {
      if (hop >= MAX_REDIRECTS) {
        throw new HttpError(502, "That page redirected too many times.");
      }
      if (current.protocol === "https:" && response.redirect.protocol === "http:") {
        throw new HttpError(400, "Refusing to follow a redirect to an insecure URL.");
      }
      current = assertImportableUrl(response.redirect.href);
      continue;
    }

    const html = decodeBody(response.body, response.headers, response.contentType);
    const extracted = extractChartText(html);
    if (!extracted.trim()) {
      throw new HttpError(422, "No readable text was found on that page.");
    }

    const { text, truncated } = truncateToBytes(extracted, MAX_TEXT_BYTES);
    return {
      url: rawUrl,
      finalUrl: current.href,
      title: extractTitle(html),
      text,
      truncated,
    };
  }
}
