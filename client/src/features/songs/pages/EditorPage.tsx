import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
} from "react";
import {
  Form,
  Link,
  redirect,
  useActionData,
  useLoaderData,
  useLocation,
  useNavigate,
  useNavigation,
  useSubmit,
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
} from "react-router-dom";
import { ArrowLeft, Eye, Save, Trash2, Undo2, X } from "lucide-react";
import type { Song } from "@shared/types";
import { AddToSongbookButton } from "@/features/songbooks/components/AddToSongbookButton";
import { EditorControls } from "@/features/songs/components/EditorControls";
import { ImportFromUrl } from "@/features/import/components/ImportFromUrl";
import { PdfPreviewDialog } from "@/features/pdf/components/PdfPreviewDialog";
import { SongSheet } from "@/features/songs/components/SongSheet";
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
import { api } from "@/shared/lib/api";
import { buildSongPdf, hasRepeatedSections, pdfFileName } from "@/features/pdf/lib/pdf";
import { FONT_SIZE } from "@/features/pdf/lib/pdfLayout";
import { normalizePaste } from "@/features/songs/lib/preserve";
import { looksFragmentedText, reflowFragments } from "@/features/songs/lib/reflow";

interface EditorData {
  song: Song | null;
}

export async function editorLoader({ params }: LoaderFunctionArgs): Promise<EditorData> {
  if (!params.id) return { song: null };
  const song = await api<Song>(`/api/songs/${params.id}`);
  return { song };
}

