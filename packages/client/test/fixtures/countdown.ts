export const secondsLeftCases = [
  ['no clock', null, 10_000, null],
  ['a full 30 seconds', 40_000, 10_000, 30],
  ['a part of a second', 10_001, 10_000, 1],
  ['exactly one second', 11_000, 10_000, 1],
  ['the deadline itself', 10_000, 10_000, 0],
  ['a deadline already passed', 9_000, 10_000, 0],
] as const;
