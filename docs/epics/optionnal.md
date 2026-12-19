# Optional epics

Epics taken out of the roadmap steps: no other epic depends on them. Do them when there is time; each can be moved back into its step if it becomes needed. Same usage as the step files: copy one epic section into a new Claude session.

Roadmap steps 7 (accounts) and 8 (Android) are optional as whole steps and stay in their own files.

---

## Optional: Shareable result card

Project: grid-duel, a free two-player web board game inspired by Flockade. Optional epic, taken out of its roadmap step.
Read first: CLAUDE.md, docs/reference/PLAN.md (sections 2, 7, 9), RULES.md.
Skills to use: frontend-design, seo.
Depends on: epic 3.1. Present a plan for this epic and wait for validation before coding.

### Goal
At match end the player can save or share an image of the result.

### Behaviours (target for tests and checks)
- A card showing the result, round scores and the board, built from design tokens, translation strings and the asset manifest (so a reskin changes it without code). Layouts tolerate strings 30 to 40 percent longer.
- Image rendering approach chosen in the plan (library choice recorded in README.md with its licence; ask if unclear). Download button and the browser's share sheet when available.
- No personal data on the card beyond an optional nickname the player already set.
- It doubles as the Open Graph image where that makes sense: decide in the plan whether a per-match image needs a server route, or whether the static image from step 1b stays and the card is only user-shared.
- The card text is the product's placeholder names from the translation files, never the original's words.

### Done when
Tests check card generation for each outcome (win, loss, draw, tie) and each board size and that no text is hard-coded. `npm test` passes.

### Out of scope
Social network integrations beyond the share sheet.

---

## Optional: Long-tail content pages

Project: grid-duel, a free two-player web board game inspired by Flockade. Optional epic, taken out of its roadmap step.
Read first: CLAUDE.md, docs/reference/PLAN.md (sections 2, 7, 9, 13), RULES.md, docs/reference/flockade-rules.md.
Skills to use: seo, frontend-design.
Depends on: epic 4.2 and the existing content pages. Present a plan for this epic and wait for validation before coding.

### Goal
One page per blessing and a strategy page, to catch long-tail searches.

### Behaviours (target for checks)
- One page per blessing (and per Shepherd), generated from the catalog and translation files so they never drift from the rules: effect, resolution order, interactions, a short example, and a link to play.
- A strategy page, drafted for the user to approve, whose claims are backed by the simulation report (step 1, epic 1.9) and not by opinion. Facts that may have changed are checked against sources.
- Per-piece pages only if the user decided on character names and lore (PLAN section 13).
- All pages in the `en` folder with title, description, headings, structured data, internal links, sitemap entries and the non-affiliation line.

### Done when
Pages build, a test checks that each blessing in the catalog has a page and that metadata is complete, and the audit is attached. `npm test` passes.

### Out of scope
Other languages (step 6).

---

## Optional: Public changelog and feedback channel

Project: grid-duel, a free two-player web board game inspired by Flockade. Optional epic, taken out of its roadmap step.
Read first: CLAUDE.md, docs/reference/PLAN.md (sections 7, 8, 10).
Depends on: epic 4.2. Present a plan for this epic and wait for validation before coding.

### Goal
Players can see what changed and tell us what they think.

### Behaviours (target for checks)
- A public changelog page, built from a file in the repository, and a rule for adding entries (a rule or balance change is always listed).
- A feedback channel: a one-field form or a Discord link (the user picks). A form must not collect personal data without the notice covering it.
- Linked from the footer and the result screen.

### Done when
The pages are published and linked, and a test checks the links. `npm test` passes.

### Out of scope
A support desk or ticketing tool.
