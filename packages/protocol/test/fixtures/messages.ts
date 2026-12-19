export const TOKEN = '0123456789abcdef0123456789abcdef';
export const CODE = 'ABC234';

export const validClientMessages = [
  ['hello', { type: 'hello', token: TOKEN }],
  ['create 2x2', { type: 'create', boardSize: '2x2' }],
  ['create 2x3', { type: 'create', boardSize: '2x3' }],
  ['join', { type: 'join', code: CODE }],
  ['move', { type: 'move', pieceId: 'sword', cell: { column: 1, row: 2 } }],
  ['leave', { type: 'leave' }],
  ['ready', { type: 'ready' }],
] as const;

export const acceptedMoveMsLeft = [null, 0, 30_000] as const;

export const rejectedMoveMsLeft = [
  ['a negative number', -1],
  ['a fraction', 1.5],
  ['a string', '30000'],
] as const;

export const acceptedGates = [
  null,
  { ready: false, opponentReady: true, msLeft: 30_000 },
  { ready: true, opponentReady: true, msLeft: 0 },
] as const;

export const rejectedGates = [
  [
    'a ready flag that is not a boolean',
    { ready: 'yes', opponentReady: false, msLeft: 1 },
  ],
  ['a negative time', { ready: false, opponentReady: false, msLeft: -1 }],
  ['a missing opponent flag', { ready: false, msLeft: 1 }],
  [
    'an unknown field',
    { ready: false, opponentReady: false, msLeft: 1, extra: 1 },
  ],
] as const;

export const lowercaseJoin = { type: 'join', code: 'abc234' };

export const invalidClientMessages = [
  ['not JSON', '{"type":'],
  ['not an object', '"hello"'],
  ['array', '[]'],
  ['missing type', '{}'],
  ['unknown type', '{"type":"cheat"}'],
  ['server type sent by a client', '{"type":"state"}'],
  ['ready with a field', '{"type":"ready","now":true}'],
  ['hello without token', '{"type":"hello"}'],
  ['hello with a short token', '{"type":"hello","token":"abc"}'],
  [
    'hello with an uppercase token',
    `{"type":"hello","token":"${TOKEN.toUpperCase().replace(/0/g, 'A')}"}`,
  ],
  ['create with unknown board', '{"type":"create","boardSize":"3x3"}'],
  ['create without board', '{"type":"create"}'],
  ['join with a short code', '{"type":"join","code":"ABC23"}'],
  ['join with a long code', '{"type":"join","code":"ABC2345"}'],
  ['join with an ambiguous character', '{"type":"join","code":"ABC230"}'],
  ['join with a number', '{"type":"join","code":123456}'],
  ['move without cell', '{"type":"move","pieceId":"sword"}'],
  [
    'move with a column 2',
    '{"type":"move","pieceId":"sword","cell":{"column":2,"row":0}}',
  ],
  [
    'move with a fractional row',
    '{"type":"move","pieceId":"sword","cell":{"column":0,"row":0.5}}',
  ],
  [
    'move with a negative row',
    '{"type":"move","pieceId":"sword","cell":{"column":0,"row":-1}}',
  ],
  [
    'move with an extra field',
    '{"type":"move","pieceId":"sword","cell":{"column":0,"row":0},"player":1}',
  ],
  ['leave with an extra field', '{"type":"leave","force":true}'],
  [
    'oversized payload',
    JSON.stringify({ type: 'hello', token: TOKEN, padding: 'x'.repeat(5000) }),
  ],
] as const;

export const validServerMessages = [
  ['room waiting', { type: 'room', code: CODE, seat: 0, status: 'waiting' }],
  ['room playing', { type: 'room', code: CODE, seat: 1, status: 'playing' }],
  [
    'opponent connected',
    { type: 'opponent', connected: true, returnMsLeft: null },
  ],
  [
    'opponent gone',
    { type: 'opponent', connected: false, returnMsLeft: 60_000 },
  ],
  ['ended by result', { type: 'ended', winner: 0, reason: 'result' }],
  ['ended by forfeit', { type: 'ended', winner: 1, reason: 'forfeit' }],
  ['error illegal move', { type: 'error', code: 'illegal-move' }],
] as const;

export const errorCodes = [
  'unknown-room',
  'room-full',
  'not-your-turn',
  'illegal-move',
  'bad-message',
  'round-pending',
] as const;

export const invalidServerMessages = [
  ['unknown type', { type: 'cheat' }],
  ['client type sent by the server', { type: 'move' }],
  ['seat 2', { type: 'room', code: CODE, seat: 2, status: 'waiting' }],
  ['unknown status', { type: 'room', code: CODE, seat: 0, status: 'idle' }],
  ['unknown error code', { type: 'error', code: 'oops' }],
  [
    'opponent with a negative return time',
    { type: 'opponent', connected: false, returnMsLeft: -1 },
  ],
  ['ended without winner', { type: 'ended', reason: 'result' }],
  ['ended with unknown reason', { type: 'ended', winner: 0, reason: 'x' }],
] as const;

export const withoutTimerKeys = {
  opponent: {
    sent: { type: 'opponent', connected: false },
    parsed: { type: 'opponent', connected: false, returnMsLeft: null },
  },
  state: { moveMsLeft: null, gate: null },
} as const;

export const hiddenFields = [
  ['opponent deck', { decks: [[], []] }],
  ['opponent deck by name', { opponentDeck: [] }],
  ['full offer list', { offers: [[], []] }],
  ['seed', { seed: '0123456789abcdef0123456789abcdef' }],
] as const;

export const roomCodes = [
  ['a lowercase code', 'abc234', 'ABC234'],
  ['an uppercase code', 'ABC234', 'ABC234'],
  ['a short code', 'ABC23', null],
  ['an ambiguous character', 'ABC230', null],
  ['an empty string', '', null],
] as const;
