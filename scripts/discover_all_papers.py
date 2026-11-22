import requests
import bs4
import re
import json
import time

headers = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}

year_pages = {
    'AP': [
        ('2024', 'https://education.sakshi.com/en/ap-eapcet/previous-papers-2024'),
        ('2023', 'https://education.sakshi.com/en/ap-eapcet/previous-papers-2023'),
        ('2022', 'https://education.sakshi.com/en/ap-eapcet/previous-papers-2022'),
        ('2021', 'https://education.sakshi.com/en/ap-eapcet/previous-papers-2021'),
    ],
    'TG': [
        ('2024', 'https://education.sakshi.com/en/eamcet/previous-papers-2024'),
        ('2023', 'https://education.sakshi.com/en/eamcet/previous-papers-2023'),
        ('2022', 'https://education.sakshi.com/en/eamcet/previous-papers-2022'),
        ('2021', 'https://education.sakshi.com/en/eamcet/previous-papers-2021'),
        ('2020', 'https://education.sakshi.com/en/eamcet/previous-papers-2020'),
    ]
}

discovered_articles = []

for state, pages in year_pages.items():
    for year, url in pages:
        print(f"Crawling {state} {year}: {url}")
        try:
            r = requests.get(url, headers=headers, timeout=12)
            if r.status_code != 200:
                print(f"  Failed with status {r.status_code}")
                continue
            soup = bs4.BeautifulSoup(r.text, 'html.parser')
            for a in soup.find_all('a'):
                title = a.get_text(strip=True)
                href = a.get('href', '')
                if not href:
                    continue
                if not href.startswith('http'):
                    href = 'https://education.sakshi.com' + href
                # Exclude agriculture & medical
                lower_title = title.lower()
                if 'agriculture' in lower_title or 'medical' in lower_title or 'pharmacy' in lower_title:
                    continue
                # Include engineering
                if ('engineering' in lower_title or 'eapcet' in lower_title or 'eamcet' in lower_title) and any(y in lower_title or y in href for y in [year, 'paper', 'key']):
                    if 'previous-papers' in href and href != url and not any(d['url'] == href for d in discovered_articles):
                        discovered_articles.append({
                            'state': state,
                            'year': int(year),
                            'title': title,
                            'url': href
                        })
        except Exception as e:
            print(f"  Error crawling {url}: {e}")

print(f"\nDiscovered {len(discovered_articles)} Engineering candidate articles.")
with open('scripts/discovered_articles.json', 'w', encoding='utf-8') as f:
    json.dump(discovered_articles, f, indent=2)

for item in discovered_articles[:15]:
    print(f"[{item['state']} {item['year']}] {item['title'][:65]} -> {item['url']}")

