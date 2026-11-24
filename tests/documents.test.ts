import test from "node:test";
import assert from "node:assert/strict";
import JSZip from "jszip";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { extractDocument } from "../server/references";
test("PDF upload extracts actual text and rejects invalid file signatures", async () => {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  pdf
    .addPage()
    .drawText("Client needs a booking website with admin access.", {
      x: 40,
      y: 700,
      font,
      size: 14,
    });
  const text = await extractDocument(
    "application/pdf",
    Buffer.from(await pdf.save()),
  );
  assert.match(text, /booking website/);
  await assert.rejects(
    extractDocument("application/pdf", Buffer.from("not-pdf")),
  );
});
test("DOCX upload extracts text without importing document markup into the UI", async () => {
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  );
  zip.file(
    "_rels/.rels",
    '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  );
  zip.file(
    "word/document.xml",
    '<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Client brief for a studio portfolio.</w:t></w:r></w:p></w:body></w:document>',
  );
  const text = await extractDocument(
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    await zip.generateAsync({ type: "nodebuffer" }),
  );
  assert.match(text, /studio portfolio/);
  assert.ok(!text.includes("<w:"));
});
