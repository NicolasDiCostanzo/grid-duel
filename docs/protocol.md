# Multiplayer protocol

Messages between a client and the room server, as JSON text over one WebSocket per player and room. The types and the validators are in `packages/protocol` (`parseClientMessage`, `parseServerMessage`). Each side parses every incoming message once, at the boundary; inner code only sees typed values. Any unknown field, unknown `type` or wrong type is a `bad-message`.

Status: epic 2.1 defines the messages and their validation. Behaviour marked "later" is part of the protocol but implemented by the epic named.

## Principles

- The server owns the game. It draws every random value from the game's recorded seed, applies only legal moves from the player whose turn it is, and never sends the seed, the opponent's deck or the opponent's offers. A client can only ask for a move.
- A client never changes state locally: it shows the last `state` it received.
- A state message carries a per-player `GameView` (the engine's own type) and the engine events produced since the previous state, for animations.

## Connection

A client opens `wss://<server>/ws/<code>` for an existing room, or `/ws/new` to create one. The first message must be `hello`. The next message must be `create` on `/ws/new`, or `join` on `/ws/<code>` with a `code` equal to the one in the address. Once seated, a socket accepts only `move`, `leave` and `ready`. Any other message is a `bad-message`: before the socket is seated it is answered with `error bad-message` and the socket is closed, after that only the error is sent. A message longer than 4096 characters is rejected as `bad-message`.

## Client to server

| Message  | Fields                              | Meaning                                                                                       |
| -------- | ----------------------------------- | --------------------------------------------------------------------------------------------- |
| `hello`  | `token`                             | Identifies the player. `token` is the anonymous identifier (32 lowercase hex characters).     |
| `create` | `boardSize` (`2x2` or `2x3`)        | Creates a room; the creator takes seat 0.                                                     |
| `join`   | `code`                              | Joins a room as the second player (seat 1). The code is case-insensitive.                     |
| `move`   | `pieceId`, `cell {column, row}`     | Places a piece. The shape is checked here, legality (offer, turn, bounds) by the engine.      |
| `ready`  | none                                | The player has read the round summary and is ready for the next round (see Timers and forfeits). |
| `leave`  | none                                | The player gives up on purpose (a "leave game" button). Before the match ends this is a forfeit. Closing the tab or losing the connection is not a `leave`: see Seat ownership. |

## Server to client

| Message    | Fields                             | Meaning                                                                                  |
| ---------- | ---------------------------------- | ---------------------------------------------------------------------------------------- |
| `room`     | `code`, `seat` (0 or 1), `status`  | Sent after `create` or `join`, and whenever the status changes (`waiting`, `playing`, `ended`). |
| `state`    | `view`, `events`, `moveMsLeft`, `gate` | The player's view of the game and the new engine events (on a return during a gate, the last `round-ended` event). Sent to each player after every accepted move, and on (re)connection. `moveMsLeft` is the time the player to move has left, in milliseconds, or `null` when no clock is running. It is relative, so the clocks of the server and the client need not agree. `gate` is `null` except between two rounds, where it is `{ ready, opponentReady, msLeft }` (see Timers and forfeits). |
| `opponent` | `connected`, `returnMsLeft`        | The other seat's connection state. `returnMsLeft` is the time that seat has left to return before it forfeits, in milliseconds, or `null` when it is connected or no clock runs. |
| `ended`    | `winner`, `reason`                 | The match is over: `result` (played to the end) or `forfeit`.                            |
| `error`    | `code`                             | A request was refused. The game state is unchanged.                                      |

Error codes: `unknown-room` (no such code, or expired), `room-full` (both seats taken), `not-your-turn`, `illegal-move`, `bad-message`, `round-pending` (a move was sent before the next round started), `rate-limited` (too many attempts, see Rate limits).

## Flow

1. `hello`, then `create`: the server answers `room {status: waiting}` with the code. The creator shares the code.
2. A second client sends `hello`, then `join`: both players receive `room {status: playing}` and a `state`. A third `join` gets `error room-full`.
3. Players alternate `move`. After each accepted move both players receive a `state` with their own view and the same events. A refused move gets only `error` (to the sender); nothing changes for the other player.
4. When the match ends, both receive `ended`, then the room is finished.

## Seat ownership

A closed socket is a disconnection, not a forfeit: the other player gets `opponent {connected: false}` and the seat stays bound to its token, so the player can return with `hello` and `join`. A seat that stays disconnected for 60 seconds forfeits (see Timers and forfeits). The room lifetimes below also apply: a room that expired or was deleted cannot be rejoined, so a creator who disconnects from a waiting room cannot return after 15 minutes.

A seat is bound to the `token` of the player who took it. A connection that presents the same token for the same room takes over that seat (a second tab replaces the first, whose socket is closed with code 4001 so that its client stops instead of reconnecting); any other token gets `room-full`. The token is the browser's anonymous identifier, a secret known only to its browser: the server never sends it to the other player. The server keeps it only for the life of the room and deletes it with the room shortly after the match ends. It sets and reads no cookie, so a wrapped app on another origin works the same way. The only other copy of the token is a rate limit counter, kept for at most 60 seconds.

## Timers and forfeits

- The player to move has 30 seconds (a server setting, not chosen by the players). Both players see the time left through `moveMsLeft`.
- When the time runs out the server plays a random legal move for that player, drawn from the room's seed, and marks it as automatic in the stored game record. The clock then restarts for the next player.
- A move the player makes resets their count of consecutive timeouts. The third consecutive timeout is a forfeit.
- A seat disconnected for 60 seconds forfeits. A player who returns before then (`hello`, then `join` with the same code) receives `room`, `opponent` and the current `state`, and the clock keeps running.
- A forfeit ends the match with `ended` and `reason: forfeit`. Timeouts and forfeits are part of the game record.
- A client that loses its connection while seated retries every second for 60 seconds, each time with `hello` then `join` for the same code. It gives up when the server refuses the seat or after the 60 seconds.
- When a round ends and the match goes on, the next round waits for both players. The server opens a gate of 30 seconds, during which no move clock runs and a `move` is refused with `round-pending`. Each player sends `ready` when they have read the summary. Every change of the gate (opening, a `ready`, closing) sends a `state` with no events to both players, whose `gate` says whether they and their opponent are ready and the time left. When both are ready, or the 30 seconds end, the next round starts without penalty for a player who did not click, the gate becomes `null` and the move clock starts. The 60 second disconnection limit keeps running during the gate. A player who returns gets the current gate, and the `round-ended` event of the round just played, so the client can show its summary. There is no gate after the last round: the match ends.

## Deploying

Readers are strict: a message with an unknown key is refused. A browser accepts a server that predates the timers (`moveMsLeft`, `gate` and `returnMsLeft` absent are read as `null`), so a server rollback is safe for up-to-date browsers. An older browser refuses the new keys and closes the connection (`invalid-message`) while the new server keeps the match running. Ship the browser before the server, and reload any tab opened before a server deploy.

## Rate limits

| Request    | Per identifier | Per address    |
| ---------- | -------------- | -------------- |
| connection | none           | 120 per minute |
| `create`   | 5 per minute   | 20 per minute  |
| `join`     | 20 per minute  | 60 per minute  |

The address limits are counted when the connection opens: a connection to `/ws/new` counts as a `create` and a connection to `/ws/<code>` as a `join`, whatever it sends afterwards. IPv6 addresses are counted by their /64 prefix. A `join` with an unknown code counts. A player returning to their own seat adds to the address counter and is never refused by the `create` or `join` limits. Over one of these two limits, the server answers `error rate-limited` and closes the socket. Over the connection limit, the server accepts the socket and closes it at once with code 4029, returning players included: a new client shows the `rate-limited` message, and a reconnecting one keeps retrying. A window starts at the first counted request and lasts 60 seconds.

Once seated, a seat may send 20 messages per 10 seconds, counted across reconnections. A message over the limit gets `error rate-limited` and is ignored, and the connection stays open. `leave` is not counted, and the server ignores anything sent after it on the same connection. A seat may also return 30 times per 10 seconds; over that, the server answers `error rate-limited` and closes the socket. A client that gets `rate-limited` while reconnecting stops retrying.

A room keeps at most 8 connections that have no seat yet. A new one over that closes the oldest with code 4029.

If a counter cannot be reached, new `create` and `join` requests are refused with `rate-limited`, while returning players and the connection limit let the request through.

The server counts each identifier and each address (IP) in a counter that is deleted when its window ends. The address is kept nowhere else.

## Room code

6 characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (no `0 O 1 I L`), case-insensitive, about 887 million combinations. The server picks another code on a collision.

## Room lifetime

- A room waiting for a second player expires after 15 minutes: later `join` gets `unknown-room`.
- A room in play lasts until the match ends, including by a forfeit from timeouts or disconnection.
- A finished room is deleted 10 minutes after the match ends, which lets a player who reconnects see the result. When the match ends the server also stores an anonymous game record (seed, board size, moves, engine version, result, forfeit cause, automatic moves and end day; no token and no room code), kept without a time limit. A failed write is tried again when the room is deleted, then every 10 minutes until it succeeds. The room and its tokens are deleted on time whatever the result: only the record waits. Replaying a record confirms the winner of a match played to the end; for a forfeit it confirms the moves only, not who forfeited or why.

## Later

- `engineVersion` is stored with each room (2.2) and is not part of any message. A room stored under another engine version than the running one is closed: its players get `unknown-room`.
