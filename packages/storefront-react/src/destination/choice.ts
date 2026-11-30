import { getCartIdFromCookie, serializeCartCookie, writeCartCookie, type CartCookieOptions } from '../cookie.js'

/** Default cookie that remembers the destination the shopper chose by hand (override with `name`). */
export const DESTINATION_COOKIE_NAME = 'sf_destination'

const SAFE_CODE = /^[A-Za-z0-9_-]+$/

/** A destination code that is safe inside a cookie name or value; anything else throws (fail closed, never sanitized into a collision). */
export function assertSafeDestinationCode(code: string): string {
  if (!SAFE_CODE.test(code)) throw new RangeError(`Destination code "${code}" is not usable in a cookie (allowed: letters, digits, "_" and "-")`)
  return code
}

export type DestinationChoiceCookie = Omit<CartCookieOptions, 'name'> & { name?: string }

const options = (o: DestinationChoiceCookie): CartCookieOptions => ({ maxAgeDays: 365, ...o, name: o.name ?? DESTINATION_COOKIE_NAME })

/** Destination code the shopper chose, from a `Cookie` header (SSR loaders): pass it as `chosen` to `suggestDestination`. */
export function getChosenDestination(cookieHeader: string | null | undefined, name: string = DESTINATION_COOKIE_NAME): string | null {
  return getCartIdFromCookie(cookieHeader, name)
}

/** `Set-Cookie` value that remembers the choice (a year by default); `null` clears it. */
export function serializeDestinationChoice(code: string | null, cookie: DestinationChoiceCookie = {}): string {
  return serializeCartCookie(code === null ? null : assertSafeDestinationCode(code), options(cookie))
}

/** Browser-only: remembers the choice in `document.cookie`. */
export function rememberDestination(code: string, cookie: DestinationChoiceCookie = {}): void {
  writeCartCookie(assertSafeDestinationCode(code), options(cookie))
}
