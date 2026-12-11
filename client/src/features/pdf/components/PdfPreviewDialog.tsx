import { useEffect, useState } from "react";
import type { jsPDF } from "jspdf";
import { Download, ExternalLink } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";

interface PdfPreviewDialogProps {
  doc: jsPDF;
  fileName: string;
  onClose: () => void;
}

/** Shows a PDF in a modal before the user saves it. */
export function PdfPreviewDialog({ doc, fileName, onClose }: PdfPreviewDialogProps) {
  const [url, setUrl] = useState<string | null>(null);
  const pages = doc.getNumberOfPages();

  useEffect(() => {
    // jsPDF types this as URL, but the browser build returns the object URL string.
    const objectUrl = doc.output("bloburl") as unknown as string;
    if (!objectUrl) return;
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [doc]);

  function handleSave() {
    doc.save(fileName);
    onClose();
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="pdf-preview-modal flex max-w-[920px] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="songbook-modal-head pr-12">
          <DialogTitle>PDF preview</DialogTitle>
          <DialogDescription className="pdf-preview-meta">
            {fileName} · {pages} {pages === 1 ? "page" : "pages"}
          </DialogDescription>
        </DialogHeader>

        <div className="pdf-preview-body">
          {url ? (
            <iframe className="pdf-preview-frame" src={url} title={`Preview of ${fileName}`} />
          ) : (
            <p className="songbook-modal-note" role="status">
              Preparing preview…
            </p>
          )}
        </div>

        <DialogFooter className="songbook-modal-foot pdf-preview-foot sm:items-center">
          {url && (
            <a className="pdf-preview-open" href={url} target="_blank" rel="noreferrer">
              Open in new tab
              <ExternalLink aria-hidden="true" />
            </a>
          )}
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" onClick={handleSave}>
            <Download />
            Save PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
