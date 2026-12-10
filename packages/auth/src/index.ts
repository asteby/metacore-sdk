// Store
export { useAuthStore, AUTH_STORAGE_KEYS, getTypedAuthStore } from './store'
export type { AuthUser, AuthState, BaseAuthUser, AuthStateOf } from './store'

// Provider — thin wrapper around the store, kept for back-compat.
// New code should consume `useAuthStore` directly.
export { AuthProvider, useAuth } from './provider'
export type { AuthProviderProps, LegacyAuthUser } from './provider'

// API client factory
export { createApiClient, HtmlResponseError, isHtmlResponseError } from './api-client'
export type { CreateApiClientOptions, ApiClient } from './api-client'

// Route guards
export { createAuthGuard } from './guards'
export type { CreateAuthGuardOptions } from './guards'

// Pages
export * from './pages'

// Components
export * from './components'

// Persistent sessions: silent refresh (single flight, cross-tab) for the
// kernel auth/session cookie flow.
export {
  createSessionManager,
  createCookieRefresher,
  jwtExpiryMs,
  tokenHasSession,
  SESSION_REQUEST_HEADERS,
} from './session'
export type {
  SessionManager,
  SessionManagerOptions,
  RefreshResult,
  CookieRefresherOptions,
} from './session'
