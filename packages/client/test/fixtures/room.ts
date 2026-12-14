export const roundSummaryCases = [
  [
    'seat 0 wins',
    0,
    { winner: 0, points: [3, 1] },
    { round: 2, outcome: 'won', points: [3, 1] },
  ],
  [
    'seat 0 loses',
    0,
    { winner: 1, points: [1, 3] },
    { round: 2, outcome: 'lost', points: [1, 3] },
  ],
  [
    'seat 1 wins',
    1,
    { winner: 1, points: [1, 3] },
    { round: 2, outcome: 'won', points: [3, 1] },
  ],
  [
    'seat 1 loses',
    1,
    { winner: 0, points: [3, 1] },
    { round: 2, outcome: 'lost', points: [1, 3] },
  ],
  [
    'a draw seen from seat 1',
    1,
    { winner: 'draw', points: [2, 4] },
    { round: 2, outcome: 'drawn', points: [4, 2] },
  ],
] as const;

export const joinLinkCases = [
  ['a lowercase code', '?join=abc234', 'ABC234'],
  ['a code among other parameters', '?x=1&join=ABC234', 'ABC234'],
  ['no search', '', null],
  ['another parameter', '?other=ABC234', null],
  ['a short code', '?join=ABC23', null],
  ['an ambiguous character', '?join=ABC230', null],
] as const;

export const webSocketUrlCases = [
  ['http://localhost:8787', '/ws/new', 'ws://localhost:8787/ws/new'],
  ['https://api.example.com', '/ws/ABC234', 'wss://api.example.com/ws/ABC234'],
  ['https://api.example.com/', '/ws/new', 'wss://api.example.com/ws/new'],
  ['ws://localhost:8787', '/ws/new', 'ws://localhost:8787/ws/new'],
  ['wss://api.example.com', '/ws/new', 'wss://api.example.com/ws/new'],
] as const;
