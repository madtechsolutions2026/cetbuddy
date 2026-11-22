import hashlib
_orig_md5 = hashlib.md5
def _safe_md5(*args, **kwargs):
    kwargs.pop('usedforsecurity', None)
    return _orig_md5(*args, **kwargs)
hashlib.md5 = _safe_md5

import io
from reportlab.lib.colors import Color
from reportlab.pdfgen import canvas
from pypdf import PdfReader, PdfWriter

def test():
    packet = io.BytesIO()
    c = canvas.Canvas(packet, pagesize=(595.27, 841.89))
    c.drawString(100, 700, "Original Document Content - Physics Question 1")
    c.save()
    packet.seek(0)
    
    wm_packet = io.BytesIO()
    wm_c = canvas.Canvas(wm_packet, pagesize=(595.27, 841.89))
    wm_c.saveState()
    wm_c.translate(595.27/2, 841.89/2)
    wm_c.rotate(45)
    wm_c.setFillColor(Color(0.5, 0.5, 0.5, alpha=0.10))
    wm_c.setFont("Helvetica-Bold", 55)
    wm_c.drawCentredString(0, 0, "CetBuddy")
    wm_c.restoreState()
    wm_c.save()
    wm_packet.seek(0)
    
    orig_reader = PdfReader(packet)
    wm_reader = PdfReader(wm_packet)
    
    writer = PdfWriter()
    p = orig_reader.pages[0]
    p.merge_page(wm_reader.pages[0])
    writer.add_page(p)
    
    out = io.BytesIO()
    writer.write(out)
    print("SUCCESS! Output PDF size:", len(out.getvalue()), "bytes")

if __name__ == '__main__':
    test()
