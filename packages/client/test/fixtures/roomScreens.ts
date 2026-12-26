export const SHARE_URL = 'https://play.test/en/play/';

export const roomErrorTexts = [
  ['room-full', 'This room is already full.'],
  ['unknown-room', 'This room does not exist or has expired.'],
  ['rate-limited', 'Too many attempts. Wait a minute and try again.'],
  ['connection-lost', 'The connection to the server was lost.'],
  ['unreachable', 'The server could not be reached.'],
  ['invalid-message', 'The server sent something unexpected.'],
  ['bad-message', 'The game sent something the server did not understand.'],
  ['replaced', 'This match is open in another tab or window.'],
] as const;

export const transientErrorTexts = [
  ['illegal-move', 'The server refused this move.'],
  ['not-your-turn', 'It is not your turn.'],
  ['round-pending', 'Wait for your opponent to continue.'],
] as const;

export const friendBoardSizes = ['2x2', '2x3'] as const;

export const joinInputs = [
  ['a lowercase code', 'abc234', 'ABC234'],
  ['a code with spaces around it', ' ABC234 ', 'ABC234'],
] as const;

export const invalidJoinInputs = [
  ['an empty code', ''],
  ['a short code', 'ABC23'],
  ['an ambiguous character', 'ABC230'],
] as const;

export const forfeitTexts = [
  ['won', 'The opponent forfeited. You win the match.'],
  ['lost', 'You forfeited. The opponent wins the match.'],
] as const;

export const opponentStates = [
  [false, true],
  [true, false],
  [null, false],
] as const;
