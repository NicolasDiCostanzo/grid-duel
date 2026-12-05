import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { catalog, compareTypes, getPiece } from '@game/engine';
import { describe, expect, it } from 'vitest';
import { originalWords } from '../../test/fixtures/content';
import { t } from '../i18n';
import { originalTypes } from './originals';
import { blessingRows, keeperRows, typeRows } from './rules';

const effectsOf = (kind: 'regular' | 'shepherd') => [
  ...new Set(
    catalog.flatMap((piece) =>
      piece.kind === kind && piece.effect !== null ? [piece.effect] : [],
    ),
  ),
];

describe('the tables of the rules page', () => {
  it('has one row per type of the catalog', () => {
    expect(typeRows().map(({ ours }) => ours)).toEqual([
      'Rock',
      'Paper',
      'Scissors',
    ]);
  });

  it.each([
    ['blessings', blessingRows(), effectsOf('regular')],
    ['keepers', keeperRows(), effectsOf('shepherd')],
  ])(
    'has one row per effect of the catalog for the %s',
    (_name, rows, effects) => {
      expect(rows.map(({ effect }) => effect)).toEqual(effects);
    },
  );

  it.each([
    ['blessings', blessingRows()],
    ['keepers', keeperRows()],
  ])(
    'gives every %s row our name, its original and a description',
    (_name, rows) => {
      for (const row of rows) {
        expect(row.ours).not.toMatch(/game\.|\{|\}/);
        expect(row.original.length).toBeGreaterThan(2);
        expect(row.description).not.toMatch(/rules\.|\{|\}/);
        expect(row.description.length).toBeGreaterThan(10);
      }
    },
  );

  it('never names two pieces the same', () => {
    const all = [...typeRows(), ...blessingRows(), ...keeperRows()];
    expect(new Set(all.map(({ ours }) => ours)).size).toBe(all.length);
  });

  it('describes an effect in our own words, never with an original name', () => {
    for (const { description } of [...blessingRows(), ...keeperRows()]) {
      for (const word of originalWords) {
        expect(description).not.toMatch(new RegExp(`\\b${word}\\b`));
      }
    }
  });

  it('maps each of our types to the original type that wins and loses the same way', () => {
    const beats: Readonly<Record<string, string>> = {
      Sword: 'Scribe',
      Shield: 'Sword',
      Scribe: 'Shield',
    };
    for (const a of ['r0', 'r1', 'r2'] as const) {
      for (const b of ['r0', 'r1', 'r2'] as const) {
        const expected =
          a === b
            ? 'tie'
            : beats[originalTypes[a]] === originalTypes[b]
              ? 'win'
              : 'lose';
        expect(compareTypes(getPiece(a), getPiece(b))).toBe(expected);
      }
    }
  });
});

const wiki = readFileSync(
  join(import.meta.dirname, '../../../../docs/reference/flockade-rules.md'),
  'utf8',
);
const [regularPart = '', shepherdPart = ''] = wiki
  .split('The blessings are as follows:')
  .slice(1);
const listed = (part: string): string[] =>
  [...part.matchAll(/^- ([^:\n]+): /gm)].map((match) => match[1] ?? '');

describe('the original names of the tables', () => {
  it('are the blessings listed in the frozen copy of the original rules', () => {
    const [regular = ''] = regularPart.split('All Shepherds possess');
    expect(blessingRows().map(({ original }) => original)).toEqual(
      listed(regular),
    );
  });

  it('are its Shepherd blessings, but for the unused one we left out', () => {
    const [shepherds = ''] = shepherdPart.split('They can be seen below');
    const all = listed(shepherds);
    expect(all).toContain('Trickster+');
    expect(keeperRows().map(({ original }) => original)).toEqual(
      all.filter((name) => name !== 'Trickster+'),
    );
  });

  it.each([
    ['tie-win', 'Just'],
    ['replace', 'Scout'],
    ['nullify-side', 'Rotten+'],
  ])('map %s to %s', (effect, original) => {
    const row = [...blessingRows(), ...keeperRows()].find(
      (candidate) => candidate.effect === effect,
    );
    expect(row?.original).toBe(original);
  });
});

describe('t with values', () => {
  it('fills in a named value', () => {
    expect(t('home.title', { name: 'Tile Clash' })).toContain('Tile Clash');
  });
});
