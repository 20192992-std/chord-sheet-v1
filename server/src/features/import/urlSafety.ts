import dns from "node:dns";
import net, { type LookupFunction } from "node:net";
import { HttpError } from "../../shared/errors";

const MAX_URL_LENGTH = 2048;
const BLOCKED_HOST_SUFFIXES = [".local", ".internal", ".localhost", ".home.arpa"];

function isBlockedIpv4(address: string): boolean {
  const parts = address.split(".").map(Number);
  if (parts.length !== 4) return true;
  if (parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return true;
  }

  const [a, b, c] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 0 && c === 0) return true;
  if (a === 192 && b === 0 && c === 2) return true;
  if (a === 192 && b === 88 && c === 99) return true;
  if (a === 192 && b === 168) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a === 198 && b === 51 && c === 100) return true;
  if (a === 203 && b === 0 && c === 113) return true;
  if (a >= 224) return true;
  return false;
}

function isBlockedIpv6(address: string): boolean {
  const scope = address.split("%")[0].toLowerCase();

  if (scope === "::" || scope === "::1") return true;
  if (scope.startsWith("::ffff:")) {
    const mapped = scope.slice("::ffff:".length);
    if (net.isIP(mapped) === 4) return isBlockedIpv4(mapped);
    const hex = /^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(mapped);
    if (!hex) return true;
    const high = parseInt(hex[1], 16);
    const low = parseInt(hex[2], 16);
    return isBlockedIpv4(`${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`);
  }

  if (/^fe[89ab]/.test(scope)) return true;
  if (/^f[cd]/.test(scope)) return true;
  if (scope.startsWith("ff")) return true;
  if (scope.startsWith("2001:db8")) return true;
  if (scope.startsWith("100:")) return true;

  const first = scope.split(":")[0];
  if (!/^[0-9a-f]{1,4}$/.test(first)) return true;
  const value = parseInt(first, 16);
  // Allow only global unicast 2000::/3; everything else is reserved or local.
  return value < 0x2000 || value > 0x3fff;
}

/** True when an IP literal points at a local, private, or reserved address. */
export function isBlockedIp(address: string): boolean {
  const bare = address.replace(/^\[|\]$/g, "");
  const family = net.isIP(bare);
  if (family === 4) return isBlockedIpv4(bare);
  if (family === 6) return isBlockedIpv6(bare);
  return true;
}

function blockedAddressError(): HttpError {
  return new HttpError(
    400,
    "That URL points to a local or private address, which cannot be imported.",
  );
}

/** Validates the scheme, port, and shape of a URL before any network work. */
export function assertImportableUrl(raw: string): URL {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) {
    throw new HttpError(400, "Paste a page URL up to 2048 characters long.");
  }

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new HttpError(400, "That does not look like a valid URL.");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new HttpError(400, "Only http and https pages can be imported.");
  }
  if (url.username || url.password) {
    throw new HttpError(400, "URLs with usernames or passwords cannot be imported.");
  }
  if (url.port !== "") {
    throw new HttpError(400, "Only standard web ports (80 and 443) are allowed.");
  }

  const hostname = url.hostname.toLowerCase();
  if (!hostname) {
    throw new HttpError(400, "That URL is missing a hostname.");
  }
  const bare = hostname.replace(/^\[|\]$/g, "");
  if (
    bare === "localhost" ||
    BLOCKED_HOST_SUFFIXES.some(
      (suffix) => bare === suffix.slice(1) || bare.endsWith(suffix),
    )
  ) {
    throw blockedAddressError();
  }
  if (net.isIP(bare) !== 0 && isBlockedIp(bare)) {
    throw blockedAddressError();
  }

  return url;
}

/** Resolves a hostname once up front so private targets fail before connecting. */
export async function assertPublicHostname(hostname: string): Promise<void> {
  const bare = hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(bare) !== 0) {
    if (isBlockedIp(bare)) throw blockedAddressError();
    return;
  }

  let addresses: dns.LookupAddress[];
  try {
    addresses = await dns.promises.lookup(bare, { all: true });
  } catch {
    throw new HttpError(502, "Could not resolve that hostname.");
  }

  if (addresses.length === 0) {
    throw new HttpError(502, "Could not resolve that hostname.");
  }
  if (addresses.some((entry) => isBlockedIp(entry.address))) {
    throw blockedAddressError();
  }
}

type LookupCallback = (
  error: NodeJS.ErrnoException | null,
  address: string | dns.LookupAddress[],
  family?: number,
) => void;

/**
 * DNS lookup used by the HTTP client. Checking here, at connect time, also
 * closes the rebinding gap between validation and the actual connection.
 */
export const safeLookup = ((
  hostname: string,
  options: dns.LookupOptions,
  callback: LookupCallback,
) => {
  dns.lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) {
      callback(error, "");
      return;
    }
    if (!Array.isArray(addresses) || addresses.length === 0) {
      callback(new Error("No addresses returned."), "");
      return;
    }
    if (addresses.some((entry) => isBlockedIp(entry.address))) {
      callback(blockedAddressError() as unknown as NodeJS.ErrnoException, "");
      return;
    }
    if (options.all) {
      callback(null, addresses);
      return;
    }
    callback(null, addresses[0].address, addresses[0].family);
  });
}) as unknown as LookupFunction;
