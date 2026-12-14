# Sources for js/data/features.js

Decision: convo v0.5, question 3 (Jimmy: "just qualify those facts; fine if not fully sourced").

The landmark, river and volcano facts in `js/data/features.js` (about 60) are **common-knowledge facts**. Where they came from is listed in the header of that file: Wikipedia infoboxes, Smithsonian Global Volcanism Program, USGS, Britannica, plus Natural Earth for river lines (public domain). They are **not individually verified** and most have no row in a research `facts.md`. We chose not to chase each one down.

What this means in practice:
- Child text stays modest: short, present tense, at most 12 words, no precise numbers where a rounder idea does.
- Past dates are "about" (for example "about 45 years ago"). No exact years appear in anything a child reads or hears.
- Real earthquake dots show only a place on a plate edge with "A big shake long ago" and "Plates met here" (convo v0.5 q1). The dot size uses a magnitude from the USGS list, which is never shown.
- If a fact looks wrong, fix it in `features.js` and say so in the commit.
- A grown-up reviewing the app should treat these as "good enough for ages 5 to 7", not as reference data.
