import { Form, Link, useLoaderData, type LoaderFunctionArgs } from "react-router-dom";
import { Pencil, Plus, Search } from "lucide-react";
import type { Song, SongListResponse } from "@shared/types";
import { AddToSongbookButton } from "@/features/songbooks/components/AddToSongbookButton";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { api } from "@/shared/lib/api";
import { excerpt, formatDate } from "@/shared/lib/format";
import { useRouteLoaderData } from "react-router-dom";
import type { RootData } from "@/app/rootSongbook";

interface HomeData {
  songs: Song[];
  q: string;
}

export async function homeLoader({ request }: LoaderFunctionArgs): Promise<HomeData> {
  const q = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  const suffix = q ? `?q=${encodeURIComponent(q)}` : "";
  const data = await api<SongListResponse>(`/api/songs${suffix}`);
  return { songs: data.songs, q };
}

export function HomePage() {
  const { songs, q } = useLoaderData() as HomeData;
  const root = useRouteLoaderData<RootData>("root");
  const user = root?.user ?? null;

  return (
    <div className="home-page">
      <div className="page-head">
        <div className="page-intro">
          <p className="eyebrow">Your library</p>
          <h1 className="page-title">Chord sheets, kept simple</h1>
          <p className="page-sub">
            Paste a chart, line up the chords, transpose it, print it. No account needed.
          </p>
        </div>

        <Form className="search-bar" method="get" role="search">
          <label className="sr-only" htmlFor="song-search">
            Search saved songs by title or artist
          </label>
          <Input
            key={q}
            id="song-search"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Search title or artist"
            autoComplete="off"
          />
          <Button type="submit">
            <Search />
            Search
          </Button>
          {q && (
            <Button asChild variant="ghost">
              <Link to="/">Clear</Link>
            </Button>
          )}
        </Form>
      </div>

      {q && (
        <p className="result-count" role="status">
          {songs.length} {songs.length === 1 ? "result" : "results"} for “{q}”
        </p>
      )}

      {songs.length === 0 ? (
        <div className="empty-state">
          <h2>{q ? "No matching songs" : "Your library is empty"}</h2>
          <p>
            {q
              ? "Try a different title or artist, or add the song yourself."
              : "Start with a blank sheet, or find a chart on the web and paste it in."}
          </p>
          <div className="empty-actions">
            <Button asChild>
              <Link to="/song/new">
                <Plus />
                New song
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/search">
                <Search />
                Search the web
              </Link>
            </Button>
          </div>
        </div>
      ) : (
        <ul className="song-grid">
          {songs.map((song) => (
            <li key={song.id} className="song-card">
              <Link to={`/song/${song.id}/view`} className="song-card-main">
                <div className="card-top">
                  <h2>{song.title}</h2>
                  {song.original_key && (
                    <Badge variant="outline">Key {song.original_key}</Badge>
                  )}
                </div>
                {song.artist && <p className="song-artist">{song.artist}</p>}
                <p className="song-excerpt">{excerpt(song.content) || "Empty chart"}</p>
                <p className="song-date">
                  Edited {formatDate(song.updated_at) || "recently"}
                  {song.owner_name && (
                    <>
                      <span aria-hidden="true"> · </span>
                      Added by {song.owner_name}
                    </>
                  )}
                </p>
              </Link>
              <div className="song-card-actions">
                <AddToSongbookButton songId={song.id} />
                {user && (user.isAdmin || song.owner_id === user.id) && (
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/song/${song.id}`}>
                      <Pencil />
                      Edit
                    </Link>
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
