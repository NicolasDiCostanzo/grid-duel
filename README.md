# grid-duel

A free two-player web board game. The project plan is in [docs/reference/PLAN.md](docs/reference/PLAN.md); the rules we implement are in [docs/reference/flockade-rules.md](docs/reference/flockade-rules.md) and [RULES.md](RULES.md).

`grid-duel` is a neutral working name for this repository. It is not the product name and must not appear in code, package names or anything a player sees.

## Commands

Requires Node 24 (see `.nvmrc`) and npm.

| Command            | What it does                                            |
| ------------------ | ------------------------------------------------------- |
| `npm install`      | Install all workspace dependencies                      |
| `npm test`         | Run the Vitest tests of every package                   |
| `npm run lint`     | ESLint, then the TypeScript type check of every package |
| `npm run format`   | Format the repository with Prettier                     |
| `npm run dev`      | Start the client with the Vite dev server               |
| `npm run build`    | Build the static site (home page and the game)          |
| `npm run test:e2e` | Play whole solo matches in Chrome with Playwright       |
| `npm run simulate` | Play seeded bot games and write the balance report      |
| `npm run deploy`   | Not wired yet (epic 1.13, deployment)                   |

Continuous integration (`.github/workflows/ci.yml`) runs the format check, lint and tests on every pull request and on every push to `main`.

The git hook lives in `.githooks/` and `npm install` enables it: `pre-commit` runs format, lint, typecheck and unit tests (`npm run check`). `npm install` leaves an existing `core.hooksPath` unchanged. `git commit --no-verify` skips it; CI and the ruleset on `main` stay the real gate.

## Packages

`packages/engine`, `packages/bot`, `packages/simulate`, `packages/protocol`, `packages/server` and `packages/client`, named under the neutral scope `@game` (they are private and not published). `engine` is the rules, `bot` the three bot levels, `simulate` the balance report, `server` the room server (Cloudflare Worker and Durable Object, see below), `protocol` the multiplayer messages and their validation (see [docs/protocol.md](docs/protocol.md); `valibot`, MIT, validates every message once at the boundary), `client` the game app and `site` the Astro site that serves the pages and embeds the game.

## Client

`packages/client` is a Vite 8 and Vue 3.5 app (Composition API, `<script setup lang="ts">`). `npm run dev` starts it; `npm run build -w @game/client` builds it. A person plays a solo match against the easy, medium or hard bot on the 2x2 or 2x3 board. The engine runs in the browser and the bots run in a Web Worker, so the hard bot never freezes the interface; each bot move is delayed by 500 to 1199 ms so it feels human.

Choices and why:

- **Text:** every displayed name, the product name included, comes from `src/i18n/en.ts` through `vue-i18n` (MIT), which handles plurals; the pieces, blessings and Keepers have working names that are not the original's words, and a test fails if one of the original words appears.
- **Look:** colours, fonts and spacing are CSS custom properties in `src/styles/tokens.css` with light and dark values, and a test fails if a colour is hard-coded elsewhere. Every shape is a named asset in `src/assets/manifest.ts`, so a full set can be swapped. Pieces differ by shape (circle, square, triangle, diamond), not only by colour.
- **Component tests:** Vitest with Vue Test Utils and happy-dom, one file per component, plus a test of the match flow for every level on both board sizes.
- **End-to-end test:** Playwright (Apache-2.0) drives the built app in the Google Chrome that is already installed, so no browser is downloaded; GitHub's Ubuntu runners include Chrome. `npm run test:e2e` plays whole matches (2x2 against easy, 2x3 against medium and against hard) at 360 px and at 1280 px width and checks that the page never scrolls sideways. It also starts the room server on port 8788 and plays a friend match between two browsers, with a second test that cuts one player's WebSocket mid-match and checks that both come back. It runs in CI and not in `npm test`, because it needs a browser and a build.
- **Type check and lint:** `vue-tsc` checks the `.vue` files and `eslint-plugin-vue` lints them (its layout rules are off, Prettier formats).

