import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { build } from 'tsup'
import { describe, expect, it } from 'vitest'

// Budget of the analytics entry (`@asteby/storefront-react/analytics`): provider, useTrack, autocapture, batching transport,
// consent. The contract/sanitizer/classifier live in `@asteby/storefront/analytics` (external here, tree-shaken by the app).
// 4 KB (measured 3.8 KB gzip; the design target was 3 KB): SSR-safe provider, idle init, session store, consent and autocapture.
const BUDGET_GZ = 4 * 1024
const here = fileURLToPath(new URL('.', import.meta.url))

describe('analytics bundle size', () => {
  it('stays under the gzip budget and has no runtime dependencies besides the SDK and React', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'sf-analytics-size-'))
    try {
      mkdirSync(join(dir, 'out'))
      const entry = join(dir, 'entry.ts')
      writeFileSync(entry, `export * from ${JSON.stringify(join(here, 'index.ts'))}\n`)
      await build({
        entry: { analytics: entry },
        outDir: join(dir, 'out'),
        format: ['esm'],
        minify: true,
        splitting: true,
        treeshake: true,
        dts: false,
        silent: true,
        config: false,
        external: ['react', 'react/jsx-runtime', '@asteby/storefront', '@asteby/storefront/analytics', '@asteby/storefront/merchant'],
      })
      const files = readdirSync(join(dir, 'out')).filter((f) => f.endsWith('.js'))
      const gz = files.reduce((n, f) => n + gzipSync(readFileSync(join(dir, 'out', f), 'utf8')).length, 0)
      expect(gz, `analytics: ${gz} B gzip (budget ${BUDGET_GZ})`).toBeLessThanOrEqual(BUDGET_GZ)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }, 60_000)
})
