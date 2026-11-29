import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { build } from 'tsup'
import { describe, expect, it } from 'vitest'
import tsupConfig from '../tsup.config'

// Guard for the @asteby/metacore-ui dependency. The package may only be consumed PER FILE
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

function fixture(body: string): { entry: Record<string, string>; cleanup: () => void } {
  const dir = mkdtempSync(join(here, '..', '.mcui-fixture-'))
  const file = join(dir, 'entry.ts')
  writeFileSync(file, body)
  return { entry: { fixture: file }, cleanup: () => rmSync(dir, { recursive: true, force: true }) }
}

const MCUI = '@asteby/metacore-ui'
// Select (the only metacore-ui consumer today) = NativeSelect + the progressive-enhancement listbox. Measured at ~12.3 KB gzip with
// metacore-ui, tailwind-merge, clsx and lucide's icon INLINED (a consumer's bundler dedupes them); the margin covers noise, not a new dependency.
const SELECT_BUDGET_GZ = 14 * 1024

// Destination pieces (switcher = DropdownMenu + Sheet, toggle = SegmentedControl, banner = Alert + Button). Measured with metacore-ui and
// its Radix packages INLINED; a consumer's bundler dedupes them against the rest of the store.
const DESTINATION_BUDGET_GZ = 60 * 1024

describe('metacore-ui is consumed per file only', () => {
  it('declares @asteby/metacore-ui as a peer dependency', () => {
    const pkg = JSON.parse(readFileSync(join(here, '..', 'package.json'), 'utf8'))
    expect(pkg.peerDependencies?.[MCUI]).toBeTruthy()
    expect(pkg.dependencies?.[MCUI]).toBeUndefined()
  })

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

  it('the Select entry stays under its gzip budget with metacore-ui inlined', async () => {
    const { found, gz, code } = await bundleReport({ select: join(here, 'ui', 'select.tsx') })
    expect(found).toEqual([])
    // metacore-ui really resolved and was inlined (otherwise the checks above would be vacuous).
    expect(code).toContain('native-select-wrapper')
    expect(gz, `select: ${gz} B gzip (budget ${SELECT_BUDGET_GZ})`).toBeLessThanOrEqual(SELECT_BUDGET_GZ)
  }, 120_000)
})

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
