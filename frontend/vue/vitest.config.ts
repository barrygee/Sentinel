import { mergeConfig, defineConfig } from 'vitest/config'
import viteConfig from './vite.config'

// Reuse the app's Vite config (vue plugin + the `@` alias) so tests resolve
// imports exactly like the dev server does, then layer the test settings on top.
export default defineConfig((configEnv) =>
  mergeConfig(
    viteConfig(configEnv),
    defineConfig({
      test: {
        environment: 'jsdom',
        globals: true,
        setupFiles: ['./src/test/setup.ts'],
        // Plus the specs for vite.config.ts and the federation plugins it builds
        // with, which live beside it in the config's own TypeScript project
        // (tsconfig.node.json), not under src/.
        include: ['src/**/*.{test,spec}.{ts,vue}', 'vite.config.spec.ts', 'federation.spec.ts'],
        restoreMocks: true,
        // jest-axe runs a full DOM audit per assertion; under the parallel load of
        // the whole suite these can exceed the 5s default on a busy machine.
        testTimeout: 20000,
        coverage: {
          provider: 'v8',
          reporter: ['text-summary', 'text', 'html', 'lcov'],
          include: ['src/**/*.{ts,vue}'],
          all: false,
          exclude: [
            'src/main.ts',
            // main.ts's two halves, one per app mode: boot wiring, like main.ts.
            'src/boot/**',
            'src/router/**',
            'src/types/**',
            // The getting-started guide: it shows the docs service's markdown and
            // holds no app behaviour, so docs code is not held to the gate.
            'src/guide/**',
            'src/**/*.d.ts',
            'src/test/**',
            'src/**/*.{test,spec}.{ts,vue}',
          ],
          // Full coverage gate — the backfill is complete (phases 6a–6g), so every
          // source file is exercised. CI fails on any drop below 100%, which keeps
          // new code shipping with its tests rather than eroding the floor.
          thresholds: {
            lines: 100,
            functions: 100,
            branches: 100,
            statements: 100,
          },
        },
      },
    }),
  ),
)
