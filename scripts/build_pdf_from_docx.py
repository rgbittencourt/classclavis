from pathlib import Path
from xml.sax.saxutils import escape
from docx import Document
from docx.table import Table as DocxTable
from docx.text.paragraph import Paragraph
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    BaseDocTemplate, PageTemplate, Frame, Paragraph as RLParagraph, Spacer,
    Table, TableStyle, PageBreak, KeepTogether, Image
)

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "documentos" / "Licenca-Ecossistema-Class-v1.0.docx"
OUTPUT = ROOT / "documentos" / "Licenca-Ecossistema-Class-v1.0.pdf"
ASSETS = ROOT / "docs" / "assets"
NAVY = colors.HexColor("#14233F")
GOLD = colors.HexColor("#D7AF55")
CORAL = colors.HexColor("#D45A43")
GREEN = colors.HexColor("#17805C")
LIGHT = colors.HexColor("#F4F2ED")
GRAY = colors.HexColor("#5B6575")

pdfmetrics.registerFont(TTFont("Arial", "C:/Windows/Fonts/arial.ttf"))
pdfmetrics.registerFont(TTFont("Arial-Bold", "C:/Windows/Fonts/arialbd.ttf"))
pdfmetrics.registerFont(TTFont("Georgia", "C:/Windows/Fonts/georgia.ttf"))
pdfmetrics.registerFont(TTFont("Georgia-Bold", "C:/Windows/Fonts/georgiab.ttf"))


def iter_blocks(parent):
    for child in parent.element.body.iterchildren():
        if child.tag.endswith("}p"):
            yield Paragraph(child, parent)
        elif child.tag.endswith("}tbl"):
            yield DocxTable(child, parent)


def clean(text):
    return (text.replace("–", "-").replace("—", "-").replace("‑", "-")
                .replace("✓", "Permitido:").replace("✕", "Proibido:"))


def fmt_inline(paragraph):
    if paragraph._p.xpath(".//w:hyperlink"):
        linked_text = "".join((node.text or "") for node in paragraph._p.xpath(".//w:t"))
        return escape(clean(linked_text)).replace("\n", "<br/>")
    parts = []
    for run in paragraph.runs:
        text = escape(clean(run.text)).replace("\n", "<br/>")
        if not text:
            continue
        if run.bold:
            text = f"<b>{text}</b>"
        if run.italic:
            text = f"<i>{text}</i>"
        parts.append(text)
    return "".join(parts) or escape(clean(paragraph.text)).replace("\n", "<br/>")


styles = getSampleStyleSheet()
body = ParagraphStyle("Body", fontName="Arial", fontSize=9.4, leading=12.2, textColor=NAVY, spaceAfter=6)
h1 = ParagraphStyle("H1", fontName="Georgia-Bold", fontSize=15, leading=18, textColor=NAVY, spaceBefore=10, spaceAfter=6, keepWithNext=True)
h2 = ParagraphStyle("H2", fontName="Georgia-Bold", fontSize=12, leading=15, textColor=CORAL, spaceBefore=8, spaceAfter=4, keepWithNext=True)
title = ParagraphStyle("Title", fontName="Georgia-Bold", fontSize=23, leading=28, textColor=NAVY, alignment=TA_CENTER, spaceAfter=14)
center = ParagraphStyle("Center", parent=body, alignment=TA_CENTER)
small = ParagraphStyle("Small", parent=body, fontSize=7.5, leading=9, textColor=GRAY)
bullet = ParagraphStyle("Bullet", parent=body, leftIndent=13, firstLineIndent=-8, bulletIndent=4)
status = ParagraphStyle("Status", parent=body, fontName="Arial-Bold", textColor=colors.HexColor("#9C5B00"), leading=13)


def header_footer(canvas, doc):
    canvas.saveState()
    w, h = A4
    canvas.setStrokeColor(GOLD)
    canvas.setLineWidth(0.6)
    canvas.line(2.2 * cm, h - 1.45 * cm, w - 2.2 * cm, h - 1.45 * cm)
    canvas.drawImage(str(ASSETS / "ifsc-institutional-mark.png"), 2.2 * cm, h - 1.22 * cm, width=2.6 * cm, height=0.7 * cm, preserveAspectRatio=True, mask="auto")
    canvas.drawImage(str(ASSETS / "inovalab-signature.png"), w - 4.9 * cm, h - 1.25 * cm, width=2.6 * cm, height=0.72 * cm, preserveAspectRatio=True, mask="auto")
    canvas.setFont("Arial-Bold", 6.8)
    canvas.setFillColor(NAVY)
    canvas.drawCentredString(w / 2, h - 0.95 * cm, "ECOSSISTEMA DIGITAL DE APRENDIZAGEM CLASS")
    canvas.setStrokeColor(GOLD)
    canvas.line(2.2 * cm, 1.55 * cm, w - 2.2 * cm, 1.55 * cm)
    canvas.setFont("Arial-Bold", 6.8)
    canvas.drawString(2.2 * cm, 1.05 * cm, "Prof. Rogério Bittencourt | INOVALAB - IFSC")
    canvas.setFont("Arial", 6.6)
    canvas.drawRightString(w - 2.2 * cm, 1.05 * cm, f"Licença Class v1.0 | Página {doc.page}")
    canvas.restoreState()


