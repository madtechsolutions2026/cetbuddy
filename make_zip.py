import zipfile
import os

zip_path = 'cetbuddy-complete-project.zip'
if os.path.exists(zip_path):
    try:
        os.remove(zip_path)
    except Exception:
        pass

z = zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED)
ignore_dirs = {'node_modules', '.git', 'dist', '.expo', '.expo-home', '.system_generated'}

for root, dirs, files in os.walk('.'):
    dirs[:] = [d for d in dirs if d not in ignore_dirs and not any(ign in os.path.join(root, d) for ign in ignore_dirs)]
    for f in files:
        if f.endswith('.zip') or f.endswith('.log') or f == 'make_zip.py':
            continue
        full_path = os.path.join(root, f)
        rel_path = os.path.relpath(full_path, '.')
        z.write(full_path, rel_path)

z.close()
print(f"ZIP created successfully! Size: {os.path.getsize(zip_path):,} bytes")

