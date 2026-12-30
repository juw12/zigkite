"""Put the workspace together after you change something in this folder.

    py -3 build_workspace.py

Each file is named after its own contents, so a browser never keeps an old copy by mistake.
It writes:
  ../site/workspace/            the workspace that keeps orders in the browser
  ../site/index.html            only the name of the file that reads a pasted message
  Google-first-line.txt         line 1 for the Google-account version, made from the same parts
"""
import base64
import hashlib
import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
PACKAGE = HERE.parent
WORKSPACE = PACKAGE / "site" / "workspace"
ASSETS = WORKSPACE / "assets"
LIVE = "https://zigkite.pages.dev"
PARTS = ["work.css", "storage.js", "demand.js", "quotes.js", "start.js", "desk.js"]

# The site of 21 Dec 2026 and version 2 of the Google script load these. They are the way back.
OLD_FILES = {
    "desk-59ae10c19c12.js",
    "desk-e4df4ad40400.js",
    "demand-0704883a3991.js",
    "start-74e67f458afc.js",
    "storage-e9ad61435a09.js",
    "work-232b22596f57.css",
    "work-00477a282e2a.css",
}


def still_in_use():
    """Never remove a file that a published Google script loads, or that page stops working."""
    names = set(OLD_FILES)
    for script in HERE.glob("google-*/Code.js"):
        names.update(re.findall(r"/workspace/assets/([\w-]+\.(?:js|css))", script.read_text(encoding="utf-8")))
    return names


def name_parts():
    """Write every part under a name made from its contents, and return what the pages must say."""
    marks = {}
    written = set()
    for part in PARTS:
        body = (HERE / part).read_bytes()
        stem, ending = part.split(".")
        asset = f"{stem}-{hashlib.sha256(body).hexdigest()[:12]}.{ending}"
        (ASSETS / asset).write_bytes(body)
        written.add(asset)
        marks[part] = asset
        marks[part + " integrity"] = "sha384-" + base64.b64encode(hashlib.sha384(body).digest()).decode()
        print(f"{asset}  {len(body):,} bytes")
    return marks, written


def fill(source, marks):
    """Put the names into a page. A mark that nobody filled stops the build."""
    page = (HERE / source).read_text(encoding="utf-8")
    for mark, value in marks.items():
        page = page.replace("{{" + mark + "}}", value)
    if "{{" in page:
        raise SystemExit(f"A placeholder was left in {source}.")
    return page


def point_homepage(marks):
    """The homepage reads a pasted message with the same file as the workspace."""
    home = PACKAGE / "site" / "index.html"
    page, found = re.subn(r'data-reader="[^"]*"', f'data-reader="/workspace/assets/{marks["quotes.js"]}"',
                          home.read_bytes().decode("utf-8"))
    if found != 1:
        raise SystemExit("The homepage must name the reader once.")
    home.write_bytes(page.encode("utf-8"))


def script_line(page):
    """The Google script keeps its page as one line of text."""
    text = json.dumps(page, ensure_ascii=False)
    text = text.replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
    return "const SHELL = " + text + ";\n"


def main():
    marks, written = name_parts()

    device = fill("index.html", marks)
    (WORKSPACE / "index.html").write_bytes(device.encode("utf-8"))
    point_homepage(marks)

    # Both versions show the same version history, so it is written once, in index.html.
    history = re.search(r'<script id="releaseHistory" type="application/json">(.*?)</script>', device, re.S)
    account = fill("account.html", {**marks, "site": LIVE, "releases": history.group(1)})
    (PACKAGE / "source" / "Google-first-line.txt").write_bytes(script_line(account).encode("utf-8"))

    for path in ASSETS.iterdir():
        if path.name not in written | still_in_use():
            path.unlink()
            print("removed older build", path.name)


if __name__ == "__main__":
    main()
