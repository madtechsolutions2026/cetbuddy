import json

with open('scripts/resolved_pdf_manifest.json', 'r', encoding='utf-8') as f:
    data = json.load(f)

print(f"Total resolved: {len(data)}")
for i, d in enumerate(data):
    print(f"{i+1:2d}. [{d['state']}] {d['year']} | {d['title']} | {d['pdf_url']}")

