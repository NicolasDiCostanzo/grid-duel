import { describe, expect, it } from 'vitest';
import {
  ALPHABET,
  SEED_FROM_STREAM,
  codeStreams,
  seedStream,
} from '../test/fixtures/codes';
import { CODE_PATTERN } from '../test/fixtures/room';
import { generateCode, randomSeed, tryCodes } from './room-codes';

const streamOf = (bytes: readonly number[]) => {
  let position = 0;
  return (length: number) =>
    Uint8Array.from(
      Array.from({ length }, () => {
        const byte = bytes[position++];
        if (byte === undefined) {
          throw new Error('The test stream ran out');
        }
        return byte;
      }),
    );
};

describe('generateCode', () => {
  it.each(codeStreams)('maps %s', (_name, bytes, expected) => {
    expect(generateCode(streamOf(bytes))).toBe(expected);
  });

  it('only uses the alphabet without look-alike characters', () => {
    expect(ALPHABET).toMatch(/^[^0O1IL]+$/);
    const code = generateCode((length) =>
      crypto.getRandomValues(new Uint8Array(length)),
    );
    expect(code).toMatch(CODE_PATTERN);
  });
});

describe('randomSeed', () => {
  it('is 32 lowercase hexadecimal characters from 16 bytes', () => {
    expect(randomSeed(streamOf(seedStream))).toBe(SEED_FROM_STREAM);
  });
});

describe('tryCodes', () => {
  const codes = ['AAAAAA', 'BBBBBB', 'CCCCCC', 'DDDDDD'];
  const feed = () => {
    let index = 0;
    return () => codes[index++] ?? 'ZZZZZZ';
  };

  it('retries after a collision and returns the first free code', async () => {
    const tried: string[] = [];
    const result = await tryCodes(
      feed(),
      async (code) => {
        tried.push(code);
        return code === 'CCCCCC' ? { code } : null;
      },
      5,
    );
    expect(result).toEqual({ code: 'CCCCCC' });
    expect(tried).toEqual(['AAAAAA', 'BBBBBB', 'CCCCCC']);
  });

  it('gives up after the maximum number of attempts', async () => {
    const tried: string[] = [];
    const result = await tryCodes(
      feed(),
      async (code) => {
        tried.push(code);
        return null;
      },
      3,
    );
    expect(result).toBeNull();
    expect(tried).toHaveLength(3);
  });
});
