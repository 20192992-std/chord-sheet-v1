import type { ActionFunctionArgs } from "react-router-dom";
import type { SongbookSummary } from "../../../shared/types";
import {
  addSongToSongbook,
  fetchActiveSongbook,
  removeSongbookEntry,
} from "./songbooks";

export interface RootData {
  activeSongbook: SongbookSummary | null;
}

export interface RootActionData {
  added?: { entryId: number; songbookId: number; name: string };
  undone?: boolean;
  error?: string;
}

export async function rootLoader(): Promise<RootData> {
  return { activeSongbook: await fetchActiveSongbook() };
}

export async function rootAction({ request }: ActionFunctionArgs): Promise<RootActionData> {
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "");

  try {
    if (intent === "songbook-add") {
      const songId = Number(form.get("songId"));
      if (!Number.isInteger(songId) || songId <= 0) {
        return { error: "Choose a saved song first." };
      }

      const active = await fetchActiveSongbook();
      if (!active) return { error: "Set an active songbook first." };

      const entry = await addSongToSongbook(active.id, songId);
      return {
        added: { entryId: entry.entryId, songbookId: active.id, name: active.name },
      };
    }

    if (intent === "songbook-undo") {
      const songbookId = Number(form.get("songbookId"));
      const entryId = Number(form.get("entryId"));
      if (
        !Number.isInteger(songbookId) ||
        songbookId <= 0 ||
        !Number.isInteger(entryId) ||
        entryId <= 0
      ) {
        return { error: "Could not undo that change." };
      }
      await removeSongbookEntry(songbookId, entryId);
      return { undone: true };
    }
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Songbook update failed.",
    };
  }

  return { error: "Unknown songbook action." };
}
