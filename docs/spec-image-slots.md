# Spec: replaceable image slots and names

## Overview

The commissioned art arrives in a few weeks or months. Every visual gets a fixed file in the repository holding a placeholder, so that delivering the art means overwriting files with the same names, with no code edit. Every displayed game name moves into one file per language.

This builds parts of epics 4.1 and 4.2 ahead of epics 1.11 to 1.13 and roadmap step 3 ([PLAN.md](reference/PLAN.md) section 11).

## Goals and non-goals

Goals:

- Replacing a placeholder is enough for the art to show, in the app and on the built site.
- A bad delivery (wrong size, ratio, name or format) fails `npm test` with the file named.
- The artist gets one sheet listing every file to produce.
- Renaming the product or a piece edits one names file. A new product name or new type icons also need `npm run generate:og -w @game/site` (needs Chrome) to redraw the social image; `npm test` fails until it has run.

Non-goals: art direction (epic 4.1), animations and sound (epic 1.11 and roadmap step 3), installable app (epic 4.4), choosing the definitive names (PLAN section 13).

## Current state

- Four placeholder SVGs cover the 36 pieces, one per type and one for the Keepers.
- The images are drawn as one-colour CSS masks, so a colour illustration would show as a flat silhouette.
- File paths ending in `.svg` are written in `manifest.ts`, and the site's `content/og.ts` reads the same four files by path.
- `faviconSvg()` in `content/og.ts` draws the favicon in code.
- Nothing exists for the board, background, logo, markers or result screens.
- There is no animation or sound code.
- `en.ts` holds the game names, but the words "blessing" and "Keeper" are also typed into sentences in the client and site translation files.

## Slot contract

Root: `packages/client/src/assets/art/`. One fixed file name per slot.

| Folder | Files | Count | Delivered as | Built width | Size guide |
|---|---|---|---|---|---|
| `pieces/` | `<engine id>.png` (`r0`, `r0.tie-win`, `s.double-points`...) | 36 | 1024x1024 PNG | 384 | 40 kB |
| `icons/` | `type-0`, `type-1`, `type-2`, `type-s`, `effect-<id>` (`.svg`) | 19 | SVG with a square `viewBox`, single colour, tinted by code | vector | 5 kB |
| `board/` | `surface.png` (tileable), `square.png` | 2 | 1024x1024, 512x512 | 512, 192 | 100 kB, 40 kB |
| `background/` | `page.png` | 1 | 2048x2048, cropped to fit | 1600 | 300 kB |
| `brand/` | `emblem.png`, `app-icon.png` (for epic 4.4), `favicon.svg` (colour) | 3 | PNG 1024x1024; square SVG | emblem 128; app icon not built | emblem 40 kB, favicon 10 kB |
| `markers/` | `round-won.png`, `turn.png`, `duel-ring.png` | 3 | 256x256 | 96 | 40 kB |
| `results/` | `won.png`, `lost.png`, `drawn.png` | 3 | 1536x1152 | 768 | 40 kB |
| `effects/` | `dust.png`, `crack.png`, `glow.png`, `point.png` (`dust` is used by epic 1.11, the others from roadmap step 3) | 4 | 512x512 | 256 | 40 kB |

That is 71 files. PNG sizes are exact. No image contains text or names (PLAN section 9).

**Transparency.** `pieces/`, `markers/`, `effects/` and `brand/emblem.png` are transparent (at least one pixel is not fully opaque). `background/page.png` and `brand/app-icon.png` are opaque. `board/` and `results/` may be either.

**Glow.** `effects/glow.png` is one image for every blessing family. Code tints it with the family's colour, so only its transparency shows.

**Weight.** Two limits fail `npm test`: `favicon.svg` is at most 10 kB, and the images of one theme (built WebP files and icon files) total at most 2.5 MB. The size guide is the built weight to aim for per file (after conversion to WebP for a PNG) to stay within that total; it is not tested.

**Safe areas.** Code draws over some images. Percentages are of the image's width and height.

| Image | Drawn over it | Keep what identifies the image |
|---|---|---|
| `pieces/` | Owner frame on the outer 8%. A 35% square in each corner: duel number (one top corner), cancelled mark (the other), type badge (bottom left), blessing icon (bottom right) | Outside the frame band and the four corner squares |
| `board/square.png` | Piece, duel number, highlight border | Nothing essential: it is a backdrop |
| `board/surface.png`, `background/page.png` | Board, text panels; the page background is also cropped to the screen | Nothing essential |
| `markers/duel-ring.png` | Duel number, in the central 60% | In the ring around it |
| `brand/app-icon.png` | The platform's mask | Inside the centred circle of radius 40% (maskable icon safe zone) |
| Other images | Nothing | Anywhere |

