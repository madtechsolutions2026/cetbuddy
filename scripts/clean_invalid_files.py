import os
import glob
import json

base_dir = os.path.abspath('CetBuddy_PYQ')
all_files = glob.glob(os.path.join(base_dir, '**', '*.pdf'), recursive=True)

valid_pdfs = []
invalid_files = []

for fpath in all_files:
    try:
        with open(fpath, 'rb') as f:
            header = f.read(5)
            if header.startswith(b'%PDF'):
                valid_pdfs.append(fpath)
            else:
                invalid_files.append(fpath)
    except Exception as e:
        invalid_files.append(fpath)

print(f"Total files checked: {len(all_files)}")
print(f"Valid genuine PDFs: {len(valid_pdfs)}")
print(f"Invalid / HTML landing pages: {len(invalid_files)}")

# Remove the invalid files so we only retain genuine PDFs
for inv in invalid_files:
    os.remove(inv)

print(f"Successfully cleaned up {len(invalid_files)} non-PDF files.")

