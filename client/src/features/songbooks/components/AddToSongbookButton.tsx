import { useEffect, useState } from "react";
import { Link, useFetcher, useLocation, useRouteLoaderData } from "react-router-dom";
import { BookPlus, Undo2 } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { fetchSongbookMemberships } from "@/features/songbooks/lib/songbooks";
import type { RootActionData, RootData } from "@/app/rootSongbook";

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
  const location = useLocation();
  const user = root?.user ?? null;
  const songbooks = (root?.songbooks ?? []).filter(
    (book) => user && book.owner_id === user.id,
  );

  const [showConfirmation, setShowConfirmation] = useState(false);
  const [open, setOpen] = useState(false);
  const [memberships, setMemberships] = useState<number[] | null>(null);
  const [membershipError, setMembershipError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const busy = fetcher.state !== "idle";
  const added = fetcher.data?.added;

  useEffect(() => {
    if (!added) {
      setShowConfirmation(false);
      return;
    }
    setOpen(false);
    setShowConfirmation(true);
    const timer = window.setTimeout(() => setShowConfirmation(false), 5000);
    return () => window.clearTimeout(timer);
  }, [added]);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setMemberships(null);
    setMembershipError(null);

    fetchSongbookMemberships(songId)
      .then((ids) => {
        if (alive) setMemberships(ids);
      })
      .catch((error: unknown) => {
        if (alive) {
          setMembershipError(
            error instanceof Error ? error.message : "Could not check songbooks.",
          );
        }
      });

    return () => {
      alive = false;
    };
  }, [open, songId, reloadKey]);

  function addTo(songbookId: number, songbookName: string) {
    setOpen(false);
    const form = new FormData();
    form.set("intent", "songbook-add");
    form.set("songId", String(songId));
    form.set("songbookId", String(songbookId));
    form.set("songbookName", songbookName);
    fetcher.submit(form, { method: "post", action: "/" });
  }

  if (!user) {
    const returnTo = `${location.pathname}${location.search}`;
    return (
      <Button asChild size="sm" variant="outline" className={className}>
        <Link to={`/login?redirect=${encodeURIComponent(returnTo)}`}>
          <BookPlus />
          Log in to add
        </Link>
      </Button>
    );
  }

  if (songbooks.length === 0) {
    return (
      <Button asChild size="sm" variant="outline" className={className}>
        <Link to="/books">
          <BookPlus />
          Create a songbook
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

  const available = memberships
    ? songbooks.filter((book) => !memberships.includes(book.id))
    : [];

  return (
    <>
      <span className={`add-action ${className}`.trim()}>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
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

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-w-[430px] flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="songbook-modal-head pr-12">
            <DialogTitle>Add to songbook</DialogTitle>
            <DialogDescription className="sr-only">
              Choose a songbook to add this song to.
            </DialogDescription>
          </DialogHeader>

          <div className="songbook-modal-body">
            {membershipError ? (
              <div className="songbook-modal-note" role="alert">
                <p>{membershipError}</p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setReloadKey((value) => value + 1)}
                >
                  Try again
                </Button>
              </div>
            ) : memberships === null ? (
              <p className="songbook-modal-note" role="status">
                Checking songbooks…
              </p>
            ) : available.length === 0 ? (
              <p className="songbook-modal-note">
                This song is already in {songbooks.length === 1 ? "the" : "every"}{" "}
                songbook.
              </p>
            ) : (
              <ul className="songbook-modal-list">
                {available.map((book) => (
                  <li key={book.id}>
                    <button
                      type="button"
                      className="songbook-modal-item"
                      disabled={busy}
                      onClick={() => addTo(book.id, book.name)}
                    >
                      <span className="songbook-modal-name">{book.name}</span>
                      <span className="songbook-modal-meta">
                        {book.song_count} {book.song_count === 1 ? "song" : "songs"}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <DialogFooter className="songbook-modal-foot">
            <Link to="/books" onClick={() => setOpen(false)}>
              Manage songbooks
            </Link>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
