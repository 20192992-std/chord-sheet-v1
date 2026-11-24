import { Router } from "express";
import { HttpError } from "../errors";
import {
  createSong,
  deleteSong,
  getSong,
  listSongs,
  updateSong,
} from "../songStore";
import { parseSongBody, parseSongId } from "../validation";

const router = Router();

router.get("/", (req, res) => {
  const raw = typeof req.query.q === "string" ? req.query.q : "";
  const query = raw.trim().slice(0, 200);
  res.json({ songs: listSongs(query) });
});

router.get("/:id", (req, res) => {
  const song = getSong(parseSongId(req.params.id));
  if (!song) throw new HttpError(404, "Song not found.");
  res.json(song);
});

router.post("/", (req, res) => {
  const song = createSong(parseSongBody(req.body));
  res.status(201).json(song);
});

router.put("/:id", (req, res) => {
  const song = updateSong(parseSongId(req.params.id), parseSongBody(req.body));
  if (!song) throw new HttpError(404, "Song not found.");
  res.json(song);
});

router.delete("/:id", (req, res) => {
  if (!deleteSong(parseSongId(req.params.id))) {
    throw new HttpError(404, "Song not found.");
  }
  res.status(204).end();
});

export default router;
