import { describe, expect, it } from 'vitest';
import { addressKeys } from '../test/fixtures/addresses';
import { clientAddress } from './client-address';

describe('clientAddress', () => {
  it.each(addressKeys)('counts %s', (_name, address, key) => {
    const headers = new Headers({ 'CF-Connecting-IP': address });

    expect(clientAddress(headers)).toBe(key);
  });

  it('refuses a request without CF-Connecting-IP', () => {
    expect(() => clientAddress(new Headers())).toThrow('CF-Connecting-IP');
  });
});
