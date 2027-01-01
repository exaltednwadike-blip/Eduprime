"""Check study notes: python study-notes/template/check.py <topics.json> [note names...]
Fills in the link and course lines, turns href="note:<slug>" into the topic's page, then lists problems.
A note is ready when it says OK. Pattern: objectives, introduction, study notes, key exam points, clinical scenarios."""
import json, pathlib, re, sys
from html.parser import HTMLParser

root = pathlib.Path(__file__).resolve().parents[1]
all_topics = json.load(open(sys.argv[1], encoding="utf8"))
topics = {t["id"]: t for t in all_topics}
names = sys.argv[2:] or [p.stem for p in sorted((root / "notes").glob("*.html"))]
topic_of = {t["slug"]: t["id"] for t in all_topics if t.get("slug")}
for p in (root / "notes").glob("*.html"):
    if m := re.search(r"<!--\s*topic:\s*(\S+)", p.read_text(encoding="utf8")): topic_of[p.stem] = m.group(1)
CLASSES = {"box", "key", "trap", "clin", "h", "two", "flow", "photo", "small", "credit", "more"}
TAGS = set("div p b i ul ol li h2 h3 table thead tbody tr th td span sub sup br figure figcaption img a".split())
VOID = {"br", "img"}
HEADINGS = ["Introduction", "Study notes", "Key exam points", "Clinical scenarios"]
page = lambda t: f"/dashboard/study-hub/{t['sid']}/{t['cid']}/{t['id']}"

class Check(HTMLParser):
    def __init__(self):
        super().__init__(); self.stack = []; self.bad = []; self.text = []; self.h2 = []; self.photos = self.credits = self.more = 0
    def handle_starttag(self, tag, attrs):
        a = dict(attrs); classes = (a.get("class") or "").split()
        if tag not in TAGS: self.bad.append(f"tag <{tag}> not allowed")
        self.bad += [f"class {c} has no style" for c in classes if c not in CLASSES]
        if tag == "img":
            self.photos += 1
            if not a.get("alt"): self.bad.append("picture needs alt text")
            if not re.match(r"https://(upload|thumb)\.wikimedia\.org/wikipedia/commons/", a.get("src") or ""): self.bad.append(f"picture is not from Wikimedia Commons: {a.get('src')}")
            if "figure" not in self.stack: self.bad.append("picture must sit inside <figure class=photo>")
        if "credit" in classes: self.credits += 1
        if "more" in classes: self.more += 1
        if tag == "a" and not re.match(r"https://|/dashboard/", a.get("href") or ""): self.bad.append(f"bad link {a.get('href')}")
        if tag == "h2": self.h2.append("")
        if tag not in VOID: self.stack.append(tag)
    def handle_endtag(self, tag):
        if tag in VOID: return
        if not self.stack or self.stack[-1] != tag: self.bad.append(f"</{tag}> closes {self.stack[-1:] or 'nothing'}")
        if tag in self.stack:
            while self.stack.pop() != tag: pass
    def handle_data(self, d):
        self.text.append(d)
        if self.stack and self.stack[-1] == "h2": self.h2[-1] += d

failed = 0
for name in names:
    p = root / "notes" / f"{name}.html"
    raw = p.read_text(encoding="utf8"); bad = []
    meta = dict(re.findall(r"<!--\s*(topic|link|title|course):\s*(.*?)\s*-->", raw))
    body = re.sub(r"<!--[\s\S]*?-->\s*", "", raw).strip()
    def resolve(m):
        t = topics.get(topic_of.get(m.group(1), ""))
        if not t or m.group(1) == name: bad.append(f"no other note called {m.group(1)}"); return m.group(0)
        return f'href="{page(t)}/notes"'
    body = re.sub(r'href="note:([^"]+)"', resolve, body)
    t = topics.get(meta.get("topic", ""))
    if not t: bad.append("topic id not in the app")
    else:
        head = [f"topic: {t['id']}"] + ([f"link: https://www.eduprime.com.ng{page(t)}"] if t["questions"] else []) + [f"title: {meta.get('title', t['name'])}", f"course: {meta.get('course') or t['course']}"]
        p.write_text("".join(f"<!-- {h} -->\n" for h in head) + f"\n{body}\n", encoding="utf8", newline="\n")
    c = Check(); c.feed(body); bad += c.bad
    if c.stack: bad.append(f"never closed: {c.stack}")
    text = " ".join(c.text); words = len(text.split())
    if not body.startswith('<div class="box key"><b class="h">Learning objectives</b>'): bad.append("must open with the learning objectives box")
    if c.h2 != HEADINGS: bad.append(f"main headings must be {HEADINGS}, found {c.h2}")
    if c.credits != c.photos: bad.append(f"{c.photos} pictures but {c.credits} credits")
    if words < 900: bad.append(f"only {words} words: explain more")
    prose = re.sub(r"<[^>]+>", " ", re.sub(r'<span class="credit">.*?</span>', "", body, flags=re.S))  # licences need the photographer's name
    if m := re.search(r"\b(Dr|Prof|Mr|Mrs)\b\.? ?[A-Z]\w+", prose): bad.append("names a person: " + m.group())
    if m := re.search(r"\bPQ\b|lecturer|lecture (note|slide)|past question", text, re.I): bad.append(f"mentions {m.group()!r}")
    if "\u2014" in text: bad.append("uses a long dash")
    failed += bool(bad)
    print(f"{'FIX' if bad else 'OK '} {name}: {words} words, {c.photos} pictures, {c.more} read-more links" + "".join(f"\n     - {b}" for b in dict.fromkeys(bad)))
sys.exit(1 if failed else 0)
