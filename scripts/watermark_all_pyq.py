import hashlib
_orig_md5 = hashlib.md5
def _safe_md5(*args, **kwargs):
    kwargs.pop('usedforsecurity', None)
    return _orig_md5(*args, **kwargs)
hashlib.md5 = _safe_md5

import io
import time
import os
import glob
from reportlab.lib.colors import Color
from reportlab.pdfgen import canvas
from pypdf import PdfReader, PdfWriter

SRC_BASE = os.path.abspath('CetBuddy_PYQ')
DST_BASE = os.path.abspath('Watermarked_PDFs')

def watermark_file(src_path, dst_path):
    reader = PdfReader(src_path)
    writer = PdfWriter()
    
    first_page = reader.pages[0]
    mb = first_page.mediabox
    w, h = float(mb.width), float(mb.height)
    
    wm_packet = io.BytesIO()
    wm_c = canvas.Canvas(wm_packet, pagesize=(w, h))
    wm_c.saveState()
    wm_c.translate(w / 2.0, h / 2.0)
    wm_c.rotate(45)
    # Centered diagonal watermark with 10% opacity (8-12% requirement)
    wm_c.setFillColor(Color(0.40, 0.40, 0.40, alpha=0.10))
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
        
    os.makedirs(os.path.dirname(dst_path), exist_ok=True)
    with open(dst_path, 'wb') as f:
        writer.write(f)

def main():
    all_pdfs = glob.glob(os.path.join(SRC_BASE, '**', '*.pdf'), recursive=True)
    print(f"Starting watermarking of {len(all_pdfs)} PDFs into Watermarked_PDFs/ ...")
    
    t0 = time.time()
    for i, src in enumerate(all_pdfs):
        rel = os.path.relpath(src, SRC_BASE)
        dst = os.path.join(DST_BASE, rel)
        watermark_file(src, dst)
        if (i + 1) % 10 == 0 or (i + 1) == len(all_pdfs):
            print(f"[{i+1}/{len(all_pdfs)}] Watermarked: {rel}")
            
    elapsed = time.time() - t0
    print(f"\nAll {len(all_pdfs)} PDFs watermarked successfully in {elapsed:.2f} seconds!")

if __name__ == '__main__':
    main()

