#!/usr/bin/env python3
"""
Builds real OOXML (.docx) and spreadsheet (.csv) source files for Phase 0 corpus
conversion via LibreOffice Writer and LibreOffice Calc headless.
"""
import os
import sys
from docx import Document
from docx.shared import Pt, RGBColor, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn


def set_rtl_paragraph(p):
    p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    pPr = p._p.get_or_add_pPr()
    bidi = OxmlElement("w:bidi")
    bidi.set(qn("w:val"), "1")
    pPr.append(bidi)


def add_run_styled(p, text, font_name, size_pt=12, bold=False, italic=False, rtl=False, color=None):
    run = p.add_run(text)
    run.font.name = font_name
    run.font.size = Pt(size_pt)
    run.bold = bold
    run.italic = italic
    if color:
        run.font.color.rgb = RGBColor(*color)
    rPr = run._r.get_or_add_rPr()
    rFonts = rPr.find(qn("w:rFonts"))
    if rFonts is None:
        rFonts = OxmlElement("w:rFonts")
        rPr.append(rFonts)
    rFonts.set(qn("w:ascii"), font_name)
    rFonts.set(qn("w:hAnsi"), font_name)
    rFonts.set(qn("w:cs"), font_name)
    rFonts.set(qn("w:eastAsia"), font_name)
    if rtl:
        rtl_el = OxmlElement("w:rtl")
        rtl_el.set(qn("w:val"), "1")
        rPr.append(rtl_el)
    return run


def build_urdu_naskh_docx(out_path):
    doc = Document()
    h = doc.add_paragraph()
    set_rtl_paragraph(h)
    add_run_styled(h, "دفتری یادداشت — اردو نسخ ٹیسٹ", "Noto Naskh Arabic", 18, bold=True, rtl=True, color=(20, 35, 70))

    p1 = doc.add_paragraph()
    set_rtl_paragraph(p1)
    add_run_styled(p1, "یہ دستاویز لبرے آفس کے ذریعے اردو نسخ خط میں تیار کی گئی ہے۔", "Noto Naskh Arabic", 13, rtl=True)

    p2 = doc.add_paragraph()
    set_rtl_paragraph(p2)
    add_run_styled(p2, "کل قابل ادا رقم پچاس ہزار روپے ہے اور آخری تاریخ پندرہ جنوری مقرر ہے۔", "Noto Naskh Arabic", 13, rtl=True)

    p3 = doc.add_paragraph()
    set_rtl_paragraph(p3)
    add_run_styled(p3, "شعبہ مالیات، لاہور — فون: 042-5550192", "Noto Naskh Arabic", 11, rtl=True, color=(90, 90, 100))
    doc.save(out_path)


def build_urdu_nastaliq_docx(out_path):
    doc = Document()
    h = doc.add_paragraph()
    set_rtl_paragraph(h)
    add_run_styled(h, "اعلامیہ — اردو نستعلیق خط", "Noto Nastaliq Urdu", 16, bold=True, rtl=True, color=(25, 45, 35))

    p1 = doc.add_paragraph()
    set_rtl_paragraph(p1)
    add_run_styled(p1, "پاکستان میں دفتری خط و کتابت کے لیے نستعلیق خط سب سے زیادہ استعمال ہوتا ہے۔", "Noto Nastaliq Urdu", 13, rtl=True)

    p2 = doc.add_paragraph()
    set_rtl_paragraph(p2)
    add_run_styled(p2, "تمام ملازمین کو مطلع کیا جاتا ہے کہ نیا دفتری وقت صبح نو بجے سے شام پانچ بجے تک ہوگا۔", "Noto Nastaliq Urdu", 13, rtl=True)
    doc.save(out_path)


def build_arabic_docx(out_path):
    doc = Document()
    h = doc.add_paragraph()
    set_rtl_paragraph(h)
    add_run_styled(h, "إشعار رسمي — اللغة العربية", "Noto Naskh Arabic", 18, bold=True, rtl=True, color=(15, 50, 90))

    p1 = doc.add_paragraph()
    set_rtl_paragraph(p1)
    add_run_styled(p1, "نؤكد استلام الطلب التجاري ومراجعة جميع البنود المالية بدقة تامة.", "Noto Naskh Arabic", 13, rtl=True)

    p2 = doc.add_paragraph()
    set_rtl_paragraph(p2)
    add_run_styled(p2, "تاريخ التسليم المتوقع هو العشرون من ديسمبر دون أي رسوم إضافية.", "Noto Naskh Arabic", 13, rtl=True)
    doc.save(out_path)


def build_hindi_docx(out_path):
    doc = Document()
    h = doc.add_paragraph()
    add_run_styled(h, "कार्यालय परिपत्र — हिंदी देवनागरी", "Noto Sans Devanagari", 18, bold=True, color=(30, 40, 85))

    p1 = doc.add_paragraph()
    add_run_styled(p1, "सभी विभागों को सूचित किया जाता है कि वार्षिक लेखा परीक्षा अगले सप्ताह प्रारंभ होगी।", "Noto Sans Devanagari", 12.5)

    p2 = doc.add_paragraph()
    add_run_styled(p2, "कृपया सभी वित्तीय अभिलेख और प्रमाणपत्र समय पर मुख्य कार्यालय में जमा करें।", "Noto Sans Devanagari", 12.5)
    doc.save(out_path)


