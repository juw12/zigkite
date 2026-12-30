# Zigkite

Compare supplier quotes by the cash you actually need, then keep the order, the sample and the decision in one place. For small brands that have their products made in batches.

**Live: https://zigkite.pages.dev**

![Demo with made-up suppliers: the cheaper unit price needs more cash, then a pasted message is read](media/demo.gif)

## What it does

- **Compares two suppliers** on the total: units you have to order (your quantity or their minimum), times the price, plus setup and freight.
- **Reads a supplier's message** in English or Indonesian with fixed rules, on your device. Unclear prices stay empty and the page says so.
- **Keeps an order** through five steps: price test, plan, quotes, sample, decision. The workspace saves in your browser, with no sign-in.

It never places an order and never writes to a supplier.

## Run it

Needs Python 3. There is nothing to install.

    python serve.py

After a change in `source/`:

    python source/build_workspace.py

## Tests

    node tests/prices.test.js ../source/quotes.js
    node tests/reader.test.js source/quotes.js
    node tests/request.test.js source/quotes.js
    node tests/whole-orders.test.js
    node tests/check_reader.js

`tests/check_layout.py` and `tests/check_reader.py` also need Playwright.

## Folders

| Folder | What |
|---|---|
| `site/` | the website. `site/workspace/` is built from `source/` |
| `source/` | the workspace and the message reader |
| `tests/` | prices, reader, layout |
| `design.md` | how it looks and why |

This is a public copy of the site and workspace. The server script of the Google-account version is not included.

The IBM Plex fonts are under the SIL Open Font License, see `site/fonts/OFL-IBM-Plex.txt`.

Built by [Juwen Lie](https://juwenlie.pages.dev).
