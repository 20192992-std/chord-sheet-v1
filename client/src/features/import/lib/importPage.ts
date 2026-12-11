import type { ImportPreview } from "@shared/types";
import { api } from "@/shared/lib/api";

export function importPageFromUrl(url: string): Promise<ImportPreview> {
  return api<ImportPreview>("/api/import", {
    method: "POST",
    body: JSON.stringify({ url }),
  });
}
