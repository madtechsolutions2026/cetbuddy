import hashlib
_orig_md5 = hashlib.md5
def _safe_md5(*args, **kwargs):
    kwargs.pop('usedforsecurity', None)
    return _orig_md5(*args, **kwargs)
hashlib.md5 = _safe_md5

import io
import time
import os
from reportlab.lib.colors import Color
from reportlab.pdfgen import canvas
from pypdf import PdfReader, PdfWriter

def watermark_pdf(input_path, output_path):
    t0 = time.time()
    reader = PdfReader(input_path)
    writer = PdfWriter()
    
    # Pre-generate watermark for standard page size
    first_page = reader.pages[0]
    mb = first_page.mediabox
    w, h = float(mb.width), float(mb.height)
    
    wm_packet = io.BytesIO()
    wm_c = canvas.Canvas(wm_packet, pagesize=(w, h))
    wm_c.saveState()
    wm_c.translate(w / 2.0, h / 2.0)
    wm_c.rotate(45)
    wm_c.setFillColor(Color(0.45, 0.45, 0.45, alpha=0.10))
    wm_c.setFont("Helvetica-Bold", 60)
    wm_c.drawCentredString(0, 0, "CetBuddy")
    wm_c.restoreState()
    wm_c.save()
    wm_packet.seek(0)
    
    wm_reader = PdfReader(wm_packet)
    wm_page = wm_reader.pages[0]
    
    for page in reader.pages:
        page.merge_page(wm_page)
        writer.add_page(page)
        
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    with open(output_path, 'wb') as f:
        writer.write(f)
        
    elapsed = time.time() - t0
    print(f"Watermarked {len(reader.pages)} pages in {elapsed:.2f}s -> {output_path}")

if __name__ == '__main__':
    sample = 'CetBuddy_PYQ/AP/Engineering/2024/Question_Papers/AP_EAPCET_2024_Engineering_23May2024_Shift_1_Question_Paper.pdf'
    out = 'Watermarked_PDFs/test_wm.pdf'
    watermark_pdf(sample, out)

