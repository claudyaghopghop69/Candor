import "server-only";
import { MAX_UPLOAD_BYTES } from "../config";
import { cleanText, detectKind } from "./validate";

export class UploadError extends Error {}

/** Extract plain text from an uploaded file entirely in memory. The file itself is never stored. */
export async function extractText(file: File): Promise<{ text: string; kind: string }> {
  if (file.size === 0) throw new UploadError("The file is empty.");
  if (file.size > MAX_UPLOAD_BYTES) throw new UploadError("Files must be 5 MB or smaller.");
  const buf = new Uint8Array(await file.arrayBuffer());
  const kind = detectKind(file.name, buf.slice(0, 1024));
  if (!kind) throw new UploadError("Please upload a PDF, DOCX or TXT file.");

  let raw = "";
  try {
    if (kind === "pdf") {
      const { extractText: pdfText, getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(buf);
      if (pdf.numPages > 15) throw new UploadError("That PDF has more than 15 pages — please upload just your resume.");
      raw = (await pdfText(pdf, { mergePages: true })).text;
    } else if (kind === "docx") {
      const mammoth = await import("mammoth");
      raw = (await mammoth.extractRawText({ buffer: Buffer.from(buf) })).value;
    } else {
      raw = new TextDecoder("utf-8", { fatal: false }).decode(buf);
    }
  } catch (e) {
    if (e instanceof UploadError) throw e;
    throw new UploadError("We couldn't read that file. If it's a scanned image, try exporting it as a text-based PDF or paste the text instead.");
  }
  const text = cleanText(raw);
  if (text.length < 200) throw new UploadError("We found very little text in that file. If it's a scanned image, please paste the text instead.");
  return { text, kind };
}
