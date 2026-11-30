import type { Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * The docs service (`services/docs/backend`, `sentinel_docs`) as the e2e suite
 * sees it: the preview server has no backend, so its one route is answered
 * here from the repo's own `docs/getting-started/` guides, in the same shape
 * (`sentinel_docs.library.read_guides`). The specs therefore read the real
 * guides.
 */

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..')
const guidesDirectory = join(repositoryRoot, 'docs', 'getting-started')

// Tab order and file names, as in `sentinel_docs.library.GUIDE_FILES`.
const GUIDE_FILES: ReadonlyArray<readonly [string, string]> = [
  ['full-sentinel', 'full-sentinel.md'],
  ['sdr-manager-only', 'sdr-manager-only.md'],
]

/** Body of `GET /api/documentation/guides`, built from the checkout. */
function guidesResponse(): string {
  return JSON.stringify({
    guides: Object.fromEntries(
      GUIDE_FILES.map(([guideKey, fileName]) => [
        guideKey,
        readFileSync(join(guidesDirectory, fileName), 'utf8'),
      ]),
    ),
  })
}

/** Core's `GET /api/app/docs` and the docs service's route, for a deployment that includes it. */
export async function installDocsServiceMocks(page: Page): Promise<void> {
  await page.route('/api/app/docs', (route) => {
    void route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ deployed: true, available: true }),
    })
  })
  await page.route('/api/documentation/guides', (route) => {
    void route.fulfill({ contentType: 'application/json', body: guidesResponse() })
  })
}
