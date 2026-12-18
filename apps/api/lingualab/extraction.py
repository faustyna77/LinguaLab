import io
import re
import zipfile
from pathlib import PurePath
from pypdf import PdfReader
from docx import Document
from pptx import Presentation

ALLOWED = {".pdf", ".docx", ".pptx", ".txt"}
MAX_CHARS = 200_000


def suffix(filename: str) -> str:
    ext = PurePath(filename).suffix.lower()
    if ext not in ALLOWED or len(filename) > 255 or any(c in filename for c in ("/", "\\", "\x00")):
        raise ValueError("Dozwolone są pliki PDF, DOCX, PPTX i TXT z poprawną nazwą.")
    return ext


def _extract(filename: str, content: bytes) -> list[str]:
    ext = suffix(filename)
    if ext in (".docx", ".pptx"):
        with zipfile.ZipFile(io.BytesIO(content)) as archive:
            infos = archive.infolist()
            if len(infos) > 2000 or sum(i.file_size for i in infos) > 40 * 1024 * 1024:
                raise ValueError("Archiwum dokumentu jest zbyt duże po rozpakowaniu.")
            expected = "word/document.xml" if ext == ".docx" else "ppt/presentation.xml"
            if expected not in archive.namelist():
                raise ValueError("Format pliku nie odpowiada rozszerzeniu.")
    stream = io.BytesIO(content)
    if ext == ".txt":
        text = content.decode("utf-8-sig", errors="strict")
        if "\x00" in text:
            raise ValueError("Plik nie jest tekstem UTF-8.")
    elif ext == ".pdf":
        if not content.startswith(b"%PDF-"):
            raise ValueError("Nieprawidłowy plik PDF.")
        pdf = PdfReader(stream)
        if pdf.is_encrypted or len(pdf.pages) > 200:
            raise ValueError("PDF jest zaszyfrowany lub przekracza 200 stron.")
        pages, total = [], 0
        for page in pdf.pages:
            part = page.extract_text() or ""
            total += len(part)
            if total > MAX_CHARS:
                raise ValueError("Dokument przekracza limit 200 000 znaków.")
            pages.append(part)
        text = "\n".join(pages)
    elif ext == ".docx":
        doc = Document(stream)
        text = "\n".join([p.text for p in doc.paragraphs] +
                         [" ".join(c.text for c in row.cells) for table in doc.tables for row in table.rows])
    else:
        slides = Presentation(stream).slides
        if len(slides) > 200:
            raise ValueError("Prezentacja przekracza 200 slajdów.")
        text = "\n".join(shape.text for slide in slides for shape in slide.shapes if shape.has_text_frame)
    if len(text) > MAX_CHARS:
        raise ValueError("Dokument przekracza limit 200 000 znaków.")
    text = re.sub(r"\s+", " ", text).strip()
    if len(text.split()) < 4:
        raise ValueError("Brak wystarczającego tekstu. Skan PDF wymaga pliku z warstwą tekstową.")
    sentences = re.split(r"(?<=[.!?])\s+", text)
    chunks, current = [], ""
    for sentence in sentences:
        for start in range(0, len(sentence), 1200):
            piece = sentence[start:start+1200]
            if current and len(current)+len(piece) > 1200:
                chunks.append(current.strip())
                current = ""
            current += piece + " "
    if current.strip():
        chunks.append(current.strip())
    return chunks


def extract(filename: str, content: bytes) -> list[str]:
    from pypdf.errors import PyPdfError
    from lxml.etree import XMLSyntaxError
    from docx.opc.exceptions import PackageNotFoundError
    try:
        return _extract(filename, content)
    except (zipfile.BadZipFile, PyPdfError, XMLSyntaxError, PackageNotFoundError, KeyError) as exc:
        raise ValueError("Nieprawidłowy lub uszkodzony dokument.") from exc
