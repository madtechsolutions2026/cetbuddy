import json
import requests
import re
import urllib.parse

headers = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}

with open('scripts/discovered_articles.json', 'r', encoding='utf-8') as f:
    articles = json.load(f)

print(f"Resolving PDF URLs for {len(articles)} articles...")

resolved = []
for i, art in enumerate(articles):
    try:
        r = requests.get(art['url'], headers=headers, timeout=12)
        pdf_matches = re.findall(r'https?://[^\s\'"<>]+\.pdf', r.text)
        pdf_url = None
        for m in pdf_matches:
            m_lower = m.lower()
            if any(term in m_lower for term in ['sakshieducation.com', 'education.sakshi.com', 'apsche', 'eapcet', 'eamcet', 'files/pdf']):
                pdf_url = m
                break
            elif not pdf_url:
                pdf_url = m

        if not pdf_url and 'viewer.html?file=' in r.text:
            m = re.search(r'viewer\.html\?file=([^"\'#&]+)', r.text)
            if m:
                pdf_url = urllib.parse.unquote(m.group(1))

        if pdf_url:
            art['pdf_url'] = pdf_url
            resolved.append(art)
            print(f"[{i+1}/{len(articles)}] RESOLVED: {art['state']} {art['year']} -> {pdf_url.split('/')[-1]}")
        else:
            print(f"[{i+1}/{len(articles)}] NO PDF: {art['title'][:50]}")
    except Exception as e:
        print(f"[{i+1}/{len(articles)}] ERROR {art['url']}: {e}")

print(f"\nSuccessfully resolved {len(resolved)} of {len(articles)} PDF URLs.")
with open('scripts/resolved_pdf_manifest.json', 'w', encoding='utf-8') as f:
    json.dump(resolved, f, indent=2)
