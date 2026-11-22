import json
import requests
import bs4
import re

headers = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}

with open('scripts/discovered_articles.json', 'r', encoding='utf-8') as f:
    articles = json.load(f)

items_2021 = [a for a in articles if a['year'] in (2020, 2021)]
print(f"Total 2020/2021 articles: {len(items_2021)}")

for art in items_2021[:3]:
    print(f"\nChecking: {art['state']} {art['year']} - {art['title']}")
    print(f"URL: {art['url']}")
    r = requests.get(art['url'], headers=headers)
    print("Page status:", r.status_code)
    # search for any pdf or document link
    pdfs = re.findall(r'https?://[^\s\'"<>]+\.pdf', r.text)
    print("PDFs in page:", pdfs)
    # let's look at any links inside the article body
    soup = bs4.BeautifulSoup(r.text, 'html.parser')
    for a in soup.find_all('a'):
        href = a.get('href', '')
        if '.pdf' in href.lower() or 'download' in href.lower() or 'key' in href.lower():
            print("  Interesting link:", a.text.strip(), "->", href)

