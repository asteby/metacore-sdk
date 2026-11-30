/**
 * `@asteby/storefront-kit/routes` — route modules and the generated route table of a React Router store.
 *
 * Skeleton: types only. Route modules (cart, checkout pay/status, returns, newsletter, sitemap/robots/llms) are
 * factories that take the store's overrides, so a store customises through the declared seams and never copies a file.
 */

/** Where a store may put its own code. Anything outside these seams is a candidate for the kit, not a local file. */
export interface StoreSeams {
  /** Own sections and components, as globs (e.g. `app/store/**`). */
  components: readonly string[]
  /** Store configuration globs. */
  config: readonly string[]
  /** Text overrides per locale, as globs. */
  i18n: readonly string[]
  /** Theme tokens. */
  theme: readonly string[]
  /** Mock data. */
  mocks: readonly string[]
}

/** The shape of `store.extensions.json`: the seams the drift check treats as the store's own layer. */
export interface StoreExtensionsManifest {
  /** Contract version, so a newer kit can migrate an older manifest. */
  version: 1
  seams: StoreSeams
}

/**
 * Overrides every route-module factory accepts: the only way a store changes a kit route.
 * `Slots` is the module's named content slots (rendered nodes are the store's, the wiring is the kit's).
 */
export interface RouteModuleOverrides<Slots extends Record<string, unknown> = Record<string, never>> {
  /** Replaces or extends the module's messages; keys are the module's message ids. */
  messages?: Readonly<Record<string, string>>
  /** Named content slots the module renders at fixed points. */
  slots?: Partial<Slots>
  /** Hides parts of the module (for example payment methods) by id. */
  hidden?: readonly string[]
}

/** One entry of the generated route table, independent of the router's own config type. */
export interface StoreRouteEntry {
  /** Stable key (also the key in the localized route table of `@asteby/storefront`). */
  key: string
  /** Module file relative to `app/`. */
  file: string
}
