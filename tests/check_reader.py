"""The message reader checked inside a browser: Chromium, WebKit (Safari) or Firefox.

    python tests/check_reader.py                     Chromium, the reader in source/quotes.js
    python tests/check_reader.py --engine webkit     the engine of an iPhone
    python tests/check_reader.py --reader old.js     another version, to compare two of them

It uses the same messages and the same rules as check_reader.js and stops with exit code 1 on a wrong or a missing figure.
"""
import argparse
import json
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent


def main():
    options = argparse.ArgumentParser()
    options.add_argument("--engine", choices=["chromium", "webkit", "firefox"], default="chromium")
    options.add_argument("--reader", type=Path, default=HERE.parent / "source" / "quotes.js")
    chosen = options.parse_args()
    messages = json.loads((HERE / "reader-messages.json").read_text(encoding="utf-8"))
    with sync_playwright() as playwright:
        browser = getattr(playwright, chosen.engine).launch()
        page = browser.new_page()
        page.set_content("<!doctype html><title>Message reader</title>")
        page.add_script_tag(content=chosen.reader.read_text(encoding="utf-8"))
        page.add_script_tag(content=(HERE / "check_reader.js").read_text(encoding="utf-8"))
        result = page.evaluate("file => checkReader(window.ZigkiteQuotes, file)", messages)
        browser.close()
    print(result["report"])
    return 1 if result["failed"] else 0


if __name__ == "__main__":
    sys.exit(main())
