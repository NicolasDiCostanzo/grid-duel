import { ENGINE_VERSION } from '@game/engine';
import {
  parseClientMessage,
  RATE_LIMITED_CLOSE_CODE,
  REPLACED_CLOSE_CODE,
  type ClientMessage,
  type ErrorCode,
} from '@game/protocol';
import { DurableObject } from 'cloudflare:workers';
import { gameRecord, type StoredGame } from './game-record';
import { storeGame } from './game-store';
import {
  DEFAULT_MESSAGE_WINDOW_MS,
  LIMITS,
  MESSAGE_LIMIT,
  RETURN_LIMIT,
  underLimit,
  type LimiterEnv,
} from './limiter';
import { randomSeed } from './room-codes';
import {
  DEFAULT_DISCONNECT_MS,
  DEFAULT_GATE_MS,
  DEFAULT_MOVE_MS,
  createRoom,
  expire,
  nextDeadline,
  step,
  type Clock,
  type Input,
  type Output,
  type Room as RoomState,
} from './room-logic';
import { restoreRoom, snapshot, type StoredRoom } from './room-storage';
import { setting } from './settings';

export type Env = LimiterEnv & {
  ROOM: DurableObjectNamespace<Room>;
  GAMES: D1Database;
  MESSAGE_WINDOW_MS?: string;
  WAITING_TTL_MS?: string;
  FINISHED_TTL_MS?: string;
  MOVE_MS?: string;
  DISCONNECT_MS?: string;
  GATE_MS?: string;
};

type MessageWindow = { count: number; returns: number; resetAt: number };

type Attachment = {
  code: string;
  mode: 'create' | 'join';
  token: string | null;
  seated: boolean;
  replaced: boolean;
  left: boolean;
  refused: boolean;
  order: number;
  addressAllowed: boolean;
  messages: MessageWindow | null;
};

const STORAGE_KEY = 'room';
const RECORD_KEY = 'record';
const CONFLICT = 409;
const UPGRADED = 101;
const DEFAULT_WAITING_TTL_MS = 15 * 60 * 1000;
const DEFAULT_FINISHED_TTL_MS = 10 * 60 * 1000;
const MAX_UNSEATED_SOCKETS = 8;

const windowKey = (room: RoomState, token: string) =>
  `messages:${room.tokens.indexOf(token)}`;

const randomBytes = (length: number) =>
  crypto.getRandomValues(new Uint8Array(length));

export class Room extends DurableObject<Env> {
  async fetch(request: Request): Promise<Response> {
    const code = request.headers.get('x-room-code');
    const mode = request.headers.get('x-room-mode');
    const addressAllowed = request.headers.get('x-address-allowed');
    if (
      code === null ||
      addressAllowed === null ||
      (mode !== 'create' && mode !== 'join')
    ) {
      throw new Error('The room was reached without the Worker headers');
    }
    if (mode === 'create' && (await this.taken())) {
      return new Response('Code taken', { status: CONFLICT });
    }
    const order = this.makeRoomForSocket();
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    this.attach(server, {
      code,
      mode,
      token: null,
      seated: false,
      replaced: false,
      left: false,
      refused: false,
      order,
      addressAllowed: addressAllowed === 'true',
      messages: null,
    });
    return new Response(null, { status: UPGRADED, webSocket: client });
  }

  async webSocketMessage(
    socket: WebSocket,
    data: string | ArrayBuffer,
  ): Promise<void> {
    const parsed =
      typeof data === 'string'
        ? parseClientMessage(data)
        : parseClientMessage('');
    const attachment = this.attachment(socket);
    if (attachment.replaced || attachment.left || attachment.refused) {
      return;
    }
    // `leave` is not counted: the client closes right after sending it.
    const leaving = parsed.ok && parsed.message.type === 'leave';
    if (
      attachment.seated &&
      !leaving &&
      !this.countMessage(socket, attachment)
    ) {
      this.send(socket, { type: 'error', code: 'rate-limited' });
      return;
    }
    if (!parsed.ok) {
      if (attachment.seated) {
        this.send(socket, { type: 'error', code: 'bad-message' });
        return;
      }
      return this.refuse(socket, attachment, 'bad-message');
    }
    const message = parsed.message;
    if (attachment.token === null) {
      if (message.type !== 'hello') {
        return this.refuse(socket, attachment, 'bad-message');
      }
      this.attach(socket, { ...attachment, token: message.token });
      return;
    }
    if (attachment.seated) {
      if (
        message.type === 'move' ||
        message.type === 'leave' ||
        message.type === 'ready'
      ) {
        if (leaving) {
          this.attach(socket, { ...attachment, left: true });
        }
        await this.apply(socket, attachment.token, message);
        return;
      }
      this.send(socket, { type: 'error', code: 'bad-message' });
      return;
    }
    if (message.type === 'create' && attachment.mode === 'create') {
      await this.create(socket, attachment, attachment.token, message);
    } else if (
      message.type === 'join' &&
      attachment.mode === 'join' &&
      message.code === attachment.code
    ) {
      await this.join(socket, attachment, attachment.token, message);
    } else {
      this.refuse(socket, attachment, 'bad-message');
    }
  }

