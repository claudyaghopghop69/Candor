/** Pure, testable upload checks: extension + magic bytes + size. */
export type DocKind = "pdf" | "docx" | "txt";

export function detectKind(fileName: string, head: Uint8Array): DocKind | null {
  const ext = fileName.toLowerCase().split(".").pop();
  const isPdf = head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46; // %PDF
  const isZip = head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04; // PK.. (docx)
  if (ext === "pdf" && isPdf) return "pdf";
  if (ext === "docx" && isZip) return "docx";
  if (ext === "txt" && !isPdf && !isZip && !head.slice(0, 512).includes(0)) return "txt";
  return null;
}

/** Normalise extracted text: drop control chars, collapse whitespace, cap length. */
export function cleanText(raw: string, max = 60000): string {
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);
}
