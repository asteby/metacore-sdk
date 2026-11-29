import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const root = fileURLToPath(new URL('..', import.meta.url))
const read = (p: string) => readFileSync(new URL(p, new URL('..', import.meta.url)), 'utf8')
const pkg = JSON.parse(read('package.json')) as {
  exports: Record<string, unknown>
  peerDependencies: Record<string, string>
  dependencies?: Record<string, string>
}
const reactPkg = JSON.parse(readFileSync(new URL('../../storefront-react/package.json', import.meta.url), 'utf8')) as {
  peerDependencies?: Record<string, string>
  dependencies?: Record<string, string>
}

const srcUrl = new URL('../src/', import.meta.url)
const SUBPATHS = ['./session', './cache', './server', './routes', './css'] as const

describe('@asteby/storefront-kit package contract', () => {
  it('exposes exactly the documented subpaths (and package.json)', () => {
    expect(Object.keys(pkg.exports).sort()).toEqual([...SUBPATHS, './package.json'].sort())
  })

  it('maps every JS subpath to a source entry that exists', () => {
    for (const sub of SUBPATHS.filter((s) => s !== './css')) {
      expect(existsSync(`${root}src/${sub.slice(2)}/index.ts`), sub).toBe(true)
    }
    expect(existsSync(`${root}src/css/kit.css`)).toBe(true)
  })

  it('declares react-router as a peer and brings no runtime dependencies of its own', () => {
    expect(pkg.peerDependencies['react-router']).toBeTruthy()
    expect(pkg.peerDependencies['@asteby/storefront']).toBeTruthy()
    expect(pkg.dependencies ?? {}).toEqual({})
  })

  it('keeps react-router out of storefront-react (the router lives in the kit)', () => {
    expect(Object.keys(reactPkg.peerDependencies ?? {})).not.toContain('react-router')
    expect(Object.keys(reactPkg.dependencies ?? {})).not.toContain('react-router')
  })

  it('documents every subpath in the README', () => {
    const readme = read('README.md')
    for (const sub of SUBPATHS) expect(readme, sub).toContain(`@asteby/storefront-kit/${sub.slice(2)}`)
    expect(readme).toContain('store.extensions.json')
  })

  it('only the server subpath may use Node built-ins or Node globals (every file, not just index.ts)', () => {
    const files = (dir: string): string[] =>
      readdirSync(new URL(dir, srcUrl), { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? files(`${dir}/${e.name}`) : /\.tsx?$/.test(e.name) ? [`${dir}/${e.name}`] : [],
      )
    for (const sub of ['session', 'cache', 'routes']) {
      for (const f of files(sub)) {
        const text = read(`src/${f}`)
        expect(text, f).not.toMatch(/from ['"]node:|\brequire\(|\bBuffer\b|\bprocess\.|__dirname|__filename/)
      }
    }
  })

  it('names no store, market or vertical in its sources', () => {
    for (const sub of ['session', 'cache', 'server', 'routes']) {
      expect(read(`src/${sub}/index.ts`), sub).not.toMatch(/gods|protek|7\s?leguas|sf_cart|es-MX|GTM-/i)
    }
  })
})
