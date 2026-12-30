"""What the design must keep: one look at every rule a visitor would notice when it breaks.

    python tests/check_layout.py                              the folder site/ of this repository
    python tests/check_layout.py https://zigkite.pages.dev    any address, for example what is live
    python tests/check_layout.py --engine webkit              the engine of an iPhone
    python tests/check_layout.py --only homepage              one half: homepage or workspace

Each line is one rule. The check stops with exit code 1 when one of them is broken.
"""
import argparse
import functools
import re
import sys
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

SITE = Path(__file__).resolve().parent.parent / "site"
LAPTOP = {"width": 1280, "height": 800}
PHONE = {"width": 390, "height": 844}
SMALL = {"width": 320, "height": 568}
STEPS = ("Validate", "Overview", "Quotes", "Quality", "History")
ACCENT = "rgb(179, 70, 14)"

SHIFTS = """
window.shifted = 0;
new PerformanceObserver(list => {
  for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.shifted += entry.value;
}).observe({type: 'layout-shift', buffered: true});
"""
BOX = "e => { const b = e.getBoundingClientRect(); return {x: b.left, y: b.top + scrollY, right: b.right, bottom: b.bottom + scrollY, width: b.width, height: b.height}; }"
INK = "e => { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return {x: b.left, right: b.right, width: b.width, lines: Math.round(b.height / parseFloat(getComputedStyle(e).lineHeight))}; }"
SMALL_TARGETS = """least => [...document.querySelectorAll('a, button, summary, select, textarea, input')].filter(e => {
  const b = e.getBoundingClientRect();
  if (!b.width || !e.checkVisibility({visibilityProperty: true})) return false;
  if (e.tagName === 'A' && e.closest('p, li, dd') && getComputedStyle(e).display === 'inline') return false;
  return b.width < least - .5 || b.height < least - .5;
}).map(e => `${e.tagName.toLowerCase()}#${e.id || (e.textContent || '').trim().slice(0, 24)} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`)"""
TWO_PRICES = "Hi! For the photo zine, A5, 32 pages:\nPaper Kiln: $3.85 each, minimum 50 pcs, setup and freight $115 total.\nFold House: $3.40 each, minimum 250 pcs, setup and freight $95 total.\nThanks"
TURNING_POINT = r"""() => [...document.querySelectorAll('#ticket p')].some(e => {
  const b = e.getBoundingClientRect();
  return /^(From|At) [\d,]+ .*needs less\.$/.test(e.innerText.trim()) && e.checkVisibility() && b.top >= 0 && b.bottom <= innerHeight;
})"""
SOLID = """accent => [...document.querySelectorAll('a, button')].filter(e => e.checkVisibility() && getComputedStyle(e).backgroundColor === accent)
  .map(e => ({name: e.textContent.trim(), width: e.getBoundingClientRect().width, room: (() => {
    const box = e.parentElement, look = getComputedStyle(box);
    return box.clientWidth - parseFloat(look.paddingLeft) - parseFloat(look.paddingRight);
  })()}))"""


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *words):
        pass


def arrive_late(route):
    """A file that takes a moment, as on a real connection: the page is drawn before it is there."""
    time.sleep(.6)
    route.continue_()


def serve(folder):
    server = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(folder)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{server.server_port}"


