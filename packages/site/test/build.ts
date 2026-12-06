import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { SITE } from './fixtures/pages';

const require = createRequire(import.meta.url);

export default function setup(): void {
  const astroCli = join(
    dirname(require.resolve('astro/package.json')),
    'bin',
    'astro.mjs',
  );
  execFileSync(process.execPath, [astroCli, 'build'], {
    cwd: join(import.meta.dirname, '..'),
    env: {
      ...process.env,
      ASTRO_TELEMETRY_DISABLED: '1',
      SITE_URL: SITE,
      GOOGLE_SITE_VERIFICATION: '',
      BING_SITE_VERIFICATION: '',
    },
    stdio: 'pipe',
  });
}
