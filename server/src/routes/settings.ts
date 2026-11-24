import { Router } from "express";
import { HttpError } from "../errors";
import { getActiveSongbook, setActiveSongbook } from "../songbookStore";
import { parseActiveSongbook } from "../validation";

const router = Router();

router.get("/active-songbook", (_req, res) => {
  res.json({ songbook: getActiveSongbook() });
});

router.put("/active-songbook", (req, res) => {
  const id = parseActiveSongbook(req.body);
  const book = setActiveSongbook(id);
  if (id !== null && !book) throw new HttpError(404, "Songbook not found.");
  res.json({ songbook: book });
});

export default router;
