import { useEffect, useMemo, useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Form,
  Link,
  useActionData,
  useFetcher,
  useLoaderData,
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
} from "react-router-dom";
import { ArrowLeft, BookOpen, FileDown, GripVertical, Minus, Plus, Trash2 } from "lucide-react";
import type { SongbookDetail, SongbookEntry } from "../../../shared/types";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { PdfSizeSelect } from "../components/PdfSizeSelect";
import { formatDate } from "../lib/format";
import { exportSongbookPdf, measureSongFit } from "../lib/pdf";
import { FONT_SIZE } from "../lib/pdfLayout";
import {
  fetchActiveSongbook,
  fetchSongbook,
  removeSongbookEntry,
  reorderSongbook,
  setActiveSongbook,
  updateSongbookEntry,
} from "../lib/songbooks";

interface BookData {
  book: SongbookDetail;
  activeId: number | null;
}

export async function bookLoader({ params }: LoaderFunctionArgs): Promise<BookData> {
  const id = Number(params.id);
  const [book, active] = await Promise.all([fetchSongbook(id), fetchActiveSongbook()]);
  return { book, activeId: active?.id ?? null };
}

export async function bookAction({ request, params }: ActionFunctionArgs) {
  const bookId = Number(params.id);
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "");

  try {
    if (intent === "reorder") {
      const parsed: unknown = JSON.parse(String(form.get("ids") ?? "[]"));
      if (!Array.isArray(parsed)) return { error: "Could not reorder this songbook." };
      await reorderSongbook(bookId, parsed.map((value) => Number(value)));
      return null;
    }

    if (intent === "update-entry") {
      const entryId = Number(form.get("entryId"));
      const patch: { transpose?: number; use_flats?: boolean } = {};
      if (form.has("transpose")) patch.transpose = Number(form.get("transpose"));
      if (form.has("use_flats")) patch.use_flats = form.get("use_flats") === "true";
      await updateSongbookEntry(bookId, entryId, patch);
      return null;
    }

    if (intent === "remove-entry") {
      await removeSongbookEntry(bookId, Number(form.get("entryId")));
      return null;
    }

    if (intent === "activate") {
      await setActiveSongbook(bookId);
      return null;
    }
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Songbook update failed.",
    };
  }

  return { error: "Unknown songbook action." };
}

function formatTranspose(value: number): string {
  if (value === 0) return "0";
  return value > 0 ? `+${value}` : `−${Math.abs(value)}`;
}

function viewHref(entry: SongbookEntry): string {
  const query = new URLSearchParams();
  if (entry.transpose !== 0) query.set("transpose", String(entry.transpose));
  if (entry.use_flats) query.set("flats", "1");
  const suffix = query.toString();
  return `/song/${entry.song.id}/view${suffix ? `?${suffix}` : ""}`;
}

interface EntryRowProps {
  entry: SongbookEntry;
  index: number;
  collapseRepeated: boolean;
  columns: 1 | 2;
  fontSize: number;
}

