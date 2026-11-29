import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { build } from 'tsup'
import { describe, expect, it } from 'vitest'

// Budget of the kit while it is a skeleton: each subpath bundles minified with every peer external. It grows with the
// implementations (raise it in the same change that adds them); what must never happen is the router, the SDK or a
// React runtime being inlined into a subpath.
const BUDGET_GZ = 2 * 1024
const src = fileURLToPath(new URL('.', import.meta.url))

describe('storefront-kit bundle size', () => {
  it('keeps every subpath under the gzip budget with peers external', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'kit-size-'))
    try {
      await build({
        entry: {
          session: join(src, 'session/index.ts'),
          cache: join(src, 'cache/index.ts'),
          routes: join(src, 'routes/index.ts'),
          server: join(src, 'server/index.ts'),
        },
        outDir: dir,
        format: ['esm'],
        minify: true,
        treeshake: true,
        dts: false,
        silent: true,
        config: false,
        external: ['@asteby/storefront', 'react-router', 'react'],
      })
      const files = readdirSync(dir).filter((f) => f.endsWith('.js'))
      expect(files.sort()).toEqual(['cache.js', 'routes.js', 'server.js', 'session.js'])
      for (const f of files) {
        const text = readFileSync(join(dir, f), 'utf8')
        const gz = gzipSync(text).length
        expect(gz, `${f}: ${gz} B gzip (budget ${BUDGET_GZ})`).toBeLessThanOrEqual(BUDGET_GZ)
        expect(text, f).not.toMatch(/react-router|@asteby\/storefront|react\/jsx-runtime/)
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }, 60_000)
})
