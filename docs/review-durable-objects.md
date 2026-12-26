# Review checklist: Durable Objects and WebSockets

Apply to any change under `packages/server/` or `packages/protocol/`. Platform facts were
checked against the Cloudflare docs on 2026-12-26.

## Hibernation and in-memory state

- [ ] No state that matters lives only in class fields or module variables. Hibernation and
      eviction discard memory and re-run the constructor.
- [ ] Per-socket state goes through `serializeAttachment` (16,384 bytes at most). It is lost
      when the socket closes, so anything that must survive a reconnect is in storage.
- [ ] No `setTimeout` or `setInterval` in an object: they prevent hibernation. Use alarms.
- [ ] Sockets are accepted with `ctx.acceptWebSocket`, never `server.accept()`.

## Concurrency and storage

- [ ] After an `await` on anything but storage (`fetch`, a call to another object), other
      events may have run: state read before it is read again.
- [ ] `blockConcurrencyWhile` is justified. A throw in its callback resets the object, and so
      does running past 30 seconds. Cloudflare advises keeping it for initialisation and
      migrations.
- [ ] Writes that must land together have no `await` between them, or use
      `ctx.storage.transaction()`.
- [ ] Data and attachments written by the previous deploy still load. A shape change has a
      fallback or a migration.
- [ ] A new, renamed or deleted class has a new migration tag in `wrangler.jsonc`. Applied
      tags are never edited.

## Alarms

- [ ] An object has one alarm: a new `setAlarm` replaces the pending one. Every path that sets
      it is checked against the deadlines it could overwrite.
- [ ] `alarm()` is safe to run twice. Execution is at least once, with up to 6 retries.
- [ ] A failure that outlasts the retries leaves the object recoverable.
- [ ] `deleteAll()` keeps the alarm when `compatibility_date` is before 2026-02-24 (ours is
      2026-01-01). Call `deleteAlarm()` if the alarm must go.

## WebSocket lifecycle

- [ ] Both `webSocketClose` and `webSocketError` are handled, and running both is harmless.
- [ ] `getWebSockets()` can return a socket after `close()` was called on it: replaced or
      refused sockets are filtered out before counting or sending.
- [ ] The client reconnects and restores its session. A deploy or a shutdown can drop sockets.
- [ ] A change to `compatibility_date` or flags keeps the close handshake correct
      (`web_socket_auto_reply_to_close`).

## Input, access and abuse

- [ ] Every incoming frame, binary ones included, is size-checked before parsing (the platform
      accepts up to 32 MiB) and validated against a schema.
- [ ] Identity and seat come from the attachment and storage, never from a later message.
- [ ] Each message type is refused in the states where it is not allowed.
- [ ] Work done before the rate limit is bounded: objects created, sockets opened and left
      silent, storage writes.
- [ ] Errors sent to clients reveal nothing about other rooms or players.

## Scale and cost

- [ ] One object per unit of coordination (a room, a limiter key). No global object on the
      request path: the soft limit is 1,000 requests per second per object.
- [ ] Every object that writes storage has a path that deletes it.

## Tests

- [ ] Behaviour that depends on stored state is tested across a reconnect, and across an
      object restart where the harness allows it.
- [ ] Alarm paths are tested, including a late or repeated alarm.

## Sources

- [WebSockets](https://developers.cloudflare.com/durable-objects/best-practices/websockets/)
- [Rules of Durable Objects](https://developers.cloudflare.com/durable-objects/best-practices/rules-of-durable-objects/)
- [Lifecycle](https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/)
- [State API](https://developers.cloudflare.com/durable-objects/api/state/)
- [Alarms](https://developers.cloudflare.com/durable-objects/api/alarms/)
- [SQLite storage API](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/)
- [Limits](https://developers.cloudflare.com/durable-objects/platform/limits/)
