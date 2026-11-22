import requests

url = "https://education.sakshi.com/sites/default/files/pdf/2024/05/24/QPK_23RD_MAY_SHIFT_1.pdf"
headers = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}

print("Testing download...")
r = requests.get(url, headers=headers, stream=True)
print("Status:", r.status_code)
print("Content-Type:", r.headers.get('content-type'))
print("Content-Length:", r.headers.get('content-length'))
with open("test_sample.pdf", "wb") as f:
    for chunk in r.iter_content(chunk_size=65536):
        if chunk:
            f.write(chunk)
print("Downloaded test_sample.pdf successfully!")

