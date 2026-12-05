import { en as game } from '@game/client/src/i18n/en';
import { catalog } from '@game/engine';
import { translate } from '../i18n';
import { originalBlessings, originalKeepers, originalTypes } from './originals';

export type TypeRow = {
  type: 'r0' | 'r1' | 'r2';
  ours: string;
  original: string;
};

export type EffectRow = {
  effect: string;
  ours: string;
  original: string;
  description: string;
};

const effectKey = (effect: string): string =>
  effect.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());

const effectsOf = (kind: 'regular' | 'shepherd'): string[] => [
  ...new Set(
    catalog.flatMap((piece) =>
      piece.kind === kind && piece.effect !== null ? [piece.effect] : [],
    ),
  ),
];

export const typeRows = (): TypeRow[] =>
  (['r0', 'r1', 'r2'] as const).map((type) => ({
    type,
    ours: game.pieces.types[type],
    original: originalTypes[type],
  }));

const describe = (effect: string, ours: string): string =>
  translate(`rules.effects.${effectKey(effect)}`, {
    ours,
    drainer: game.pieces.blessings.drain,
  });

export const blessingRows = (): EffectRow[] =>
  effectsOf('regular').map((effect) => {
    const ours = translate(`game.pieces.blessings.${effectKey(effect)}`);
    return {
      effect,
      ours,
      original: originalBlessings[effect] ?? '',
      description: describe(effect, ours),
    };
  });

export const keeperRows = (): EffectRow[] =>
  effectsOf('shepherd').map((effect) => {
    const ours = translate(`game.pieces.keepers.${effectKey(effect)}`);
    return {
      effect,
      ours,
      original: originalKeepers[effect] ?? '',
      description: describe(effect, ours),
    };
  });
