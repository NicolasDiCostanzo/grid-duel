export const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export const codeStreams = [
  ['the first symbols', [0, 1, 2, 3, 4, 5], 'ABCDEF'],
  ['a byte above 30 wraps around', [31, 32, 33, 34, 35, 36], 'ABCDEF'],
  ['the last symbol', [30, 30, 30, 30, 30, 30], '999999'],
  [
    'bytes of 248 and more are skipped to avoid a bias',
    [248, 0, 255, 1, 250, 2, 3, 4, 5],
    'ABCDEF',
  ],
] as const;

export const seedStream = Array.from({ length: 16 }, (_, index) => index);
export const SEED_FROM_STREAM = '000102030405060708090a0b0c0d0e0f';
