import { Router } from "express";
import rateLimit from "express-rate-limit";
import type { SearchResult } from "../../../../shared/types";
import { HttpError } from "../../shared/errors";
import { searchWeb } from "./tavily";

const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX_ENTRIES = 200;
const MAX_QUERY_LENGTH = 200;

interface CacheEntry {
  expiresAt: number;
  results: SearchResult[];
}

const cache = new Map<string, CacheEntry>();

function readCache(key: string): SearchResult[] | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    cache.delete(key);
    return null;
  }
  return entry.results;
}

function writeCache(key: string, results: SearchResult[]): void {
  if (cache.size >= CACHE_MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, results });
}

const searchLimiter = rateLimit({
  windowMs: 60_000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({ error: "Too many searches. Wait a minute and try again." });
  },
});

const router = Router();

router.get("/", searchLimiter, async (req, res, next) => {
  try {
    const raw = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (!raw) {
      throw new HttpError(400, "Type a song, artist, or phrase to search.");
    }
    if (raw.length > MAX_QUERY_LENGTH) {
      throw new HttpError(400, "Search is limited to 200 characters.");
    }

    const key = raw.toLowerCase();
    const cached = readCache(key);
    if (cached) {
      res.json({ q: raw, results: cached });
      return;
    }

    const results = await searchWeb(raw);
    writeCache(key, results);
    res.json({ q: raw, results });
  } catch (error) {
    next(error);
  }
});

export default router;
