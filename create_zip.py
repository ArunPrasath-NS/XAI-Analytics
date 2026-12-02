"""
Utility script to create a clean, portable distribution ZIP file of the
Explainable AI Platform for sharing across PCs.
Excludes node_modules, .venv, build caches, and logs.
"""
import os
import zipfile
import time

def create_distribution_zip(output_zip="Explainable_AI_Platform.zip"):
    if os.path.exists(output_zip):
        try:
            os.remove(output_zip)
        except Exception:
            pass

    exclude_dirs = {"node_modules", ".venv", "__pycache__", ".git", ".pytest_cache", "dist"}
    exclude_exts = {".pyc", ".pyo", ".log", ".tmp"}

    print(f"[*] Packaging project into {output_zip}...")
    start_t = time.time()
    count = 0

    with zipfile.ZipFile(output_zip, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for root, dirs, files in os.walk("."):
            dirs[:] = [d for d in dirs if d not in exclude_dirs and not d.startswith(".")]

            for f in files:
                ext = os.path.splitext(f)[1].lower()
                if ext in exclude_exts or (f.startswith(".") and f not in [".env", ".env.example", ".gitignore"]):
                    continue
                if f == output_zip or f.endswith(".zip"):
                    continue

                filepath = os.path.join(root, f)
                arcname = os.path.relpath(filepath, ".")
                zf.write(filepath, arcname)
                count += 1

    dur = time.time() - start_t
    size_mb = os.path.getsize(output_zip) / (1024 * 1024)
    print(f"[OK] Distribution package created successfully!")
    print(f"     Path: {os.path.abspath(output_zip)}")
    print(f"     Files: {count}")
    print(f"     Size: {size_mb:.2f} MB")
    print(f"     Time: {dur:.2f}s")
    return output_zip

if __name__ == "__main__":
    create_distribution_zip()
