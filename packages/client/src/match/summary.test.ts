import { describe, expect, it } from 'vitest';
import { roundSummaryCases } from '../../test/fixtures/room';
import { roundSummary } from './summary';

describe('roundSummary', () => {
  it.each(roundSummaryCases)(
    'reads the end of a round for %s',
    (_name, seat, event, expected) => {
      expect(roundSummary(event, seat, 2)).toEqual(expected);
    },
  );
});