**Dark variants (optional).** Any PNG slot except `app-icon` may have a `<name>.dark.png` beside it, used when the system theme is dark. There are no placeholders for them. Likely candidates: page background, board, then any art with dark outlines that vanish on a dark square.

## Display

- The hand shows each piece as a card: frame, type badge, blessing icon, art, name. The frame is CSS.
- A board square shows art and badges, with no visible name. Activating (tap, click, Enter or Space) an occupied square that is not a legal target opens its card in a native `<dialog>` with a visible close button. Focus alone opens nothing.
- Activating the selected piece in the hand again deselects it, so that a square that was a legal target can be opened.
- Code draws the type badge and blessing icon over the art, so the art carries no rule information.
- The owner is an inner frame; legal and selected squares keep an outer border.
- The card closes by itself when its square changes or the round ends.
- A cancelled piece is greyed and marked by code, shows no blessing icon, and its card says so. This applies to Keepers too, so there is no plain Keeper illustration.
- Text and numbers sit on solid themed panels, in the app and on the site, whatever the image behind them.
- Highlights, focus and the cancelled mark stay in CSS.

## Technical design

- `vite-imagetools` (MIT) converts PNGs to WebP and resizes them at build time to the built width of their slot, which `slots.ts` holds. One configuration is shared by the client Vite, Vitest and Astro configs.
- `packages/client/src/assets/slots.ts` lists the slots from the engine's `catalog`, as plain TypeScript with no Vite feature, so that the manifest, the tests and `content/og.ts` (also run by `tsx`) can import it. For epic 1.12's check on asset paths, it is part of the asset manifest, and `client/index.html` is the one exception: its favicon link has to be a literal path.
- Vite inlines small SVGs as data URLs. The WebP files that `vite-imagetools` writes stay files whatever their size (checked with Vite 8.4.1 and vite-imagetools 12.0.2), so the weight test adds the icon files to the built WebP files.
- The manifest is built from the folders and `slots.ts`. A file that matches no slot is an error.
- Dark variants are picked with `<picture>` or a media query, following `prefers-color-scheme` like the design tokens.
- The site's `content/og.ts` reads the type icons from `icons/` (`shepherd.svg` becomes `type-s.svg`), with the paths taken from `slots.ts`, and tints them whatever whitespace follows `<svg`. After changing a type icon, run `npm run generate:og -w @game/site` (a test fails until then).
- The favicon slot is served as it is: the site through an endpoint, `pages/favicon.svg.ts`, like `robots.txt.ts`, which takes the path from `slots.ts`, and the standalone client through a `<link rel="icon">` in `client/index.html`. `public/favicon.svg` and `faviconSvg()` are removed.
- The social image's alt text (`meta.ogImageAlt`) names no shape, so replacing the icons leaves it true.
- All piece art and icons are requested when the game mounts, in the current theme's variant only. 
- A dev-only `gallery.html` shows every slot at card size and at 55 px board size.
- `packages/client/src/i18n/names.en.ts` holds the product, type, blessing and Keeper names and the two category words. Each category word is written out in every form the messages use (singular, plural, capitalised for a heading, and with its article where a sentence needs one, such as "A Keeper"), never derived by appending letters or a fixed article. Both translation files build their sentences from these forms with template literals, so renaming a category word edits no sentence.

## Security and licences

- Committed originals are public, and metadata can hold a name, an email address, a folder path or a location. Tests allow only listed content:
  - PNG chunks: `IHDR`, `PLTE`, `IDAT`, `IEND`, `tRNS`, `gAMA`, `cHRM`, `sRGB`, `sBIT`, `bKGD`, `pHYs`, `tIME`. This rejects EXIF, XMP, text chunks and colour profiles. The file ends with `IEND`: a byte after it fails, since a cropped image can keep the original there.
  - SVG: the file is well-formed XML, checked with a strict parser (`saxes`, ISC, a new development dependency; happy-dom accepts a bare `&`). It holds the `<svg>` root and at most a final newline: nothing before or after, no comment, doctype, processing instruction or CDATA, and no text other than whitespace. The root has a square `viewBox` (equal width and height) and the SVG `xmlns`, without which a file loaded as a mask or favicon does not display. Elements `svg`, `g`, `path`, `circle`, `ellipse`, `rect`, `polygon`; attributes `xmlns` (that namespace only), `viewBox`, `width`, `height`, `d`, `cx`, `cy`, `r`, `rx`, `ry`, `x`, `y`, `points`, `transform`, `fill-rule`, `clip-rule`. `favicon.svg` may also use `fill` with a hex colour. A design tool's export has to be cleaned to pass.
- The art licence is decided with the artist. No final art is committed before `CREDITS.md` states it, and the licence must allow redistribution in a public repository (PLAN section 2).
- A French rights transfer lists each right with its scope, purpose, place and duration (Code de la propriété intellectuelle, article L131-3, checked through secondary sources only): have the contract reviewed.

