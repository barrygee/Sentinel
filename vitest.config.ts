import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, mergeConfig } from 'vitest/config'
import shellViteConfig from './sentinel/frontend/vue/vite.config.ts'

const APP_ROOT = dirname(fileURLToPath(import.meta.url))

/**
 * The shell's unit specs that need the real sections (`shell_tests/`), run with the shell's own
 * Vite config, so `@/` is the shell's source as in the platform. There is no coverage gate: the
 * platform holds the shell to 100%, and each section repo its own package.
 */
export default defineConfig((configEnv) =>
  mergeConfig(
    shellViteConfig(configEnv),
    defineConfig({
      root: APP_ROOT,
      test: {
        environment: 'jsdom',
        globals: true,
        setupFiles: [resolve(APP_ROOT, 'sentinel/frontend/vue/src/test/setup.ts')],
        include: ['shell_tests/**/*.spec.ts'],
        restoreMocks: true,
        // jest-axe audits can pass the 5 s default on a busy machine.
        testTimeout: 20000,
      },
    }),
  ),
)
