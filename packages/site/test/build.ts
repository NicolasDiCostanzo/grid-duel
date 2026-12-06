import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);

export default function setup(): void {
  const astroCli = join(
    dirname(require.resolve('astro/package.json')),
    'bin',
    'astro.mjs',
  );
  execFileSync(process.execPath, [astroCli, 'build'], {
    cwd: join(import.meta.dirname, '..'),
    env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' },
    stdio: 'pipe',
  });
}
