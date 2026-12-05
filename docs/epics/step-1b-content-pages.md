# Roadmap step 1b: content pages indexed (5 epics)

How to use: copy one epic section (from its `##` heading to the next `---`) into a new Claude session. Do the epics in order. Roadmap definition of done: `docs/reference/PLAN.md` section 11, step 1b. Requires step 1 to be complete.

---

## Epic 1b.1: Astro site with the game embedded

Project: grid-duel, a free two-player web board game inspired by Flockade. Roadmap step 1b (content pages indexed), epic 1b.1 of 5.
Read first: CLAUDE.md, docs/reference/PLAN.md (sections 2, 4, 7, 9), RULES.md.
Skills to use: vue-best-practices, frontend-design, seo.
Depends on: roadmap step 1 (client and deployment). Present a plan for this epic and wait for validation before coding.

### Goal
An Astro site that serves real HTML pages and embeds the existing Vue game, with the locale structure ready.

### Behaviours (target for checks)
- A new workspace package for the site (neutral name). The Vue game is embedded as an island and still plays a full solo match.
- Pages live in one folder per locale from the start (`en` only for now), PLAN section 9.
- Shared design tokens and the same translation files as the game: no displayed name is hard-coded in a page.
- A header and footer shared by all pages, the footer carrying the non-affiliation line ("not affiliated with Massive Monster or Devolver Digital").
- `npm run build` outputs static HTML. A test checks that the built home page contains its main text without running JavaScript.
- The existing deployment (step 1, epic 1.13) publishes the site.

### Rule decisions and measures
- Astro 7.4 (`astro`, `@astrojs/vue`, `@astrojs/check`; MIT), static output, `redirects: { '/': '/en/' }` for the root (a static redirect page: a client-side `meta refresh`, no status code).
- Package: `packages/site` (`@game/site`). Pages in `src/pages/en/`; layout in `src/layouts/Layout.astro`; the game is `src/components/SoloGame.vue` as a `client:only="vue"` island with `src/vue-app.ts` as the `appEntrypoint` (installs `vue-i18n`).
- The game's root element is now a `div`: the host page (the site, or the client's own `index.html`) owns the `main` landmark, so the island does not nest a second one.
- Shared with the game: design tokens and base CSS (imported from `@game/client`), the translation file (product and piece names). The site's own text is in `packages/site/src/i18n/en.ts`.
- Not done, because step 1 is not complete: the existing deployment (1.13) does not exist yet, so nothing publishes the site. `npm run build` outputs the static site.
- Verified: Vitest builds the site and checks the built HTML (text without JavaScript, layout, tokens, locale folders, redirect, island, single landmark and h1, the bot worker in the build), and Playwright plays a whole match from the home page at 360 px and 1280 px.

### Delivered interface (used by 1b.2 and later)
`npm run build` (root) builds `packages/site/dist`. `t(key)` in `packages/site/src/i18n/index.ts` reads the site messages and the game's under `game.`. `Layout.astro` takes `title` and `description`. Test helpers in `packages/site/test/built.ts` (`readBuilt`, `builtFiles`, `tagText`, `textOf`) read the built pages; a Vitest global setup builds them once.

### Done when
The site builds, the embedded game plays, the built HTML is readable without JavaScript, and `npm test` passes.

### Out of scope
Page content (1b.2), sitemap and metadata (1b.3), privacy page (1b.4).

---

## Epic 1b.2: Home, rules and FAQ pages

Project: grid-duel, a free two-player web board game inspired by Flockade. Roadmap step 1b, epic 1b.2 of 5.
Read first: CLAUDE.md, docs/reference/PLAN.md (sections 2, 7, 13), RULES.md, docs/reference/flockade-rules.md.
Skills to use: seo, frontend-design.
Depends on: 1b.1 (Astro site). Present a plan for this epic and wait for validation before coding.

### Goal
Three English pages that own the "play online / multiplayer / with friends / against a bot" intent without competing with the wiki on the rules themselves.

### Behaviours (target for checks)
- Home: what the game is, three ways to play (solo available now, friend room and public match marked as coming later), a play button. A factual descriptive sentence may name the original game and Cult of the Lamb, next to the non-affiliation line (PLAN section 2).
- Rules page: our placeholder names, a mapping table to the original's slots, and the differences from the original (from RULES.md: no Trickster+, no betting, interpretations). The tables are generated from the catalog and translation files so they never drift.
- FAQ page with `FAQPage` structured data. Questions drafted for the user to approve.
- No illustration, name or text taken from the original game or the wiki beyond factual descriptions.

