// Single source of truth for what the kit must never inline: every peer (and the runtimes the peers bring) stays an
// import specifier in the output. A bare name also covers its subpaths (`react` covers `react/jsx-runtime`). Used by
// tsup.config.ts and by the bundle guard in src/bundle-guard.ts.
export const PEER_EXTERNALS = ['@asteby/storefront', '@asteby/storefront-react', 'react', 'react-dom', 'react-router'] as const
