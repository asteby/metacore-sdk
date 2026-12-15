/**
 * The sign-out sequence, in the only safe order: stop the silent refresh FIRST
 * (nothing may sign the user back in), end the server session (best effort),
 * then clear local state.
 */
export async function runSignOut(o: {
  sessionManager?: { stop: () => void }
  onServerSignOut?: () => Promise<unknown> | void
  reset: () => void
}): Promise<void> {
  o.sessionManager?.stop()
  try {
    await o.onServerSignOut?.()
  } catch {
    /* the local sign-out must never depend on the network */
  }
  o.reset()
}