## Testing strategy

Each behaviour listed in the implementation order becomes one test. Manual check: swap placeholders for images of another colour and confirm they show in `npm run dev` and in the built site.

## Risks

- `vite-imagetools` with `import.meta.glob` in Vitest and Astro is not documented. Step 2 proves it first; the fallback is a `sharp` script that commits optimised files.
- The 2.5 MB budget and the repository growth are unmeasured until real art exists.
- Blessing icons are unexplained until epic 1.11 adds effect descriptions.
- The `app-icon` slot is unused until epic 4.4.

## Decisions Log

| ID | Topic | Decision | Rationale | Source | Date |
|---|---|---|---|---|---|
| D1 | Card composition | 36 unique illustrations | User's choice over layered or hybrid | Interview | 2026-12-28 |
| D2 | Type by shape | Code draws the type badge on every card | PLAN section 2, independent of the art | Interview | 2026-12-28 |
| D3 | Board look | One square art per piece; card in hand, art only on board | Squares are too small for cards on phones | Interview | 2026-12-28 |
| D4 | Extra slots | Board, background, logo, app icon, markers, result art, icons; no card frame, no portraits | User's choice | Interview | 2026-12-28 |
| D5 | Animations | Code moves stills; 4 overlay images | No animation skill or new library needed | Interview | 2026-12-28 |
| D6 | Image weight | Optimise at build; originals in git | Artist files drop in as delivered | Interview | 2026-12-28 |
| D7 | Art source | Commissioned artist | User's choice | Interview | 2026-12-28 |
| D8 | Scope | Slots and asset sheet only | Art direction handled separately | Interview | 2026-12-28 |
| D9 | Build | One plugin config for client, tests and site, checked on the built site | The site build would otherwise skip optimisation | Red Team | 2026-12-28 |
| D10 | Reading a piece | Activate (tap, click, Enter, Space) to open its card; never on focus | No name on board, no hover on touch | Red Team | 2026-12-28 |
| D11 | File names | Fixed name and format per slot; PNG placeholders | Replacing is an overwrite, and placeholders test the real pipeline | Red Team | 2026-12-28 |
| D12 | Cancelled piece | Greyed and marked by code, Keepers too; no plain Keeper art | No extra illustration (user). Departs from the first inventory of epic 4.1 | Red Team | 2026-12-28 |
| D13 | Readability | Themed panels behind text | No test can guarantee contrast on unknown art | Red Team | 2026-12-28 |
| D14 | Owner vs state | Owner inner frame, state outer border | Player and highlight colours are identical | Red Team | 2026-12-28 |
| D15 | Art licence | Open, decided with the artist; no final art committed before CREDITS.md states it | Affects the artist's quote | Red Team | 2026-12-28 |
| D16 | Delivery checks | Exact size, alpha, unknown files, allowed PNG chunks and SVG content, plus dev gallery | Random offers make in-game review impractical | Red Team | 2026-12-28 |
| D17 | Loading | Preload from mount, 2.5 MB budget | Empty cards would eat into the move timer | Red Team | 2026-12-28 |
| D18 | Dark mode | Optional dark file per PNG slot, falling back to the main one | User wants it where relevant, without doubling the order | Interview | 2026-12-28 |
| D19 | Names | One names file per language, category words included | Renaming becomes one file; names differ by language (PLAN section 9) | Interview | 2026-12-28 |
| D20 | Card names | Composed "blessing + type"; no character names or lore for now | 18 names cover 36 cards; lore can be added later | Interview | 2026-12-28 |
| D21 | Blessing label | Label and explanation (epic 1.11) sit on the piece's card; board squares keep the icon only | Squares are too small for text (D3) | Interview | 2026-12-28 |
| D22 | Favicon | A slot, `brand/favicon.svg` | PLAN section 2: every visual swaps with no code change | Code review | 2026-12-28 |
| D23 | Deselect | Activating the selected piece again deselects it | Keeps every piece readable without a second control | Code review | 2026-12-28 |
| D24 | Safe areas | Code draws in the corners and the outer band of piece art, at the places listed in the slot contract | The artist needs them before drawing | Code review | 2026-12-28 |
| D25 | Favicon delivery | The slot file is served directly, with no generated copy | Overwriting it must be enough | Code review | 2026-12-28 |
| D26 | Art direction timing | Epic 4.1 does not wait for roadmap step 3 | The artist can only quote once it is done | Code review | 2026-12-28 |
| D27 | Family glows | One `glow.png`, tinted per blessing family; the one-word label stays on the card (D21) | No extra art, and families are only defined in epic 3.2 | Code review | 2026-12-28 |

## Dependency Graph & Implementation Order

```
1 spec -> 2 pipeline + pieces -> 3 icons -> 4 board and card
       |                            |-> 5 other slots -> 6 loading -> 7 gallery -> 8 sheet
       |-> 9 names
```

