import { useState } from "react";
import { Check, Download } from "lucide-react";
import type { ImportPreview } from "@shared/types";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { cleanChart } from "@/features/songs/lib/clean";
import { importPageFromUrl } from "@/features/import/lib/importPage";

const PREVIEW_LIMIT = 4000;

interface ImportFromUrlProps {
  initialUrl?: string;
  hasTitle: boolean;
  onApply: (text: string, title: string | null, original: string) => void;
}

export function ImportFromUrl({
  initialUrl = "",
  hasTitle,
  onApply,
}: ImportFromUrlProps) {
  const [url, setUrl] = useState(initialUrl);
  const [open, setOpen] = useState(Boolean(initialUrl));
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFetch() {
    const trimmed = url.trim();
    if (!trimmed) {
      setError("Paste a page URL first.");
      return;
    }

    setLoading(true);
    setError(null);
    setPreview(null);
    try {
      setPreview(await importPageFromUrl(trimmed));
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Could not import that page.",
      );
    } finally {
      setLoading(false);
    }
  }

  function handleApply() {
    if (!preview) return;
    const cleaned = cleanChart(preview.text);
    if (!cleaned.trim()) {
      setError("That page did not contain any usable chart text.");
      return;
    }
    onApply(cleaned, hasTitle ? null : preview.title, preview.text);
    setPreview(null);
    setError(null);
    setOpen(false);
  }

  return (
    <details
      className="import-panel no-print"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="import-summary">
        <span className="pane-label">Import from a page URL</span>
        <span className="pane-hint">Fetch, preview, then insert</span>
      </summary>

      <div className="import-body">
        <div className="import-form">
          <label className="sr-only" htmlFor="import-url">
            Page URL to import
          </label>
          <Input
            id="import-url"
            type="url"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void handleFetch();
              }
            }}
            placeholder="https://example.com/song-chords"
            maxLength={2048}
            autoComplete="off"
            spellCheck={false}
          />
          <Button type="button" onClick={() => void handleFetch()} disabled={loading}>
            <Download />
            {loading ? "Fetching…" : "Fetch page"}
          </Button>
        </div>

        <p className="pane-hint">
          Fetched by your local server. Only public pages work, and nothing is saved
          until you insert the text and save the song.
        </p>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        {preview && (
          <div className="import-preview-wrap">
            <div className="import-preview-head">
              <div>
                <p className="import-preview-title">
                  {preview.title ?? "Untitled page"}
                </p>
                <p className="pane-hint">
                  {preview.finalUrl}
                  {preview.truncated ? " · first 50 KB" : ""}
                </p>
              </div>
              <Button type="button" onClick={handleApply}>
                <Check />
                Use this text
              </Button>
            </div>

            <pre className="import-preview">
              {preview.text.slice(0, PREVIEW_LIMIT)}
            </pre>
            {preview.text.length > PREVIEW_LIMIT && (
              <p className="pane-hint">
                Preview shortened. Inserting uses all {Math.ceil(preview.text.length / 1024)}{" "}
                KB of the extracted text.
              </p>
            )}
            <p className="pane-hint">
              Check the preview before inserting; page menus and ads can come through
              as stray lines.
            </p>
          </div>
        )}
      </div>
    </details>
  );
}
