# Multiplayer protocol

Messages between a client and the room server, as JSON text over one WebSocket per player and room. The types and the validators are in `packages/protocol` (`parseClientMessage`, `parseServerMessage`). Each side parses every incoming message once, at the boundary; inner code only sees typed values. Any unknown field, unknown `type` or wrong type is a `bad-message`.

Status: epic 2.1 defines the messages and their validation. Behaviour marked "later" is part of the protocol but implemented by the epic named.

## Principles

- The server owns the game. It draws every random value from the game's recorded seed, applies only legal moves from the player whose turn it is, and never sends the seed, the opponent's deck or the opponent's offers. A client can only ask for a move.
- A client never changes state locally: it shows the last `state` it received.
- A state message carries a per-player `GameView` (the engine's own type) and the engine events produced since the previous state, for animations.

## Connection

A client opens `wss://<server>/ws/<code>` for an existing room, or `/ws/new` to create one. The first message must be `hello`. The next message must be `create` on `/ws/new`, or `join` on `/ws/<code>` with a `code` equal to the one in the address. Once seated, a socket accepts only `move` and `leave`. Any other message is a `bad-message`: before the socket is seated it is answered with `error bad-message` and the socket is closed, after that only the error is sent. A message longer than 4096 characters is rejected as `bad-message`.

## Client to server

| Message  | Fields                              | Meaning                                                                                       |
| -------- | ----------------------------------- | --------------------------------------------------------------------------------------------- |
| `hello`  | `token`                             | Identifies the player. `token` is the anonymous identifier (32 lowercase hex characters).     |
| `create` | `boardSize` (`2x2` or `2x3`)        | Creates a room; the creator takes seat 0.                                                     |
| `join`   | `code`                              | Joins a room as the second player (seat 1). The code is case-insensitive.                     |
| `move`   | `pieceId`, `cell {column, row}`     | Places a piece. The shape is checked here, legality (offer, turn, bounds) by the engine.      |
| `leave`  | none                                | The player gives up on purpose (a "leave game" button). Before the match ends this is a forfeit. Closing the tab or losing the connection is not a `leave`: see Seat ownership. |

## Server to client

| Message    | Fields                             | Meaning                                                                                  |
| ---------- | ---------------------------------- | ---------------------------------------------------------------------------------------- |
| `room`     | `code`, `seat` (0 or 1), `status`  | Sent after `create` or `join`, and whenever the status changes (`waiting`, `playing`, `ended`). |
| `state`    | `view`, `events`                   | The player's view of the game and the new engine events. Sent to each player after every accepted move, and on (re)connection. |
| `opponent` | `connected`                        | The other seat's connection state.                                                       |
| `ended`    | `winner`, `reason`                 | The match is over: `result` (played to the end) or `forfeit`.                            |
| `error`    | `code`                             | A request was refused. The game state is unchanged.                                      |

Error codes: `unknown-room` (no such code, or expired), `room-full` (both seats taken), `not-your-turn`, `illegal-move`, `bad-message`.

## Flow

1. `hello`, then `create`: the server answers `room {status: waiting}` with the code. The creator shares the code.
2. A second client sends `hello`, then `join`: both players receive `room {status: playing}` and a `state`. A third `join` gets `error room-full`.
3. Players alternate `move`. After each accepted move both players receive a `state` with their own view and the same events. A refused move gets only `error` (to the sender); nothing changes for the other player.
4. When the match ends, both receive `ended`, then the room is finished.

## Seat ownership

A closed socket is a disconnection, not a forfeit: the other player gets `opponent {connected: false}` and the seat stays bound to its token, so the player can return with `hello` and `join`. There is no separate disconnection limit until epic 2.5 adds the 60 s rule, but the room lifetimes below still apply: a room that expired or was deleted cannot be rejoined, so a creator who disconnects from a waiting room cannot return after 15 minutes.

A seat is bound to the `token` of the player who took it. A connection that presents the same token for the same room takes over that seat (a second tab replaces the first); any other token gets `room-full`. The token is the browser's anonymous identifier, a secret known only to its browser: the server never sends it to the other player. The server keeps it only for the life of the room and deletes it with the room shortly after the match ends. It sets and reads no cookie, so a wrapped app on another origin works the same way.

## Room code

6 characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (no `0 O 1 I L`), case-insensitive, about 887 million combinations. The server picks another code on a collision.

## Room lifetime

- A room waiting for a second player expires after 15 minutes: later `join` gets `unknown-room`.
- A room in play lasts until the match ends (timers and disconnections: epic 2.5).
- A finished room is deleted 10 minutes after the match ends, which lets a player who reconnects see the result. The game record is kept only in the room's stored state, so it is deleted with the room; keeping records beyond the room is epic 2.7.

## Later

- Reconnect, move timer, forfeit after 3 timeouts or 60 s offline (2.5): a returning player sends `hello` then `join` with the same code and receives `room`, `opponent` and `state`. `ended.reason` already has `forfeit`.
- Rate limits and their values (2.6) are listed here when chosen.
- `engineVersion` is stored with each room (2.2) and is not part of any message. A room stored under another engine version than the running one is closed: its players get `unknown-room`.