### Rule decisions and measures
- Pages (`packages/site/src/pages/en/`): home, rules, FAQ; the header links to all of them. Home title: "Welcome to {name}".
- Tables of the rules page come from `typeRows`, `blessingRows` and `keeperRows` (`src/content/rules.ts`): our names from the game's translation file, descriptions from the site's, the original's names from `src/content/originals.ts`. Tests check one row per catalog effect, unique names, no original name in a description, the type cycle against the original's, and the original names against the frozen copy of the original rules (the unused Trickster+ is the one left out and is listed in the differences).
- The original's names (Flockade, Cult of the Lamb and the piece and blessing names) are allowed only in `data-original` elements; a test strips them from every content page and fails on any name left. The test was mutation-checked.
- FAQ: eight questions drafted for the user to approve: is it free, do I need an account, can I play against the computer, can I play with a friend (not yet), can I be matched with a stranger (not yet), is this the Cult of the Lamb mini-game, how do I win a match, does it work on a phone. **They need your approval.**
- Structured data: `FAQPage` JSON-LD built from the same items as the visible text; a test checks its shape and that every question and answer equals what a visitor reads. **Google's changelog says the FAQ rich result no longer appears in Google Search since 7 May 2026** (entries of 8 May and 15 June 2026, read through a fetch tool), so this markup will not give a Google rich result; it stays valid schema.org for other consumers. Keeping it is your call.
- Validators: Google's Rich Results Test accepts pasted code (its page offers a URL or a code input). I did not run it or the Schema Markup Validator: they need a browser session, and only the shape is checked here.

### Delivered interface (used by 1b.3 and later)
`faqItems()` and `faqJsonLd()` (`src/content/faq.ts`), `differences()` and `interpretations()` (`src/content/differences.ts`), `translate(key, values)` and `t(key, values)` (`src/i18n/index.ts`). Test helpers `parse` and `visibleText` (`test/built.ts`) read a built page as a DOM, with scripts inert. `Layout.astro` has a `head` slot.

### Done when
Pages build, structured data validates (verify the validator in the official docs), and a test checks that the original's words appear only in the allowed factual sentences. `npm test` passes.

### Out of scope
Sitemap and Open Graph (1b.3), per-blessing and strategy pages (roadmap step 4).

---

## Epic 1b.3: Search metadata, sitemap, Open Graph image

Project: grid-duel, a free two-player web board game inspired by Flockade. Roadmap step 1b, epic 1b.3 of 5.
Read first: CLAUDE.md, docs/reference/PLAN.md (section 7), RULES.md.
Skills to use: seo, performance, web-quality-audit.
Depends on: 1b.2 (pages). Present a plan for this epic and wait for validation before coding.

### Goal
Every page is correctly described for search engines and social sharing.

### Behaviours (target for checks)
- One `<title>` and meta description per page, one h1 and a proper heading order, canonical URLs.
- `WebApplication` or `VideoGame` structured data on the home page (pick one in the plan and say why).
- `sitemap.xml` and `robots.txt`; `hreflang` only for `en` for now.
- A static placeholder Open Graph image (the shareable result card of roadmap step 3 will replace it), generated from design tokens and translation strings, no original artwork.
- A web quality audit with the findings fixed or listed.

### Done when
A test checks every built page for title, description, canonical and OG tags; the audit report is attached; `npm test` passes.

### Out of scope
Search Console and Bing registration (1b.5).

---

## Epic 1b.4: Privacy notice and identity reset

Project: grid-duel, a free two-player web board game inspired by Flockade. Roadmap step 1b, epic 1b.4 of 5.
Read first: CLAUDE.md, docs/reference/PLAN.md (sections 2, 8, 10), RULES.md.
Skills to use: accessibility.
Depends on: 1b.1 (site). Present a plan for this epic and wait for validation before coding. PLAN section 10 items need the user's agreement before they are touched.

### Goal
An anonymous identifier exists in the browser, with a privacy notice and a "reset my identity" button.

### Behaviours (target for tests)
- On first visit the client creates a random anonymous identifier stored in local storage (reads and writes wrapped in try/catch, the app works without it). No email, no password, no third-party login (PLAN section 2).
- The identifier is a single module with a clear interface, so the server-set cookie of roadmap step 2 and the future account merge (step 7) can be added without changing its callers.
- A "reset my identity" button deletes the identifier and creates a new one after confirmation.
- A privacy notice page in English: what is stored (the pseudonymous identifier, nothing else at this stage), why, retention, how to reset. Draft for the user to approve; the legal wording needs a human check (GDPR, France).
- The notice is linked from the footer on every page.

### Done when
Tests cover creation, persistence, reset, and behaviour when storage is unavailable. The user has approved the notice text. `npm test` passes.

### Out of scope
Server-side identity and cookie (step 2), the French publisher page and terms (step 2).

---

## Epic 1b.5: Search engine registration

Project: grid-duel, a free two-player web board game inspired by Flockade. Roadmap step 1b, epic 1b.5 of 5.
Read first: CLAUDE.md, docs/reference/PLAN.md (sections 7, 10, 12).
Depends on: 1b.3 (sitemap and metadata), the site deployed. Present a plan for this epic and wait for validation before acting.

### Goal
The site is registered in Google Search Console and Bing Webmaster Tools and its sitemap submitted.

### Behaviours (target for checks)
- Claude prepares the verification method (verify the current options in each tool's documentation) and any file or meta tag it needs, then tells the user exactly what to do in each console. Registration uses the user's accounts, so the user does it.
- The sitemap is submitted in both tools and the result noted in README.md (date, status, no credentials).
- If the site still uses the default hosting address, say so: a domain bought after the trademark search (PLAN section 10) means registering again.

### Done when
Both registrations are confirmed by the user and noted in README.md. Roadmap step 1b is then complete.

### Out of scope
Buying a domain (needs the user's agreement), analytics (step 4).
