from pypdf import PdfReader

reader = PdfReader('CetBuddy_PYQ/TG/Engineering/2024/Question_Papers/TG_EAPCET_2024_Engineering_9May2024_Shift_2_Question_Paper.pdf')
print("Total pages:", len(reader.pages))
for p in [1, 2, 50, 80, 100]:
    if p < len(reader.pages):
        print(f"=== PAGE {p} ===")
        print(reader.pages[p].extract_text()[:400])

