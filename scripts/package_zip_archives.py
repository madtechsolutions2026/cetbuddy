import os
import zipfile
import time

def zip_directory(folder_path, zip_path):
    print(f"Creating {zip_path} from {folder_path} ...")
    t0 = time.time()
    count = 0
    with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as zipf:
        for root, dirs, files in os.walk(folder_path):
            for file in files:
                file_path = os.path.join(root, file)
                arcname = os.path.relpath(file_path, folder_path)
                zipf.write(file_path, arcname)
                count += 1
    size_mb = os.path.getsize(zip_path) / (1024 * 1024)
    print(f"  -> {zip_path} created with {count} files ({size_mb:.2f} MB) in {time.time()-t0:.2f}s")

def zip_question_bank(files, zip_path):
    print(f"Creating {zip_path} ...")
    t0 = time.time()
    with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as zipf:
        for file in files:
            if os.path.exists(file):
                zipf.write(file, os.path.basename(file))
                print(f"  Added {file} ({os.path.getsize(file)/(1024*1024):.2f} MB)")
    size_mb = os.path.getsize(zip_path) / (1024 * 1024)
    print(f"  -> {zip_path} created ({size_mb:.2f} MB) in {time.time()-t0:.2f}s")

def main():
    # 1. CetBuddy_PYQ_Originals.zip
    zip_directory('CetBuddy_PYQ', 'CetBuddy_PYQ_Originals.zip')

    # 2. CetBuddy_PYQ_Watermarked.zip
    zip_directory('Watermarked_PDFs', 'CetBuddy_PYQ_Watermarked.zip')

    # 3. CetBuddy_Question_Bank_JSON.zip
    qb_files = [
        'PHYSICS.json',
        'CHEMISTRY.json',
        'MATHEMATICS.json',
        'papers_index.json',
        'chapters_index.json',
        'answer_keys_index.json',
        'download_manifest.json',
        'missing_papers_report.json'
    ]
    zip_question_bank(qb_files, 'CetBuddy_Question_Bank_JSON.zip')

if __name__ == '__main__':
    main()

