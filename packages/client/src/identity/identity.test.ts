import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ID,
  blockedStore,
  ids,
  memoryStore,
} from '../../test/fixtures/identity';
import {
  STORAGE_KEY,
  createBrowserStore,
  createIdentity,
  randomId,
} from './identity';

const sequence = () => {
  const queue = [...ids];
  return () => queue.shift() ?? 'f'.repeat(32);
};

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe('randomId', () => {
  it('is 32 hexadecimal digits and differs from one call to the next', () => {
    const [first, second] = [randomId(), randomId()];
    expect(first).toMatch(ID);
    expect(second).toMatch(ID);
    expect(first).not.toBe(second);
  });
});

describe('the identifier', () => {
  it('is created on first use and written once', () => {
    const { store, writes } = memoryStore();
    const identity = createIdentity({ store });
    expect(identity.current()).toMatch(ID);
    expect(writes).toEqual([identity.current()]);
  });

  it('stays the same for the whole visit', () => {
    const identity = createIdentity({ store: memoryStore().store });
    expect(identity.current()).toBe(identity.current());
  });

  it('is found again on the next visit, without a new write', () => {
    const { store, writes } = memoryStore();
    const first = createIdentity({ store }).current();
    const second = createIdentity({ store }).current();
    expect(second).toBe(first);
    expect(writes).toHaveLength(1);
  });

  it.each(['', 'oops', 'A'.repeat(32), 'a'.repeat(31)])(
    'is replaced when the stored value is not an identifier (%j)',
    (stored) => {
      const { store, value } = memoryStore(stored);
      const identity = createIdentity({ store, newId: sequence() });
      expect(identity.current()).toBe(ids[0]);
      expect(value()).toBe(ids[0]);
    },
  );

  it('is built by the function it is given, for a store of another kind', () => {
    const identity = createIdentity({
      store: memoryStore().store,
      newId: sequence(),
    });
    expect(identity.current()).toBe(ids[0]);
  });
});

describe('resetting the identity', () => {
  it('replaces the identifier, in the store too', () => {
    const { store, value } = memoryStore();
    const identity = createIdentity({ store, newId: sequence() });
    const before = identity.current();
    const after = identity.reset();
    expect(after).toBe(ids[1]);
    expect(after).not.toBe(before);
    expect(identity.current()).toBe(after);
    expect(value()).toBe(after);
  });

  it('is kept for the next visit', () => {
    const { store } = memoryStore();
    const identity = createIdentity({ store });
    const after = identity.reset();
    expect(createIdentity({ store }).current()).toBe(after);
  });
});

describe('when the storage is not available', () => {
  it('still gives a valid identifier, the same one all along the visit', () => {
    const identity = createIdentity({ store: blockedStore });
    expect(identity.current()).toMatch(ID);
    expect(identity.current()).toBe(identity.current());
  });

  it('can still be reset', () => {
    const identity = createIdentity({
      store: blockedStore,
      newId: sequence(),
    });
    const before = identity.current();
    expect(identity.reset()).not.toBe(before);
    expect(identity.current()).toBe(ids[1]);
  });
});

describe('the browser store', () => {
  it('reads, writes and clears the identifier in local storage', () => {
    const store = createBrowserStore();
    expect(store.read()).toBeNull();
    store.write(ids[0]);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(ids[0]);
    expect(store.read()).toBe(ids[0]);
    store.clear();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('works through an identity, and survives a browser that blocks local storage', () => {
    const blocked = createBrowserStore(() => {
      throw new Error('Access to the storage is denied');
    });
    const identity = createIdentity({ store: blocked });
    expect(identity.current()).toMatch(ID);
    expect(identity.reset()).toMatch(ID);
  });
});
