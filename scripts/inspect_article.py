import requests
import bs4
import re

headers = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
r = requests.get('https://education.sakshi.com/en/ap-eapcet/previous-papers-2021', headers=headers)
soup = bs4.BeautifulSoup(r.text, 'html.parser')
for a in soup.find_all('a'):
    href = a.get('href', '')
    if 'engineering' in href.lower() or 'engg' in href.lower():
        print(a.text.strip(), '-->', href)
        if not href.startswith('http'):
            href = 'https://education.sakshi.com' + href
        r2 = requests.get(href, headers=headers)
        print('Page length:', len(r2.text))
        iframes = re.findall(r'<iframe[^>]+src=[\'"]([^\'"]+)[\'"]', r2.text)
        print('iframes:', iframes)
        all_pdfs = re.findall(r'https?://[^\s\'"<>]+\.pdf', r2.text)
        print('pdfs:', all_pdfs)
        embeds = re.findall(r'<embed[^>]+src=[\'"]([^\'"]+)[\'"]', r2.text)
        print('embeds:', embeds)
        break

