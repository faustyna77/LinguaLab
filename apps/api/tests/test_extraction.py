import io
import zipfile
import pytest
from docx import Document
from pptx import Presentation
from pypdf import PdfWriter
from lingualab.extraction import extract


def test_txt_chunking():
    text = ("English learning is useful for all students. "*150).encode()
    chunks = extract("notes.txt",text)
    assert len(chunks) > 1 and all(len(c) <= 1200 for c in chunks)
    assert " ".join(chunks) == text.decode().strip()


def test_docx_and_pptx():
    stream = io.BytesIO()
    doc = Document()
    doc.add_paragraph("This is an English learning document.")
    doc.save(stream)
    assert "English" in extract("notes.docx",stream.getvalue())[0]
    stream = io.BytesIO()
    presentation = Presentation()
    slide = presentation.slides.add_slide(presentation.slide_layouts[1])
    slide.shapes.title.text = "English materials are useful for daily practice."
    presentation.save(stream)
    assert "English" in extract("notes.pptx",stream.getvalue())[0]


def test_pdf_without_text():
    buffer = io.BytesIO()
    pdf = PdfWriter()
    pdf.add_blank_page(width=200,height=200)
    pdf.write(buffer)
    with pytest.raises(ValueError,match="tekstu"):
        extract("scan.pdf",buffer.getvalue())


def test_archive_type_mismatch():
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer,"w") as archive:
        archive.writestr("ppt/presentation.xml", "not a docx")
    with pytest.raises(ValueError,match="rozszerzeniu"):
        extract("fake.docx",buffer.getvalue())


def test_archive_bomb():
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer,"w",zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("word/document.xml", b"x"*(41*1024*1024))
    with pytest.raises(ValueError,match="rozpakowaniu"):
        extract("bomb.docx",buffer.getvalue())


@pytest.mark.parametrize("data", [b"\xff\xfe bad text", b"hello\x00world text content", b"x"])
def test_bad_text(data):
    with pytest.raises((ValueError,UnicodeError)):
        extract("bad.txt",data)


def test_text_pdf():
    from pypdf.generic import DictionaryObject, NameObject, DecodedStreamObject
    writer = PdfWriter()
    page = writer.add_blank_page(width=400, height=400)
    font = DictionaryObject({NameObject("/Type"):NameObject("/Font"),NameObject("/Subtype"):NameObject("/Type1"),NameObject("/BaseFont"):NameObject("/Helvetica")})
    page[NameObject("/Resources")] = DictionaryObject({NameObject("/Font"):DictionaryObject({NameObject("/F1"):font})})
    stream = DecodedStreamObject()
    stream.set_data(b"BT /F1 12 Tf 30 300 Td (Learning English makes technical discussions easier.) Tj ET")
    page[NameObject("/Contents")] = writer._add_object(stream)
    output = io.BytesIO()
    writer.write(output)
    assert "Learning English" in extract("notes.pdf", output.getvalue())[0]


def test_corrupt_archive_is_validation_error():
    with pytest.raises(ValueError,match="uszkodzony"):
        extract("broken.docx",b"corrupted zip")
