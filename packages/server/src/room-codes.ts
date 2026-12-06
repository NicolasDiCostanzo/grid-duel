export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_PATTERN = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/;

const CODE_LENGTH = 6;
const SEED_BYTES = 16;
const UNBIASED_LIMIT = 256 - (256 % CODE_ALPHABET.length);

export type RandomBytes = (length: number) => Uint8Array;

export function generateCode(randomBytes: RandomBytes): string {
  let code = '';
  while (code.length < CODE_LENGTH) {
    for (const byte of randomBytes(CODE_LENGTH - code.length)) {
      if (byte < UNBIASED_LIMIT) {
        code += CODE_ALPHABET.charAt(byte % CODE_ALPHABET.length);
      }
    }
  }
  return code;
}

export const randomSeed = (randomBytes: RandomBytes): string =>
  Array.from(randomBytes(SEED_BYTES), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');

export async function tryCodes<T>(
  newCode: () => string,
  attempt: (code: string) => Promise<T | null>,
  maxAttempts: number,
): Promise<T | null> {
  for (let tried = 0; tried < maxAttempts; tried++) {
    const result = await attempt(newCode());
    if (result !== null) {
      return result;
    }
  }
  return null;
}
