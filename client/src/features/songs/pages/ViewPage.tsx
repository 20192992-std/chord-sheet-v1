import { useEffect, useMemo, useState } from "react";
import { Link, useLoaderData, type LoaderFunctionArgs } from "react-router-dom";
import { ArrowLeft, Minus, Pencil, Plus } from "lucide-react";
import type { Song } from "@shared/types";
import { SongSheet } from "@/features/songs/components/SongSheet";
import { Button } from "@/shared/components/ui/button";
import { api } from "@/shared/lib/api";
import { looksFragmentedText, reflowFragments } from "@/features/songs/lib/reflow";
import { useRouteLoaderData } from "react-router-dom";
import type { RootData } from "@/app/rootSongbook";

interface ViewData {
  song: Song;
  transpose: number;
  preferFlats: boolean;
}

const VIEW_FONT_SIZE = 14;

export async function viewLoader({ params, request }: LoaderFunctionArgs): Promise<ViewData> {
  const song = await api<Song>(`/api/songs/${params.id}`);
  const search = new URL(request.url).searchParams;
  const requested = Number(search.get("transpose") ?? "0");
  const transpose = Number.isInteger(requested)
    ? Math.min(11, Math.max(-11, requested))
    : 0;

  return {
    song,
    transpose,
    preferFlats: search.get("flats") === "1",
  };
}

function formatTranspose(value: number): string {
  if (value === 0) return "0";
  return value > 0 ? `+${value}` : `−${Math.abs(value)}`;
}

export function ViewPage() {
  const data = useLoaderData() as ViewData;
  const { song } = data;
  const root = useRouteLoaderData<RootData>("root");
  const user = root?.user ?? null;
  const [transpose, setTranspose] = useState(data.transpose);
  const [preferFlats, setPreferFlats] = useState(data.preferFlats);

  useEffect(() => {
    setTranspose(data.transpose);
    setPreferFlats(data.preferFlats);
  }, [song.id, data.transpose, data.preferFlats]);

  const content = useMemo(() => {
    if (!looksFragmentedText(song.content)) return song.content;
    return reflowFragments(song.content) || song.content;
  }, [song.content]);

  return (
    <div className="view-page">
      <h1 className="sr-only">{song.title.trim() || "Untitled song"}</h1>

      <div className="view-toolbar no-print">
        <Link to="/" className="back-link">
          <ArrowLeft aria-hidden="true" /> All songs
        </Link>

        <div className="view-actions">
          <div className="view-key" role="group" aria-label="Transpose">
            <span className="control-label">Transpose</span>
            <div className="stepper">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="step-btn"
                onClick={() => setTranspose((value) => Math.max(-11, value - 1))}
                disabled={transpose <= -11}
                aria-label="Transpose down one semitone"
              >
                <Minus />
              </Button>
              <output className="step-value" aria-live="polite" aria-label="Semitones">
                {formatTranspose(transpose)}
              </output>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="step-btn"
                onClick={() => setTranspose((value) => Math.min(11, value + 1))}
                disabled={transpose >= 11}
                aria-label="Transpose up one semitone"
              >
                <Plus />
              </Button>
            </div>
            <button
              type="button"
              className={`chip-toggle${preferFlats ? " is-on" : ""}`}
              aria-pressed={preferFlats}
              onClick={() => setPreferFlats((value) => !value)}
              title="Spell chords with flats"
            >
              ♭ flats
            </button>
          </div>

          {user && (user.isAdmin || song.owner_id === user.id) && (
            <Button asChild size="sm" variant="outline">
              <Link to={`/song/${song.id}`}>
                <Pencil />
                Edit song
              </Link>
            </Button>
          )}
        </div>
      </div>

      <div className="sheet-stage">
        <SongSheet
          title={song.title}
          artist={song.artist ?? ""}
          originalKey={song.original_key ?? ""}
          content={content}
          transpose={transpose}
          preferFlats={preferFlats}
          fontSize={VIEW_FONT_SIZE}
          columns={2}
        />
      </div>
    </div>
  );
}
