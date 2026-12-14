import {
  DEFAULT_DISCONNECT_MS,
  DEFAULT_GATE_MS,
  DEFAULT_MOVE_MS,
} from '../../src/room-logic';

export const CODE = 'ABC234';
export const SEED = '0123456789abcdef0123456789abcdef';
export const ENGINE_VERSION = 'test-engine-1';

export const TOKENS = [
  '00000000000000000000000000000001',
  '00000000000000000000000000000002',
] as const;
export const STRANGER = '00000000000000000000000000000003';

export const messageTypesAtJoin = [
  [0, ['room', 'opponent', 'state']],
  [1, ['room', 'opponent', 'state']],
] as const;

export const rejectedMoves = [
  ['a piece that is not offered', 'current', 'not-offered', 'illegal-move'],
  ['a cell outside the board', 'current', 'bad-cell', 'illegal-move'],
  ['the other player, on their turn', 'other', 'legal', 'not-your-turn'],
] as const;

export const creatorOnline = [[true], [false]] as const;

export const forfeits = [
  [0, 1],
  [1, 0],
] as const;

export const CODE_PATTERN = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/;
export const MOVE_MS = DEFAULT_MOVE_MS;
export const DISCONNECT_MS = DEFAULT_DISCONNECT_MS;
export const GATE_MS = DEFAULT_GATE_MS;
export const SHORT_GATE = { GATE_MS: '200' };
export const CLOCK = {
  now: 1_000,
  moveMs: MOVE_MS,
  disconnectMs: DISCONNECT_MS,
  gateMs: GATE_MS,
};
export const SHORT_DISCONNECT = { DISCONNECT_MS: '300' };

export const nextDeadlines = [
  ['only the move clock', 30, null, null, 30],
  ['a disconnection before the move clock', 30, 20, null, 20],
  ['the move clock before two disconnections', 30, 50, 40, 30],
  ['no clock at all', null, null, null, null],
] as const;
export const SHORT_MOVE_CLOCK = { MOVE_MS: '150' };

export const SHORT_TTL = { WAITING_TTL_MS: '300', FINISHED_TTL_MS: '1000' };

export const refusedFirstMessages = [
  ['a create message', { type: 'create', boardSize: '2x2' }],
  ['a join message', { type: 'join', code: CODE }],
  ['text that is not JSON', '{"type":'],
] as const;

export const wrongModeMessages = [
  ['join on the creation address', 'new', { type: 'join', code: 'ABC234' }],
  ['create on a room address', 'room', { type: 'create', boardSize: '2x2' }],
  ['join with another code', 'room', { type: 'join', code: 'ZZZ222' }],
] as const;

export const plainRequests = [
  ['an unknown path', '/', 404],
  ['a room address without an upgrade', '/ws/ABC234', 426],
] as const;
