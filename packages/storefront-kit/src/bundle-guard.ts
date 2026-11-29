import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { build } from 'tsup'
import { PEER_EXTERNALS } from './peer-externals'

// Source locations that must never be part of a subpath bundle: the peers' own code (installed or workspace-linked)
// and the router / React runtimes. If one of them shows up among the bundle's inputs it was inlined, not imported.
const FORBIDDEN_INPUT = [
  /(^|[\\/])node_modules[\\/](react-router|react-dom|react|scheduler)[\\/]/,
  /(^|[\\/])node_modules[\\/]@asteby[\\/]storefront(-react)?[\\/]/,
  /(^|[\\/])packages[\\/]storefront(-react)?[\\/]/,
]

export interface BundledEntry {
  file: string
  gzipBytes: number
  /** Resolved source files that went into the bundle (esbuild metafile inputs). */
  inputs: string[]
}

export const inlinedForbidden = (inputs: string[]): string[] =>
  inputs.filter((i) => FORBIDDEN_INPUT.some((re) => re.test(i)))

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