Not in this epic: labels that explain each effect, animations and sound (1.11), the reskin test (1.12), deployment (1.13). The 360 px layout was checked in Chrome with a viewport of that width; no real phone was available.

## Server

`packages/server` is a Cloudflare Worker that sends each `/ws/<code>` WebSocket to one `Room` Durable Object (SQLite-backed, the only kind the Workers Free plan allows; Hibernation API), and `/ws/new` to a freshly generated code (a taken code is retried, up to 5 times). The rules of a room are a pure module, `src/room-logic.ts` (seats, moves, forfeit, record), and the Durable Object only connects sockets and storage to it. The protocol is in [docs/protocol.md](docs/protocol.md).

- **Storage:** a room is stored as its seed, board size, moves, seat tokens, status and engine version, and the game is rebuilt with the engine's `replay` when the object wakes up. A waiting room is deleted after 15 minutes and a finished room 10 minutes after the match ends (alarms; `WAITING_TTL_MS` and `FINISHED_TTL_MS` override them in tests).
- **Game records:** when a match ends the room writes one anonymous row to the D1 database `games` (schema in `packages/server/migrations/`): no token, no room code, only the day it ended. Records are kept without a time limit and can be replayed with `verifyRecord` (`src/game-record.ts`) by the engine version that produced them. A failed write is retried every 10 minutes from the object, without the room or its tokens. Before rolling the server back to a version that does not retry these writes, keep the current one running until D1 accepts writes and 15 minutes pass without a `The game record could not be stored` log: an older version never writes the pending records.
- **Player data:** the server keeps the browser's anonymous identifier only as the token that binds a seat, for the life of the room (deleted with it shortly after the match ends). It sets and reads no cookie and keeps no player record or history.
- **Rate limits:** room creation and joins are limited per identifier and per IP address ([docs/protocol.md](docs/protocol.md)). One `Limiter` Durable Object per identifier or address holds the count and deletes it when the 60 second window ends. Connections are limited to 120 per minute per address, IPv6 addresses being counted by their /64 prefix. A seat is also limited to 20 messages and 30 returns per 10 seconds, counted across reconnections, and a room keeps at most 8 connections without a seat. `RATE_WINDOW_MS`, `MESSAGE_WINDOW_MS` and `RATE_LIMIT_SCALE` (multiplies every limit) override the defaults in tests.
- **Engine version:** `ENGINE_VERSION` (`packages/engine/src/version.ts`) is stored with each room. Raise it whenever a change could alter the outcome of a recorded game. The server bundles one engine, so a room stored under another version is closed and answers `unknown-room`; keeping several engines is for the first real rules change.
- **Move timer:** the time a player has to move is the `MOVE_MS` variable of the Worker, 30000 (30 seconds) when unset. A timeout plays a random legal move for the player; three consecutive timeouts forfeit. A player who stays disconnected for `DISCONNECT_MS` (60000 when unset) forfeits. Between two rounds the server waits for both players to click "Next round", for at most `GATE_MS` (30000 when unset), then starts the round anyway.
- `npm run dev:all` starts the room server and the client together, with the client pointed at the local server.
- `npm run dev:server` (or `npm run dev -w @game/server`) runs it locally with `wrangler dev`, after creating the local game database (default address `http://localhost:8787`). Set `WRANGLER_SEND_METRICS=false` to turn off Wrangler's anonymous usage data.
- The tests start the same code in Miniflare (MIT) from plain Vitest. `@cloudflare/vitest-pool-workers` was not used: version 0.23.0 requires `vitest ^4.1` and the repo is on Vitest 5. `esbuild` bundles the worker for the test.
- `wrangler`, `miniflare`, `@cloudflare/workers-types` and `esbuild` are development dependencies, all MIT or MIT/Apache-2.0. `web_socket_auto_reply_to_close` is set as a compatibility flag so a closed client socket closes the server side too. Nothing is deployed: production deployment is asked for in epic 2.8.

## Site

