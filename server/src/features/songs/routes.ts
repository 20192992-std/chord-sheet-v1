import { Router } from "express";
import { HttpError } from "../../shared/errors";
import { listSongbookIdsForSong } from "../songbooks/store";
import {
  createSong,
  deleteSong,
  getSong,
  listSongs,
  updateSong,
} from "./store";
import { parseSongBody, parseSongId } from "../../shared/validation";
import { requireUser } from "../auth/store";
import { asyncRoute } from "../../shared/asyncRoute";

const router = Router();

router.get("/", asyncRoute(async (req, res) => {
  const raw = typeof req.query.q === "string" ? req.query.q : "";
  const query = raw.trim().slice(0, 200);
  res.json({ songs: await listSongs(query) });
}));

router.get("/:id/songbooks", asyncRoute(async (req, res) => {
  const user = await requireUser(req);
  const id = parseSongId(req.params.id);
  if (!await getSong(id)) throw new HttpError(404, "Song not found.");
  res.json({ songbookIds: await listSongbookIdsForSong(id, user.id) });
}));

router.get("/:id", asyncRoute(async (req, res) => {
  const song = await getSong(parseSongId(req.params.id));
  if (!song) throw new HttpError(404, "Song not found.");
  res.json(song);
}));

router.post("/", asyncRoute(async (req, res) => {
  const user = await requireUser(req);
  const song = await createSong(parseSongBody(req.body), user.id);
  res.status(201).json(song);
}));

router.put("/:id", asyncRoute(async (req, res) => {
  const user = await requireUser(req);
  const id = parseSongId(req.params.id);
  const existing = await getSong(id);
  if (!existing) throw new HttpError(404, "Song not found.");
  if (!user.isAdmin && existing.owner_id !== user.id) {
    throw new HttpError(403, "You can only edit your own songs.");
  }
  const song = await updateSong(id, parseSongBody(req.body));
  if (!song) throw new HttpError(404, "Song not found.");
  res.json(song);
}));

router.delete("/:id", asyncRoute(async (req, res) => {
  const user = await requireUser(req);
  const id = parseSongId(req.params.id);
  const existing = await getSong(id);
  if (!existing) throw new HttpError(404, "Song not found.");
  if (!user.isAdmin && existing.owner_id !== user.id) {
    throw new HttpError(403, "You can only delete your own songs.");
  }
  if (!await deleteSong(id)) {
    throw new HttpError(404, "Song not found.");
  }
  res.status(204).end();
}));

export default router;