  async webSocketClose(socket: WebSocket): Promise<void> {
    await this.disconnected(socket);
  }

  async webSocketError(socket: WebSocket): Promise<void> {
    await this.disconnected(socket);
  }

  async alarm(): Promise<void> {
    const pending = await this.ctx.storage.get<StoredGame>(RECORD_KEY);
    if (pending !== undefined) {
      await this.archive(pending);
      return;
    }
    const room = await this.load();
    if (room !== null && room.status === 'waiting') {
      await this.wipe();
    } else if (room !== null && room.status === 'ended') {
      this.closeSockets();
      await this.discard(snapshot(room));
    } else if (room !== null && room.status === 'playing') {
      const result = expire(room, this.clock());
      await this.publish(result.room, room.status, result.outputs);
    }
  }

  private clock(): Clock {
    return {
      now: Date.now(),
      moveMs: setting(this.env.MOVE_MS, DEFAULT_MOVE_MS),
      disconnectMs: setting(this.env.DISCONNECT_MS, DEFAULT_DISCONNECT_MS),
      gateMs: setting(this.env.GATE_MS, DEFAULT_GATE_MS),
    };
  }

  private async create(
    socket: WebSocket,
    attachment: Attachment,
    token: string,
    message: Extract<ClientMessage, { type: 'create' }>,
  ): Promise<void> {
    if (!(await this.allowed('create', token, attachment.addressAllowed))) {
      return this.refuse(socket, attachment, 'rate-limited');
    }
    if (await this.taken()) {
      return this.refuse(socket, attachment, 'room-full');
    }
    const { room, outputs } = createRoom({
      code: attachment.code,
      boardSize: message.boardSize,
      seed: randomSeed(randomBytes),
      token,
      engineVersion: ENGINE_VERSION,
    });
    this.attach(socket, { ...attachment, seated: true });
    await this.publish(room, null, outputs, socket);
  }

  private async join(
    socket: WebSocket,
    attachment: Attachment,
    token: string,
    message: Extract<ClientMessage, { type: 'join' }>,
  ): Promise<void> {
    const returning = (await this.load())?.tokens.includes(token) ?? false;
    if (
      !returning &&
      !(await this.allowed('join', token, attachment.addressAllowed))
    ) {
      return this.refuse(socket, attachment, 'rate-limited');
    }
    const room = await this.load();
    if (room === null) {
      return this.refuse(socket, attachment, 'unknown-room');
    }
    let messages = attachment.messages;
    if (returning) {
      const window = this.messageWindow(
        await this.seatMessages(room, token, socket),
      );
      if (window.returns >= this.scaled(RETURN_LIMIT)) {
        return this.refuse(socket, attachment, 'rate-limited');
      }
      messages = { ...window, returns: window.returns + 1 };
    }
    const clock = this.clock();
    const settled = expire(room, clock);
    const result = step(settled.room, token, message, clock);
    const refusal = result.outputs.find((output) => output.to === 'sender');
    if (refusal?.message.type === 'error') {
      return this.refuse(socket, attachment, refusal.message.code);
    }
    this.replaceSocketsOf(token, socket);
    this.attach(socket, { ...attachment, seated: true, messages });
    await this.publish(
      result.room,
      room.status,
      [...settled.outputs, ...result.outputs],
      socket,
    );
  }

