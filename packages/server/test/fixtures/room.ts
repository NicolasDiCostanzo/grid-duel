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
  [1, ['room', 'state']],
] as const;

export const rejectedMoves = [
  ['a piece that is not offered', 'current', 'not-offered', 'illegal-move'],
  ['a cell outside the board', 'current', 'bad-cell', 'illegal-move'],
  ['the other player, on their turn', 'other', 'legal', 'not-your-turn'],
] as const;

export const forfeits = [
  [0, 1],
  [1, 0],
] as const;
