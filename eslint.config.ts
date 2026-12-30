// Lints the suite's own TypeScript: the shell specs, the browser specs and the config files.
// The platform and the sections (submodules) are linted in their own repos.
import { eslintConfigPrettier, sentinelEslintBase } from '@sentinel/web-config/eslint'

export default [
  {
    ignores: ['sentinel/**', 'sections/**', 'spa-dist/**', '.venv/**', 'playwright-report/**'],
  },
  ...sentinelEslintBase,
  {
    // Each section repo has a tsconfig.json too, so the parser must be told which root is this one.
    languageOptions: { parserOptions: { tsconfigRootDir: import.meta.dirname } },
  },
  eslintConfigPrettier,
]