`packages/site` is an Astro 7 site (static HTML, no adapter) with the Vue integration. `npm run build` writes it to `packages/site/dist`; `npm run dev -w @game/site` serves it while you work.

- **Pages** live in one folder per locale, `src/pages/en/` for now, and `/` redirects to `/en/`. A header and a footer are shared by every page, and the footer carries the non-affiliation line.
- **Text:** the product name and every game name come from the game's translation file (`packages/client/src/i18n/en.ts`); the site's own text is in `packages/site/src/i18n/en.ts`. A test fails if a page, layout or component hard-codes the product name or the footer line. The layout imports the game's design tokens.
- **Content pages:** home (what the game is, three ways to play, a play button), rules and FAQ, all text from the translation files. The rules tables are generated from the engine's catalog (`src/content/rules.ts`), so a new effect without a name, a description or an original name fails a test. The original names (`src/content/originals.ts`) are checked against the frozen copy of the original rules in `docs/reference/`.
- **The original game's names** appear only in elements marked `data-original` (the factual sentence on the home page, the rules tables and differences, the FAQ answer about the original); a test removes those elements from every page and fails if one of the names is left.
- **Search metadata:** the layout gives every page one title (with the product name), one description, a canonical URL, a language link for `en` only, the Open Graph tags and a large image card. The home page carries `VideoGame` and `WebApplication` structured data (free, browser, single player for now, no rating or review). `sitemap.xml` lists every `.astro` page file under `src/pages`, so a new static page needs no edit; a dynamic page (`[slug].astro`) would not list its concrete paths, so the sitemap must generate them before the first one is added; `robots.txt` points at it. Tests check all of it on the built pages.
- **Images:** `npm run generate:og -w @game/site` renders `public/og.png` (1200 x 630) and `public/favicon.svg` from the design tokens and the translation strings with the installed Chrome, and records a hash of the source and of the image; a test fails if the tokens or the text change without a regeneration, or if the image is not the generated one. No artwork is used. The sharing card of step 3 will replace the image.
- **The game** is a client-only Vue island on `/en/play/` (`src/components/SoloGame.vue`). `src/vue-app.ts` installs `vue-i18n` on it. The island needs JavaScript; the page says so in a `<noscript>` and keeps its heading in the HTML. The host page owns the `<main>` landmark, so the game's root is a `div`.
- **Tests:** Vitest builds the site once (`test/build.ts`) and checks the built HTML, for example that the home page text is in the HTML without running JavaScript. `npm run test:e2e` also plays a whole match from the site's home page, served from `dist/` by a 40-line static server (`e2e/serve.mjs`): under Playwright, `astro preview` detaches into the background and Playwright takes it for a crash.
- `PUBLIC_SERVER_URL` is the room server address the play page uses for "Play a friend" (for example `http://localhost:8787`). Without it the option is hidden. The standalone client reads `VITE_SERVER_URL` the same way. Both are fixed at build time.
- `SITE_URL` sets the site address used for canonical URLs, the sitemap, `robots.txt` and the Open Graph URLs (default `http://localhost:4321`; set it for the real address). Astro sends anonymous usage data unless `ASTRO_TELEMETRY_DISABLED=1` is set or `astro telemetry disable` was run; the test build sets it.
- Deployment is not wired yet (epic 1.13): the site builds, and publishing it is part of that epic.

## Search engine registration

Registering the site in Google Search Console and Bing Webmaster Tools uses your own accounts, so a person does it; the site only has to carry the verification tag. **Not done yet:** it needs the deployed site (epic 1.13), which does not exist yet.

| Tool                  | Property | Verified | Sitemap submitted | Date | Notes   |
| --------------------- | -------- | -------- | ----------------- | ---- | ------- |
| Google Search Console |          | no       | no                |      | pending |
| Bing Webmaster Tools  |          | no       | no                |      | pending |

Fill the table in when it is done: date and status, never a credential. The verification tokens are public tags, not secrets, but keep them out of the repository: they are build variables.

