type Env = Readonly<Record<string, string | undefined>>;

export type VerificationTag = { name: string; content: string };

const TOKEN = /^[A-Za-z0-9_-]{1,200}$/;

const SOURCES = [
  ['GOOGLE_SITE_VERIFICATION', 'google-site-verification'],
  ['BING_SITE_VERIFICATION', 'msvalidate.01'],
] as const;

export function verificationTags(env: Env): VerificationTag[] {
  return SOURCES.flatMap(([variable, name]) => {
    const token = env[variable]?.trim() ?? '';
    if (token === '') {
      return [];
    }
    if (!TOKEN.test(token)) {
      throw new Error(
        `${variable} must be made of letters, digits, - and _ (at most 200)`,
      );
    }
    return [{ name, content: token }];
  });
}