def build_chinese_docx(out_path):
    doc = Document()
    h = doc.add_paragraph()
    add_run_styled(h, "季度技术评审报告", "Noto Sans CJK SC", 18, bold=True, color=(20, 40, 75))

    p1 = doc.add_paragraph()
    add_run_styled(p1, "本文件用于测试简体中文段落的提取、选择与无损文本替换能力。", "Noto Sans CJK SC", 12)

    p2 = doc.add_paragraph()
    add_run_styled(p2, "所有文档处理均在本地浏览器内完成，不向任何远程服务器上传数据。", "Noto Sans CJK SC", 12)
    doc.save(out_path)


def build_word_memo_docx(out_path):
    doc = Document()
    h = doc.add_paragraph()
    add_run_styled(h, "INTERNAL MEMORANDUM — Q4 OPERATIONS", "Liberation Sans", 16, bold=True, color=(20, 30, 60))

    meta = doc.add_paragraph()
    add_run_styled(meta, "To: Regional Engineering Leads   |   Date: 27 December 2026   |   Ref: MEMO-2026-41", "Liberation Sans", 10, italic=True, color=(80, 85, 95))

    p1 = doc.add_paragraph()
    add_run_styled(
        p1,
        "Please review the quarterly infrastructure budget before Friday afternoon. All regional teams must confirm hardware refresh quantities and verify that backup generators passed the scheduled December inspection across every warehouse location.",
        "Liberation Serif",
        11.5,
    )

    p2 = doc.add_paragraph()
    add_run_styled(p2, "Key action items for this cycle:", "Liberation Sans", 11.5, bold=True)

    for item in [
        "Confirm power backup test results for North and South facilities.",
        "Submit revised vendor quotes totaling under $18,400 USD.",
        "Archive signed maintenance logs in the local compliance binder.",
    ]:
        bp = doc.add_paragraph(style="List Bullet")
        add_run_styled(bp, item, "Liberation Sans", 11)

    doc.save(out_path)


def build_word_table_docx(out_path):
    doc = Document()
    h = doc.add_paragraph()
    add_run_styled(h, "SUPPLIER INVOICE #INV-2026-804", "Liberation Sans", 16, bold=True, color=(25, 35, 55))

    sub = doc.add_paragraph()
    add_run_styled(sub, "Billed To: Horizon Print Labs   |   Payment Terms: Net 30 Days", "Liberation Sans", 10.5, color=(70, 75, 85))

    table = doc.add_table(rows=5, cols=4)
    table.style = "Table Grid"
    rows_data = [
        ["Item Code", "Description", "Qty", "Amount (USD)"],
        ["PRT-101", "Archival Cotton Paper Ream", "12", "$480.00"],
        ["INK-204", "Pigment Black Cartridge Set", "6", "$720.00"],
        ["SRV-309", "Annual Press Calibration", "1", "$1,250.00"],
        ["TOTAL", "Balance Due Before Jan 15", "19", "$2,450.00"],
    ]
    for r_idx, row in enumerate(rows_data):
        for c_idx, val in enumerate(row):
            cell = table.cell(r_idx, c_idx)
            p = cell.paragraphs[0]
            add_run_styled(p, val, "Liberation Sans", 10.5, bold=(r_idx == 0 or r_idx == 4))

    doc.save(out_path)


def build_calc_csv(out_path):
    content = "\n".join([
        "Department,Q1 Budget,Q2 Budget,Q3 Budget,Q4 Budget,Status",
        "Engineering,42000,45000,47500,49000,Approved",
        "Design Studio,18500,19000,19500,21000,Approved",
        "Localization,12000,14500,16000,18200,Review",
        "QA & Testing,15000,15500,16200,17400,Approved",
        "Total Operating,87500,94000,99200,105600,Final",
    ]) + "\n"
    with open(out_path, "w", encoding="utf-8") as f:
        f.write(content)


def main():
    out_dir = sys.argv[1]
    os.makedirs(out_dir, exist_ok=True)
    build_urdu_naskh_docx(os.path.join(out_dir, "10-libreoffice-urdu-naskh.docx"))
    build_urdu_nastaliq_docx(os.path.join(out_dir, "11-libreoffice-urdu-nastaliq.docx"))
    build_arabic_docx(os.path.join(out_dir, "17-libreoffice-arabic-docx.docx"))
    build_hindi_docx(os.path.join(out_dir, "22-libreoffice-hindi-docx.docx"))
    build_chinese_docx(os.path.join(out_dir, "27-libreoffice-chinese-docx.docx"))
    build_word_memo_docx(os.path.join(out_dir, "30-libreoffice-word-memo.docx"))
    build_word_table_docx(os.path.join(out_dir, "31-libreoffice-word-table.docx"))
    build_calc_csv(os.path.join(out_dir, "32-libreoffice-calc-sheet.csv"))
    print("Built 8 Office source documents in", out_dir)


if __name__ == "__main__":
    main()
