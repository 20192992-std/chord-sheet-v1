/**
 * Thin Tavily client. Only title, url, domain and a 200-character snippet
 * ever leave this module - the provider's full content field is discarded.
 */
import type { SearchResult } from "../../../../shared/types";
import { HttpError } from "../../shared/errors";

interface TavilyItem {
  title?: unknown;
  url?: unknown;
  content?: unknown;
}

interface TavilyPayload {
  results?: TavilyItem[];
}

const SNIPPET_LIMIT = 200;
const RESULT_LIMIT = 10;

function toSearchResult(item: TavilyItem): SearchResult | null {
  if (typeof item.url !== "string" || typeof item.title !== "string") return null;

  let parsed: URL;
  try {
    parsed = new URL(item.url);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;

  const snippet =
    typeof item.content === "string"
      ? item.content.replace(/\s+/g, " ").trim().slice(0, SNIPPET_LIMIT)
      : "";

  return {
    title: item.title.trim().slice(0, 200) || parsed.hostname,
    url: parsed.href,
    domain: parsed.hostname.replace(/^www\./i, ""),
    snippet,
  };
}

export async function searchWeb(query: string): Promise<SearchResult[]> {
  const apiKey = process.env.TAVILY_API_KEY?.trim();
  if (!apiKey) {
    throw new HttpError(
      503,
      "Song search is not configured. Add TAVILY_API_KEY to server/.env and restart the server.",
    );
  }

  let response: Response;
  try {
    response = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        query: `${query} chords lyrics`,
        search_depth: "basic",
        max_results: RESULT_LIMIT,
        include_answer: false,
        include_raw_content: false,
      }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new HttpError(502, "The search provider is unreachable. Try again in a moment.");
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new HttpError(502, "The search provider rejected the API key.");
    }
    if (response.status === 429) {
      throw new HttpError(429, "The search provider is rate limited. Try again shortly.");
    }
    if (response.status === 432 || response.status === 433) {
      throw new HttpError(
        402,
        "Tavily search credits are exhausted. Add credits, or paste the chart directly and skip search.",
      );
    }
    throw new HttpError(502, `The search provider returned an error (${response.status}).`);
  }

  let payload: TavilyPayload;
  try {
    payload = (await response.json()) as TavilyPayload;
  } catch {
    throw new HttpError(502, "The search provider returned an unreadable response.");
  }

  const results: SearchResult[] = [];
  for (const item of payload.results ?? []) {
    const result = toSearchResult(item);
    if (result) results.push(result);
    if (results.length >= RESULT_LIMIT) break;
  }
  return results;
}
