import type { IdentityStore } from '../../src/identity/identity';

export const ID = /^[0-9a-f]{32}$/;

export const memoryStore = (initial: string | null = null) => {
  let value = initial;
  const writes: string[] = [];
  const store: IdentityStore = {
    read: () => value,
    write: (id) => {
      writes.push(id);
      value = id;
    },
    clear: () => {
      value = null;
    },
  };
  return { store, writes, value: () => value };
};

export const blockedStore: IdentityStore = {
  read: () => {
    throw new Error('Storage is blocked');
  },
  write: () => {
    throw new Error('Storage is blocked');
  },
  clear: () => {
    throw new Error('Storage is blocked');
  },
};

export const ids = ['a'.repeat(32), 'b'.repeat(32), 'c'.repeat(32)] as const;
