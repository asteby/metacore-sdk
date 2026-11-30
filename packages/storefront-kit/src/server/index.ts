/**
 * `@asteby/storefront-kit/server` — the Node HTTP runtime that serves a React Router build.
 *
 * Skeleton: types only (Node-only subpath; never import it from browser or edge code). The runtime replaces the
 * near-identical `server/*.mjs` every store carries, each concern a plugin so a store turns on only what it needs.
 */
import type { IncomingMessage, Server, ServerResponse } from 'node:http'

/** A step in the request pipeline. Return `true` when the plugin answered and the chain must stop. */
export interface StorePlugin {
  /** Unique name, used in logs and to refuse a duplicated plugin. */
  name: string
  /** Runs before the React Router handler. */
  handle?(req: IncomingMessage, res: ServerResponse): boolean | Promise<boolean>
  /** Runs when the server starts listening (open pools, warm caches). */
  start?(server: Server): void | Promise<void>
  /** Runs on shutdown. */
  stop?(): void | Promise<void>
}

/** Built-in plugins, named so the config is a list of strings. */
export type BuiltinStorePlugin = 'compress' | 'security-headers' | 'image-variants' | 'storage-proxy' | 'resilience' | 'demo-gate'

export interface StoreServerOptions {
  /** The React Router server build (or a loader of it, for hot reload in development). */
  build: unknown
  /** Directory holding the built client assets. */
  root: URL
  /** Plugins in order; a string picks a built-in, an object is the store's own. */
  plugins?: ReadonlyArray<BuiltinStorePlugin | StorePlugin>
  /** Path answering liveness; omit to disable. */
  healthPath?: string
}
