import { z } from "zod";
import type { SongInput } from "../../shared/types";
import { HttpError } from "./errors";

export const MAX_CONTENT_BYTES = 50 * 1024;

const nullableText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .nullish()
    .transform((value) => value || null);

export const songInputSchema = z.object({
  title: z
    .string({ required_error: "Title is required." })
    .trim()
    .min(1, "Title is required.")
    .max(200, "Title must be 200 characters or fewer."),
  artist: nullableText(200, "Artist must be 200 characters or fewer."),
  original_key: nullableText(24, "Key must be 24 characters or fewer."),
  content: z
    .string({ required_error: "Content is required." })
    .max(200_000, "Content is too large.")
    .refine(
      (value) => Buffer.byteLength(value, "utf8") <= MAX_CONTENT_BYTES,
      "Content must be 50 KB or less.",
    ),
  original: z
    .string()
    .max(200_000, "Original text is too large.")
    .refine(
      (value) => Buffer.byteLength(value, "utf8") <= MAX_CONTENT_BYTES,
      "Original text must be 50 KB or less.",
    )
    .nullish()
    .transform((value) => value ?? null),
});

export function parseSongBody(body: unknown): SongInput {
  const result = songInputSchema.safeParse(body);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new HttpError(400, issue?.message ?? "Invalid song data.");
  }
  return result.data;
}

export function parseSongId(raw: string): number {
  return parsePositiveId(raw, "song");
}

export function parsePositiveId(raw: string, label: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new HttpError(400, `Invalid ${label} id.`);
  }
  return id;
}

const songbookName = z
  .string({ required_error: "Name is required." })
  .trim()
  .min(1, "Name is required.")
  .max(200, "Name must be 200 characters or fewer.");

const songbookNameSchema = z.object({ name: songbookName });

export const addSongbookSongSchema = z.object({
  songId: z.number().int().positive(),
  transpose: z.number().int().min(-11).max(11).optional().default(0),
  use_flats: z.boolean().optional().default(false),
});

export const songbookOrderSchema = z.object({
  ids: z.array(z.number().int().positive()).max(10_000),
});

export const songbookEntryUpdateSchema = z
  .object({
    transpose: z.number().int().min(-11).max(11).optional(),
    use_flats: z.boolean().optional(),
  })
  .refine(
    (value) => value.transpose !== undefined || value.use_flats !== undefined,
    "Provide a transpose or flats change.",
  );

export const activeSongbookSchema = z.object({
  songbookId: z.number().int().positive().nullable(),
});

function parseWith<S extends z.ZodTypeAny>(
  schema: S,
  body: unknown,
  fallback: string,
): z.output<S> {
  const result = schema.safeParse(body);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new HttpError(400, issue?.message ?? fallback);
  }
  return result.data;
}

export function parseSongbookName(body: unknown): string {
  return parseWith(songbookNameSchema, body, "Invalid songbook name.").name;
}

export function parseAddSongbookSong(
  body: unknown,
): z.output<typeof addSongbookSongSchema> {
  return parseWith(addSongbookSongSchema, body, "Invalid songbook song.");
}

export function parseSongbookOrder(body: unknown): number[] {
  return parseWith(songbookOrderSchema, body, "Invalid songbook order.").ids;
}

export function parseSongbookEntryUpdate(
  body: unknown,
): z.output<typeof songbookEntryUpdateSchema> {
  return parseWith(songbookEntryUpdateSchema, body, "Invalid songbook entry.");
}

export function parseActiveSongbook(body: unknown): number | null {
  return parseWith(activeSongbookSchema, body, "Invalid active songbook.").songbookId;
}
