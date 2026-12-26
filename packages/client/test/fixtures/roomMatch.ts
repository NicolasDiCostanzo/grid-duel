import type { GameView } from '@game/engine';
import { humanView } from '../helpers/views';

export const SERVER = 'http://localhost:8787';
export const TOKEN = '00000000000000000000000000000001';
export const CODE = 'ABC234';

export const roomMessage = (
  seat: 0 | 1,
  status: 'waiting' | 'playing' | 'ended' = 'waiting',
) => ({ type: 'room', code: CODE, seat, status });

export const stateMessage = (
  player: 0 | 1,
  options: {
    results?: GameView['results'];
    wins?: readonly [number, number];
    events?: readonly unknown[];
    turn?: 0 | 1;
    moveMsLeft?: number | null;
    gate?: { ready: boolean; opponentReady: boolean; msLeft: number } | null;
  } = {},
) => {
  const {
    events = [],
    moveMsLeft = null,
    gate = null,
    ...viewOptions
  } = options;
  return {
    type: 'state',
    view: humanView({ player, ...viewOptions }),
    events,
    moveMsLeft,
    gate,
  };
};

export const roundEndedEvent = {
  type: 'round-ended',
  winner: 1,
  points: [1, 3],
};

export const endings = [
  ['you win a played match', 0, 'result', 'won'],
  ['you lose a played match', 1, 'result', 'lost'],
  ['the opponent forfeits', 0, 'forfeit', 'won'],
  ['you forfeit', 1, 'forfeit', 'lost'],
] as const;

export const fatalErrors = [
  'room-full',
  'unknown-room',
  'rate-limited',
] as const;
export const transientErrors = [
  'illegal-move',
  'not-your-turn',
  'round-pending',
  'rate-limited',
] as const;

export const openGate = { ready: false, opponentReady: true, msLeft: 20_000 };
