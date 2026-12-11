import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Link, useLoaderData, type LoaderFunctionArgs } from "react-router-dom";
import { ArrowLeft, Maximize2, Minus, Plus } from "lucide-react";
import type { SongbookDetail } from "@shared/types";
import { Button } from "@/shared/components/ui/button";
import { fetchSongbook } from "../lib/songbooks";
import { buildPresentationPages } from "../lib/presentation";
import { requireSongbookUser } from "@/app/rootSongbook";

interface PresentationData {
  book: SongbookDetail;
}

export async function presentationLoader({
  params,
  request,
}: LoaderFunctionArgs): Promise<PresentationData> {
  await requireSongbookUser(request);
  const id = Number(params.id);
  const book = await fetchSongbook(id);
  if (!book) throw new Response("Songbook not found.", { status: 404 });
  return { book };
}

export function PresentationPage() {
  const { book } = useLoaderData() as PresentationData;
  const [linesPerPage, setLinesPerPage] = useState(4);
  const [pageIndex, setPageIndex] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const pages = useMemo(
    () => buildPresentationPages(book.songs, linesPerPage),
    [book.songs, linesPerPage],
  );

  const safeIndex = pages.length === 0 ? 0 : Math.min(pageIndex, pages.length - 1);
  const page = pages[safeIndex];

  useEffect(() => {
    setPageIndex(0);
  }, [book.id, linesPerPage]);

  useEffect(() => {
    const onFullscreenChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "ArrowRight" || event.key === "PageDown" || event.key === " ") {
        event.preventDefault();
        setPageIndex((value) => Math.min(pages.length - 1, value + 1));
      } else if (event.key === "ArrowLeft" || event.key === "PageUp") {
        event.preventDefault();
        setPageIndex((value) => Math.max(0, value - 1));
      } else if (event.key === "Home") {
        setPageIndex(0);
      } else if (event.key === "End") {
        setPageIndex(pages.length - 1);
      } else if (event.key === "Escape" && document.fullscreenElement) {
        void document.exitFullscreen();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pages.length]);

  async function toggleFullscreen() {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  }

  function next() {
    setPageIndex((value) => Math.min(pages.length - 1, value + 1));
  }

  function previous() {
    setPageIndex((value) => Math.max(0, value - 1));
  }

  return (
    <main className="presentation-page">
      <header className="presentation-toolbar no-print">
        <Link to={`/books/${book.id}`} className="presentation-back">
          <ArrowLeft aria-hidden="true" />
          Back
        </Link>

        <div className="presentation-tools">
          <span className="presentation-lines-control">
            Lines
            <button
              type="button"
              aria-label="Fewer lines per page"
              disabled={linesPerPage <= 3}
              onClick={() => setLinesPerPage((value) => Math.max(3, value - 1))}
            >
              <Minus />
            </button>
            <output aria-live="polite">{linesPerPage}</output>
            <button
              type="button"
              aria-label="More lines per page"
              disabled={linesPerPage >= 5}
              onClick={() => setLinesPerPage((value) => Math.min(5, value + 1))}
            >
              <Plus />
            </button>
          </span>
          <Button type="button" variant="outline" size="sm" onClick={toggleFullscreen}>
            <Maximize2 />
            {isFullscreen ? "Exit fullscreen" : "Fullscreen"}
          </Button>
        </div>
      </header>

      {pages.length === 0 ? (
        <section className="presentation-empty">
          <h1>{book.name}</h1>
          <p>This songbook has no songs to present.</p>
        </section>
      ) : (
        <section
          className="presentation-stage"
          aria-live="polite"
          aria-label={`${page.songTitle}, page ${safeIndex + 1} of ${pages.length}`}
        >
          <div className="presentation-slide">
            <div className="presentation-song-heading">
              <h1>{page.songTitle}</h1>
              {page.artist && <p>{page.artist}</p>}
            </div>
            <div className="presentation-lyrics" style={{ "--presentation-lines": linesPerPage } as CSSProperties}>
              {page.lines.map((line, index) => (
                <p
                  key={`${line}-${index}`}
                  className={/^(?:\[|(?:intro|verse|chorus|pre-chorus|bridge|outro|ending|coda|refrain|solo|instrumental|tag)\b)/i.test(line)
                    ? "presentation-label"
                    : undefined}
                >
                  {line}
                </p>
              ))}
            </div>
          </div>
        </section>
      )}

      {pages.length > 0 && (
        <footer className="presentation-footer no-print">
          <Button type="button" variant="outline" onClick={previous} disabled={safeIndex === 0}>
            Previous
          </Button>
          <span>{safeIndex + 1} / {pages.length}</span>
          <Button type="button" onClick={next} disabled={safeIndex === pages.length - 1}>
            Next
          </Button>
        </footer>
      )}
    </main>
  );
}
