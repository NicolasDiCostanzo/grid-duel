import { en as game } from '@game/client/src/i18n/en';
import { translate } from '../i18n';

const differenceKeys = ['noTricksterPlus', 'noBetting', 'noTie'] as const;

const interpretationKeys = [
  'freshDecks',
  'wrap',
  'sequence',
  'scout',
  'falseKeeper',
  'guardian',
  'scoreFloor',
] as const;

const keeper = (name: string): string =>
  translate('game.pieces.keeper', { name });

const names = {
  sinker: game.pieces.blessings.shiftDown,
  riser: game.pieces.blessings.shiftUp,
  intruder: game.pieces.blessings.replace,
  drainer: game.pieces.blessings.drain,
  decoy: keeper(game.pieces.keepers.lossPoints),
  warding: keeper(game.pieces.keepers.roundWinVsMarked),
  amplifying: keeper(game.pieces.keepers.doublePoints),
};

export const differences = (): string[] =>
  differenceKeys.map((key) => translate(`rules.differences.${key}`));

export const interpretations = (): string[] =>
  interpretationKeys.map((key) =>
    translate(`rules.interpretations.${key}`, names),
  );
