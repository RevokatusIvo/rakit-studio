import { AppError, requireValue } from "./errors";
export async function extractDocument(
  mime: string,
  binary: Buffer,
): Promise<string> {
  requireValue(binary.length <= 2_500_000, "Dokumen maksimal 2.5 MB.");
  let text: string;
  if (mime === "application/pdf") {
    requireValue(
      binary.subarray(0, 5).toString() === "%PDF-",
      "Isi file bukan PDF.",
    );
    const { PDFParse } = await import("pdf-parse");
    const parser = new PDFParse({ data: new Uint8Array(binary) });
    try {
      text = (await parser.getText()).text;
    } catch {
      throw new AppError(
        400,
        "PDF tidak bisa dibaca. Gunakan PDF teks tanpa password.",
      );
    } finally {
      await parser.destroy();
    }
  } else {
    requireValue(
      mime ===
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Tipe dokumen tidak didukung.",
    );
    requireValue(
      binary.subarray(0, 2).toString() === "PK",
      "Isi file bukan DOCX.",
    );
    // Check expanded size before handing the archive to the document parser.
    const { default: JSZip } = await import("jszip");
    const archive = await JSZip.loadAsync(binary);
    let expanded = 0;
    for (const item of Object.values(archive.files)) {
      expanded += Number(
        (item as unknown as { _data?: { uncompressedSize?: number } })._data
          ?.uncompressedSize || 0,
      );
      requireValue(
        expanded <= 20_000_000,
        "Isi DOCX terlalu besar setelah diekstrak.",
      );
    }
    const mammoth = await import("mammoth");
    try {
      text = (await mammoth.extractRawText({ buffer: binary })).value;
    } catch {
      throw new AppError(400, "DOCX tidak bisa dibaca.");
    }
  }
  requireValue(
    text.trim(),
    "Tidak ada teks yang bisa diekstrak. Untuk dokumen scan, unggah gambar atau salin teks OCR.",
  );
  requireValue(
    text.length <= 100000,
    "Dokumen berisi lebih dari 100.000 karakter. Unggah bagian yang relevan.",
  );
  return text;
}
