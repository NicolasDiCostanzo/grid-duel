# Web quality audit of the site (epic 1b.3)

## How it was run

- Tool: Lighthouse 13.7.0 (Apache-2.0), installed for the run only (`npm install --no-save`, nothing added to the project), driven from the command line with the installed Google Chrome in headless mode.
- Target: the built site (`packages/site/dist`) served by `packages/site/e2e/serve.mjs`, the small static server of the tests. It sends no compression and no cache headers, unlike a real host.
- Profile: Lighthouse's default mobile profile with simulated throttling. Categories: performance, accessibility, best practices, SEO. One run per page, on the developer machine.
- The `web-quality-audit` and `performance` skills named by the epic are disabled in the author's settings, so they were not used; Lighthouse was run directly.

## Scores

| Page | Performance | Accessibility | Best practices | SEO |
| --- | --- | --- | --- | --- |
| `/en/` | 100 (before 100) | 100 | 100 (before 96) | 100 |
| `/en/play/` | 100 (before 99) | 100 | 100 (before 96) | 100 |
| `/en/rules/` | 100 | 100 | 100 (before 96) | 100 |
| `/en/faq/` | 100 | 100 | 100 (before 96) | 100 |

After the fix, on every page: first contentful paint and largest contentful paint 0.6 s (0.8 s on `/en/play/`), total blocking time 0 ms, cumulative layout shift 0.

## Fixed

- **Browser error in the console on every page** (best practices 96): `/favicon.ico` returned 404 because the site had no icon. The site now links `public/favicon.svg`, generated from the design tokens with the Open Graph image.

## Listed, not fixed

These depend on the hosting, which is decided in epic 1.13, or are the price of the game itself.

1. **Cache lifetime of the built files** (about 170 to 220 KiB flagged on `/en/play/`): the test server sends no cache headers. The files under `/_astro/` have a hash in their name, so the host should serve them with a long, immutable lifetime. To do in 1.13 with the host's header rules (Cloudflare Pages reads a `_headers` file; check its current syntax in its documentation then).
2. **Text compression and document latency** (4 to 7 KiB per page): also the test server. A real host compresses text.
3. **Unused JavaScript on `/en/play/`** (77 to 103 KiB estimated, between two runs): the game page loads Vue, `vue-i18n` and the game before the first move, and part of those libraries is not used on first load. The other pages need no JavaScript. Possible later work: check what `vue-i18n` pulls in, and whether the app can load less on start.
4. **Render-blocking stylesheet on `/en/play/`** (about 150 ms): the game's own CSS file. Inlining it is possible; the page already scores 100.

## Not covered

- Field data (real users' Core Web Vitals) and any indexing or ranking result: only a search engine can say.
- A real phone, other browsers than Chrome, and the production host.
- Lab scores vary from run to run: the unused JavaScript estimate went from 77 to 103 KiB between two runs of the same page.
