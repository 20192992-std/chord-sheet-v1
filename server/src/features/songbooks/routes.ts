import { Router } from "express";
import { HttpError } from "../../shared/errors";
import { getSong } from "../songs/store";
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
} from "./store";
import {
  parseAddSongbookSong,
  parsePositiveId,
  parseSongbookEntryUpdate,
  parseSongbookName,
  parseSongbookOrder,
} from "../../shared/validation";
import { requireUser } from "../auth/store";
import { asyncRoute } from "../../shared/asyncRoute";

const router = Router();

function songbookId(raw: string): number {
  return parsePositiveId(raw, "songbook");
}

async function requireBookOwner(id: number, ownerId: number): Promise<void> {
  const book = await getSongbook(id);
  if (!book || book.owner_id !== ownerId) throw new HttpError(404, "Songbook not found.");
}

router.get("/", asyncRoute(async (req, res) => {
  const user = await requireUser(req);
  res.json({ songbooks: await listSongbooks(user.id) });
}));

router.post("/", asyncRoute(async (req, res) => {
  const user = await requireUser(req);
  const name = parseSongbookName(req.body);
  res.status(201).json(await createSongbook(name, user.id));
}));

router.get("/:id", asyncRoute(async (req, res) => {
  const user = await requireUser(req);
  const id = songbookId(req.params.id);
  await requireBookOwner(id, user.id);
  const detail = await getSongbookDetail(id);
  if (!detail) throw new HttpError(404, "Songbook not found.");
  res.json(detail);
}));

router.put("/:id", asyncRoute(async (req, res) => {
  const user = await requireUser(req);
  const id = songbookId(req.params.id);
  await requireBookOwner(id, user.id);
  const name = parseSongbookName(req.body);
  const updated = await renameSongbook(id, name);
  if (!updated) throw new HttpError(404, "Songbook not found.");
  res.json(updated);
}));

router.delete("/:id", asyncRoute(async (req, res) => {
  const user = await requireUser(req);
  const id = songbookId(req.params.id);
  await requireBookOwner(id, user.id);
  if (!await deleteSongbook(id)) {
    throw new HttpError(404, "Songbook not found.");
  }
  res.status(204).end();
}));

router.post("/:id/duplicate", asyncRoute(async (req, res) => {
  const user = await requireUser(req);
  const id = songbookId(req.params.id);
  await requireBookOwner(id, user.id);
  const copy = await duplicateSongbook(id, user.id);
  if (!copy) throw new HttpError(404, "Songbook not found.");
  res.status(201).json(copy);
}));

router.post("/:id/songs", asyncRoute(async (req, res) => {
  const user = await requireUser(req);
  const id = songbookId(req.params.id);
  await requireBookOwner(id, user.id);
  const input = parseAddSongbookSong(req.body);
  if (!await getSong(input.songId)) throw new HttpError(404, "Song not found.");

  const entry = await addSongToSongbook(
    id,
    input.songId,
    input.transpose,
    input.use_flats,
  );
  if (!entry) throw new HttpError(404, "Songbook not found.");
  res.status(201).json({ entry });
}));

router.put("/:id/order", asyncRoute(async (req, res) => {
  const user = await requireUser(req);
  const id = songbookId(req.params.id);
  await requireBookOwner(id, user.id);
  const ids = parseSongbookOrder(req.body);
  if (!await reorderSongbook(id, ids)) {
    throw new HttpError(400, "Order must list every songbook entry exactly once.");
  }
  res.json(await getSongbookDetail(id));
}));

router.patch("/:id/songs/:entryId", asyncRoute(async (req, res) => {
  const user = await requireUser(req);
  const id = songbookId(req.params.id);
  await requireBookOwner(id, user.id);
  const entryId = parsePositiveId(req.params.entryId, "songbook entry");
  const patch = parseSongbookEntryUpdate(req.body);
  const entry = await updateSongbookEntry(id, entryId, patch);
  if (!entry) throw new HttpError(404, "Songbook entry not found.");
  res.json({ entry });
}));

router.delete("/:id/songs/:entryId", asyncRoute(async (req, res) => {
  const user = await requireUser(req);
  const id = songbookId(req.params.id);
  await requireBookOwner(id, user.id);
  const entryId = parsePositiveId(req.params.entryId, "songbook entry");
  if (!await removeSongbookEntry(id, entryId)) {
    throw new HttpError(404, "Songbook entry not found.");
  }
  res.status(204).end();
}));

export default router;
