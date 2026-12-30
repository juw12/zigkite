# Zigkite: how it looks and why

The look is **Trunnion Workshop** from [my theme library](https://juw12.github.io/themes). I picked it because Zigkite is about a job on a workbench: an order, a budget, a sample to check. The theme is a cool shop-floor grey with one rust colour and narrow IBM Plex headings.

## The idea

One order is one job ticket. A ticket is a sheet of white paper with a dark frame, ruled in four columns: the label, two columns of content, and what you can do. Every screen uses the same sheet, so the homepage, the workspace, the Google version and the printed page look like one product.

The rust line is the budget. It runs through every supplier's bar, so you can see who goes over before you read a number.

A supplier's answer is read, never rewritten. Each number stands next to the words it came from, in quotation marks and in IBM Plex Mono. If a price could be for one unit or for all of them, the blank stays empty and the page says so.

## Colours

| Name | Value | Used for |
|---|---|---|
| `--bg` | `#f3f4f5` | the page |
| `--surface` | `#ffffff` | the ticket |
| `--ink` | `#15181c` | text, frames, bars, the chosen step |
| `--muted` | `#5b6570` | small notes, the sum that does not win |
| `--line` | `#d7dbdf` | thin rules |
| `--accent` | `#b3460e` | the one button, links, the budget line, ticks |
| `--pass` | `#2e6b39` | a passed sample |
| `--fail` | `#a3261b` | over budget, a failed sample |

`--pass` and `--fail` are the only two colours that are not in the theme. They never appear without words beside them. Corners are `4px`.

## Letters

- Headings and big numbers: IBM Plex Sans Condensed, bold.
- Text: IBM Plex Sans.
- Numbers you type and words quoted from a message: IBM Plex Mono.
- Until the headings font has arrived, `Condensed Stand-in` takes its place: Arial squeezed to the same width and height, so nothing jumps when the real letters come in.

The font files sit on our own site, so no visitor data goes to a font service.

## The first screen

- On a laptop the headline is one line, exactly as wide as the ticket under it, and the whole comparison fits above the fold at 1280 x 800.
- On a phone the order is: quantity, answer, ruler, both suppliers, then the explanation and the buttons. The answer and the first row of bars are on the first screen.
- The small mark on the ruler is the quantity where the answer changes. The thumb hides it when the two would touch.
- Every section on the page starts its second column on the same line (`--second`).
- Long sums get smaller letters (`--chars`), so six figures and cents stay inside their column.
- While a number is wrong, both sums are grey: neither supplier leads.

## Marks on the form

| Mark | Meaning | Examples |
|---|---|---|
| empty box | nothing there yet | Test pending, Still to ask |
| half box | started, or not certain | Below target, an estimate, Ready to decide |
| tick | done or confirmed | Terms entered, Sample passed |
| cross | a clear no | Sample failed, over budget, Not now |

The same words always get the same mark, on every step.

## Rules to keep

1. One solid rust button on a screen. Every other action is underlined text.
2. The rust button is as wide as its box: the whole fourth column on a laptop, the whole ticket on a phone. It never changes width from step to step.
3. Never round a corner more than `4px`. No shadows, gradients, glass, pills or icon circles.
4. No small capital labels over headings, no coloured stripes down the side of a box, no rows of three equal cards.
5. A mark on a paper form shows a state: empty box, half box, tick, cross. The word stands next to it.
6. Real numbers in the examples, and the words "made-up" where they are made up.
7. Say it in plain words. "Free until 21 Jan 2027", not "Trial active". One word for one thing: units and supplier, on the homepage and in the workspace. Zigkite is for any product that is made in batches, so no page speaks as if everything were printed. The bars are plain, not book spines.
8. Things you press are at least 44 px high with a mouse and 48 px with a finger. A checkbox stays small, its press area does not.
9. Narrow screens stack the four columns in reading order. Nothing scrolls sideways.
10. An error stands next to the button that caused it. In a dialog the field with the error is never under the fixed header (`scroll-padding`).
11. An amount never breaks between the currency and the number.
12. Print keeps the frame and drops the buttons. One step fits one A4 page.
13. What a message leaves out becomes one line: "Still to ask", with the question ready to copy.
14. One action per line of the ticket. Two only where there are really two ways on, such as "Add quote" and "Ask for a quote".
15. A price for one piece always shows its cents, so prices under each other line up. A sum shows cents only when it has them.
16. When a file or the saved orders do not open, the page says so in one sentence with "Reload" beside it. It never stays on "Opening workspace…".

## The logo

The kite keeps its shape. Only its colours changed, to ink, grey and rust, so it fits the theme. `kite.svg` is the same picture, for links from before 23 Dec 2026. `icon-180.png` and `favicon.ico` are made from it for phones and old browsers, and every picture outside this site comes from `brand/make.py`.
