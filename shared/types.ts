/** Types shared by the client and the Express API. */

export interface Song {
  id: number;
  title: string;
  artist: string | null;
  original_key: string | null;
  content: string;
  original: string | null;
  created_at: string;
  updated_at: string;
  owner_id?: number | null;
  owner_name?: string | null;
}

export interface SongInput {
  title: string;
  artist: string | null;
  original_key: string | null;
  content: string;
  original: string | null;
}

export interface AuthUser {
  id: number;
  fullName: string;
  email: string;
  isAdmin: boolean;
}

export interface AuthResponse {
  user: AuthUser | null;
}

export interface SongListResponse {
  songs: Song[];
}

export interface SongbookSummary {
  id: number;
  name: string;
  created_at: string;
  updated_at: string;
  song_count: number;
  owner_id?: number | null;
  owner_name?: string | null;
}

export interface SongbookEntry {
  entryId: number;
  position: number;
  transpose: number;
  use_flats: boolean;
  song: Song;
}

export interface SongbookDetail {
  id: number;
  name: string;
  created_at: string;
  updated_at: string;
  songs: SongbookEntry[];
  owner_id?: number | null;
  owner_name?: string | null;
}

export interface SongbookListResponse {
  songbooks: SongbookSummary[];
}

export interface SongbookEntryResponse {
  entry: SongbookEntry;
}

export interface SongbookMembershipsResponse {
  songbookIds: number[];
}

/** Only these fields ever leave the server for a search hit. */
export interface SearchResult {
  title: string;
  url: string;
  domain: string;
  snippet: string;
}

export interface SearchResponse {
  q: string;
  results: SearchResult[];
}

/** One explicitly requested page, reduced to plain text on the server. */
export interface ImportPreview {
  url: string;
  finalUrl: string;
  title: string | null;
  text: string;
  truncated: boolean;
}

export interface ApiErrorBody {
  error: string;
}
