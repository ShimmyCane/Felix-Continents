# Content review

Date: 2026-12-14. Decisions from convo v0.5. Enforced by `node tests/content_lint.test.js` (Node, no browser).

## Rules
1. Guide lines (`steps[].guide` in each lesson) are at most 14 words (emoji do not count).
2. Scary-word list: die, died, dead, death, kill, killed, disaster, destroy, destroyed, scary, deadly, victim, victims, tsunami toll. None appears in child text.
3. Years: any four-digit year (1000 to 2099) in child text must come right after "about". Past moments are approximate. Prefer "about 40 years ago".
4. Real earthquake dots show only the place on a plate edge: no year, name or story fields, no year in ids.
5. Emoji: no broken surrogate halves, no replacement characters, and no line made only of emoji where a sentence is expected.
6. Feature blurbs are at most 12 words. Facts are common knowledge sourced in the `features.js` header, not individually verified (`research/features_sources.md`).
7. Go-further `checked` is a real date only for pages truly opened (4 Wikipedia pages, 2026-12-14); otherwise "not yet opened".

## Findings (this review)
- 15 earthquake entries carried exact years and names (1906 to 2025): now plate-edge dots only.
- 4 volcano blurbs had exact years (1943, 1980, 1991, 2010): now "about N years ago".
- About 60 landmark, river and volcano facts lack a facts.md row: qualified in the header, no chase.
- 70 go-further links said "checked: 2026-12-11" although only Wikipedia was opened: relabelled.
- YouTube "Made for kids" is unconfirmed: noted in the link text and `research/link_status.md`.
- Still open: a grown-up should open the non-Wikipedia links before they go in the gate sheet.
