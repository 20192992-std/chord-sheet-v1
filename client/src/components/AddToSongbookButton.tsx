import { useEffect, useState } from "react";
import { Link, useFetcher, useRouteLoaderData } from "react-router-dom";
import { BookPlus, Undo2 } from "lucide-react";
import { Button } from "./ui/button";
import type { RootActionData, RootData } from "../lib/rootSongbook";

interface AddToSongbookButtonProps {
  songId: number;
  className?: string;
}

export function AddToSongbookButton({
  songId,
  className = "",
}: AddToSongbookButtonProps) {
  const root = useRouteLoaderData<RootData>("root");
  const fetcher = useFetcher<RootActionData>();
  const [showConfirmation, setShowConfirmation] = useState(false);
  const active = root?.activeSongbook ?? null;
  const busy = fetcher.state !== "idle";
  const added = fetcher.data?.added;

  useEffect(() => {
    if (!added) {
      setShowConfirmation(false);
      return;
    }
    setShowConfirmation(true);
    const timer = window.setTimeout(() => setShowConfirmation(false), 5000);
    return () => window.clearTimeout(timer);
  }, [added]);

  if (!active) {
    return (
      <Button asChild size="sm" variant="outline" className={className}>
        <Link to="/books">
          <BookPlus />
          Choose songbook
        </Link>
      </Button>
    );
  }

  if (showConfirmation && added) {
    return (
      <span className={`add-confirm ${className}`.trim()}>
        <span role="status">Added to {added.name}</span>
        <Button
          type="button"
          variant="link"
          size="sm"
          className="h-auto p-0 text-xs"
          disabled={busy}
          onClick={() =>
            fetcher.submit(
              {
                intent: "songbook-undo",
                songbookId: String(added.songbookId),
                entryId: String(added.entryId),
              },
              { method: "post", action: "/" },
            )
          }
        >
          <Undo2 />
          {busy ? "Undoing…" : "Undo"}
        </Button>
      </span>
    );
  }

  return (
    <span className="add-action">
      <Button
        type="button"
        size="sm"
        variant="outline"
        className={className}
        disabled={busy}
        title={`Add to ${active.name}`}
        onClick={() =>
          fetcher.submit(
            { intent: "songbook-add", songId: String(songId) },
            { method: "post", action: "/" },
          )
        }
      >
        <BookPlus />
        {busy ? "Adding…" : "Add to songbook"}
      </Button>
      {fetcher.data?.error && (
        <span className="add-error" role="alert">
          {fetcher.data.error}
        </span>
      )}
    </span>
  );
}
