# Roadmap step 2: rooms and friend code (8 epics)

How to use: copy one epic section (from its `##` heading to the next `---`) into a new Claude session. Do the epics in order, except 2.8, which comes after epic 4.4 (PLAN section 11). Roadmap definition of done: `docs/reference/PLAN.md` section 11, step 2. Requires steps 1 and 1b to be complete. Platform details (Cloudflare Workers, Durable Objects, D1 or KV) must be verified in the official documentation before use; ask before changing the stack or buying anything.

---

## Epic 2.1: Room protocol and server spike

Project: grid-duel, a free two-player web board game inspired by Flockade. Roadmap step 2 (rooms and friend code), epic 2.1 of 8.
Read first: CLAUDE.md, docs/reference/PLAN.md (sections 2, 3, 4, 8, 12), RULES.md, README.md.
Depends on: roadmap steps 1 and 1b. Present a plan for this epic and wait for validation before coding.

### Goal
Decide and document the multiplayer protocol, and prove the chosen server platform with a minimal room.

### Behaviours (target for tests and checks)
- A protocol document (in `docs/` or `README.md`, as decided in the plan) describes every message between client and server: create room, join with code, state updates as per-player views, move submission, errors, reconnect, forfeit. Messages are validated once at the boundary into typed shapes.
- The server owns the game: random draws happen server-side from a recorded seed, and a client cannot change the state on its own (PLAN section 2).
- Spike: one room on the chosen platform (Cloudflare Durable Objects per PLAN section 4) that accepts two WebSocket connections and echoes a message between them, runnable locally. If the platform proves awkward, report it and propose the alternative from PLAN section 4 (Node WebSocket server) instead of switching silently.
- Pending decisions listed for the user: room code format, room lifetime, how a client proves it is the player who created or joined a seat (ties to the identifier token, 2.3).

### Done when
The protocol document is approved by the user and the spike runs locally with a test for the two-connection exchange. `npm test` passes.

### Out of scope
Game logic on the server (2.2), identity (2.3), client screens (2.4).

---

## Epic 2.2: Server-side game rooms

Project: grid-duel, a free two-player web board game inspired by Flockade. Roadmap step 2, epic 2.2 of 8.
Read first: CLAUDE.md, docs/reference/PLAN.md (sections 2, 3, 8), RULES.md, the protocol document from 2.1.
Depends on: 2.1. Present a plan for this epic and wait for validation before coding.

### Goal
A room runs a full match with the shared engine, server in control.

### Behaviours (target for tests)
- Create a room (board size chosen by the creator) and get a code; join with the code as the second player; a third join is rejected; unknown or expired codes are rejected.
- The server runs the engine package (the same code as solo), applies only legal moves from the player whose turn it is, and rejects illegal moves with an explicit error that leaves the state unchanged.
- Each player receives only their per-player view: the opponent's deck and offers never leave the server.
- Players leaving, and joining late or twice with the same seat, behave as defined in the protocol document.
- The game record (seed, board size, move list, engine version) is kept so any game can be replayed.
- Engine version is stored with each room so a deploy never changes the rules of a game in progress (PLAN section 8).

### Done when
Server tests cover join, leave, rejection of illegal moves, hidden information and replay of a finished game. `npm test` passes.

### Out of scope
Timers and reconnect (2.5), persistence beyond the live room (2.7), client UI (2.4).

---

## Epic 2.3: Server-side anonymous identity

Project: grid-duel, a free two-player web board game inspired by Flockade. Roadmap step 2, epic 2.3 of 8.
Read first: CLAUDE.md, docs/reference/PLAN.md (sections 2, 8, 10), RULES.md, docs/protocol.md.
Depends on: 2.2. Privacy items (PLAN section 10) need the user's agreement. Decision recorded: the server keeps no player data and sets no cookie (PLAN section 2); epic 2.2 already implemented the token and the seat binding, so this epic only closes the documentation.

### Goal
The server accepts the anonymous identifier as a seat token and keeps nothing about the player beyond the room.

### Behaviours (target for checks)
- The identifier is carried as a token in `hello` and validated once at the boundary (32 lowercase hexadecimal characters); no cookie is set or read, so wrapped apps (roadmap step 8) on another origin work the same way. Tested in 2.1 and 2.2.
- A seat in a room is bound to the identifier, so a disconnected player can come back (2.5) and nobody else can take the seat. Tested in 2.2.
- "Reset my identity" (from step 1b) stays in the browser: there is no server record to delete.
- The protocol document and the README state what the server holds about a player (the identifier, for the life of the room, deleted shortly after the match ends) and what it does not (no cookie, no history, no player record). The user approves the wording.

### Done when
The documentation is approved by the user. `npm test` still passes.

### Out of scope
Accounts and magic links (step 7); block lists (step 5), the first durable per-identifier data.

---

## Epic 2.4: Client multiplayer screens

Project: grid-duel, a free two-player web board game inspired by Flockade. Roadmap step 2, epic 2.4 of 8.
Read first: CLAUDE.md, docs/reference/PLAN.md (sections 2, 6, 8, 9), RULES.md, the protocol document.
Skills to use: vue-best-practices, frontend-design, responsive-design, accessibility.
Depends on: 2.2, 2.3. Present a plan for this epic and wait for validation before coding.

### Goal
Two browsers can play a full match through a room code.

### Behaviours (target for tests)
- Screens: friend room (create with board size, join with a code), waiting room showing the code with a copy button, then the existing match screen driven by server state.
- The match screen reuses the solo components and the engine's event list for animations; the only change is the source of state and moves.
- A shareable join link that opens the join screen with the code filled in.
- The server address is configuration, not hard-coded, so a wrapped app (roadmap step 8) can point to it.
- Clear states for waiting, opponent connected or not, and errors (room full, unknown code, illegal move).
- All text comes from the translation files; layouts work at 360 px.
- An end-to-end test plays a full match between two browser contexts.