Order: 1 to 9; step 9 can move anywhere after step 1. Ask the artist for a quote only once epic 4.1 has fixed what they draw; epic 4.1 can start as soon as step 4 is done. Each step is one commit, with its tests.

1. **Spec.** This file and the notes in PLAN.md and in the epics of roadmap steps 1, 3 and 4.
   - **Check:** PLAN.md section 11 and each edited epic name this file, and its links resolve
2. **Piece art slots and build pipeline.** 36 PNG placeholders, `slots.ts`, manifest from the folders, type icons moved to `icons/` and read from there by the site's `content/og.ts`.
   - Every catalog piece has a 1024x1024 PNG with transparency
   - A file that matches no slot fails
   - A PNG with a chunk outside the allowed list fails
   - A PNG with bytes after `IEND` fails
   - A piece shows its own art
   - A piece shows its type badge
   - A slot with a dark file shows it under the dark theme, its main file otherwise
   - A dark file passes the same checks as its main file
   - The built site serves piece art as WebP, at most 384 px wide
   - The social image tints an icon whose `<svg` is followed by a line break
   - The social image's alt text names no shape
3. **Icons, owner and cancelled state.** Adds the effect icons to the piece art of step 2 and draws the rule information over it, which the card of step 4 reuses.
   - An icon with an element or attribute outside the allowed lists fails, with the file named
   - An icon with text, or anything besides the `<svg>` root, fails
   - An icon that is not well-formed XML fails
   - An icon without the SVG `xmlns` fails
   - An icon without a `viewBox` fails
   - An icon whose `viewBox` is not square fails
   - A blessed piece shows its blessing icon
   - The owner is an inner frame, distinct from the legal and selected outer border
   - A cancelled piece is greyed and marked
   - A cancelled piece shows no blessing icon
4. **Art-only board squares and tap to inspect.** A `PieceCard` component used by the hand and the dialog.
   - A board square shows art and badges, no visible name
   - Tapping or activating an occupied square that is not a legal target opens its card
   - The card of a cancelled piece says so
   - The hand shows each piece as a card
   - Focusing a square does not open its card
   - The card closes with a visible button
   - The card closes when its square changes
   - The card closes when the round ends
   - Activating the selected piece again deselects it
   - **Check:** occupied squares become buttons, so the end-to-end tests (`client/e2e/solo-match.spec.ts`, `client/e2e/friendHelpers.ts`, `site/e2e/play.spec.ts`) click `button.cell--legal` and `npm run test:e2e` passes
5. **Remaining slots.** Adds the rest of the contract to the pipeline of step 2 and shows each image in the app and on the site.
   - Every slot in the contract exists with the right size and transparency
   - The published favicon is the favicon slot file
   - The standalone client links the favicon slot
   - A favicon with anything outside the allowed SVG content fails
   - A favicon over 10 kB fails
   - A favicon without a square `viewBox` fails
   - The built site serves each PNG slot at most at its built width
   - The board uses its slots
   - The page uses its background slot
   - In the app, text over the page background (title, score, status line, hint, board titles, menus) sits on a solid themed panel
   - On the site, the header, main content and footer sit on solid themed panels
   - The emblem shows beside the product name in the app title
   - The emblem shows beside the product name in the site header
   - The score shows one token per round won
   - The status shows the turn marker
   - The duel number sits in its ring
   - The result screen shows the art matching the outcome
   - The round end panel shows the art matching the outcome
6. **Loading and weight.** Preloads the art of steps 2 and 3 and caps the weight of all the slots.
   - All piece art and icons are requested when the game mounts
   - Only the current theme's variant is requested
   - The built WebP files of one theme and the icon files total at most 2.5 MB
7. **Preview gallery.** A development page built from the manifest, to review a delivery without playing for it.
   - The gallery renders every slot of the manifest, with its dark file side by side when there is one
   - The production build does not contain it
8. **Asset sheet and credits.** `docs/asset-sheet.md` (sizes, safe areas, no text or names in images, PNG export without metadata or colour profile, how to clean a design tool's SVG export, contract points, dark variants to quote), `CREDITS.md`, and a README section on replacing art.
   - **Check:** the sheet lists every file of `slots.ts` with its format and size and covers each rule of "Slot contract" and "Security and licences"; following the README section with one dummy image shows it in the app
9. **One names file per language.** Moves the names into `names.en.ts`, and makes the tests that type a current name (unit, component, `content/rules.test.ts` and end-to-end) read it from that file or `t()`.
   - A card name is composed as "blessing + type" from the names file
   - With dummy names substituted, no current name remains in any client or site message
   - **Check:** the existing tests pass with their labels unchanged once the names have moved; then, with dummy values in `names.en.ts` and `generate:og` run, `npm test` and `npm run test:e2e` pass
