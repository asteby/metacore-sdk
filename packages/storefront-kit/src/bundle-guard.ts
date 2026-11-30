import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { build } from 'tsup'
import { PEER_EXTERNALS } from './peer-externals'

// Packages that must never be part of a subpath bundle: the declared peers and the runtime `react-dom` brings. A
// package is identified by the `name` of the nearest package.json above the input file, not by its path: esbuild
// reports inputs of workspace-linked packages under their real location (`../storefront/dist/...`, symlinks resolved),
// so a `node_modules/@asteby/...` path pattern would never match inside this monorepo.
const FORBIDDEN_PACKAGES: ReadonlySet<string> = new Set([...PEER_EXTERNALS, 'scheduler'])

const packageNameCache = new Map<string, string | null>()

/** Name of the package that owns `dir` (nearest package.json with a name above it), or null. Cached per directory. */
const owningPackage = (dir: string): string | null => {
  const cached = packageNameCache.get(dir)
  if (cached !== undefined) return cached
  let name: string | null = null
  const pkgPath = join(dir, 'package.json')
  if (existsSync(pkgPath)) {
    try {
      const parsed = JSON.parse(readFileSync(pkgPath, 'utf8')) as { name?: unknown }
      if (typeof parsed.name === 'string') name = parsed.name
    } catch {
      // A package.json that does not parse is not an owner: keep climbing.
    }
  }
  if (name === null && dirname(dir) !== dir) name = owningPackage(dirname(dir))
  packageNameCache.set(dir, name)
  return name
}

// Path-only fallback for inputs whose package.json cannot be read (separators normalised: Windows and POSIX agree).
const NODE_MODULES_PACKAGE = /(?:^|\/)node_modules\/((?:@[^/]+\/)?[^/]+)\//g

/** Inputs of the metafile (relative to `cwd`, as esbuild reports them) that belong to a forbidden package. */
export const inlinedForbidden = (inputs: string[], cwd: string = process.cwd()): string[] =>
  inputs.filter((input) => {
    // Separators are normalised first: a backslash separates only on Windows, and every branch must classify the same
    // input the same way on every OS.
    const normalized = input.split('\\').join('/')
    const owner = owningPackage(dirname(resolve(cwd, normalized)))
    if (owner !== null && FORBIDDEN_PACKAGES.has(owner)) return true
    return [...normalized.matchAll(NODE_MODULES_PACKAGE)].some((m) => m[1] !== undefined && FORBIDDEN_PACKAGES.has(m[1]))
  })

export interface BundledEntry {
  file: string
  gzipBytes: number
  /** Resolved source files that went into the bundle (esbuild metafile inputs). */
  inputs: string[]
}

/** Bundles the entries minified (ESM) and reports size and the real import graph of each output. */
export async function bundleEntries(
  entry: Record<string, string>,
  // `inlinePeers` exists only for the guard's negative control: tsup externalizes package.json peers by itself, so
  // the control has to ask for them to be bundled explicitly.
  { inlinePeers = false }: { inlinePeers?: boolean } = {},
): Promise<BundledEntry[]> {
  const dir = mkdtempSync(join(tmpdir(), 'kit-bundle-'))
  try {
    await build({
      entry,
      outDir: dir,
      format: ['esm'],
      minify: true,
      treeshake: true,
      dts: false,
      silent: true,
      config: false,
      metafile: true,
      external: inlinePeers ? [] : [...PEER_EXTERNALS],
      noExternal: inlinePeers ? [...PEER_EXTERNALS] : [],
    })
    const metaFile = readdirSync(dir).find((f) => f.startsWith('metafile-') && f.endsWith('.json'))
    if (!metaFile) throw new Error('tsup did not emit a metafile')
    const meta = JSON.parse(readFileSync(join(dir, metaFile), 'utf8')) as {
      outputs: Record<string, { entryPoint?: string; inputs: Record<string, unknown> }>
    }
    return readdirSync(dir)
      .filter((f) => f.endsWith('.js'))
      .sort()
      .map((file) => {
        const out = Object.entries(meta.outputs).find(([k]) => k.split('\\').join('/').endsWith(`/${file}`) || k === file)
        return {
          file,
          gzipBytes: gzipSync(readFileSync(join(dir, file), 'utf8')).length,
          inputs: Object.keys(out?.[1].inputs ?? {}),
        }
      })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
