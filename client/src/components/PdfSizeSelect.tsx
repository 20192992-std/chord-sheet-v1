/** Preset PDF body sizes, in points, offered in the editors and songbooks. */
export const PDF_FONT_SIZES = [8, 8.5, 9, 9.5, 10, 10.5, 11, 11.5, 12, 12.5, 13, 13.5, 14];

interface PdfSizeSelectProps {
  value: number;
  onChange: (value: number) => void;
  id?: string;
}

export function PdfSizeSelect({ value, onChange, id }: PdfSizeSelectProps) {
  return (
    <select
      id={id}
      className="size-select"
      value={value}
      onChange={(event) => onChange(Number(event.target.value))}
    >
      {PDF_FONT_SIZES.map((size) => (
        <option key={size} value={size}>
          {size} pt
        </option>
      ))}
    </select>
  );
}