**Before you start:** build the site with `SITE_URL` set to its real address, because canonical URLs, `sitemap.xml` and `robots.txt` use it. If that is still the default hosting address, say so in the table: buying a domain after the trademark search (PLAN section 10) means registering again, with a new property and a new `SITE_URL`.

**Google** (checked in Google's help pages "Add a property", "Verify your site ownership" and "Sitemaps report"):

1. In Search Console, add a property of type **URL prefix** with the exact address of the site, for example `https://example.pages.dev/`. A Domain property only verifies with a DNS record, which a default hosting address does not offer.
2. Choose the **HTML tag** method and copy the value of `content="…"` from the tag Google shows.
3. Set `GOOGLE_SITE_VERIFICATION` to that value in the build environment, rebuild and publish, then press **Verify**. Keep the variable: verification lasts only while the tag is on the page.
4. Open the **Sitemaps** report, paste the full address `<SITE_URL>/sitemap.xml` into "Add a new sitemap" and press **Submit**.

**Bing** (checked in Bing's help pages "Add and Verify site" and "Sitemaps", read in a browser):

- Simplest once Google is done: in Bing Webmaster Tools **import the site from Google Search Console**. It is verified automatically and its sitemaps are imported.
- Otherwise add the site by its address and choose **Meta tag authentication**. Bing shows the tag to copy; the site writes `<meta name="msvalidate.01" content="…">` from `BING_SITE_VERIFICATION` (the name `msvalidate.01` comes from Microsoft's WordPress guide, the help page itself only says to copy the displayed tag: if the console shows another name, tell us). Set the variable, rebuild, publish and press **Verify**.
- Other methods Bing offers: a `BingSiteAuth.xml` file in the site root (`packages/site/public/`), a CNAME record, or automatic DNS verification with some providers.
- Submit `<SITE_URL>/sitemap.xml` with the **Submit sitemaps** button of the Sitemaps page. `robots.txt` already has a `Sitemap:` line, which Bing also reads.

## Simulation and balance report

`npm run simulate -- [options]` plays seeded games between the bot levels and writes `reports/balance-report.md` and `reports/balance-report.json` (the `reports/` folder is not committed; a baseline report is kept in `docs/reports/`). Run it before any rules or balance change ships. It exits with 1 if the ordering hard > medium > easy does not hold and with 2 on a usage error. The same seed gives the same report.

| Option                   | Default                | Meaning                                                               |
| ------------------------ | ---------------------- | --------------------------------------------------------------------- |
| `--games N`              | 100                    | Games per pairing of two levels (seats alternate, same deals)         |
| `--analysis-games N`     | 1000                   | Games of the analysis level against itself, for the two tables below  |
| `--levels a,b`           | `easy,medium,hard`     | Levels to pair (at least two different ones)                          |
| `--board 2x2\|2x3\|both` | `both`                 | Board size                                                            |
| `--seed N`               | 1                      | Seed of every deal and of the bots (positive integer, at most 2^53-1) |
| `--analysis-level LEVEL` | `easy`                 | Level used for the first player and blessing analysis                 |
| `--hard-rollouts N`      | the hard bot's default | Rollout budget of the hard bot (lower it for a quick run)             |
| `--out DIR`              | `reports`              | Output folder                                                         |

The report has, per board size: the win rate of each stronger level over each weaker one with a 95% Wilson interval; the first player advantage (share of decided rounds won by the player who goes first, in games of the analysis level against itself); the impact of each blessing (the round score of a player who placed a piece with the blessing against the other rounds, with a standard error; a difference is flagged when it is at least 5 points and more than two standard errors); the luck of the offers and the draws (how often the weaker level still wins the match, and the share of drawn rounds); and a list of findings for the rules owner. The analysis uses the easy level by default because random play places each blessing approximately independently of the situation (a forced Scout or a Lone-limited offer are the exceptions), so the comparison is not biased by smart choices. A finding is a lead for the rules owner, never a rule change: `RULES.md` is changed only on the owner's decision.

`tsx` (MIT, development only) runs the command line, because Node 24 strips types but does not resolve the extensionless imports of the workspace packages.

## Bots

A bot is a pure function `(view, rng) => move` in `packages/bot`. It receives only the `GameView` of its player (own deck and offer, both boards, the legal `moves`) and an injected random generator, so it cannot read hidden data and gives the same move for the same view and seed.

| Level  | How it chooses                                                                                                                                                                                                                        |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Easy   | A random legal move.                                                                                                                                                                                                                  |
| Medium | Among the legal moves, those where its own board piece beats the opposing board piece at that cell, by type only (blessings are ignored); a random one of them, or a random legal move if none wins. A Scout counts for the opponent. |
| Hard   | Sampled search: for every legal move it plays the rest of the round many times with the engine and plays the move that wins the round most often (a draw counts for half).                                                            |

Measured on 1000 seeded games per board size with alternating seats (epic 1.7): medium beats easy 66.9% of the time on 2x2 and 70.0% on 2x3. The test requires at least 58%.

### Hard bot

The hard bot cannot read the opponent's deck or offers, and the rest of the round is random (the Trickster, the offers) and full of effects whose order matters. Instead of re-implementing the rules, it asks the engine: `sampleRound(view, move, source)` plays the move, deals the cards it cannot see at random (the 36 pieces minus those visible on the opponent's board), finishes the round with random legal moves and resolves the effects and duels with the real engine. For each legal move the bot runs the same set of random deals (so moves are compared on equal terms), scores a round win as 1 and a draw as 0.5, and plays one of the best moves.

- The budget is a number of rollouts, not a duration, so the same view and seed always give the same move. `rollouts` (800 by default) is a total that is split evenly between the legal moves and rounded down, with at least 1 and at most 200 rollouts per move. The total therefore stays at or below `rollouts`, except when there are more legal moves than rollouts (each move still gets 1), and with few legal moves the cap applies: 3 legal moves get 200 each, 600 in all, not 800. A single legal move is played without any rollout. The worst move measured here takes about 100 ms (2x2) and 120 ms (2x3). A mid-range phone cannot be measured from this machine; the budget is a constructor option (`createHardBot({ rollouts })`) if the client needs to lower it.
- Known limits: the unseen pool ignores pieces removed by a Scout, the bot plays each round to win it without looking at the match score, and the rollouts assume random play by both sides, so it may underrate a strong opponent.
- Measured on seeded games with alternating seats: with a budget of 200 rollouts the hard bot beats medium in 86.7% of 60 games on 2x2 and 91.7% on 2x3; with the default budget 93.3% and 90.0% (60 games) and 100% against easy (40 games). The test requires at least 75% against medium with the reduced budget, which keeps it fast.

## Tooling choices

| Tool            | Choice                                         | Reason                                                                                                                                                                           |
| --------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TypeScript      | `~6.0.3`                                       | The latest release is 7.0.x, but `typescript-eslint` 8.72 declares support only for versions below 6.1.0. Moving to 7 is a dependency bump once `typescript-eslint` supports it. |
| Tests           | Vitest 5, one root config with projects        | One run covers every package: Node for the engine, bots and simulation, happy-dom for the client.                                                                                |
| Lint and format | ESLint 10 with `typescript-eslint`, Prettier 3 | ESLint covers code problems and Prettier covers layout, so no config is needed to keep them apart.                                                                               |
| Type check      | `tsc` in each package, strict mode             | Shared options live in `tsconfig.base.json`.                                                                                                                                     |
| Random tests    | Own seeded loop, no library                    | A failure reproduces from its seed and no dependency is needed. Upgrade path: `fast-check` (MIT), which shrinks a failing sequence.                                              |

The direct dependencies are MIT (all except TypeScript) or Apache-2.0 (TypeScript). The installed tree, which is development tooling only and not shipped, also contains BSD-2-Clause, BSD-3-Clause, ISC, MPL-2.0 (`lightningcss`, pulled in by Vite) and BlueOak-1.0.0 (`minimatch`). The licence of every runtime dependency is checked when it is added.
