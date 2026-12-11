import { createServer } from "node:http";
import { beforeEach, describe, expect, it } from "vitest";
import type { SongbookEntry } from "../../../../../shared/types";
import { createApp } from "../../../app/app";
import { db, initializeDatabase } from "../../../infrastructure/database/db";
import { createSession, createUser } from "../../auth/store";
import { createSong, deleteSong } from "../../songs/store";
import {
  addSongToSongbook,
  createSongbook,
  deleteSongbook,
  duplicateSongbook,
  getSongbook,
  getSongbookDetail,
  listSongbooks,
  listSongbookIdsForSong,
  reorderSongbook,
} from "../store";

async function makeSong(title: string) {
  return createSong({
    title,
    artist: null,
    original_key: null,
    content: `${title} lyrics`,
    original: null,
  });
}

async function addEntry(
  bookId: number,
  songId: number,
  transpose = 0,
  useFlats = false,
): Promise<SongbookEntry> {
  const entry = await addSongToSongbook(bookId, songId, transpose, useFlats);
  if (!entry) throw new Error("Could not add song to songbook.");
  return entry;
}

beforeEach(async () => {
  await initializeDatabase({ seed: false, configureAdmin: false });
  await db.query("DELETE FROM sessions");
  await db.query("DELETE FROM songbook_songs");
  await db.query("DELETE FROM songbooks");
  await db.query("DELETE FROM songs");
  await db.query("DELETE FROM users");
});

describe("songbook reordering", () => {
  it("reorders entries and rewrites positions in a transaction", async () => {
    const book = await createSongbook("Gig set");
    const a = await makeSong("A");
    const b = await makeSong("B");
    const c = await makeSong("C");
    const entryA = await addEntry(book.id, a.id);
    const entryB = await addEntry(book.id, b.id);
    const entryC = await addEntry(book.id, c.id);

    let detail = await getSongbookDetail(book.id);
    expect(detail?.songs.map((entry) => entry.song.title)).toEqual(["A", "B", "C"]);
    expect(detail?.songs.map((entry) => entry.position)).toEqual([0, 1, 2]);

    expect(
      await reorderSongbook(book.id, [
        entryC.entryId,
        entryA.entryId,
        entryB.entryId,
      ]),
    ).toBe(true);

    detail = await getSongbookDetail(book.id);
    expect(detail?.songs.map((entry) => entry.song.title)).toEqual(["C", "A", "B"]);
    expect(detail?.songs.map((entry) => entry.position)).toEqual([0, 1, 2]);
  });

  it("rejects partial, duplicate, or foreign entry ids", async () => {
    const book = await createSongbook("Set");
    const other = await createSongbook("Other");
    const a = await makeSong("A");
    const b = await makeSong("B");
    const entryA = await addEntry(book.id, a.id);
    const entryB = await addEntry(book.id, b.id);
    const foreign = await addEntry(other.id, a.id);

    expect(await reorderSongbook(book.id, [entryA.entryId])).toBe(false);
    expect(
      await reorderSongbook(book.id, [entryA.entryId, entryA.entryId]),
    ).toBe(false);
    expect(
      await reorderSongbook(book.id, [entryA.entryId, foreign.entryId]),
    ).toBe(false);
    expect(
      (await getSongbookDetail(book.id))?.songs.map((entry) => entry.song.title),
    ).toEqual(["A", "B"]);
  });
});

