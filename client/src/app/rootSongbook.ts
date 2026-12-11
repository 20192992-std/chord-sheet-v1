import {
  redirect,
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
} from "react-router-dom";
import type { AuthResponse, SongbookSummary } from "@shared/types";
import { api } from "@/shared/lib/api";
import {
  addSongToSongbook,
  fetchSongbooks,
  removeSongbookEntry,
} from "@/features/songbooks/lib/songbooks";

export interface RootData {
  songbooks: SongbookSummary[];
  user: import("@shared/types").AuthUser | null;
}

export interface RootActionData {
  added?: { entryId: number; songbookId: number; name: string };
  undone?: boolean;
  error?: string;
}

export async function requireSongbookUser(
  request: LoaderFunctionArgs["request"],
): Promise<void> {
  const auth = await api<AuthResponse>("/api/auth/me");
  if (!auth.user) {
    const url = new URL(request.url);
    throw redirect(`/login?redirect=${encodeURIComponent(url.pathname + url.search)}`);
  }
}

export async function rootLoader(): Promise<RootData> {
  const auth = await api<AuthResponse>("/api/auth/me");
  const songbooks = auth.user ? await fetchSongbooks() : [];
  return { songbooks, user: auth.user };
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

      const songbookId = Number(form.get("songbookId"));
      if (!Number.isInteger(songbookId) || songbookId <= 0) {
        return { error: "Choose a songbook first." };
      }

      const name = String(form.get("songbookName") ?? "").trim().slice(0, 200);
      const entry = await addSongToSongbook(songbookId, songId);
      return {
        added: { entryId: entry.entryId, songbookId, name: name || "songbook" },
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
