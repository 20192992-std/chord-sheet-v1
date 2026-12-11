import type { Dispatch, SetStateAction } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { PdfSizeSelect } from "@/features/pdf/components/PdfSizeSelect";

interface EditorControlsProps {
  transpose: number;
  onTranspose: Dispatch<SetStateAction<number>>;
  preferFlats: boolean;
  onPreferFlats: (value: boolean) => void;
  fontSize: number;
  onFontSize: (value: number) => void;
  pdfFontSize: number;
  onPdfFontSize: (value: number) => void;
  columns: 1 | 2;
  onColumns: (value: 1 | 2) => void;
}

export function EditorControls({
  transpose,
  onTranspose,
  preferFlats,
  onPreferFlats,
  fontSize,
  onFontSize,
  pdfFontSize,
  onPdfFontSize,
  columns,
  onColumns,
}: EditorControlsProps) {
  const transposeLabel = transpose === 0 ? "0" : transpose > 0 ? `+${transpose}` : String(transpose);

  return (
    <div className="editor-controls">
      <div className="control-group" role="group" aria-labelledby="transpose-label">
        <span className="control-label" id="transpose-label">
          Transpose
        </span>
        <div className="control-row">
          <div className="stepper">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="step-btn"
              onClick={() => onTranspose((value) => Math.max(-11, value - 1))}
              disabled={transpose <= -11}
              aria-label="Transpose down one semitone"
            >
              <Minus />
            </Button>
            <output className="step-value" aria-live="polite" aria-label="Semitones">
              {transposeLabel}
            </output>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="step-btn"
              onClick={() => onTranspose((value) => Math.min(11, value + 1))}
              disabled={transpose >= 11}
              aria-label="Transpose up one semitone"
            >
              <Plus />
            </Button>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onTranspose(0)}
            disabled={transpose === 0}
          >
            <RotateCcw />
            Reset
          </Button>
        </div>
      </div>

      <div className="control-group" role="group" aria-labelledby="accidental-label">
        <span className="control-label" id="accidental-label">
          Note spelling
        </span>
        <div className="segmented">
          <button
            type="button"
            className={`segment${!preferFlats ? " is-on" : ""}`}
            aria-pressed={!preferFlats}
            onClick={() => onPreferFlats(false)}
          >
            ♯ Sharps
          </button>
          <button
            type="button"
            className={`segment${preferFlats ? " is-on" : ""}`}
            aria-pressed={preferFlats}
            onClick={() => onPreferFlats(true)}
          >
            ♭ Flats
          </button>
        </div>
      </div>

      <div className="control-group" role="group" aria-labelledby="size-label">
        <label className="control-label" htmlFor="font-size" id="size-label">
          Text size <span className="control-value">{fontSize}px</span>
        </label>
        <input
          id="font-size"
          type="range"
          min={14}
          max={24}
          step={1}
          value={fontSize}
          onChange={(event) => onFontSize(Number(event.target.value))}
        />
      </div>

      <div className="control-group" role="group" aria-labelledby="pdf-size-label">
        <label className="control-label" htmlFor="pdf-font-size" id="pdf-size-label">
          PDF size
        </label>
        <PdfSizeSelect id="pdf-font-size" value={pdfFontSize} onChange={onPdfFontSize} />
      </div>

      <div className="control-group" role="group" aria-labelledby="columns-label">
        <span className="control-label" id="columns-label">
          PDF columns
        </span>
        <div className="segmented">
          <button
            type="button"
            className={`segment${columns === 1 ? " is-on" : ""}`}
            aria-pressed={columns === 1}
            onClick={() => onColumns(1)}
          >
            1 column
          </button>
          <button
            type="button"
            className={`segment${columns === 2 ? " is-on" : ""}`}
            aria-pressed={columns === 2}
            onClick={() => onColumns(2)}
          >
            2 columns
          </button>
        </div>
      </div>
    </div>
  );
}
