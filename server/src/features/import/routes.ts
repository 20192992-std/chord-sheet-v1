import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { HttpError } from "../../shared/errors";
import { fetchPage } from "./fetchPage";

const importLimiter = rateLimit({
  windowMs: 60_000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({ error: "Too many imports. Wait a minute and try again." });
  },
});

const importSchema = z.object({
  url: z.string().trim().min(1).max(2048),
});

const router = Router();

router.post("/", importLimiter, async (req, res, next) => {
  try {
    const parsed = importSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, "Paste the URL of a page to import.");
    }
    res.json(await fetchPage(parsed.data.url));
  } catch (error) {
    next(error);
  }
});

export default router;
