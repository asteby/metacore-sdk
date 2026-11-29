import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { bundleEntries, inlinedForbidden } from './bundle-guard'

// Budget of the kit while it is a skeleton: each subpath bundles minified with every peer external. It grows with the
// implementations (raise it in the same change that adds them). What must never happen is the router, the SDK or a
// React runtime being inlined into a subpath: that is checked on the resolved import graph (esbuild metafile), not on
// the output text, because an external import legitimately keeps its package specifier.
const BUDGET_GZ = 2 * 1024
const p = (rel: string) => fileURLToPath(new URL(rel, import.meta.url))
// One entry in, one bundle out: fails loudly instead of letting an empty result read as "nothing inlined".
const bundleOne = async (...args: Parameters<typeof bundleEntries>) => {
  const [bundle] = await bundleEntries(...args)
  if (!bundle) throw new Error('bundleEntries produced no output')
  return bundle
}

describe('storefront-kit bundle size and graph', () => {
  it('keeps every subpath under the gzip budget and inlines no peer', async () => {
    const out = await bundleEntries({
      session: p('session/index.ts'),
      cache: p('cache/index.ts'),
      routes: p('routes/index.ts'),
      server: p('server/index.ts'),
    })
    expect(out.map((o) => o.file)).toEqual(['cache.js', 'routes.js', 'server.js', 'session.js'])
    for (const o of out) {
      expect(o.gzipBytes, `${o.file}: ${o.gzipBytes} B gzip (budget ${BUDGET_GZ})`).toBeLessThanOrEqual(BUDGET_GZ)
      expect(inlinedForbidden(o.inputs), `${o.file} inlines a peer`).toEqual([])
    }
  }, 60_000)

  // Negative control: proves the guard fails when it must, and passes the legitimate external import.
  it('guard: a peer imported as external passes, the same peer inlined is caught', async () => {
    const entry = { fixture: p('__fixtures__/imports-peer.ts') }
    const external = await bundleOne(entry)
    expect(inlinedForbidden(external.inputs)).toEqual([])
    const inlined = await bundleOne(entry, { inlinePeers: true })
    const hits = inlinedForbidden(inlined.inputs)
    expect(hits.length).toBeGreaterThan(0)
    expect(hits.join('\n')).toMatch(/react-router/)
    expect(inlined.gzipBytes).toBeGreaterThan(BUDGET_GZ)
  }, 60_000)

  // Same control for the workspace-linked SDK package: esbuild reports it as ../storefront/dist/..., not as a
  // node_modules path, which is exactly what a path-pattern guard would miss.
  it('guard: the sibling SDK package inlined through the workspace link is caught, external it passes', async () => {
    const entry = { fixture: p('__fixtures__/imports-sibling.ts') }
    const external = await bundleOne(entry)
    expect(inlinedForbidden(external.inputs)).toEqual([])
    const inlined = await bundleOne(entry, { inlinePeers: true })
    expect(
      inlined.inputs.some((i) => /(^|[\\/])storefront[\\/]/.test(i) && !/storefront-kit/.test(i)),
      'the fixture did not reach the sibling package (is @asteby/storefront built?)',
    ).toBe(true)
    expect(inlinedForbidden(inlined.inputs).length, 'the guard did not notice the inlined @asteby/storefront').toBeGreaterThan(0)
  }, 60_000)

  it('guard: classifies by owning package and by node_modules path, with either separator', () => {
    const cwd = fileURLToPath(new URL('..', import.meta.url))
    expect(inlinedForbidden(['../storefront/src/index.ts', '../storefront-react/src/index.ts'], cwd)).toHaveLength(2)
    expect(inlinedForbidden(['..\\storefront\\src\\index.ts'], cwd)).toHaveLength(1)
    expect(
      inlinedForbidden(
        ['..\\..\\node_modules\\@asteby\\storefront-react\\dist\\x.js', '../../node_modules/.pnpm/a/node_modules/react-dom/index.js'],
        cwd,
      ),
    ).toHaveLength(2)
    // The kit's own sources and unrelated packages are not flagged.
    expect(inlinedForbidden(['src/session/index.ts', 'src/__fixtures__/imports-peer.ts', '../../node_modules/zod/index.js'], cwd)).toEqual([])
  })
})
