/**
 * `@asteby/storefront-kit/session` — the buyer's session cookies of a React Router store.
 *
 * Skeleton: this subpath only declares the contract. The factory (`createStoreSession`) lands in a follow-up; it will be
 * built on the cookie helpers of `@asteby/storefront-react` so a store never hand-rolls `createCookie` again.
 *
 * Nothing here names a store, a market or an industry: cookie names, lifetimes and the destination scoping all come from
 * the options the store passes (which in turn come from its Ops profile).
 */

/** The state a store keeps in cookies. One entry per concern, so a store enables only what it uses. */
export type SessionSlot = 'cart' | 'customer' | 'receipt' | 'pay' | 'selection'

/** How one cookie is named and kept. Every field is config; there are no defaults tied to a brand. */
export interface SessionCookieSpec {
  /** Cookie name. */
  name: string
  /** Lifetime in seconds. Omit for a session cookie. */
  maxAge?: number
  /** Names this cookie had before; read as a fallback and rewritten under `name` (migration without logging anyone out). */
  legacyNames?: readonly string[]
  /** When true, the cookie name is suffixed per destination so each destination keeps its own value. */
  perDestination?: boolean
}

export interface StoreSessionOptions {
  /** Secrets used to sign the cookies (rotation: the first signs, all verify). */
  secrets: readonly string[]
  /** One spec per slot the store uses. A slot left out is not available on the returned session. */
  cookies: Partial<Record<SessionSlot, SessionCookieSpec>>
  /** Whether cookies are `Secure`. The store decides from its environment; there is no implicit production check. */
  secure?: boolean
}

/** Read/write access to one slot, for the request being served. */
export interface SessionSlotHandle<T> {
  /** The stored value, or `null` when absent, unsigned or expired. */
  read(request: Request, destination?: string | null): Promise<T | null>
  /** A `Set-Cookie` header value that stores `value`. */
  commit(value: T, destination?: string | null): Promise<string>
  /** A `Set-Cookie` header value that clears the cookie. */
  destroy(destination?: string | null): Promise<string>
}

/** What `createStoreSession` will return: one handle per configured slot. */
export type StoreSession<TSlots extends Partial<Record<SessionSlot, unknown>>> = {
  [K in keyof TSlots]: SessionSlotHandle<NonNullable<TSlots[K]>>
}
