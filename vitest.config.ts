import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'node',
          include: [
            'packages/engine/src/**/*.test.ts',
            'packages/bot/src/**/*.test.ts',
            'packages/protocol/src/**/*.test.ts',
            'packages/server/src/**/*.test.ts',
            'packages/simulate/src/**/*.test.ts',
          ],
        },
      },
      {
        test: {
          name: 'site',
          include: ['packages/site/src/**/*.test.ts'],
          globalSetup: ['packages/site/test/build.ts'],
          testTimeout: 30_000,
        },
      },
      {
        plugins: [vue()],
        test: {
          name: 'client',
          environment: 'happy-dom',
          include: ['packages/client/src/**/*.test.ts'],
        },
      },
    ],
  },
});
