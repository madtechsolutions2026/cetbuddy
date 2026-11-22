import requests
import bs4
import re
import os

headers = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
url = 'https://education.sakshi.com/en/eamcet/previous-papers-2024/telangana-eapcet-2024-engineering-stream-question-paper-key-155640'
r = requests.get(url, headers=headers, timeout=15)
soup = bs4.BeautifulSoup(r.text, 'html.parser')

print('Title:', soup.title.string if soup.title else '')
pdf_urls = re.findall(r'https?://[^\s"\'<>]+\.pdf', r.text)
print('Regex PDF matches:', pdf_urls)

for tag in soup.find_all(['iframe', 'embed', 'object', 'a']):
    href = tag.get('href') or tag.get('src')
    if href and any(ext in href.lower() for ext in ['.pdf', 'drive.google', 'document', 'download']):
        print('Matched tag:', tag.name, href)

