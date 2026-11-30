import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { build } from 'tsup'
import { describe, expect, it } from 'vitest'
import tsupConfig from '../tsup.config'

// Guard for the @asteby/metacore-ui dependency. It is NOT a peer: native-select-base is bundled into the package (tsup noExternal)
// and nothing else of metacore-ui may be imported. The package may only be consumed PER FILE
// (`@asteby/metacore-ui/primitives/<file>`), never through the `@asteby/metacore-ui` / `.../primitives` barrels:
// the barrel drags `react-i18next` and `react-hook-form` (and every Radix package) into a storefront that needs neither.
// Two layers: (1) a source scan of the import specifiers, (2) a real bundle of every entry of the package with
// metacore-ui INLINED and the two heavy libraries left as visible imports, which must not appear.
const here = fileURLToPath(new URL('.', import.meta.url))
const HEAVY = ['react-i18next', 'react-hook-form']
const ALLOWED = /^@asteby\/metacore-ui\/primitives\/[a-z0-9-]+$/

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) return sourceFiles(p)
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [p] : []
  })
}

/** Import specifiers of metacore-ui that are NOT a per-file primitive (barrel, root, other subpaths). */
export function badMetacoreUiImports(files: string[]): string[] {
  const bad: string[] = []
  for (const f of files) {
    const code = readFileSync(f, 'utf8')
    for (const m of code.matchAll(/(?:from|import)\s*\(?\s*['"](@asteby\/metacore-ui[^'"]*)['"]/g)) {
      if (!ALLOWED.test(m[1]!)) bad.push(`${relative(here, f).split(sep).join('/')}: ${m[1]}`)
    }
  }
  return bad
}

/** Bundles `entries` with metacore-ui inlined; returns the heavy packages that ended up imported and the gzip size. */
async function bundleReport(entries: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), 'sf-mcui-budget-'))
  try {
    mkdirSync(join(dir, 'out'))
    await build({
      entry: entries,
      outDir: join(dir, 'out'),
      format: ['esm'],
      minify: true,
      splitting: true,
      treeshake: true,
      dts: false,
      silent: true,
      config: false,
      // tsup externalizes declared peers; here metacore-ui must be INLINED so its own imports become visible.
      noExternal: [/^@asteby\/metacore-ui/],
      external: [
        'react', 'react/jsx-runtime', 'react-dom', '@asteby/storefront', '@asteby/storefront/geo', '@asteby/storefront/mockup',
        ...HEAVY,
      ],
    })
    const files = readdirSync(join(dir, 'out')).filter((f) => f.endsWith('.js'))
    const code = files.map((f) => readFileSync(join(dir, 'out', f), 'utf8')).join('\n')
    const found = HEAVY.filter((h) => new RegExp(`["']${h}(/[^"']*)?["']`).test(code))
    const gz = files.reduce((n, f) => n + gzipSync(readFileSync(join(dir, 'out', f), 'utf8')).length, 0)
    return { found, gz, code }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/** Bundles with the package's REAL externals/noExternal (as published) and returns every import specifier left in the output. */
async function publishedImports(entries: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), 'sf-mcui-real-'))
  try {
    mkdirSync(join(dir, 'out'))
    await build({
      entry: entries,
      outDir: join(dir, 'out'),
      format: ['esm'],
      minify: true,
      splitting: true,
      treeshake: true,
      dts: false,
      silent: true,
      config: false,
      noExternal: tsupConfig.noExternal,
      external: tsupConfig.external,
    })
    const code = readdirSync(join(dir, 'out'))
      .filter((f) => f.endsWith('.js'))
      .map((f) => readFileSync(join(dir, 'out', f), 'utf8'))
      .join('\n')
    const specifiers = [...code.matchAll(/(?:from|import)\s*\(?\s*["']([^"'.][^"']*)["']/g)].map((m) => m[1]!)
    return { code, specifiers }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

// Every entry except `destination`, the only one that imports metacore-ui as a (real, external) peer.
const allEntries = () =>
  Object.fromEntries(
    Object.entries(tsupConfig.entry as Record<string, string>)
      .filter(([k]) => k !== 'destination')
      .map(([k, v]) => [k, join(here, '..', v)]),
  )
const isMetacoreUi = (spec: string) => spec === '@asteby/metacore-ui' || spec.startsWith('@asteby/metacore-ui/')
const FORBIDDEN_IN_DIST = ['react-i18next', 'react-hook-form', 'tailwind-merge', 'clsx', 'lucide-react']

function fixture(body: string): { entry: Record<string, string>; cleanup: () => void } {
  const dir = mkdtempSync(join(here, '..', '.mcui-fixture-'))
  const file = join(dir, 'entry.ts')
  writeFileSync(file, body)
  return { entry: { fixture: file }, cleanup: () => rmSync(dir, { recursive: true, force: true }) }
}

const MCUI = '@asteby/metacore-ui'
// Design criterion: Select may grow at most 2 KB gzip over its size BEFORE it used metacore-ui (a plain <select>).
// SELECT_BASE_GZ is that base, measured with this same bundler/settings on the pre-migration select.tsx (1250 B gzip). The budget is
// growth over the base, not an absolute ceiling around the new size: with NativeSelect (which merges classes through tailwind-merge +
// clsx) it was 12389 B (+11 KB), which is why Select uses the unstyled NativeSelectBase instead.
const SELECT_BASE_GZ = 1250
const SELECT_MAX_GROWTH_GZ = 2 * 1024

// Destination pieces (switcher = DropdownMenu + Sheet, toggle = SegmentedControl, banner = Alert + Button). Measured with metacore-ui and
// its Radix packages INLINED; a consumer's bundler dedupes them against the rest of the store.
const DESTINATION_BUDGET_GZ = 60 * 1024

describe('metacore-ui is consumed per file only', () => {
  it('declares @asteby/metacore-ui only as an OPTIONAL peer (needed by ./destination alone) plus a workspace devDependency', () => {
    const pkg = JSON.parse(readFileSync(join(here, '..', 'package.json'), 'utf8'))
    expect(pkg.peerDependencies?.[MCUI]).toBe('>=2.41.0')
    expect(pkg.peerDependenciesMeta?.[MCUI]).toEqual({ optional: true })
    expect(pkg.dependencies?.[MCUI]).toBeUndefined()
    expect(pkg.devDependencies?.[MCUI]).toBe('workspace:*')
  })

  it('no entry leaves an import of @asteby/metacore-ui (or of what it needs) in its output', async () => {
    const { specifiers, code } = await publishedImports(allEntries())
    expect(specifiers.filter(isMetacoreUi)).toEqual([])
    expect(specifiers.filter((s) => FORBIDDEN_IN_DIST.includes(s))).toEqual([])
    // The native-select-base code really got inlined (otherwise the checks above would be vacuous).
    expect(code).toContain('native-select-wrapper')
    expect(code).not.toMatch(/conflictingClassGroups|classGroups|"?twMerge"?/)
  }, 240_000)

  it('source never imports a barrel or a non per-file subpath', () => {
    expect(badMetacoreUiImports(sourceFiles(here))).toEqual([])
  })

  it('no entry of the package bundles react-i18next or react-hook-form', async () => {
    const entries = Object.fromEntries(
      Object.entries(tsupConfig && (Array.isArray(tsupConfig) ? tsupConfig[0]!.entry! : tsupConfig.entry!) as Record<string, string>)
        .map(([k, v]) => [k, join(here, '..', v)]),
    )
    expect(Object.keys(entries).length).toBeGreaterThan(10)
    const { found } = await bundleReport(entries)
    expect(found).toEqual([])
  }, 240_000)

  it('the Select entry grows at most 2 KB gzip over its pre-metacore-ui size, without tailwind-merge', async () => {
    const { found, gz, code } = await bundleReport({ select: join(here, 'ui', 'select.tsx') })
    expect(found).toEqual([])
    // metacore-ui really resolved and was inlined (otherwise the checks above would be vacuous).
    expect(code).toContain('native-select-wrapper')
    // tailwind-merge has no import specifier once inlined: its class-group tables are the fingerprint.
    expect(code, 'tailwind-merge entered the Select entry').not.toMatch(/conflictingClassGroups|classGroups|"?twMerge"?/)
    expect(gz - SELECT_BASE_GZ, `select: ${gz} B gzip, base ${SELECT_BASE_GZ} B`).toBeLessThanOrEqual(SELECT_MAX_GROWTH_GZ)
  }, 120_000)
})

it('the published destination entry keeps metacore-ui as per-file external imports (not bundled) and nothing heavy', async () => {
  const { specifiers } = await publishedImports({ destination: join(here, 'destination', 'index.ts') })
  const mcui = specifiers.filter(isMetacoreUi)
  expect(mcui.length).toBeGreaterThan(0)
  for (const s of mcui) expect(s).toMatch(/^@asteby\/metacore-ui\/primitives\/[a-z0-9-]+$/)
  expect(specifiers.filter((s) => FORBIDDEN_IN_DIST.includes(s))).toEqual([])
}, 240_000)

it('the destination entry stays under its gzip budget with metacore-ui inlined and pulls neither i18n nor forms', async () => {
  const { found, gz, code } = await bundleReport({ destination: join(here, 'destination', 'index.ts') })
  expect(found).toEqual([])
  expect(code).toContain('segmented-control')
  console.info(`destination: ${gz} B gzip`)
  expect(gz, `destination: ${gz} B gzip (budget ${DESTINATION_BUDGET_GZ})`).toBeLessThanOrEqual(DESTINATION_BUDGET_GZ)
}, 240_000)

// Negative controls: the guard must FAIL when it should (otherwise a green run proves nothing).
describe('the guard detects what it forbids', () => {
  it('flags the barrel, the root and non per-file subpaths in source', () => {
    for (const spec of [MCUI, `${MCUI}/primitives`, `${MCUI}/primitives/`, `${MCUI}/lib`, `${MCUI}/primitives/x/y`]) {
      const fx = fixture(`import { A } from '${spec}'\nexport const a = A\n`)
      try {
        expect(badMetacoreUiImports(Object.values(fx.entry)), spec).toHaveLength(1)
      } finally {
        fx.cleanup()
      }
    }
    const ok = fixture(`import { A } from '${MCUI}/primitives/native-select'\nexport const a = A\n`)
    try {
      expect(badMetacoreUiImports(Object.values(ok.entry))).toEqual([])
    } finally {
      ok.cleanup()
    }
  })

  it('the growth budget fails for the styled NativeSelect (tailwind-merge), so it is not a ceiling around the new size', async () => {
    const fx = fixture(`export { NativeSelect } from '${MCUI}/primitives/native-select'
`)
    try {
      const { gz } = await bundleReport(fx.entry)
      expect(gz - SELECT_BASE_GZ).toBeGreaterThan(SELECT_MAX_GROWTH_GZ)
    } finally {
      fx.cleanup()
    }
  }, 120_000)

  it('the published-bundle check fails when another metacore-ui file is imported (it stays external)', async () => {
    for (const spec of [`${MCUI}/primitives/native-select`, `${MCUI}/primitives`, MCUI]) {
      const fx = fixture(`export * from '${spec}'\n`)
      try {
        const { specifiers } = await publishedImports(fx.entry)
        expect(specifiers.filter(isMetacoreUi), spec).toContain(spec)
      } finally {
        fx.cleanup()
      }
    }
  }, 120_000)

  it('flags react-hook-form when a heavy primitive (form) enters the bundle', async () => {
    const fx = fixture(`export * from '${MCUI}/primitives/form'\n`)
    try {
      expect((await bundleReport(fx.entry)).found).toContain('react-hook-form')
    } finally {
      fx.cleanup()
    }
  }, 120_000)

  it('flags react-i18next when the barrel enters the bundle', async () => {
    const fx = fixture(`export * from '${MCUI}/primitives'\n`)
    try {
      expect((await bundleReport(fx.entry)).found).toEqual(expect.arrayContaining(['react-i18next']))
    } finally {
      fx.cleanup()
    }
  }, 120_000)
})
