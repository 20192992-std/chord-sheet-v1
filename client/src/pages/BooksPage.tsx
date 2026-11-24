import {
  Form,
  Link,
  redirect,
  useActionData,
  useLoaderData,
  type ActionFunctionArgs,
} from "react-router-dom";
import { Check, Copy, Plus, Trash2 } from "lucide-react";
import type { SongbookSummary } from "../../../shared/types";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { formatDate } from "../lib/format";
import {
  createSongbook,
  deleteSongbook,
  duplicateSongbook,
  fetchActiveSongbook,
  fetchSongbooks,
  renameSongbook,
  setActiveSongbook,
} from "../lib/songbooks";

interface BooksData {
  songbooks: SongbookSummary[];
  activeId: number | null;
}

export async function booksLoader(): Promise<BooksData> {
  const [songbooks, active] = await Promise.all([
    fetchSongbooks(),
    fetchActiveSongbook(),
  ]);
  return { songbooks, activeId: active?.id ?? null };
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
    if (intent === "activate") {
      await setActiveSongbook(id);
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
  const { songbooks, activeId } = useLoaderData() as BooksData;
  const actionData = useActionData() as { error?: string } | undefined;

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

        <Form method="post" className="search-bar books-new">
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
        </Form>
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
          {songbooks.map((book) => {
            const isActive = book.id === activeId;
            return (
              <li key={book.id} className={`book-card${isActive ? " is-active" : ""}`}>
                <div className="book-card-head">
                  <Link to={`/books/${book.id}`} className="book-name">
                    {book.name}
                  </Link>
                  {isActive && <Badge variant="accent">Active</Badge>}
                </div>
                <p className="book-meta">
                  {book.song_count} {book.song_count === 1 ? "song" : "songs"}
                  <span aria-hidden="true"> · </span>
                  Edited {formatDate(book.updated_at) || "recently"}
                </p>

                <div className="book-actions">
                  <Form method="post">
                    <input type="hidden" name="intent" value="activate" />
                    <input type="hidden" name="id" value={book.id} />
                    <Button
                      type="submit"
                      size="sm"
                      variant={isActive ? "secondary" : "outline"}
                      disabled={isActive}
                    >
                      <Check />
                      {isActive ? "Active" : "Set as active"}
                    </Button>
                  </Form>
                  <Form method="post">
                    <input type="hidden" name="intent" value="duplicate" />
                    <input type="hidden" name="id" value={book.id} />
                    <Button type="submit" size="sm" variant="outline">
                      <Copy />
                      Duplicate
                    </Button>
                  </Form>
                  <Form
                    method="post"
                    onSubmit={(event) => {
                      if (!window.confirm(`Delete "${book.name}"? This cannot be undone.`)) {
                        event.preventDefault();
                      }
                    }}
                  >
                    <input type="hidden" name="intent" value="delete" />
                    <input type="hidden" name="id" value={book.id} />
                    <Button
                      type="submit"
                      size="sm"
                      variant="outline"
                      className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 />
                      Delete
                    </Button>
                  </Form>
                </div>

                <details className="book-rename">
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
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
