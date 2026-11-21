import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanText, detectKind } from "../src/lib/documents/validate";

const bytes = (s: string) => new TextEncoder().encode(s);
test("detectKind requires extension AND magic bytes to agree", () => {
  assert.equal(detectKind("cv.pdf", bytes("%PDF-1.7 ...")), "pdf");
  assert.equal(detectKind("cv.docx", new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1])), "docx");
  assert.equal(detectKind("cv.txt", bytes("Jane Doe\nAnalyst")), "txt");
  assert.equal(detectKind("cv.pdf", bytes("MZ\x90 not a pdf")), null);           // renamed executable
  assert.equal(detectKind("cv.txt", bytes("%PDF-1.4")), null);                   // pdf pretending to be txt
  assert.equal(detectKind("cv.exe", bytes("%PDF-1.4")), null);
  assert.equal(detectKind("cv.txt", new Uint8Array([65, 0, 66])), null);          // binary
});
test("cleanText strips control characters and caps length", () => {
  assert.equal(cleanText("a\u0000b\u0007   c\n\n\n\nd"), "a b c\n\nd");
  assert.equal(cleanText("x".repeat(100), 10).length, 10);
});
