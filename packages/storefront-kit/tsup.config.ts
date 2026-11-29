import { defineConfig } from 'tsup'

// tsup's dts worker sets `baseUrl`, deprecated in TypeScript 6.
const dts = { compilerOptions: { ignoreDeprecations: '6.0' } }
const external = ['@asteby/storefront', 'react-router']

export default defineConfig([
  // Runtime-neutral subpaths: they run in Node, edge workers and (types only) the build.
  {
    entry: { session: 'src/session/index.ts', cache: 'src/cache/index.ts', routes: 'src/routes/index.ts' },
    format: ['esm', 'cjs'],
    dts,
    sourcemap: true,
    clean: false,
    target: 'es2022',
    platform: 'neutral',
    treeshake: true,
    external,
  },
  // Node-only: the HTTP runtime (`node:http`, streams, fs).
  {
    entry: { server: 'src/server/index.ts' },
    format: ['esm', 'cjs'],
    dts,
    sourcemap: true,
    clean: false,
    target: 'node20',
    platform: 'node',
    treeshake: true,
    external,
  },
])
