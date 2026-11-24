import type {
  ActiveSongbookResponse,
  SongbookDetail,
  SongbookEntry,
  SongbookEntryResponse,
  SongbookListResponse,
  SongbookSummary,
} from "../../../shared/types";
import { api } from "./api";

export async function fetchSongbooks(): Promise<SongbookSummary[]> {
  const data = await api<SongbookListResponse>("/api/songbooks");
  return data.songbooks;
}

export async function fetchSongbook(id: number): Promise<SongbookDetail> {
  return api<SongbookDetail>(`/api/songbooks/${id}`);
}

export async function fetchActiveSongbook(): Promise<SongbookSummary | null> {
  const data = await api<ActiveSongbookResponse>("/api/settings/active-songbook");
  return data.songbook;
}

export async function createSongbook(name: string): Promise<SongbookSummary> {
  return api<SongbookSummary>("/api/songbooks", {
    method: "POST",
    body: JSON.stringify({ name }),
  });
}

export async function renameSongbook(
  id: number,
  name: string,
): Promise<SongbookSummary> {
  return api<SongbookSummary>(`/api/songbooks/${id}`, {
    method: "PUT",
    body: JSON.stringify({ name }),
  });
}

export async function duplicateSongbook(id: number): Promise<SongbookDetail> {
  return api<SongbookDetail>(`/api/songbooks/${id}/duplicate`, {
    method: "POST",
  });
}

export async function deleteSongbook(id: number): Promise<void> {
  await api(`/api/songbooks/${id}`, { method: "DELETE" });
}

export async function setActiveSongbook(
  id: number | null,
): Promise<SongbookSummary | null> {
  const data = await api<ActiveSongbookResponse>("/api/settings/active-songbook", {
    method: "PUT",
    body: JSON.stringify({ songbookId: id }),
  });
  return data.songbook;
}

export async function addSongToSongbook(
  songbookId: number,
  songId: number,
  transpose = 0,
): Promise<SongbookEntry> {
  const data = await api<SongbookEntryResponse>(
    `/api/songbooks/${songbookId}/songs`,
    {
      method: "POST",
      body: JSON.stringify({ songId, transpose }),
    },
  );
  return data.entry;
}

export async function reorderSongbook(
  songbookId: number,
  ids: number[],
): Promise<SongbookDetail> {
  return api<SongbookDetail>(`/api/songbooks/${songbookId}/order`, {
    method: "PUT",
    body: JSON.stringify({ ids }),
  });
}

export async function updateSongbookEntry(
  songbookId: number,
  entryId: number,
  patch: { transpose?: number; use_flats?: boolean },
): Promise<SongbookEntry> {
  const data = await api<SongbookEntryResponse>(
    `/api/songbooks/${songbookId}/songs/${entryId}`,
    {
      method: "PATCH",
      body: JSON.stringify(patch),
    },
  );
  return data.entry;
}

export async function removeSongbookEntry(
  songbookId: number,
  entryId: number,
): Promise<void> {
  await api(`/api/songbooks/${songbookId}/songs/${entryId}`, {
    method: "DELETE",
  });
}
