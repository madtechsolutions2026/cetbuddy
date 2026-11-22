import json
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

with open('papers_index.json', 'r', encoding='utf-8') as f:
    papers = json.load(f)

wb = openpyxl.Workbook()
ws = wb.active
ws.title = "PYQ Manifest"

# Header styling
header_fill = PatternFill(start_color="1F4E79", end_color="1F4E79", fill_type="solid")
header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
center_align = Alignment(horizontal="center", vertical="center", wrap_text=True)
left_align = Alignment(horizontal="left", vertical="center")
thin_border = Border(
    left=Side(style='thin', color='D9D9D9'),
    right=Side(style='thin', color='D9D9D9'),
    top=Side(style='thin', color='D9D9D9'),
    bottom=Side(style='thin', color='D9D9D9')
)

headers = [
    "Sl No", "State", "Examination", "Year", "Stream", "Exam Date", "Shift", "Session",
    "Medium", "Pages", "Size (MB)", "MD5 Checksum", "Question Paper File", "Answer Key File",
    "Original Path", "Watermarked Path", "Source Authority", "Status"
]

ws.append(headers)
for col_idx in range(1, len(headers) + 1):
    cell = ws.cell(row=1, column=col_idx)
    cell.fill = header_fill
    cell.font = header_font
    cell.alignment = center_align

for idx, p in enumerate(papers):
    row_num = idx + 2
    row_data = [
        idx + 1,
        p['state'],
        p['examination'],
        p['year'],
        p['stream'],
        p['exam_date'],
        p['shift'],
        p['session'],
        p['medium'],
        p['page_count'],
        p['file_size_mb'],
        p['md5_checksum'],
        p['question_paper_file'],
        p['answer_key_file'],
        p['question_paper_rel_path'],
        p['watermarked_rel_path'],
        p['source_authority'],
        p['verification_status']
    ]
    ws.append(row_data)
    
    # Alternating row fill
    row_fill = PatternFill(start_color="F2F4F7" if idx % 2 == 1 else "FFFFFF", fill_type="solid")
    for col_idx in range(1, len(headers) + 1):
        c = ws.cell(row=row_num, column=col_idx)
        c.fill = row_fill
        c.border = thin_border
        if col_idx in [1, 2, 4, 7, 8, 10, 11, 18]:
            c.alignment = center_align
        else:
            c.alignment = left_align

# Auto-adjust column widths
for col in ws.columns:
    max_len = max(len(str(cell.value or '')) for cell in col)
    col_letter = get_column_letter(col[0].column)
    ws.column_dimensions[col_letter].width = min(max(max_len + 3, 10), 45)

ws.freeze_panes = "A2"

wb.save("CetBuddy_Download_Manifest.xlsx")
print("Saved CetBuddy_Download_Manifest.xlsx successfully!")