function EntryRow({
  entry,
  index,
  collapseRepeated,
  columns,
  fontSize,
}: EntryRowProps) {
  const fetcher = useFetcher<{ error?: string }>();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: entry.entryId });

  const busy = fetcher.state !== "idle";
  const pending = busy ? fetcher.formData : null;
  const transpose =
    pending && pending.has("transpose") ? Number(pending.get("transpose")) : entry.transpose;
  const useFlats =
    pending && pending.has("use_flats")
      ? pending.get("use_flats") === "true"
      : entry.use_flats;

  const title = entry.song.title.trim() || "Untitled song";

  const fit = useMemo(
    () =>
      measureSongFit({
        title: entry.song.title,
        artist: entry.song.artist ?? "",
        originalKey: entry.song.original_key ?? "",
        content: entry.song.content,
        transpose,
        preferFlats: useFlats,
        collapseRepeated,
        columns,
        fontSize,
      }),
    [entry.song, transpose, useFlats, collapseRepeated, columns, fontSize],
  );

  function update(patch: { transpose?: number; use_flats?: boolean }) {
    const form = new FormData();
    form.set("intent", "update-entry");
    form.set("entryId", String(entry.entryId));
    form.set("transpose", String(patch.transpose ?? entry.transpose));
    form.set("use_flats", String(patch.use_flats ?? entry.use_flats));
    fetcher.submit(form, { method: "post" });
  }

  function remove() {
    const form = new FormData();
    form.set("intent", "remove-entry");
    form.set("entryId", String(entry.entryId));
    fetcher.submit(form, { method: "post" });
  }

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={`book-song-row${isDragging ? " is-dragging" : ""}`}
    >
      <span className="book-song-index" aria-hidden="true">
        {index + 1}
      </span>
      <button
        type="button"
        className="drag-handle"
        aria-label={`Reorder ${title}`}
        title="Drag to reorder"
        {...attributes}
        {...listeners}
      >
        <GripVertical aria-hidden="true" />
      </button>

      <div className="book-song-main">
        <Link to={viewHref(entry)} className="book-song-title">
          {title}
        </Link>
        <p className="book-song-meta">
          {entry.song.artist || "No artist"}
          {entry.song.original_key ? ` · Key ${entry.song.original_key}` : ""}
          <span
            className="fit-chip"
            title={`${fit.pages} ${fit.pages === 1 ? "page" : "pages"} at ${fit.fontSize} pt${
              fit.wrapped ? ", some lines wrapped" : ""
            }`}
          >
            {fit.fontSize} pt
            {fit.pages > 1 ? ` · ${fit.pages} pages` : ""}
          </span>
        </p>
      </div>

      <div className="book-song-controls">
        <div className="transpose-pair" role="group" aria-label={`Transpose ${title}`}>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="step-btn"
            aria-label={`Transpose ${title} down a half step`}
            disabled={busy || transpose <= -11}
            onClick={() => update({ transpose: Math.max(-11, transpose - 1) })}
          >
            <Minus />
          </Button>
          <span className="transpose-value" aria-live="polite">
            {formatTranspose(transpose)}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="step-btn"
            aria-label={`Transpose ${title} up a half step`}
            disabled={busy || transpose >= 11}
            onClick={() => update({ transpose: Math.min(11, transpose + 1) })}
          >
            <Plus />
          </Button>
        </div>

        <button
          type="button"
          className={`chip-toggle${useFlats ? " is-on" : ""}`}
          aria-pressed={useFlats}
          onClick={() => update({ use_flats: !useFlats })}
          disabled={busy}
        >
          ♭ flats
        </button>

        <Button
          type="button"
          size="sm"
          variant="outline"
          className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
          onClick={remove}
          disabled={busy}
        >
          <Trash2 />
          Remove
        </Button>
      </div>

      {fetcher.data?.error && (
        <p className="row-error" role="alert">
          {fetcher.data.error}
        </p>
      )}
    </li>
  );
}

