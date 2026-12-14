# Felix Continents — convo v0.5

**Date:** 2026-12-14
**Asked by:** Claude · **Answers:** Jimmy (answer page: `node tools/build_answer_app.js "convo/convo v0.5.md"`, then open `tools/answer_app.html`)
**Status:** open. From the content and reading-level review (`research/link_status.md`, report C1).

## 1. Content decisions

1. **Real earthquake pins.** `js/data/features.js` has 15 famous real earthquakes (with years) that show as tappable dots in Shaky Ground. Question 10 of v0.3 promised "no real event stories". **Proposal:** keep the dots but show only the place on a plate edge and "a big shake long ago" with no year and no name, or drop them. Which: (a) keep as is, (b) plate-edge dots without years or stories, (c) drop the quake dots?
   A: Yes (proposal b: plate-edge dots, no years or stories)
2. **Exact years.** Volcano and earthquake years are written exactly (e.g. 1980). The rule says past dates are "about". **Proposal:** write "about 40 years ago" style or "about 1980" everywhere. OK?
   A: Yes
3. **Landmark, river and volcano facts sourced only in a file header.** About 60 facts in `features.js` are not in a research `facts.md` row. **Proposal:** let the review agent add a `facts.md` row for each, with honest link status. OK?
   A: Just qualify those facts; fine if not fully sourced
4. **Link checks.** Go-further links say "checked: 2026-12-11" but only Wikipedia pages were ever opened here; the rest are "search". The YouTube volcano video's "Made for kids" status is also unconfirmed. **Proposal:** relabel them "not yet opened" until you approve hosts (`research/hosts_to_allow.md`) or open them yourself.
   A: OK
5. **Content lint test and review file.** **Proposal:** add `tests/content_lint.test.js` (word counts, scary-word list, "about" on dates) and `research/00_curriculum/content_review.md`. OK?
   A: Yes
