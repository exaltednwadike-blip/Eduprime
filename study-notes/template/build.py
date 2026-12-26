"""Turn notes/<name>.html into pdf/<name>.pdf with the EduPrime look.

Usage: python study-notes/template/build.py trigeminal-nerve
First lines of a note, one comment each: topic (its id in the app), link (its page in the app, only when the topic has questions), title, course. Never name the lecturer.
To put a note in the app: Admin -> Study notes -> Upload notes (saved as a draft), preview, publish.
"""
import base64, os, pathlib, re, subprocess, sys, tempfile
ROOT = pathlib.Path(__file__).resolve().parent.parent
BROWSERS = [r"C:\Program Files\Google\Chrome\Application\chrome.exe", r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"]
name = sys.argv[1]
body = (ROOT / "notes" / f"{name}.html").read_text(encoding="utf8")
meta = dict(re.findall(r"<!--\s*(topic|link|title|course):\s*(.*?)\s*-->", body))
logo = base64.b64encode((ROOT.parent / "public" / "logo-mark-light.png").read_bytes()).decode()
css = (ROOT / "template" / "note.css").read_text(encoding="utf8")
practice = f'<a class="practice" href="{meta["link"]}">Practise past questions on this topic →<small>{meta["link"].split("/dashboard")[0].removeprefix("https://")}</small></a>' if meta.get("link") else ""
body = body.replace('href="/', 'href="https://www.eduprime.com.ng/')
page = f"""<!doctype html><html lang="en"><meta charset="utf-8"><title>{meta['title']} | EduPrime</title><style>{css}</style>
<header><img src="data:image/png;base64,{logo}" alt="EduPrime"><div class="t"><small>EduPrime Study Notes · {meta['course']}</small><h1>{meta['title']}</h1></div></header>
{body}
{practice}</html>"""
out = ROOT / "pdf" / f"{name}.pdf"
out.parent.mkdir(exist_ok=True)
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
    src = pathlib.Path(tmp) / "note.html"
    src.write_text(page, encoding="utf8")
    exe = next(b for b in BROWSERS if os.path.exists(b))
    subprocess.run([exe, "--headless=new", "--disable-gpu", f"--user-data-dir={tmp}/p", "--no-pdf-header-footer", "--virtual-time-budget=20000", f"--print-to-pdf={out}", src.as_uri()], check=True, timeout=60, capture_output=True)
print(out, out.stat().st_size // 1024, "KB")