  private messageWindow(previous: MessageWindow | null): MessageWindow {
    const now = Date.now();
    if (previous !== null && now < previous.resetAt) {
      return previous;
    }
    const windowMs = setting(
      this.env.MESSAGE_WINDOW_MS,
      DEFAULT_MESSAGE_WINDOW_MS,
    );
    return { count: 0, returns: 0, resetAt: now + windowMs };
  }

  private scaled(limit: number): number {
    return limit * setting(this.env.RATE_LIMIT_SCALE, 1);
  }

  private countMessage(socket: WebSocket, attachment: Attachment): boolean {
    const window = this.messageWindow(attachment.messages);
    if (window.count >= this.scaled(MESSAGE_LIMIT)) {
      return false;
    }
    this.attach(socket, {
      ...attachment,
      messages: { ...window, count: window.count + 1 },
    });
    return true;
  }

  private async seatMessages(
    room: RoomState,
    token: string,
    joining: WebSocket,
  ): Promise<MessageWindow | null> {
    const [open] = this.socketsOf(token, joining);
    if (open !== undefined) {
      return this.attachment(open).messages;
    }
    const saved = await this.ctx.storage.get<MessageWindow>(
      windowKey(room, token),
    );
    return saved ?? null;
  }

  // Other events wait, so none can change the room while the limiter answers.
  private async allowed(
    action: 'create' | 'join',
    token: string,
    addressAllowed: boolean,
  ): Promise<boolean> {
    return (
      addressAllowed &&
      this.ctx.blockConcurrencyWhile(() =>
        underLimit(
          this.env,
          `${action}:identifier:${token}`,
          LIMITS[action].identifier,
          false,
        ),
      )
    );
  }

  private async apply(
    socket: WebSocket,
    token: string,
    input: Input,
  ): Promise<void> {
    const room = await this.load();
    if (room === null) {
      return this.refuse(socket, this.attachment(socket), 'unknown-room');
    }
    const clock = this.clock();
    const settled = expire(room, clock);
    const result = step(settled.room, token, input, clock);
    await this.publish(
      result.room,
      room.status,
      [...settled.outputs, ...result.outputs],
      socket,
    );
  }

  private async disconnected(socket: WebSocket): Promise<void> {
    const attachment = this.attachment(socket);
    if (
      !attachment.seated ||
      attachment.replaced ||
      attachment.token === null
    ) {
      return;
    }
    const room = await this.load(socket);
    if (room === null || this.socketsOf(attachment.token, socket).length > 0) {
      return;
    }
    if (attachment.messages !== null) {
      await this.ctx.storage.put(
        windowKey(room, attachment.token),
        attachment.messages,
      );
    }
    const result = step(
      room,
      attachment.token,
      { type: 'disconnect' },
      this.clock(),
    );
    await this.publish(result.room, room.status, result.outputs, socket);
  }

  private async publish(
    room: RoomState,
    previous: RoomState['status'] | null,
    outputs: Output[],
    sender?: WebSocket,
  ): Promise<void> {
    await this.commit(room, previous);
    this.dispatch(room, outputs, sender);
    if (room.status === 'ended' && previous !== 'ended') {
      await this.store(gameRecord(snapshot(room)));
    }
  }

  private async store(record: StoredGame): Promise<boolean> {
    try {
      await storeGame(this.env.GAMES, record);
      return true;
    } catch (error) {
      console.error('The game record could not be stored', error);
      return false;
    }
  }

  // Tokens go at once: only the record, which names nobody, outlives the room.
  private async discard(room: StoredRoom): Promise<void> {
    // A room stored before the end day was kept has no record to write.
    if (!room.endedAt) {
      await this.ctx.storage.deleteAll();
      return;
    }
    const record = gameRecord(room);
    // No await between the two writes, so both are applied or neither is.
    await Promise.all([
      this.ctx.storage.put(RECORD_KEY, record),
      this.ctx.storage.delete(STORAGE_KEY),
    ]);
    await this.archive(record);
  }

  private async archive(record: StoredGame): Promise<void> {
    if (await this.store(record)) {
      await this.ctx.storage.deleteAll();
    } else {
      await this.ctx.storage.setAlarm(Date.now() + this.finishedTtl());
    }
  }

  private finishedTtl(): number {
    return setting(this.env.FINISHED_TTL_MS, DEFAULT_FINISHED_TTL_MS);
  }

