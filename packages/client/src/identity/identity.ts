export const STORAGE_KEY = 'anonymousId';

const ID_PATTERN = /^[0-9a-f]{32}$/;
const ID_BYTES = 16;

export interface IdentityStore {
  read(): string | null;
  write(id: string): void;
  clear(): void;
}

export interface Identity {
  current(): string;
  reset(): string;
}

export const randomId = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(ID_BYTES)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');

export const createBrowserStore = (
  storage: () => Storage = () => window.localStorage,
): IdentityStore => ({
  read: () => storage().getItem(STORAGE_KEY),
  write: (id) => storage().setItem(STORAGE_KEY, id),
  clear: () => storage().removeItem(STORAGE_KEY),
});

// A store can be blocked (private window, site data turned off): the identifier
// then lives in memory for the visit. Another store (a cookie, an account) can
// be added behind the same interface without changing the callers.
const attempt = <T>(action: () => T): T | null => {
  try {
    return action();
  } catch {
    return null;
  }
};

export function createIdentity(options: {
  store: IdentityStore;
  newId?: () => string;
}): Identity {
  const { store, newId = randomId } = options;
  let memory: string | null = null;

  const save = (id: string): string => {
    memory = id;
    attempt(() => store.write(id));
    return id;
  };

  return {
    current() {
      if (memory !== null) {
        return memory;
      }
      const stored = attempt(() => store.read());
      return stored !== null && ID_PATTERN.test(stored)
        ? (memory = stored)
        : save(newId());
    },
    reset() {
      attempt(() => store.clear());
      return save(newId());
    },
  };
}

let shared: Identity | undefined;

export const getIdentity = (): Identity =>
  (shared ??= createIdentity({ store: createBrowserStore() }));
