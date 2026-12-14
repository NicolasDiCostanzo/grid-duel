import { describe, expect, it } from 'vitest';
import { joinLinkCases, webSocketUrlCases } from '../../test/fixtures/room';
import { joinCodeFrom, webSocketUrl } from './links';

describe('joinCodeFrom', () => {
  it.each(joinLinkCases)('reads %s', (_name, search, expected) => {
    expect(joinCodeFrom(search)).toBe(expected);
  });
});

describe('webSocketUrl', () => {
  it.each(webSocketUrlCases)('turns %s and %s into %s', (base, path, url) => {
    expect(webSocketUrl(base, path)).toBe(url);
  });
});
