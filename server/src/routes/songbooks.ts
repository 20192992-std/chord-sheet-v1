import { Router } from "express";
import { HttpError } from "../errors";
import { getSong } from "../songStore";
import {
  addSongToSongbook,
  createSongbook,
  deleteSongbook,
  duplicateSongbook,
  getSongbook,
  getSongbookDetail,
  listSongbooks,
  removeSongbookEntry,
  renameSongbook,
  reorderSongbook,
  updateSongbookEntry,
} from "../songbookStore";
import {
  parseAddSongbookSong,
  parsePositiveId,
  parseSongbookEntryUpdate,
  parseSongbookName,
  parseSongbookOrder,
} from "../validation";

const router = Router();

function songbookId(raw: string): number {
  return parsePositiveId(raw, "songbook");
}

function requireBook(id: number): void {
  if (!getSongbook(id)) throw new HttpError(404, "Songbook not found.");
}

router.get("/", (_req, res) => {
  res.json({ songbooks: listSongbooks() });
});

router.post("/", (req, res) => {
  const name = parseSongbookName(req.body);
  res.status(201).json(createSongbook(name));
});

router.get("/:id", (req, res) => {
  const detail = getSongbookDetail(songbookId(req.params.id));
  if (!detail) throw new HttpError(404, "Songbook not found.");
  res.json(detail);
});

router.put("/:id", (req, res) => {
  const name = parseSongbookName(req.body);
  const updated = renameSongbook(songbookId(req.params.id), name);
  if (!updated) throw new HttpError(404, "Songbook not found.");
  res.json(updated);
});

router.delete("/:id", (req, res) => {
  if (!deleteSongbook(songbookId(req.params.id))) {
    throw new HttpError(404, "Songbook not found.");
  }
  res.status(204).end();
});

router.post("/:id/duplicate", (req, res) => {
  const copy = duplicateSongbook(songbookId(req.params.id));
  if (!copy) throw new HttpError(404, "Songbook not found.");
  res.status(201).json(copy);
});

router.post("/:id/songs", (req, res) => {
  const id = songbookId(req.params.id);
  requireBook(id);
  const input = parseAddSongbookSong(req.body);
  if (!getSong(input.songId)) throw new HttpError(404, "Song not found.");

  const entry = addSongToSongbook(
    id,
    input.songId,
    input.transpose,
    input.use_flats,
  );
  if (!entry) throw new HttpError(404, "Songbook not found.");
  res.status(201).json({ entry });
});

router.put("/:id/order", (req, res) => {
  const id = songbookId(req.params.id);
  requireBook(id);
  const ids = parseSongbookOrder(req.body);
  if (!reorderSongbook(id, ids)) {
    throw new HttpError(400, "Order must list every songbook entry exactly once.");
  }
  res.json(getSongbookDetail(id));
});

router.patch("/:id/songs/:entryId", (req, res) => {
  const id = songbookId(req.params.id);
  const entryId = parsePositiveId(req.params.entryId, "songbook entry");
  const patch = parseSongbookEntryUpdate(req.body);
  const entry = updateSongbookEntry(id, entryId, patch);
  if (!entry) throw new HttpError(404, "Songbook entry not found.");
  res.json({ entry });
});

router.delete("/:id/songs/:entryId", (req, res) => {
  const id = songbookId(req.params.id);
  const entryId = parsePositiveId(req.params.entryId, "songbook entry");
  if (!removeSongbookEntry(id, entryId)) {
    throw new HttpError(404, "Songbook entry not found.");
  }
  res.status(204).end();
});

export default router;