describe("songbook duplication", () => {
  it("copies positions and per-song transpose settings", async () => {
    const book = await createSongbook("Sunday");
    const a = await makeSong("A");
    const b = await makeSong("B");
    const first = await addEntry(book.id, a.id, 3, false);
    await addSongToSongbook(book.id, b.id, -2, true);

    const copy = await duplicateSongbook(book.id);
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

  it("allows the same song more than once", async () => {
    const book = await createSongbook("Encore");
    const a = await makeSong("A");
    await addSongToSongbook(book.id, a.id);
    await addSongToSongbook(book.id, a.id);

    const detail = await getSongbookDetail(book.id);
    expect(detail?.songs.map((entry) => entry.song.title)).toEqual(["A", "A"]);
    expect(detail?.songs.map((entry) => entry.position)).toEqual([0, 1]);
  });
});

describe("songs inside songbooks", () => {
  it("removes the entry when its song is deleted", async () => {
    const book = await createSongbook("Set");
    const a = await makeSong("A");
    const b = await makeSong("B");
    await addSongToSongbook(book.id, a.id);
    await addSongToSongbook(book.id, b.id);

    expect(await deleteSong(a.id)).toBe(true);

    const detail = await getSongbookDetail(book.id);
    expect(detail?.songs.map((entry) => entry.song.title)).toEqual(["B"]);
    expect((await getSongbook(book.id))?.song_count).toBe(1);
  });

  it("only lists songbooks and memberships owned by the requesting account", async () => {
    const suffix = `${Date.now()}-${Math.random()}`;
    const firstUser = await createUser("First", `first-${suffix}@example.test`, "password123");
    const secondUser = await createUser("Second", `second-${suffix}@example.test`, "password123");
    const first = await createSongbook("First", firstUser.id);
    const second = await createSongbook("Second", secondUser.id);
    const empty = await createSongbook("Empty", firstUser.id);
    const a = await makeSong("A");
    await addSongToSongbook(first.id, a.id);
    await addSongToSongbook(second.id, a.id);

    expect((await listSongbooks(firstUser.id)).map((book) => book.id).sort()).toEqual(
      [empty.id, first.id].sort(),
    );
    expect((await listSongbooks(secondUser.id)).map((book) => book.id)).toEqual([
      second.id,
    ]);
    expect(await listSongbookIdsForSong(a.id, firstUser.id)).toEqual([first.id]);
    expect(await listSongbookIdsForSong(a.id, secondUser.id)).toEqual([second.id]);
  });
});

describe("songbook API access", () => {
  it("allows only the creator to view, edit, or duplicate a songbook", async () => {
    const suffix = `${Date.now()}-${Math.random()}`;
    const owner = await createUser("Owner", `owner-${suffix}@example.test`, "password123");
    const other = await createUser("Other", `other-${suffix}@example.test`, "password123");
    const admin = await createUser("Admin", `admin-${suffix}@example.test`, "password123");
    await db.query("UPDATE users SET role = 'admin' WHERE id = $1", [admin.id]);
    const book = await createSongbook("Private set", owner.id);
    expect(book.owner_id).toBe(owner.id);
    const ownerSession = await createSession(owner.id);
    const otherSession = await createSession(other.id);
    const adminSession = await createSession(admin.id);
    const server = createServer(createApp());

    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });

    try {
      const address = server.address();
      if (!address || typeof address === "string") {
        throw new Error("Could not start the songbook API test server.");
      }
      const port = address.port;

      async function request(path: string, token: string, init?: RequestInit) {
        const headers = new Headers(init?.headers);
        headers.set("Cookie", `chord_sheet_session=${token}`);
        return fetch(`http://127.0.0.1:${port}${path}`, {
          ...init,
          headers,
        });
      }

      const ownerList = await request("/api/songbooks", ownerSession.token);
      const ownerBooks = await ownerList.json() as { songbooks: { id: number }[] };
      expect(ownerBooks.songbooks.map((item) => item.id)).toContain(book.id);

      const otherList = await request("/api/songbooks", otherSession.token);
      const otherBooks = await otherList.json() as { songbooks: { id: number }[] };
      expect(otherBooks.songbooks).toEqual([]);
      expect((await request(`/api/songbooks/${book.id}`, otherSession.token)).status)
        .toBe(404);
      expect((await request(`/api/songbooks/${book.id}`, adminSession.token)).status)
        .toBe(404);
      expect((await request(`/api/songbooks/${book.id}/duplicate`, otherSession.token, {
        method: "POST",
      })).status).toBe(404);
      expect((await request(`/api/songbooks/${book.id}`, otherSession.token, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Changed by another user" }),
      })).status).toBe(404);
      const ownerDetail = await request(`/api/songbooks/${book.id}`, ownerSession.token);
      const ownerBook = await ownerDetail.json() as { name: string };
      expect(ownerDetail.status).toBe(200);
      expect(ownerBook.name).toBe("Private set");
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
    }
  });
});
