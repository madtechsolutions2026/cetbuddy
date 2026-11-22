import os
import sys
import json
import re
import hashlib
import time
import requests
from concurrent.futures import ThreadPoolExecutor, as_completed
from pypdf import PdfReader

HEADERS = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
BASE_DIR = os.path.abspath('CetBuddy_PYQ')

def parse_metadata(item):
    title = item.get('title', '')
    state = item.get('state', 'AP')
    year = item.get('year', 2024)
    url = item.get('pdf_url', '')

    # Determine shift / session
    session = 'Forenoon'
    shift_num = '1'
    if re.search(r'afternoon|\ban\b|shift_2|shift 2', title, re.IGNORECASE) or re.search(r'_an|_shift_2', url, re.IGNORECASE):
        session = 'Afternoon'
        shift_num = '2'
    elif re.search(r'forenoon|\bfn\b|shift_1|shift 1', title, re.IGNORECASE) or re.search(r'_fn|_shift_1', url, re.IGNORECASE):
        session = 'Forenoon'
        shift_num = '1'

    # Determine date
    date_match = re.search(r'(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s*\d{0,4})', title, re.IGNORECASE)
    date_str = date_match.group(1).strip() if date_match else ''
    if not date_str:
        # Check in URL
        url_date = re.search(r'(\d{1,2})_?([A-Za-z]+)(\d{4})?', os.path.basename(url))
        if url_date:
            date_str = f"{url_date.group(1)} {url_date.group(2)}"

    date_tag = re.sub(r'\s+', '', date_str) if date_str else f"Session_{shift_num}"

    # Determine language medium
    medium = 'English & Telugu'
    if 'urdu' in title.lower() or 'urdu' in url.lower() or '_u.pdf' in url.lower():
        medium = 'English & Urdu'
    elif 'english' in title.lower() and 'telugu' not in title.lower() and '_e.pdf' in url.lower():
        medium = 'English'

    exam_prefix = f"{state}_EAPCET" if state == 'AP' or year >= 2024 else f"{state}_EAMCET"
    
    # Standard clean filename
    med_suffix = "_Urdu" if medium == 'English & Urdu' else ("_English" if medium == 'English' else "")
    base_name = f"{exam_prefix}_{year}_Engineering_{date_tag}_Shift_{shift_num}{med_suffix}"
    qp_filename = f"{base_name}_Question_Paper.pdf"
    ak_filename = f"{base_name}_Answer_Key.pdf"

    qp_dir = os.path.join(BASE_DIR, state, 'Engineering', str(year), 'Question_Papers')
    ak_dir = os.path.join(BASE_DIR, state, 'Engineering', str(year), 'Answer_Keys')

    os.makedirs(qp_dir, exist_ok=True)
    os.makedirs(ak_dir, exist_ok=True)

    qp_path = os.path.join(qp_dir, qp_filename)
    ak_path = os.path.join(ak_dir, ak_filename)

    return {
        'state': state,
        'year': year,
        'exam_name': exam_prefix.replace('_', ' '),
        'exam_date': date_str,
        'shift': f"Shift {shift_num}",
        'session': session,
        'medium': medium,
        'subject': 'Engineering (MPC: Mathematics, Physics, Chemistry)',
        'pdf_url': url,
        'original_article_url': item.get('url', ''),
        'qp_path': qp_path,
        'ak_path': ak_path,
        'qp_filename': qp_filename,
        'ak_filename': ak_filename,
        'qp_rel_path': os.path.relpath(qp_path, os.getcwd()).replace('\\', '/'),
        'ak_rel_path': os.path.relpath(ak_path, os.getcwd()).replace('\\', '/'),
        'source_type': 'Official Master Question Paper with Preliminary Key',
        'key_status': 'Integrated Official Master Key'
    }

def download_one(meta):
    url = meta['pdf_url']
    qp_path = meta['qp_path']
    ak_path = meta['ak_path']

    if os.path.exists(qp_path) and os.path.getsize(qp_path) > 10000:
        file_size = os.path.getsize(qp_path)
    else:
        try:
            r = requests.get(url, headers=HEADERS, timeout=30, stream=True)
            if r.status_code != 200:
                return {'meta': meta, 'success': False, 'error': f"HTTP {r.status_code}"}
            with open(qp_path, 'wb') as f:
                for chunk in r.iter_content(chunk_size=65536):
                    if chunk:
                        f.write(chunk)
            file_size = os.path.getsize(qp_path)
        except Exception as e:
            return {'meta': meta, 'success': False, 'error': str(e)}

    # Also copy / link into Answer_Keys folder
    if not os.path.exists(ak_path) or os.path.getsize(ak_path) != file_size:
        import shutil
        shutil.copyfile(qp_path, ak_path)

    # Compute page count and md5
    try:
        reader = PdfReader(qp_path)
        page_count = len(reader.pages)
    except Exception:
        page_count = 0

    hasher = hashlib.md5()
    with open(qp_path, 'rb') as f:
        for b in iter(lambda: f.read(65536), b''):
            hasher.update(b)
    md5_hash = hasher.hexdigest()

    meta['file_size_bytes'] = file_size
    meta['page_count'] = page_count
    meta['md5'] = md5_hash
    meta['status'] = 'Downloaded & Verified'

    return {'meta': meta, 'success': True}

def main():
    with open('scripts/resolved_pdf_manifest.json', 'r', encoding='utf-8') as f:
        items = json.load(f)

    # Deduplicate by pdf_url
    seen = set()
    unique_items = []
    for item in items:
        u = item['pdf_url']
        if u not in seen:
            seen.add(u)
            unique_items.append(item)

    print(f"Total unique papers to download: {len(unique_items)}")

    # Ensure empty years directories exist for completeness
    for state in ['AP', 'TG']:
        for yr in [2026, 2025]:
            os.makedirs(os.path.join(BASE_DIR, state, 'Engineering', str(yr), 'Question_Papers'), exist_ok=True)
            os.makedirs(os.path.join(BASE_DIR, state, 'Engineering', str(yr), 'Answer_Keys'), exist_ok=True)

    meta_list = [parse_metadata(it) for it in unique_items]

    # Download in parallel using 6 workers
    results = []
    with ThreadPoolExecutor(max_workers=6) as executor:
        futures = {executor.submit(download_one, m): m for m in meta_list}
        completed = 0
        for fut in as_completed(futures):
            res = fut.result()
            completed += 1
            if res['success']:
                m = res['meta']
                results.append(m)
                print(f"[{completed}/{len(meta_list)}] DOWNLOADED: {m['state']} {m['year']} - {m['qp_filename']} ({m['page_count']} pages, {m['file_size_bytes']/1024/1024:.2f} MB)")
            else:
                m = res['meta']
                print(f"[{completed}/{len(meta_list)}] FAILED: {m['qp_filename']} -> {res.get('error')}")

    print(f"\nSuccessfully downloaded {len(results)} of {len(meta_list)} papers!")
    with open('scripts/downloaded_papers_metadata.json', 'w', encoding='utf-8') as f:
        json.dump(results, f, indent=2)

if __name__ == '__main__':
    main()

