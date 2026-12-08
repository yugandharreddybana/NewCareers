"""Generate deterministic, entirely fictional CV upload fixtures in this directory."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile
import json

ROOT = Path(__file__).resolve().parent
TEXT = "SYNTHETIC AUDIT CV — Asha Rowan | Junior Data Analyst | Cork, Ireland | SQL, Python, Excel"


def pdf_bytes(text: str) -> bytes:
    escaped = text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
    stream = f"BT /F1 11 Tf 50 750 Td ({escaped}) Tj ET\n".encode("ascii")
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        b"<< /Length " + str(len(stream)).encode() + b" >>\nstream\n" + stream + b"endstream",
    ]
    data = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for number, body in enumerate(objects, 1):
        offsets.append(len(data))
        data.extend(f"{number} 0 obj\n".encode() + body + b"\nendobj\n")
    xref = len(data)
    data.extend(f"xref\n0 {len(objects)+1}\n0000000000 65535 f \n".encode())
    for offset in offsets[1:]:
        data.extend(f"{offset:010d} 00000 n \n".encode())
    data.extend(f"trailer\n<< /Size {len(objects)+1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode())
    return bytes(data)


def make_docx(path: Path) -> None:
    types = ('<?xml version="1.0" encoding="UTF-8"?>'
             '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
             '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
             '<Default Extension="xml" ContentType="application/xml"/>'
             '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
             '</Types>')
    rels = ('<?xml version="1.0" encoding="UTF-8"?>'
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'
            '</Relationships>')
    body = ('<?xml version="1.0" encoding="UTF-8"?>'
            '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
            '<w:body><w:p><w:r><w:t>SYNTHETIC AUDIT CV - Asha Rowan - Junior Data Analyst - Cork Ireland - SQL Python Excel</w:t></w:r></w:p></w:body></w:document>')
    with ZipFile(path, "w", ZIP_DEFLATED) as archive:
        archive.writestr("[Content_Types].xml", types)
        archive.writestr("_rels/.rels", rels)
        archive.writestr("word/document.xml", body)


def main() -> None:
    json.loads((ROOT / "synthetic-data.json").read_text(encoding="utf-8"))
    (ROOT / "valid-cv.txt").write_text(TEXT + "\n", encoding="utf-8")
    (ROOT / "valid-cv.md").write_text("# Asha Rowan\n\nJunior Data Analyst, Cork\n\nSkills: SQL, Python, Excel\n", encoding="utf-8")
    (ROOT / "valid-cv.pdf").write_bytes(pdf_bytes(TEXT.replace("—", "-")))
    make_docx(ROOT / "valid-cv.docx")
    (ROOT / "corrupt.pdf").write_bytes(b"%PDF-1.4\nSYNTHETIC CORRUPT FILE\n")
    (ROOT / "misleading.pdf").write_bytes(b"PK\x03\x04SYNTHETIC ZIP HEADER WITH PDF EXTENSION")
    (ROOT / "empty.pdf").write_bytes(b"")
    (ROOT / "oversized.pdf").write_bytes(b"%PDF" + b"A" * (5 * 1024 * 1024 + 1))
    print("Generated 8 synthetic CV fixtures; no database or network touched")


if __name__ == "__main__":
    main()
