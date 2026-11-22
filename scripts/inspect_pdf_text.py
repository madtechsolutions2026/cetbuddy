from pypdf import PdfReader

reader = PdfReader('CetBuddy_PYQ/AP/Engineering/2024/Question_Papers/AP_EAPCET_2024_Engineering_23May2024_Shift_1_Question_Paper.pdf')
print("Total pages:", len(reader.pages))
for page_num in range(1, 5):
    txt = reader.pages[page_num].extract_text()
    print(f"--- PAGE {page_num+1} ---")
    print(txt[:600])

