import { beforeEach, describe, expect, it } from "vitest";
import { db, initializeDatabase } from "../../../infrastructure/database/db";
import { HYMNS, seedHymns } from "../hymns";

beforeEach(async () => {
  await initializeDatabase({ seed: false, configureAdmin: false });
  await db.query("DELETE FROM songs");
});

describe("hymn seeding", () => {
  it("adds every hymn once and skips titles that already exist", async () => {
    expect(await seedHymns()).toBe(HYMNS.length);
    expect(await seedHymns()).toBe(0);

    const row = await db.query<{ count: string }>("SELECT COUNT(*) AS count FROM songs");
    expect(Number(row.rows[0].count)).toBe(HYMNS.length);
  });

  it("uses unique titles, real keys, and inline chord brackets", () => {
    expect(new Set(HYMNS.map((hymn) => hymn.title)).size).toBe(HYMNS.length);

    for (const hymn of HYMNS) {
      expect(hymn.title.trim()).not.toBe("");
      expect(hymn.artist.trim()).not.toBe("");
      expect(hymn.key.trim()).not.toBe("");
      expect(hymn.content).toMatch(/\[[A-G][#b]?[^\]]*\]/);
    }
  });
});