  // A pending record holds the code: its retry needs this room's alarm.
  private async taken(): Promise<boolean> {
    return (
      (await this.load()) !== null ||
      (await this.ctx.storage.get(RECORD_KEY)) !== undefined
    );
  }

  private async commit(
    room: RoomState,
    previous: RoomState['status'] | null,
  ): Promise<void> {
    if (room.status === 'closed') {
      await this.wipe();
      return;
    }
    await this.ctx.storage.put(STORAGE_KEY, snapshot(room));
    const due = nextDeadline(room);
    if (room.status === 'playing' && due !== null) {
      await this.ctx.storage.setAlarm(due);
    } else if (previous === null) {
      await this.ctx.storage.setAlarm(
        Date.now() + setting(this.env.WAITING_TTL_MS, DEFAULT_WAITING_TTL_MS),
      );
    } else if (previous !== 'ended' && room.status === 'ended') {
      await this.ctx.storage.setAlarm(Date.now() + this.finishedTtl());
    }
  }

  private closeSockets(): void {
    for (const socket of this.ctx.getWebSockets()) {
      socket.close(1000, 'Room closed');
    }
  }

  private async wipe(): Promise<void> {
    this.closeSockets();
    await this.ctx.storage.deleteAll();
  }

  private stored(): Promise<StoredRoom | undefined> {
    return this.ctx.storage.get<StoredRoom>(STORAGE_KEY);
  }

  private async load(excluded?: WebSocket): Promise<RoomState | null> {
    const stored = await this.stored();
    if (stored === undefined) {
      return null;
    }
    const room = restoreRoom(stored, ENGINE_VERSION);
    if (room.status === 'closed') {
      if (stored.status === 'ended') {
        await this.discard(stored);
      } else {
        await this.ctx.storage.deleteAll();
      }
      return null;
    }
    const online = (seat: 0 | 1) => {
      const token = room.tokens[seat];
      return token !== null && this.socketsOf(token, excluded).length > 0;
    };
    return { ...room, connected: [online(0), online(1)] };
  }

  private makeRoomForSocket(): number {
    const unseated = this.ctx
      .getWebSockets()
      .map((socket) => ({ socket, attachment: this.attachment(socket) }))
      .filter(({ attachment }) => !attachment.seated && !attachment.refused)
      .sort((a, b) => a.attachment.order - b.attachment.order);
    const surplus = Math.max(0, unseated.length + 1 - MAX_UNSEATED_SOCKETS);
    for (const { socket, attachment } of unseated.slice(0, surplus)) {
      this.attach(socket, { ...attachment, refused: true });
      socket.close(RATE_LIMITED_CLOSE_CODE, 'Too many connections');
    }
    return (unseated.at(-1)?.attachment.order ?? 0) + 1;
  }

  private attachment(socket: WebSocket): Attachment {
    return socket.deserializeAttachment() as Attachment;
  }

  private attach(socket: WebSocket, attachment: Attachment): void {
    socket.serializeAttachment(attachment);
  }

  private socketsOf(token: string, excluded?: WebSocket): WebSocket[] {
    return this.ctx.getWebSockets().filter((socket) => {
      const attachment = this.attachment(socket);
      return (
        socket !== excluded &&
        attachment.seated &&
        !attachment.replaced &&
        attachment.token === token
      );
    });
  }

  private replaceSocketsOf(token: string, keep: WebSocket): void {
    for (const socket of this.socketsOf(token, keep)) {
      this.attach(socket, { ...this.attachment(socket), replaced: true });
      socket.close(REPLACED_CLOSE_CODE, 'Replaced by a new connection');
    }
  }

  private refuse(
    socket: WebSocket,
    attachment: Attachment,
    code: ErrorCode,
  ): void {
    this.attach(socket, { ...attachment, refused: true });
    this.send(socket, { type: 'error', code });
    socket.close(1000, code);
  }

  private send(socket: WebSocket, message: Output['message']): void {
    socket.send(JSON.stringify(message));
  }

  private dispatch(
    room: RoomState,
    outputs: Output[],
    sender?: WebSocket,
  ): void {
    for (const { to, message } of outputs) {
      const targets =
        to === 'sender'
          ? [sender ?? []].flat()
          : this.socketsOf(room.tokens[to] ?? '');
      for (const target of targets) {
        this.send(target, message);
      }
    }
  }
}
