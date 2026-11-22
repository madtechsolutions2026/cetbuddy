import requests
import bs4
import re

headers = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}

# Check Eenadu Pratibha or direct Google / archive queries
urls = [
    'https://www.eenadupratibha.net/Pratibha/DeskSideMenu/previouspapers.html',
    'https://www.eenadupratibha.net/Engineering/eamcet-previous-papers',
]

for u in urls:
    try:
        r = requests.get(u, headers=headers, timeout=10)
        print(u, r.status_code)
        links = re.findall(r'https?://[^\s\'"<>]+\.pdf', r.text)
        print("  PDFs found:", len(links))
    except Exception as e:
        print(u, e)

