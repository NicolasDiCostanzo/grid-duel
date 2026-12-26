import type { GameEvent, GameView } from '@game/engine';
import * as v from 'valibot';

const MAX_CLIENT_MESSAGE_LENGTH = 4096;
const CODE_PATTERN = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/;
const TOKEN_PATTERN = /^[0-9a-f]{32}$/;

const player = v.union([v.literal(0), v.literal(1)]);
const boardSize = v.picklist(['2x2', '2x3']);
const token = v.pipe(v.string(), v.regex(TOKEN_PATTERN));
const code = v.pipe(
  v.string(),
  v.transform((value) => value.toUpperCase()),
  v.regex(CODE_PATTERN),
);
const cell = v.strictObject({
  column: v.union([v.literal(0), v.literal(1)]),
  row: v.pipe(v.number(), v.integer(), v.minValue(0)),
});
const move = v.strictObject({ pieceId: v.string(), cell });
const points = v.tuple([v.number(), v.number()]);
const roundResult = v.union([player, v.literal('draw')]);

export const errorCodes = [
  'unknown-room',
  'room-full',
  'not-your-turn',
  'illegal-move',
  'bad-message',
  'round-pending',
  'rate-limited',
] as const;

export const REPLACED_CLOSE_CODE = 4001;
export const RATE_LIMITED_CLOSE_CODE = 4029;

const clientMessage = v.variant('type', [
  v.strictObject({ type: v.literal('hello'), token }),
  v.strictObject({ type: v.literal('create'), boardSize }),
  v.strictObject({ type: v.literal('join'), code }),
  v.strictObject({ type: v.literal('move'), ...move.entries }),
  v.strictObject({ type: v.literal('leave') }),
  v.strictObject({ type: v.literal('ready') }),
]);

const milliseconds = v.pipe(v.number(), v.integer(), v.minValue(0));
const roundGate = v.strictObject({
  ready: v.boolean(),
  opponentReady: v.boolean(),
  msLeft: milliseconds,
});

const board = v.array(
  v.nullable(v.strictObject({ pieceId: v.string(), nullified: v.boolean() })),
);
const gameView = v.strictObject({
  boardSize,
  boards: v.tuple([board, board]),
  currentPlayer: v.nullable(player),
  deck: v.array(v.string()),
  firstPlayer: player,
  offer: v.nullable(v.array(v.string())),
  phase: v.picklist(['placing', 'full', 'moved', 'resolved']),
  player,
  moves: v.array(move),
  results: v.array(roundResult),
  wins: points,
  winner: v.nullable(player),
});

const gameEvent = v.variant('type', [
  v.strictObject({
    type: v.literal('moved'),
    player,
    pieceId: v.string(),
    from: cell,
    to: cell,
  }),
  v.strictObject({
    type: v.literal('transformed'),
    player,
    cell,
    from: v.string(),
    to: v.string(),
  }),
  v.strictObject({
    type: v.literal('duel'),
    cell,
    winner: v.nullable(player),
  }),
  v.strictObject({ type: v.literal('guardian'), player }),
  v.strictObject({ type: v.literal('points'), player, amount: v.number() }),
  v.strictObject({
    type: v.literal('round-ended'),
    winner: roundResult,
    points,
  }),
  v.strictObject({ type: v.literal('match-ended'), winner: player }),
]);

const serverMessage = v.variant('type', [
  v.strictObject({
    type: v.literal('room'),
    code,
    seat: player,
    status: v.picklist(['waiting', 'playing', 'ended']),
  }),
  v.strictObject({
    type: v.literal('state'),
    view: gameView,
    events: v.array(gameEvent),
    moveMsLeft: v.optional(v.nullable(milliseconds), null),
    gate: v.optional(v.nullable(roundGate), null),
  }),
  v.strictObject({
    type: v.literal('opponent'),
    connected: v.boolean(),
    returnMsLeft: v.optional(v.nullable(milliseconds), null),
  }),
  v.strictObject({
    type: v.literal('ended'),
    winner: player,
    reason: v.picklist(['result', 'forfeit']),
  }),
  v.strictObject({ type: v.literal('error'), code: v.picklist(errorCodes) }),
]);

export const normalizeRoomCode = (raw: string): string | null => {
  const result = v.safeParse(code, raw);
  return result.success ? result.output : null;
};

export type ClientMessage = v.InferOutput<typeof clientMessage>;
type ParsedServerMessage = v.InferOutput<typeof serverMessage>;
export type ServerMessage =
  | Exclude<ParsedServerMessage, { type: 'state' }>
  | {
      type: 'state';
      view: GameView;
      events: readonly GameEvent[];
      moveMsLeft: number | null;
      gate: RoundGate | null;
    };
export type RoundGate = v.InferOutput<typeof roundGate>;
export type ErrorCode = (typeof errorCodes)[number];
export type ParseResult<T> =
  { ok: true; message: T } | { ok: false; error: { code: 'bad-message' } };

const parseWith = <T extends v.GenericSchema>(
  schema: T,
  raw: string,
): ParseResult<v.InferOutput<T>> => {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, error: { code: 'bad-message' } };
  }
  const result = v.safeParse(schema, json);
  return result.success
    ? { ok: true, message: result.output }
    : { ok: false, error: { code: 'bad-message' } };
};

export const parseClientMessage = (raw: string): ParseResult<ClientMessage> =>
  raw.length > MAX_CLIENT_MESSAGE_LENGTH
    ? { ok: false, error: { code: 'bad-message' } }
    : parseWith(clientMessage, raw);

export const parseServerMessage = (raw: string): ParseResult<ServerMessage> =>
  parseWith(serverMessage, raw);