export function BookPage() {
  const { book, activeId } = useLoaderData() as BookData;
  const actionData = useActionData() as { error?: string } | undefined;
  const orderFetcher = useFetcher<{ error?: string }>();
  const [entries, setEntries] = useState<SongbookEntry[]>(book.songs);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [includeTitlePage, setIncludeTitlePage] = useState(false);
  const [includeTableOfContents, setIncludeTableOfContents] = useState(false);
  const [collapseRepeated, setCollapseRepeated] = useState(false);
  const [columns, setColumns] = useState<1 | 2>(2);
  const [pdfFontSize, setPdfFontSize] = useState(FONT_SIZE);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  useEffect(() => {
    if (orderFetcher.state === "idle") setEntries(book.songs);
  }, [book, orderFetcher.state]);

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = entries.findIndex((entry) => entry.entryId === active.id);
    const newIndex = entries.findIndex((entry) => entry.entryId === over.id);
    if (oldIndex < 0 || newIndex < 0) return;

    const next = arrayMove(entries, oldIndex, newIndex);
    setEntries(next);

    const form = new FormData();
    form.set("intent", "reorder");
    form.set("ids", JSON.stringify(next.map((entry) => entry.entryId)));
    orderFetcher.submit(form, { method: "post" });
  }

  const hasSongs = entries.length > 0;

  function handleExport() {
    if (!hasSongs) return;
    try {
      exportSongbookPdf({
        name: book.name,
        songs: entries.map((entry) => ({
          title: entry.song.title,
          artist: entry.song.artist ?? "",
          originalKey: entry.song.original_key ?? "",
          content: entry.song.content,
          transpose: entry.transpose,
          preferFlats: entry.use_flats,
        })),
        includeTitlePage,
        includeTableOfContents,
        collapseRepeated,
        columns,
        fontSize: pdfFontSize,
      });
      setPdfError(null);
    } catch (error) {
      console.error(error);
      setPdfError("PDF export failed. Please try again.");
    }
  }

  const isActive = activeId === book.id;

  return (
    <div className="book-page">
      <div className="page-head">
        <div className="page-intro">
          <Link to="/books" className="back-link">
            <ArrowLeft aria-hidden="true" /> All songbooks
          </Link>
          <p className="eyebrow">Songbook</p>
          <h1 className="page-title">{book.name}</h1>
          <p className="page-sub">
            {entries.length} {entries.length === 1 ? "song" : "songs"}
            <span aria-hidden="true"> · </span>
            Edited {formatDate(book.updated_at) || "recently"}
          </p>
        </div>

        <div className="book-detail-actions">
          {isActive ? (
            <Badge variant="accent">Active songbook</Badge>
          ) : (
            <Form method="post">
              <input type="hidden" name="intent" value="activate" />
              <Button type="submit" variant="outline">
                Set as active
              </Button>
            </Form>
          )}
        </div>
      </div>

      {actionData?.error && (
        <p className="form-error" role="alert">
          {actionData.error}
        </p>
      )}
      {orderFetcher.data?.error && (
        <p className="form-error" role="alert">
          {orderFetcher.data.error}
        </p>
      )}

      {hasSongs ? (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext
            items={entries.map((entry) => entry.entryId)}
            strategy={verticalListSortingStrategy}
          >
            <ul className="book-song-list" aria-label={`Songs in ${book.name}`}>
              {entries.map((entry, index) => (
                <EntryRow
                  key={entry.entryId}
                  entry={entry}
                  index={index}
                  collapseRepeated={collapseRepeated}
                  columns={columns}
                  fontSize={pdfFontSize}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      ) : (
        <div className="empty-state">
          <h2>This songbook is empty</h2>
          <p>
            Open a song from your library and use “Add to songbook” while this book is active,
            or set another book as active first.
          </p>
          <div className="empty-actions">
            <Button asChild>
              <Link to="/">
                <BookOpen />
                Browse songs
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/books">All songbooks</Link>
            </Button>
          </div>
        </div>
      )}

      {hasSongs && (
        <p className="pane-hint book-order-hint" role="status">
          {orderFetcher.state !== "idle"
            ? "Saving order…"
            : "Drag a row, or focus its handle and press Space then the arrow keys, to reorder."}
        </p>
      )}

      <section className="export-panel" aria-labelledby="export-heading">
        <div className="export-head">
          <div>
            <h2 id="export-heading">Export PDF</h2>
            <p className="pane-hint">
              Every song starts on a new page at {pdfFontSize} pt, in this order, using its
              saved transpose and flats. A song that needs more room continues on the next
              page.
            </p>
          </div>
          <Button type="button" onClick={handleExport} disabled={!hasSongs}>
            <FileDown />
            Export PDF
          </Button>
        </div>

        {!hasSongs && (
          <p className="export-hint" role="status">
            Add at least one song before exporting.
          </p>
        )}
        {pdfError && (
          <p className="form-error" role="alert">
            {pdfError}
          </p>
        )}

        <div className="export-options">
          <label className="check-row">
            <input
              type="checkbox"
              checked={includeTitlePage}
              onChange={(event) => setIncludeTitlePage(event.target.checked)}
            />
            <span>Title page</span>
          </label>
          <label className="check-row">
            <input
              type="checkbox"
              checked={includeTableOfContents}
              onChange={(event) => setIncludeTableOfContents(event.target.checked)}
            />
            <span>Contents with page numbers</span>
          </label>
          <label className="check-row">
            <input
              type="checkbox"
              checked={collapseRepeated}
              onChange={(event) => setCollapseRepeated(event.target.checked)}
            />
            <span>Collapse repeated sections</span>
          </label>
          <div className="export-layout">
            <span className="control-label">Layout</span>
            <div className="segmented" role="group" aria-label="PDF layout">
              <button
                type="button"
                className={`segment${columns === 2 ? " is-on" : ""}`}
                aria-pressed={columns === 2}
                onClick={() => setColumns(2)}
              >
                2 columns
              </button>
              <button
                type="button"
                className={`segment${columns === 1 ? " is-on" : ""}`}
                aria-pressed={columns === 1}
                onClick={() => setColumns(1)}
              >
                1 column wide
              </button>
            </div>
          </div>
          <div className="export-layout">
            <span className="control-label">Text size</span>
            <PdfSizeSelect
              id="book-pdf-size"
              value={pdfFontSize}
              onChange={setPdfFontSize}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
