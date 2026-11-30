import { useNavigate, useLocation } from '@tanstack/react-router'
import { ConfirmDialog } from '@asteby/metacore-ui/dialogs'
import { useAuthStore } from '../store'

export interface SignOutDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /**
   * Path to redirect to after sign-out. Default `/sign-in`.
   */
  signInPath?: string
  /** Dialog title. */
  title?: string
  /** Dialog description. */
  desc?: string
  /** Confirm button text. */
  confirmText?: string
  /**
   * Ends the server-side session (revokes the refresh cookie), e.g.
   * `() => api.post('/auth/logout')`. Without it a persistent session would
   * survive "Cerrar sesión". Failures never block the local sign-out.
   */
  onServerSignOut?: () => Promise<unknown> | void
  /**
   * The session manager (`createSessionManager`). It is stopped BEFORE signing
   * out so no pending refresh can sign the user back in.
   */
  sessionManager?: { stop: () => void }
}

export function SignOutDialog({
  open,
  onOpenChange,
  signInPath = '/sign-in',
  title = 'Cerrar sesión',
  desc = '¿Estás seguro de que deseas cerrar sesión? Tendrás que iniciar sesión nuevamente para acceder a tu cuenta.',
  confirmText = 'Cerrar sesión',
  onServerSignOut,
  sessionManager,
}: SignOutDialogProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const { auth } = useAuthStore()

  const handleSignOut = async () => {
    sessionManager?.stop()
    try {
      await onServerSignOut?.()
    } catch {
      /* the local sign-out must never depend on the network */
    }
    auth.reset()
    const currentPath = location.href
    navigate({
      to: signInPath as never,
      search: { redirect: currentPath } as never,
      replace: true,
    })
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      desc={desc}
      confirmText={confirmText}
      destructive
      handleConfirm={handleSignOut}
      className='sm:max-w-sm'
    />
  )
}