export async function editorAction({ request, params }: ActionFunctionArgs) {
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "save");

  try {
    if (intent === "delete") {
      if (!params.id) return { error: "Save the song before deleting it." };
      await api(`/api/songs/${params.id}`, { method: "DELETE" });
      return redirect("/");
    }

    const original = form.get("original");
    const payload = {
      title: String(form.get("title") ?? ""),
      artist: String(form.get("artist") ?? ""),
      original_key: String(form.get("original_key") ?? ""),
      content: normalizePaste(String(form.get("content") ?? "")),
      original: original ? String(original) : null,
    };

    const saved = params.id
      ? await api<Song>(`/api/songs/${params.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        })
      : await api<Song>("/api/songs", {
          method: "POST",
          body: JSON.stringify(payload),
        });

    return redirect(`/song/${saved.id}?saved=1`);
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Could not save the song.",
    };
  }
}

export function EditorPage() {
  const { song } = useLoaderData() as EditorData;
  const actionData = useActionData() as { error?: string } | undefined;
  const navigation = useNavigation();
  const submit = useSubmit();
  const location = useLocation();
  const navigate = useNavigate();

  const [title, setTitle] = useState(song?.title ?? "");
  const [artist, setArtist] = useState(song?.artist ?? "");
  const [originalKey, setOriginalKey] = useState(song?.original_key ?? "");
  const [content, setContent] = useState(song?.content ?? "");
  const [original, setOriginal] = useState<string | null>(song?.original ?? null);
  const [undoContent, setUndoContent] = useState<string | null>(null);
  const [showRawPreview, setShowRawPreview] = useState(false);
  const [transpose, setTranspose] = useState(0);
  const [preferFlats, setPreferFlats] = useState(false);
  const [fontSize, setFontSize] = useState(16);
  const [pdfFontSize, setPdfFontSize] = useState(FONT_SIZE);
  const [columns, setColumns] = useState<1 | 2>(2);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pdfPreview, setPdfPreview] = useState<{
    doc: ReturnType<typeof buildSongPdf>["doc"];
    fileName: string;
  } | null>(null);
  const [collapsePdf, setCollapsePdf] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [showSaved, setShowSaved] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const pendingCaret = useRef<number | null>(null);

  const songId = song?.id ?? null;
  const fragmented = useMemo(() => looksFragmentedText(content), [content]);
  const tidied = useMemo(
    () => (fragmented ? reflowFragments(content) : ""),
    [content, fragmented],
  );
  const previewContent = fragmented && !showRawPreview && tidied ? tidied : content;

  useEffect(() => {
    setTitle(song?.title ?? "");
    setArtist(song?.artist ?? "");
    setOriginalKey(song?.original_key ?? "");
    setContent(song?.content ?? "");
    setOriginal(song?.original ?? null);
    setUndoContent(null);
    setShowRawPreview(false);
    // Only reset the form when the loaded song changes, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [songId]);

  useLayoutEffect(() => {
    if (pendingCaret.current === null || !textareaRef.current) return;
    const caret = pendingCaret.current;
    pendingCaret.current = null;
    textareaRef.current.focus();
    textareaRef.current.setSelectionRange(caret, caret);
  }, [content]);

  const savedParam = new URLSearchParams(location.search).get("saved") === "1";
  const importUrl = new URLSearchParams(location.search).get("import") ?? "";

  useEffect(() => {
    if (!savedParam) {
      setShowSaved(false);
      return;
    }
    setShowSaved(true);
    const timer = window.setTimeout(() => setShowSaved(false), 3000);
    return () => window.clearTimeout(timer);
  }, [savedParam, location.key]);

  const pendingIntent = navigation.formData?.get("intent");
  const isSaving = navigation.state !== "idle" && pendingIntent === "save";
  const isDeleting = navigation.state !== "idle" && pendingIntent === "delete";
  const repeatsInPdf = useMemo(() => hasRepeatedSections(previewContent), [previewContent]);

  function handleDelete() {
    if (!song) return;
    setConfirmDeleteOpen(true);
  }

  function confirmDeleteSong() {
    if (!song) return;
    setConfirmDeleteOpen(false);
    const form = new FormData();
    form.set("intent", "delete");
    submit(form, { method: "post" });
  }

  /**
   * The browser inserts the clipboard text unchanged; we only snapshot the
   * exact result so songs.original can undo a later rebuild.
   */
  function handlePaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const pasted = event.clipboardData.getData("text/plain");
    if (!pasted) return;

    const target = event.currentTarget;
    const start = target.selectionStart ?? content.length;
    const end = target.selectionEnd ?? start;
    setOriginal(content.slice(0, start) + pasted + content.slice(end));
    setUndoContent(null);
    setShowRawPreview(false);
  }

  function handleRebuild() {
    const rebuilt = reflowFragments(content);
    if (!rebuilt.trim() || rebuilt === content) return;

    setOriginal((current) => current ?? content);
    setUndoContent(content);
    setContent(rebuilt);
    setShowRawPreview(false);
    setPdfError(null);
    pendingCaret.current = rebuilt.length;
  }

  function handleUndo() {
    if (undoContent === null) return;
    setContent(undoContent);
    setUndoContent(null);
    pendingCaret.current = undoContent.length;
  }

  function pdfInput(collapseRepeated = false) {
    return {
      title,
      artist,
      originalKey,
      content: previewContent,
      transpose,
      preferFlats,
      collapseRepeated,
      columns,
      fontSize: pdfFontSize,
    };
  }

  function handleExportPdf() {
    try {
      const { doc } = buildSongPdf(pdfInput(collapsePdf));
      setPdfPreview({ doc, fileName: pdfFileName(title, "song") });
      setPdfError(null);
    } catch (error) {
      console.error(error);
      setPdfError("PDF export failed. Please try again.");
    }
  }

  function handleCancel() {
    if (location.key !== "default") navigate(-1);
    else navigate(song ? `/song/${song.id}/view` : "/");
  }

  return (
    <div className="editor-page">
      <Form method="post" className="editor-form">
        <input type="hidden" name="intent" value="save" />
        <input type="hidden" name="original" value={original ?? ""} />

        <div className="editor-head no-print">
          <div>
            <Link to="/" className="back-link">
              <ArrowLeft aria-hidden="true" /> All songs
            </Link>
            <h1 className="page-title">{song ? "Edit song" : "New song"}</h1>
          </div>
          <div className="editor-actions">
            {showSaved && (
              <span className="status-pill" role="status">
                Saved
              </span>
            )}
            {song && <AddToSongbookButton songId={song.id} />}
            {song && (
              <Button
                type="button"
                variant="outline"
                className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={handleDelete}
                disabled={isDeleting || isSaving}
              >
                <Trash2 />
                {isDeleting ? "Deleting…" : "Delete"}
              </Button>
            )}
            <Button type="button" variant="outline" onClick={handleExportPdf}>
              <Eye />
              Preview PDF
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={handleCancel}
              disabled={isSaving || isDeleting}
            >
              <X />
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving || isDeleting}>
              <Save />
              {isSaving ? "Saving…" : song ? "Save changes" : "Save song"}
            </Button>
          </div>
        </div>

        <ImportFromUrl
          initialUrl={importUrl}
          hasTitle={title.trim().length > 0}
          onApply={(text, suggestedTitle, importOriginal) => {
            setOriginal(importOriginal);
            setUndoContent(null);
            setContent(text);
            if (suggestedTitle) setTitle(suggestedTitle);
            setPdfError(null);
            pendingCaret.current = text.length;
          }}
        />

        {actionData?.error && (
          <p className="form-error no-print" role="alert">
            {actionData.error}
          </p>
        )}
        {pdfError && (
          <p className="form-error no-print" role="alert">
            {pdfError}
          </p>
        )}

        <div className="song-meta no-print">
          <label className="field field-title">
            <span>Title</span>
            <Input
              name="title"
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Song title"
              maxLength={200}
              required
              autoComplete="off"
            />
          </label>
          <label className="field">
            <span>Artist</span>
            <Input
              name="artist"
              type="text"
              value={artist}
              onChange={(event) => setArtist(event.target.value)}
              placeholder="Original artist"
              maxLength={200}
              autoComplete="off"
            />
          </label>
          <label className="field field-key">
            <span>Original key</span>
            <Input
              name="original_key"
              type="text"
              value={originalKey}
              onChange={(event) => setOriginalKey(event.target.value)}
              placeholder="G"
              maxLength={24}
              autoComplete="off"
            />
          </label>
        </div>

        <div className="editor-toolbar no-print">
          <EditorControls
            transpose={transpose}
            onTranspose={setTranspose}
            preferFlats={preferFlats}
            onPreferFlats={setPreferFlats}
            fontSize={fontSize}
            onFontSize={setFontSize}
            pdfFontSize={pdfFontSize}
            onPdfFontSize={setPdfFontSize}
            columns={columns}
            onColumns={setColumns}
          />
          {repeatsInPdf && (
            <label className="check-row pdf-collapse">
              <input
                type="checkbox"
                checked={collapsePdf}
                onChange={(event) => setCollapsePdf(event.target.checked)}
              />
              <span>Collapse repeated sections in PDF</span>
            </label>
          )}
        </div>

        <div className="editor-split">
          <div className="editor-pane no-print">
            <div className="pane-head">
              <label className="pane-label" htmlFor="chart-input">
                Chord chart
              </label>
              <span className="pane-hint">
                Pasted text keeps its original spacing and line breaks.
              </span>
            </div>
            <textarea
              ref={textareaRef}
              id="chart-input"
              name="content"
              value={content}
              onChange={(event) => setContent(event.target.value)}
              onPaste={handlePaste}
              placeholder={
                "[Verse 1]\n[G]Paste your chart here [C]like this\n\nor align chords above the words:\nG       C\nLyrics go here"
              }
              spellCheck={false}
              wrap="off"
              rows={24}
            />
          </div>

          <div className="preview-pane">
            <div className="preview-head no-print">
              <span className="pane-label">Preview</span>
              {undoContent !== null && (
                <div className="preview-head-actions">
                  <Button type="button" size="sm" variant="outline" onClick={handleUndo}>
                    <Undo2 />
                    Undo tidy
                  </Button>
                </div>
              )}
            </div>
            {fragmented && (
              <div className="paste-notice no-print" role="status">
                <span>
                  {showRawPreview
                    ? "Showing the paste exactly as copied."
                    : "This paste is one token per line, so the preview and PDF are tidied. Your text is unchanged."}
                </span>
                <div className="paste-notice-actions">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setShowRawPreview((value) => !value)}
                  >
                    {showRawPreview ? "Show tidied" : "Show raw"}
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={handleRebuild}>
                    Use tidied text
                  </Button>
                </div>
              </div>
            )}
            <div className="sheet-stage">
              <SongSheet
                title={title}
                artist={artist}
                originalKey={originalKey}
                content={previewContent}
                transpose={transpose}
                preferFlats={preferFlats}
                fontSize={fontSize}
              />
            </div>
          </div>
        </div>
      </Form>

      {pdfPreview && (
        <PdfPreviewDialog
          doc={pdfPreview.doc}
          fileName={pdfPreview.fileName}
          onClose={() => setPdfPreview(null)}
        />
      )}

      <AlertDialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete “{title.trim() || "this song"}”?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the song from your library and any songbooks that
              include it. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className={buttonVariants({ variant: "destructive" })}
              onClick={confirmDeleteSong}
            >
              Delete song
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
