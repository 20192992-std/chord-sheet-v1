import { useState } from "react";
import {
  Form,
  Link,
  redirect,
  useActionData,
  useLoaderData,
  useSubmit,
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
} from "react-router-dom";
import { Copy, Plus, Trash2 } from "lucide-react";
import type { SongbookSummary } from "@shared/types";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { formatDate } from "@/shared/lib/format";
import {
  createSongbook,
  deleteSongbook,
  duplicateSongbook,
  fetchSongbooks,
  renameSongbook,
} from "@/features/songbooks/lib/songbooks";
import { useRouteLoaderData } from "react-router-dom";
import { requireSongbookUser, type RootData } from "@/app/rootSongbook";

interface BooksData {
  songbooks: SongbookSummary[];
}

export async function booksLoader({ request }: LoaderFunctionArgs): Promise<BooksData> {
  await requireSongbookUser(request);
  return { songbooks: await fetchSongbooks() };
}

export async function booksAction({ request }: ActionFunctionArgs) {
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "");
  const id = Number(form.get("id"));

  try {
    if (intent === "create") {
      const book = await createSongbook(String(form.get("name") ?? ""));
      return redirect(`/books/${book.id}`);
    }
    if (intent === "rename") {
      await renameSongbook(id, String(form.get("name") ?? ""));
      return null;
    }
    if (intent === "duplicate") {
      await duplicateSongbook(id);
      return null;
    }
    if (intent === "delete") {
      await deleteSongbook(id);
      return null;
    }
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Songbook action failed.",
    };
  }

  return { error: "Unknown songbook action." };
}

export function BooksPage() {
  const { songbooks } = useLoaderData() as BooksData;
  const actionData = useActionData() as { error?: string } | undefined;
  const root = useRouteLoaderData<RootData>("root");
  const user = root?.user ?? null;
  const submit = useSubmit();
  const [bookToDelete, setBookToDelete] = useState<SongbookSummary | null>(null);

  function confirmDeleteBook() {
    if (!bookToDelete) return;
    const form = new FormData();
    form.set("intent", "delete");
    form.set("id", String(bookToDelete.id));
    submit(form, { method: "post" });
    setBookToDelete(null);
  }

  return (
    <div className="books-page">
      <div className="page-head">
        <div className="page-intro">
          <p className="eyebrow">Songbooks</p>
          <h1 className="page-title">Sets for the gig</h1>
          <p className="page-sub">
            Group songs into a book, set the playing key for each one, and export the
            whole set as one PDF.
          </p>
        </div>

        {user && <Form method="post" className="search-bar books-new">
          <input type="hidden" name="intent" value="create" />
          <label className="sr-only" htmlFor="new-book-name">
            New songbook name
          </label>
          <Input
            id="new-book-name"
            name="name"
            type="text"
            placeholder="New songbook name"
            maxLength={200}
            required
            autoComplete="off"
          />
          <Button type="submit">
            <Plus />
            Create
          </Button>
        </Form>}
      </div>

      {actionData?.error && (
        <p className="form-error" role="alert">
          {actionData.error}
        </p>
      )}

      {songbooks.length === 0 ? (
        <div className="empty-state">
          <h2>No songbooks yet</h2>
          <p>Create one above, then add songs from your library or from a song page.</p>
        </div>
      ) : (
        <ul className="book-grid">
          {songbooks.map((book) => (
            <li key={book.id} className="book-card">
              <div className="book-card-head">
                <Link to={`/books/${book.id}`} className="book-name">
                  {book.name}
                </Link>
              </div>
              <p className="book-meta">
                {book.song_count} {book.song_count === 1 ? "song" : "songs"}
                <span aria-hidden="true"> · </span>
                Edited {formatDate(book.updated_at) || "recently"}
                {book.owner_name && (
                  <>
                    <span aria-hidden="true"> · </span>
                    Added by {book.owner_name}
                  </>
                )}
              </p>

              {user && book.owner_id === user.id && <div className="book-actions">
                <Form method="post">
                  <input type="hidden" name="intent" value="duplicate" />
                  <input type="hidden" name="id" value={book.id} />
                  <Button type="submit" size="sm" variant="outline">
                    <Copy />
                    Duplicate
                  </Button>
                </Form>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => setBookToDelete(book)}
                >
                  <Trash2 />
                  Delete
                </Button>
              </div>}

              {user && book.owner_id === user.id && <details className="book-rename">
                <summary>Rename</summary>
                <Form method="post" className="rename-form">
                  <input type="hidden" name="intent" value="rename" />
                  <input type="hidden" name="id" value={book.id} />
                  <label className="sr-only" htmlFor={`rename-${book.id}`}>
                    Rename {book.name}
                  </label>
                  <Input
                    id={`rename-${book.id}`}
                    name="name"
                    type="text"
                    defaultValue={book.name}
                    maxLength={200}
                    required
                    autoComplete="off"
                  />
                  <Button size="sm" type="submit">
                    Save name
                  </Button>
                </Form>
              </details>}
            </li>
          ))}
        </ul>
      )}
      <AlertDialog
        open={bookToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setBookToDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{bookToDelete?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This songbook and its setlist order will be permanently deleted. Songs in your
              library will not be removed. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className={buttonVariants({ variant: "destructive" })}
              onClick={confirmDeleteBook}
            >
              Delete songbook
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
