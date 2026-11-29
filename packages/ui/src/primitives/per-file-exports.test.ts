// Per-file entry points ("./primitives/*") must stay light: importing a leaf
// primitive may not pull react-i18next or react-hook-form, which only some
// primitives (load-state, sonner, form) need. Walks the real import graph of
// the sources so it does not depend on a prior build.
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const src = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pkgPath = path.resolve(src, '..', 'package.json')
const heavy = ['react-i18next', 'react-hook-form']

function resolveLocal(spec: string, from: string): string | null {
  const base = spec.startsWith('@/') ? path.join(src, spec.slice(2)) : path.resolve(path.dirname(from), spec)
  for (const c of [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts'), path.join(base, 'index.tsx')]) {
    if (existsSync(c) && /\.(tsx?)$/.test(c)) return c
  }
  return null
}

/** Bare packages reachable from `entry` through static imports/re-exports. */
function externalClosure(entry: string): Set<string> {
  const seen = new Set<string>()
  const ext = new Set<string>()
  const walk = (file: string) => {
    if (seen.has(file)) return
    seen.add(file)
    const code = readFileSync(file, 'utf8')
    for (const m of code.matchAll(/(?:^|\n)\s*(?:import|export)\b(?!\s+type\b)[^'"`;]*?from\s*['"]([^'"]+)['"]/g)) {
      const spec = m[1] as string
      if (spec.startsWith('.') || spec.startsWith('@/')) {
        const next = resolveLocal(spec, file)
        if (next) walk(next)
      } else {
        ext.add(spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0]!)
      }
    }
    for (const m of code.matchAll(/(?:^|\n)\s*import\s*['"]([^'"]+)['"]/g)) ext.add(m[1] as string)
  }
  walk(entry)
  return ext
}

describe('per-file primitive entry points', () => {
  it.each(['button', 'sheet', 'dialog', 'segmented-control', 'native-select', 'native-select-base'])(
    '%s does not reach react-i18next or react-hook-form',
    (name) => {
      const ext = externalClosure(path.join(src, 'primitives', `${name}.tsx`))
      for (const h of heavy) expect(ext.has(h), `${name} → ${h}`).toBe(false)
    }
  )

  it('the barrel still needs react-i18next at import time, so the peer stays required', () => {
    const ext = externalClosure(path.join(src, 'primitives', 'index.ts'))
    expect(ext.has('react-i18next')).toBe(true)
    const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'))
    expect(pkg.peerDependenciesMeta?.['react-i18next']?.optional).not.toBe(true)
  })

  it('package.json exposes ./primitives/* with types and keeps the barrel mapping', () => {
    const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'))
    expect(pkg.exports['./primitives']).toEqual({
      types: './dist/primitives/index.d.ts',
      import: './dist/primitives/index.js',
    })
    expect(pkg.exports['./primitives/*']).toEqual({
      types: './dist/primitives/*.d.ts',
      import: './dist/primitives/*.js',
    })
  })

  it('every primitive source file is re-exported by the barrel (native-select is per-file only)', () => {
    const files = readdirSync(path.join(src, 'primitives')).filter((f) => /^[a-z-]+\.tsx$/.test(f) && !f.includes('.test.'))
    const barrel = readFileSync(path.join(src, 'primitives', 'index.ts'), 'utf8')
    const perFileOnly = new Set(['native-select.tsx', 'native-select-base.tsx'])
    for (const f of files) {
      if (perFileOnly.has(f)) continue
      expect(barrel, f).toContain(`'./${f.replace('.tsx', '')}'`)
    }
  })
})
