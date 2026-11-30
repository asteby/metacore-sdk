// Fixture for the bundle guard: a module that uses the sibling SDK package (a workspace link inside this monorepo, so
// esbuild reports its files under ../storefront/, not under node_modules). Inlined it must fail the guard.
import { createStorefrontClient } from '@asteby/storefront'

export const siblingUsage = createStorefrontClient
