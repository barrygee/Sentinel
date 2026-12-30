// Lints the app's own TypeScript: its browser specs and config files. The section's and
// MeshCore's packages have their own configs, and the platform is linted in its own repo.
import { eslintConfigPrettier, sentinelEslintBase } from '@sentinel/web-config/eslint'

export default [
  {
    ignores: [
      'sentinel/**',
      'section/**',
      'meshcore/**',
      'spa-dist/**',
      '.venv/**',
      'playwright-report/**',
    ],
  },
  ...sentinelEslintBase,
  eslintConfigPrettier,
]
