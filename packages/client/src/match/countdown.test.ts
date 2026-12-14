import { describe, expect, it } from 'vitest';
import { secondsLeftCases } from '../../test/fixtures/countdown';
import { secondsLeft } from './countdown';

describe('secondsLeft', () => {
  it.each(secondsLeftCases)('with %s', (_name, endsAt, now, expected) => {
    expect(secondsLeft(endsAt, now)).toBe(expected);
  });
});
