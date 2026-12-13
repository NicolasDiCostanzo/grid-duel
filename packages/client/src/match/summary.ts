import type { PlayerId, RoundResult } from '@game/engine';

export type RoundSummary = {
  round: number;
  outcome: 'won' | 'lost' | 'drawn';
  points: readonly [you: number, opponent: number];
};

export const orient = (
  pair: readonly [number, number],
  seat: PlayerId,
): readonly [you: number, opponent: number] =>
  seat === 0 ? pair : [pair[1], pair[0]];

export const roundSummary = (
  event: { winner: RoundResult; points: readonly [number, number] },
  seat: PlayerId,
  round: number,
): RoundSummary => ({
  round,
  outcome:
    event.winner === 'draw' ? 'drawn' : event.winner === seat ? 'won' : 'lost',
  points: orient(event.points, seat),
});
