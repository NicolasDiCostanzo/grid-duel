import { describe, expect, it } from 'vitest';
import { TOKEN, roomConfigCases } from '../../test/fixtures/roomConfig';
import { roomConfigFrom } from './config';

describe('roomConfigFrom', () => {
  it.each(roomConfigCases)('with %s', (_name, input, expected) => {
    expect(
      roomConfigFrom({
        serverUrl: input.serverUrl,
        token: TOKEN,
        location: new URL(input.location),
      }),
    ).toEqual(expected);
  });
});
