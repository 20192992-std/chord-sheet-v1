import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { isChord, isMarker, transposeKey } from "@/features/songs/lib/chords";
import { chartLines, type RawLine } from "@/features/songs/lib/preserve";
import { planViewColumns } from "@/features/pdf/lib/viewLayout";

const TWO_COLUMN_MIN_WIDTH = 700;

interface SongSheetProps {
  title: string;
  artist: string;
  originalKey: string;
  content: string;
  transpose: number;
  preferFlats: boolean;
  fontSize: number;
  columns?: 1 | 2;
}

function ChordTokens({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\s+)/).map((part, index) =>
        part && !/^\s+$/.test(part) && isChord(part) ? (
          <span className="raw-chord" key={index}>
            {part}
          </span>
        ) : (
          <span key={index}>{part}</span>
        ),
      )}
    </>
  );
}

const INLINE_BRACKET = /(\[[^[\]]*\])/;

function isChordBracket(inner: string): boolean {
  const parts = inner.trim().split(/\s+/).filter(Boolean);
  return (
    parts.length > 0 &&
    parts.every((part) => isChord(part) || isMarker(part)) &&
    parts.some((part) => isChord(part))
  );
}

function LyricTokens({ text }: { text: string }) {
  return (
    <>
      {text.split(INLINE_BRACKET).map((part, index) => {
        const inner = /^\[([^[\]]*)\]$/.exec(part)?.[1];
        if (inner !== undefined && isChordBracket(inner)) {
          return (
            <span className="raw-inline-chord" key={index}>
              <span className="raw-bracket">[</span>
              {inner}
              <span className="raw-bracket">]</span>
            </span>
          );
        }
        return <span key={index}>{part}</span>;
      })}
    </>
  );
}

function RawLineView({ line }: { line: RawLine }) {
  if (line.kind === "empty") {
    return <div className="raw-line raw-gap" aria-hidden="true" />;
  }
  if (line.kind === "label") {
    return <div className="raw-line raw-label">{line.text}</div>;
  }
  return (
    <div className={`raw-line${line.kind === "chord" ? " raw-chord-line" : ""}`}>
      {line.kind === "chord" ? <ChordTokens text={line.text} /> : <LyricTokens text={line.text} />}
    </div>
  );
}

export function SongSheet({
  title,
  artist,
  originalKey,
  content,
  transpose,
  preferFlats,
  fontSize,
  columns = 1,
}: SongSheetProps) {
  const lines = useMemo(
    () => chartLines(content, transpose, preferFlats),
    [content, transpose, preferFlats],
  );
  const bodyRef = useRef<HTMLDivElement>(null);
  const [bodyWidth, setBodyWidth] = useState(0);
  const isEmpty = content.trim() === "";

  useLayoutEffect(() => {
    const node = bodyRef.current;
    if (!node) return;

    const update = () => setBodyWidth(node.clientWidth);
    update();
    if (typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [isEmpty]);

  const twoColumn = columns === 2 && bodyWidth >= TWO_COLUMN_MIN_WIDTH;
  const view = useMemo(
    () => (twoColumn ? planViewColumns(lines, bodyWidth, fontSize) : null),
    [twoColumn, lines, bodyWidth, fontSize],
  );
  const showColumns = Boolean(view && view.left.length > 0 && view.right.length > 0);
  const trimmedTitle = title.trim();
  const trimmedArtist = artist.trim();
  const trimmedKey = originalKey.trim();
  const playedKey = trimmedKey ? transposeKey(trimmedKey, transpose, preferFlats) : null;

  let keyLabel = "";
  if (playedKey) {
    keyLabel =
      transpose !== 0 ? `Key ${playedKey} (original ${trimmedKey})` : `Key ${playedKey}`;
  } else if (trimmedKey) {
    keyLabel = `Key ${trimmedKey}`;
  }

  return (
    <article className="sheet" aria-label="Chord sheet">
      <header className="sheet-header">
        <h2 className="sheet-title">{trimmedTitle || "Untitled song"}</h2>
        {(trimmedArtist || keyLabel) && (
          <p className="sheet-meta">
            {trimmedArtist && <span className="sheet-artist">{trimmedArtist}</span>}
            {trimmedArtist && keyLabel && <span className="sheet-dot" aria-hidden="true">·</span>}
            {keyLabel && <span className="sheet-key">{keyLabel}</span>}
          </p>
        )}
      </header>

      {isEmpty ? (
        <p className="sheet-placeholder">No chart text yet.</p>
      ) : (
        <div className="sheet-body" ref={bodyRef}>
          {view && showColumns ? (
            <div className="raw-columns" style={{ fontSize: `${fontSize}px` }}>
              {[view.left, view.right].map((column, columnIndex) => (
                <div className="raw-col" key={columnIndex}>
                  {column.map((line, index) => (
                    <RawLineView key={index} line={line} />
                  ))}
                </div>
              ))}
            </div>
          ) : (
            <div className="sheet-raw" style={{ fontSize: `${fontSize}px` }}>
              {lines.map((line, index) => (
                <RawLineView key={index} line={line} />
              ))}
            </div>
          )}
        </div>
      )}
    </article>
  );
}