class LicenseDoc(BaseDocTemplate):
    pass


doc = LicenseDoc(
    str(OUTPUT), pagesize=A4, leftMargin=2.25 * cm, rightMargin=2.25 * cm,
    topMargin=1.8 * cm, bottomMargin=1.85 * cm,
    title="Licença de Uso Autorizado do Ecossistema Class",
    author="Prof. Rogério Bittencourt - INOVALAB - IFSC",
    subject="Licença não comercial, sem modificações e com atribuição obrigatória"
)
frame = Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id="normal", topPadding=12, bottomPadding=6)
doc.addPageTemplates(PageTemplate(id="license", frames=frame, onPage=header_footer))

source = Document(SOURCE)
story = []
first_title_seen = False
for block in iter_blocks(source):
    if isinstance(block, Paragraph):
        text = clean(block.text).strip()
        if block._p.xpath(".//w:drawing"):
            logo = Image(str(ROOT / "brand" / "png" / "classclavis-logo-horizontal.png"), width=10.5 * cm, height=2.93 * cm)
            logo.hAlign = "CENTER"
            story.extend([Spacer(1, 20), logo, Spacer(1, 10)])
            continue
        if block._p.xpath(".//w:br[@w:type='page']"):
            story.append(PageBreak())
            continue
        if not text:
            story.append(Spacer(1, 4))
            continue
        style_name = block.style.name if block.style else ""
        markup = fmt_inline(block)
        if style_name == "Title":
            first_title_seen = True
            story.append(Spacer(1, 28))
            story.append(RLParagraph(markup, title))
        elif style_name.startswith("Heading 1"):
            story.append(RLParagraph(markup, h1))
        elif style_name.startswith("Heading 2"):
            story.append(RLParagraph(markup, h2))
        elif style_name.startswith("List Bullet"):
            story.append(RLParagraph("• " + markup, bullet))
        elif style_name.startswith("List Number"):
            story.append(RLParagraph(markup, bullet))
        elif first_title_seen and ("Ecossistema Digital" in text or "Titular e responsável" in text):
            story.append(RLParagraph(markup, center))
        else:
            story.append(RLParagraph(markup, body))
    else:
        data = []
        for r, row in enumerate(block.rows):
            values = []
            for cell in row.cells:
                raw = clean(cell.text).strip().replace("\n", "<br/>")
                st = status if "MINUTA PARA" in raw else body
                values.append(RLParagraph(escape(raw).replace("&lt;br/&gt;", "<br/>"), st))
            data.append(values)
        if not data:
            continue
        widths = [doc.width / len(data[0])] * len(data[0])
        t = Table(data, colWidths=widths, repeatRows=1 if len(data) > 2 else 0, hAlign="CENTER")
        commands = [
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("FONTNAME", (0, 0), (-1, -1), "Arial"),
            ("FONTSIZE", (0, 0), (-1, -1), 8.2),
            ("LEADING", (0, 0), (-1, -1), 10.2),
            ("GRID", (0, 0), (-1, -1), 0.35, colors.HexColor("#D7DCE3")),
            ("LEFTPADDING", (0, 0), (-1, -1), 7),
            ("RIGHTPADDING", (0, 0), (-1, -1), 7),
            ("TOPPADDING", (0, 0), (-1, -1), 6),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ]
        joined = " ".join(clean(c.text) for row in block.rows for c in row.cells)
        if "PODE" in joined and "NÃO PODE" in joined:
            commands += [
                ("BACKGROUND", (0, 0), (0, 0), GREEN),
                ("BACKGROUND", (1, 0), (1, 0), CORAL),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Arial-Bold"),
                ("BACKGROUND", (0, 1), (-1, -1), colors.white),
            ]
        elif "MINUTA PARA" in joined:
            commands += [("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#FFF0D5")), ("BOX", (0, 0), (-1, -1), 0.6, GOLD)]
        else:
            commands += [("BACKGROUND", (0, 0), (-1, -1), LIGHT)]
        t.setStyle(TableStyle(commands))
        story.append(KeepTogether([t, Spacer(1, 8)]))

doc.build(story)
print(OUTPUT)
