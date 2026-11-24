import { beforeEach, describe, expect, it } from "vitest";
import { db } from "./db";
import { createSong, deleteSong } from "./songStore";
import {
  addSongToSongbook,
  createSongbook,
  deleteSongbook,
  duplicateSongbook,
  getActiveSongbook,
  getSongbook,
  getSongbookDetail,
  reorderSongbook,
  setActiveSongbook,
} from "./songbookStore";

function makeSong(title: string) {
  return createSong({
    title,
    artist: null,
    original_key: null,
    content: `${title} lyrics`,
    original: null,
  });
}

beforeEach(() => {
  db.exec(
    "DELETE FROM songbook_songs; DELETE FROM songbooks; DELETE FROM settings; DELETE FROM songs;",
  );
});

describe("songbook reordering", () => {
  it("reorders entries and rewrites positions in a transaction", () => {
    const book = createSongbook("Gig set");
    const a = makeSong("A");
    const b = makeSong("B");
    const c = makeSong("C");
    const entryA = addSongToSongbook(book.id, a.id) as NonNullable<
      ReturnType<typeof addSongToSongbook>
    >;
    const entryB = addSongToSongbook(book.id, b.id) as typeof entryA;
    const entryC = addSongToSongbook(book.id, c.id) as typeof entryA;

    let detail = getSongbookDetail(book.id);
    expect(detail?.songs.map((entry) => entry.song.title)).toEqual(["A", "B", "C"]);
    expect(detail?.songs.map((entry) => entry.position)).toEqual([0, 1, 2]);

    expect(
      reorderSongbook(book.id, [
        entryC.entryId,
        entryA.entryId,
        entryB.entryId,
      ]),
    ).toBe(true);

    detail = getSongbookDetail(book.id);
    expect(detail?.songs.map((entry) => entry.song.title)).toEqual(["C", "A", "B"]);
    expect(detail?.songs.map((entry) => entry.position)).toEqual([0, 1, 2]);
  });

  it("rejects partial, duplicate, or foreign entry ids", () => {
    const book = createSongbook("Set");
    const other = createSongbook("Other");
    const a = makeSong("A");
    const b = makeSong("B");
    const entryA = addSongToSongbook(book.id, a.id) as NonNullable<
      ReturnType<typeof addSongToSongbook>
    >;
    const entryB = addSongToSongbook(book.id, b.id) as typeof entryA;
    const foreign = addSongToSongbook(other.id, a.id) as typeof entryA;

    expect(reorderSongbook(book.id, [entryA.entryId])).toBe(false);
    expect(
      reorderSongbook(book.id, [entryA.entryId, entryA.entryId]),
    ).toBe(false);
    expect(
      reorderSongbook(book.id, [entryA.entryId, foreign.entryId]),
    ).toBe(false);
    expect(
      getSongbookDetail(book.id)?.songs.map((entry) => entry.song.title),
    ).toEqual(["A", "B"]);
  });
});

describe("songbook duplication", () => {
  it("copies positions and per-song transpose settings", () => {
    const book = createSongbook("Sunday");
    const a = makeSong("A");
    const b = makeSong("B");
    const first = addSongToSongbook(book.id, a.id, 3, false) as NonNullable<
      ReturnType<typeof addSongToSongbook>
    >;
    addSongToSongbook(book.id, b.id, -2, true);

    const copy = duplicateSongbook(book.id);
    expect(copy).not.toBeNull();
    expect(copy?.id).not.toBe(book.id);
    expect(copy?.name).toBe("Sunday copy");
    expect(
      copy?.songs.map((entry) => ({
        title: entry.song.title,
        position: entry.position,
        transpose: entry.transpose,
        use_flats: entry.use_flats,
      })),
    ).toEqual([
      { title: "A", position: 0, transpose: 3, use_flats: false },
      { title: "B", position: 1, transpose: -2, use_flats: true },
    ]);
    expect(copy?.songs[0].entryId).not.toBe(first.entryId);
  });

  it("allows the same song more than once", () => {
    const book = createSongbook("Encore");
    const a = makeSong("A");
    addSongToSongbook(book.id, a.id);
    addSongToSongbook(book.id, a.id);

    const detail = getSongbookDetail(book.id);
    expect(detail?.songs.map((entry) => entry.song.title)).toEqual(["A", "A"]);
    expect(detail?.songs.map((entry) => entry.position)).toEqual([0, 1]);
  });
});

describe("songs inside songbooks", () => {
  it("removes the entry when its song is deleted", () => {
    const book = createSongbook("Set");
    const a = makeSong("A");
    const b = makeSong("B");
    addSongToSongbook(book.id, a.id);
    addSongToSongbook(book.id, b.id);

    expect(deleteSong(a.id)).toBe(true);

    const detail = getSongbookDetail(book.id);
    expect(detail?.songs.map((entry) => entry.song.title)).toEqual(["B"]);
    expect(getSongbook(book.id)?.song_count).toBe(1);
  });

  it("clears the active book when that book is deleted", () => {
    const book = createSongbook("Active");
    expect(setActiveSongbook(book.id)?.id).toBe(book.id);
    expect(getActiveSongbook()?.id).toBe(book.id);

    expect(deleteSongbook(book.id)).toBe(true);
    expect(getActiveSongbook()).toBeNull();
  });
});