### Done when
The two-browser end-to-end test passes and `npm test` passes.

### Out of scope
Timers, reconnect (2.5).

---

## Epic 2.5: Timers, reconnect and forfeits

Project: grid-duel, a free two-player web board game inspired by Flockade. Roadmap step 2, epic 2.5 of 8.
Read first: CLAUDE.md, docs/reference/PLAN.md (sections 3, 8), RULES.md, the protocol document.
Depends on: 2.2, 2.3, 2.4. Present a plan for this epic and wait for validation before coding.

### Goal
A match survives slow and disconnected players with clear rules.

### Behaviours (target for tests)
- Move timer: 30 seconds by default (a setting), shown to both players. On timeout the server auto-passes.
- Forfeit after 3 consecutive timeouts or 60 seconds of disconnection (PLAN section 3).
- A disconnected player who comes back within the limit resumes their game with the current view.
- Timeouts and forfeits are part of the game record.
- The time source is injected so tests run without waiting.
- The round summary of epic 2.4 blocks the board until dismissed, and the server does not wait for it: with the timer running, a player could burn timeouts while reading it. Make the summary non-blocking, or start the clock when it closes.

### Open question (ask the user)
"Auto-pass" has no meaning during placement, since a board must be filled. Proposed default: on timeout the server plays a random legal move for that player.

### Done when
Server tests cover timeout, three timeouts, 60 s disconnect, reconnect within the limit and reconnect after the limit; one client end-to-end test covers reconnect. `npm test` passes.

### Out of scope
Public matchmaking and idle room cleanup (step 5).

---

## Epic 2.6: Rate limits

Project: grid-duel, a free two-player web board game inspired by Flockade. Roadmap step 2, epic 2.6 of 8.
Read first: CLAUDE.md, docs/reference/PLAN.md (sections 2, 8, 10), RULES.md, docs/protocol.md.
Depends on: 2.2, 2.4. Present a plan for this epic and wait for validation before coding.

### Goal
Basic abuse protection.

### Behaviours (target for tests)
- Room creation: 5 per minute per identifier and 20 per address. Join attempts, unknown codes included: 20 per minute per identifier and 60 per address. A player returning to their own seat is never refused by these limits.
- Connections: 120 per minute per address. IPv6 addresses are counted by /64. A room keeps at most 8 connections without a seat.
- Messages: 20 per 10 seconds per seat, `leave` excepted. Returns to a seat: 30 per 10 seconds.
- A refused request gets the `rate-limited` error and leaves the game unchanged. The limits are listed in the protocol document.
- The server counts, never the client. An address is stored for at most 60 seconds.

### Done when
Tests cover limits (accepted, rejected, reset). `npm test` passes.

### Out of scope
Block (step 5).

---

## Epic 2.7: Persistence and data retention

Project: grid-duel, a free two-player web board game inspired by Flockade. Roadmap step 2, epic 2.7 of 8.
Read first: CLAUDE.md, docs/reference/PLAN.md (sections 2, 8, 10), RULES.md.
Depends on: 2.2. Present a plan for this epic and wait for validation before coding.

### Goal
Finished games are stored anonymously, and old data is removed according to the retention rule.

### Behaviours (target for tests)
- Storage choice between D1 and KV (PLAN section 4) made in the plan with its reason: the data is one write-once row per match with no relations, so KV is possible, while D1 helps queries for balance analysis. Verify limits and pricing in the official documentation (D1's free plan: 5 million rows read and 100,000 rows written per day, queries failing once a limit is passed) and ask before anything that costs money.
- Stored: finished game records (seed, board size, moves, engine version, result, timeout or forfeit flags) with no identifier.
- Finished rooms are deleted shortly after the match ends (10-minute grace period, see the protocol document); game records are kept, and their retention period is decided with the user.
- A replay check: any stored record can be replayed to the same result.

### Done when
Tests cover writes, retention deletion and replay of a stored record. `npm test` passes.

### Out of scope
Analytics (step 4), per-player data and accounts (steps 5 and 7).

---

## Epic 2.8: Legal pages and soft launch

Project: grid-duel, a free two-player web board game inspired by Flockade. Roadmap step 2, epic 2.8 of 8.
Read first: CLAUDE.md, docs/reference/PLAN.md (sections 2, 10, 12).
Depends on: 2.1 to 2.7 and 4.4 (friends must not see placeholder visuals). Present a plan for this epic and wait for validation before acting. Every item here is in PLAN section 10: the user's agreement is needed first.

### Goal
The legal pages exist and friends can be invited.

### Behaviours (target for checks)
- Update the privacy notice for the server: the identifier is sent to the server and kept only for the life of a room, finished games are stored as anonymous records, the IP address is counted for at most 60 seconds to limit requests, retention, no cookie, and the reset button stays in the browser.
- Publisher identification page required by the French LCEN: verify the current wording and whether an individual may name the host instead of themselves; the user supplies the facts.
- Terms of use and a contact address, drafted for the user to approve. State that a lawyer should review them.
- CONTRIBUTING.md present, published only after the copyright holder and contributor agreement are decided (PLAN sections 2 and 10, epic 8.1); repository description and topics set on GitHub (the user does the GitHub settings).
- Ask the user before the production deployment of the server and before any purchase (PLAN section 12).
- A short list of what to ask friends to test, and a feedback channel (one-field form or Discord, the user picks).

### Done when
Legal pages are approved by the user and published, the room game works in production between two real browsers, and the soft launch is done by the user. Roadmap step 2 is then complete.

### Out of scope
Public launch posts (step 5).