class Check:
    def __init__(self, browser, address):
        self.browser = browser
        self.address = address
        self.broken = 0

    def say(self, rule, good, found=""):
        self.broken += not good
        print(("ok      " if good else "BROKEN  ") + rule + ("" if good else f"  ->  {found}"), flush=True)

    def open(self, path, size, block=(), slow=()):
        phone = size["width"] < 600
        context = self.browser.new_context(
            viewport=size, device_scale_factor=2 if phone else 1, has_touch=phone, reduced_motion="reduce",
            **({"is_mobile": phone} if self.browser.browser_type.name != "firefox" else {}))
        context.add_init_script(SHIFTS)
        page = context.new_page()
        page.set_default_timeout(60000)  # a busy PC is slow, and slow is not broken
        for pattern in block:
            page.route(pattern, lambda route: route.abort())
        for pattern in slow:
            page.route(pattern, arrive_late)
        page.goto(self.address + path, wait_until="load", timeout=90000)
        page.wait_for_timeout(900)
        return page

    def sideways(self, page):
        return page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")

    def homepage(self):
        page = self.open("/", LAPTOP)
        ticket = page.locator("#ticket").evaluate(BOX)
        headline = page.locator("#pitch").evaluate(INK)
        self.say("laptop: the whole comparison and its button are on the first screen", ticket["bottom"] <= LAPTOP["height"], f"ends at {ticket['bottom']:.0f} of {LAPTOP['height']}")
        self.say("laptop: the headline is one line, as wide as the comparison", headline["lines"] == 1 and abs(headline["width"] - ticket["width"]) <= 6, f"{headline['lines']} lines, {headline['width']:.0f} px beside {ticket['width']:.0f} px")
        marks = page.locator("#flips b").all_text_contents() if page.locator("#flips").count() else []
        self.say("the ruler marks the quantity where the answer changes", marks == ["from 278"], marks)
        page.fill("#extraA", "0")
        page.fill("#units", "300")
        self.say("a price each always shows cents", page.locator("#eachA").inner_text() == "$4.00 a unit", page.locator("#eachA").inner_text())
        page.click("#again")
        for amount in ("9000", "25000", "99999"):
            page.fill("#units", amount)
            page.wait_for_timeout(150)
            edge = page.locator("#ticket").evaluate(BOX)["right"] - 2
            sums = {side: page.locator(f"#cash{side}").evaluate(INK) for side in "AB"}
            self.say(f"laptop: the sums for {int(amount):,} units stay in their column", all(ink["right"] <= edge - 8 for ink in sums.values()), f"{ {side: round(edge - ink['right']) for side, ink in sums.items()} } px to the edge")
        page.focus("#slide")
        page.keyboard.press("End")
        self.say("the slider never leads to a quantity the form refuses", page.locator("#problem").is_hidden(), page.input_value("#units"))
        page.click("#again")
        page.fill("#priceB", "")
        colours = page.evaluate("[...'AB'].map(side => getComputedStyle(document.querySelector('#cash' + side)).color)")
        self.say("while a number is missing neither supplier leads", colours[0] == colours[1], colours)
        self.say("laptop: nothing moves while the homepage loads", page.evaluate("shifted") < .05, page.evaluate("shifted"))
        page.context.close()

        page = self.open("/", PHONE)
        shelf = page.locator("#shelfA").evaluate(BOX)
        self.say("phone: the answer, the slider and the first supplier are on the first screen", shelf["y"] <= 660, f"the first supplier starts at {shelf['y']:.0f} of {PHONE['height']}")
        self.say("phone: the headline takes two lines", page.locator("#pitch").evaluate(INK)["lines"] == 2, page.locator("#pitch").evaluate(INK)["lines"])
        self.say("phone: nothing moves while the homepage loads", page.evaluate("shifted") < .05, page.evaluate("shifted"))
        self.say("phone: everything you can press is big enough for a thumb", not page.evaluate(SMALL_TARGETS, 44), page.evaluate(SMALL_TARGETS, 44))
        page.fill("#extraB", "75")
        page.locator("#extraB").evaluate("e => e.scrollIntoView({block: 'center'})")
        self.say("phone: with the last number you type, the turning point is on the screen", page.evaluate(TURNING_POINT), page.locator("#ticket").inner_text()[-260:])
        page.fill("#message", TWO_PRICES)
        page.get_by_text("Compare these two").click()
        expect(page.locator('#whose')).to_have_text(re.compile(r'^From your message'))
        sides = [[page.input_value(f"#{field}{side}") for field in ("name", "price", "min", "extra")] for side in "AB"]
        self.say("two prices in one message go side by side with one press", sides == [["Paper Kiln", "3.85", "50", "115.00"], ["Fold House", "3.40", "250", "95.00"]], sides)
        page.fill("#message", "Softcover: 200 pcs $3.20 each\nHardcover: 200 pcs $5.10 each\nSetup $60, shipping $40")
        page.wait_for_timeout(900)
        self.say("a price list of one supplier stays one quote", page.locator("#keep").inner_text() == "Save this quote", page.locator("#keep").inner_text())
        page.context.close()

        page = self.open("/", SMALL)
        label = page.locator('label[for="units"]').evaluate(INK)
        self.say("smallest phone: \"Units you need\" stays on one line", label["lines"] == 1, f"{label['lines']} lines")
        self.say("smallest phone: no scrolling sideways", self.sideways(page) <= 0, self.sideways(page))
        page.context.close()

    def workspace(self):
        for name, size in (("laptop", LAPTOP), ("phone", PHONE)):
            page = self.open("/workspace/", size, slow=["**/desk-*.js"])
            page.wait_for_selector('[data-do="tryDemand"]')
            page.wait_for_timeout(500)
            moved = page.evaluate("shifted")
            self.say(f"{name}: nothing jumps while the workspace opens", moved < .05, round(moved, 4))
            words = page.locator("main").inner_text()
            self.say(f"{name}: the practice prices each show cents", "200 at $4.00, plus $60" in words and "300 at $3.60, plus $90" in words, [line for line in words.splitlines() if " at $" in line])
            if name == "phone":
                self.say("phone: everything on the welcome page is big enough for a thumb", not page.evaluate(SMALL_TARGETS, 44), page.evaluate(SMALL_TARGETS, 44))
            page.locator('[data-do="tryDemand"]:visible').first.click()
            for step in STEPS:
                page.locator(f'[data-do="{step}"]:visible').first.click()
                page.wait_for_timeout(250)
                solid = page.evaluate(SOLID, ACCENT)
                self.say(f"{name}: one solid button on {step}", len(solid) <= 1, [entry["name"] for entry in solid])
                if name == "phone":
                    self.say(f"phone: the solid button on {step} is as wide as its box", all(entry["width"] >= entry["room"] - 2 for entry in solid), solid)
                self.say(f"{name}: no scrolling sideways on {step}", self.sideways(page) <= 0, self.sideways(page))
            page.context.close()
        page = self.open("/workspace/#compare?need=200&quote=%5B%22Paper%20Kiln%22%2C4%2C200%2C60%5D&quote=%5B%22Fold%20House%22%2C3.6%2C300%2C90%5D", PHONE)
        page.get_by_label("Product name").fill("Photo zine")
        page.get_by_role("button", name="Save to my workspace").click()
        expect(page.locator('#cloudMessage')).to_have_text(re.compile(r'^Saved'))
        page.wait_for_timeout(300)
        note, bar = page.locator("#cloudMessage").evaluate(INK), page.locator(".top").evaluate(BOX)
        self.say("phone: what the top bar says about saving takes two lines at most", note["lines"] <= 2 and bar["height"] <= 120, f"{note['lines']} lines, the bar is {bar['height']:.0f} px high")
        page.context.close()
        for part in ("quotes", "demand", "storage", "desk"):
            page = self.open("/workspace/", LAPTOP, block=[f"**/{part}-*.js"])
            page.wait_for_timeout(600)
            said = "Could not load the editor" in page.locator("body").inner_text()
            way_out = page.locator("#reload").is_visible()
            self.say(f"a missing {part} file is said in words, with a Reload button", said and way_out, f"sentence {said}, button {way_out}")
            page.context.close()


def main():
    options = argparse.ArgumentParser()
    options.add_argument("address", nargs="?")
    options.add_argument("--engine", choices=["chromium", "webkit", "firefox"], default="chromium")
    options.add_argument("--only", choices=["homepage", "workspace"])
    chosen = options.parse_args()
    address = (chosen.address or serve(SITE)).rstrip("/")
    with sync_playwright() as playwright:
        browser = getattr(playwright, chosen.engine).launch()
        check = Check(browser, address)
        for part in ("homepage", "workspace"):
            if chosen.only in (None, part):
                getattr(check, part)()
        browser.close()
    print(f"{check.broken} broken" if check.broken else "Every rule holds.")
    return 1 if check.broken else 0


if __name__ == "__main__":
    sys.exit(main())
