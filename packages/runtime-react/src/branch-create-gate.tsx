/**
 * Optional host gate for stamping `branch_id` on creates when the sidebar is
 * on "all branches" (no active scope).
 *
 * Ops (and other hosts) provide a provider that opens a confirm + branch
 * picker. The SDK's DynamicRecordDialog / ActionModalDispatcher mount their
 * form through {@link CreateDestinationBoundary}; custom federated forms use
 * the same boundary plus {@link useCreateDestination} so every create flow
 * (POS included) behaves the same.
 *
 * Which actions are an «alta» (and so go through the gate) is decided by
 * `actionReplacesCreate`: `placement: "create"` or `replaces_create: true`.
 * A plain toolbar/row action never opens the destination chooser.
 *
 * Legacy return contract for `ensureBranchForCreate`:
 *   - `undefined` — model has no branch_id / gate not needed / already scoped
 *   - `string`    — branch id to stamp onto the payload
 *   - `null`      — user cancelled the picker (abort submit)
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
} from '@asteby/metacore-ui/primitives'
import { ApiProvider, BranchProvider, type ApiClient } from './api-context'
import { AdminMarketProvider } from './admin-market-context'
import { HostApiContext } from './host-api-context'
import { createHostApi } from './host-api'

/** Every call on this client uses the selected, authorized branch. */
export interface BranchCreateDestination {
  branchId: string
  branchName?: string
  /** Other authorized branch names that share this dataset, when known. */
  sharedWith?: readonly string[]
  /** Must keep the same identity while this destination lasts: a new one restarts the abort/late-answer guard (and aborts pending reads). */
  client: ApiClient
  /**
   * Opt-in: `true` when the host can offer another authorized branch and
   * honours `reselect`. Absent/false hides «Cambiar sucursal», so a host that
   * has not adopted the contract never shows a button that does nothing.
   */
  changeable?: boolean
  currency?: string
  market?: string
  primaryLocale?: string
  locales?: string[]
}

export interface BranchCreateDestinationProps {
  /** Destination of a parent form when the host opens a sibling inline-create dialog. */
  branchId?: string
  model: string
  onCancel: () => void
  /**
   * `true` when the user pressed «Cambiar sucursal»: the chooser is mounted
   * again for a destination they already had. The host MUST show its picker
   * and MUST NOT auto-confirm the active/sidebar branch. False on first open.
   */
  reselect?: boolean
  /** Branch being replaced when `reselect` is true (to preselect or exclude it). */
  previousBranchId?: string
  /** Render only after confirmation. A null destination denotes a group-level model. */
  children: (destination: BranchCreateDestination | null, options?: { legacy: true }) => ReactNode
}

const LegacyStampContext = createContext(true)
export function useLegacyBranchCreateGate() {
  const gate = useBranchCreateGate()
  return useContext(LegacyStampContext) ? gate : null
}

const DestinationContext = createContext<BranchCreateDestination | null>(null)
export const useBranchCreateDestination = () => useContext(DestinationContext)

interface CreateControl {
  change: () => void
  markDirty: () => void
  /** Record the branch now in use; announces only when it differs from the previous one. */
  report: (branchId: string, text: string) => void
}
const ControlContext = createContext<CreateControl | null>(null)
function noop() {}

/**
 * What a custom create form needs from its destination (RFC 2026-11-28 §6).
 * Outside a {@link CreateDestinationBoundary} (no host gate, group-level
 * model, nested create) `destination` is null or fixed and `change` does nothing.
 */
export interface CreateDestinationState {
  destination: BranchCreateDestination | null
  /** Client bound to the destination; once the destination changes its pending calls abort and late answers are dropped. */
  client: ApiClient | null
  /** True while the user may pick another destination from inside the form. */
  canChange: boolean
  /** Ask to pick another destination; confirms first when the draft was edited. */
  change: () => void
  /** Flag the draft as edited (inputs inside the boundary do it by themselves; call it for non-DOM state). */
  markDirty: () => void
}

export function useCreateDestination(): CreateDestinationState {
  const destination = useBranchCreateDestination()
  const control = useContext(ControlContext)
  return {
    destination,
    client: destination?.client ?? null,
    canChange: !!destination && !!control && destination.changeable === true,
    change: control?.change ?? noop,
    markDirty: control?.markDirty ?? noop,
  }
}

/** Wraps a client so a destination that is gone can no longer deliver answers. */
function guardClient(base: ApiClient) {
  let ctrl = new AbortController()
  const run = async <T,>(call: (signal: AbortSignal) => Promise<T>): Promise<T> => {
    const mine = ctrl
    const result = await call(mine.signal)
    if (mine.signal.aborted) throw new DOMException('Destination changed', 'AbortError')
    return result
  }
  // Reads are aborted; writes are not (the server may already have committed
  // them) but their late answers are still dropped.
  const withSignal = (config: any, signal: AbortSignal) => ({ signal, ...(config ?? {}) })
  const client: ApiClient = {
    get: (url, config) => run((signal) => base.get(url, withSignal(config, signal))),
    post: (...args) => run(() => base.post(...args)),
    put: (...args) => run(() => base.put(...args)),
    delete: (...args) => run(() => base.delete(...args)),
  }
  return {
    client,
    close: () => ctrl.abort(),
    // StrictMode replays effects: re-arm after a close.
    open: () => { if (ctrl.signal.aborted) ctrl = new AbortController() },
  }
}

export function BranchCreateDestinationSummary() {
  const destination = useBranchCreateDestination()
  const { canChange, change } = useCreateDestination()
  const { t } = useTranslation()
  const label = destination ? destination.branchName || destination.branchId : ''
  const text = t('branch.create_destination_summary', { defaultValue: 'Sucursal: {{branch}}', branch: label })
  if (!destination) return null
  return (
    <div className="text-sm text-muted-foreground">
      <p>{text}
        {destination.currency && <span> · {destination.currency}</span>}
        {canChange && (
          <Button type="button" variant="link" size="sm" className="h-auto px-2 py-0" onClick={change}>
            {t('branch.change_destination', { defaultValue: 'Cambiar sucursal' })}
          </Button>
        )}
      </p>
      {!!destination.sharedWith?.length && (
        <p>{t('branch.shared_dataset', { defaultValue: 'Se comparte con {{branches}}.', branches: destination.sharedWith.join(', ') })}</p>
      )}
    </div>
  )
}

function ScopedCreate({ destination, children }: { destination: BranchCreateDestination; children: ReactNode }) {
  const branch = useMemo(() => ({ id: destination.branchId }), [destination.branchId])
  const control = useContext(ControlContext)
  const { t } = useTranslation()
  const { branchId, branchName, client } = destination
  const text = t('branch.create_destination_summary', { defaultValue: 'Sucursal: {{branch}}', branch: branchName || branchId })
  useEffect(() => { control?.report(branchId, text) }, [control, branchId, text])
  const guard = useMemo(() => guardClient(client), [client])
  useEffect(() => {
    guard.open()
    return guard.close
  }, [guard])
  const scoped = useMemo(() => ({ ...destination, client: guard.client }), [destination, guard])
  const api = useMemo(() => createHostApi(guard.client, { batchGets: false }), [guard])
  return (
    <DestinationContext.Provider value={scoped}>
      <BranchProvider branch={branch}>
        <ApiProvider client={guard.client} batch={false}>
          <HostApiContext.Provider value={api}>
            <AdminMarketProvider market={destination.market}>{children}</AdminMarketProvider>
          </HostApiContext.Provider>
        </ApiProvider>
      </BranchProvider>
    </DestinationContext.Provider>
  )
}

/**
 * Mount the form only in its chosen scope. Changing destination (the form's
 * «Cambiar sucursal», see {@link useCreateDestination}) asks first when the
 * draft was edited, then discards it, aborts what is pending and shows the
 * host chooser again.
 */
export function CreateDestinationBoundary({ model, branchId, onCancel, children }: Omit<BranchCreateDestinationProps, 'children'> & { children: ReactNode }) {
  const Choose = useBranchCreateGate()?.CreateDestination
  const inherited = useBranchCreateDestination()
  const { t } = useTranslation()
  const [epoch, setEpoch] = useState(0)
  const [confirming, setConfirming] = useState(false)
  const dirty = useRef(false)
  // These live in the boundary, not in the remounted form, so a switch is announced.
  const lastBranch = useRef<string | null>(null)
  const [announced, setAnnounced] = useState('')
  // undefined until the user asks to change; then the branch being replaced ('' if unknown).
  const [reselect, setReselect] = useState<string | undefined>()
  const reset = useCallback(() => {
    setReselect(lastBranch.current ?? '')
    dirty.current = false
    setConfirming(false)
    setEpoch((n) => n + 1)
  }, [])
  const control = useMemo<CreateControl>(() => ({
    markDirty: () => { dirty.current = true },
    change: () => (dirty.current ? setConfirming(true) : reset()),
    report: (id, text) => {
      if (lastBranch.current && lastBranch.current !== id) setAnnounced(text)
      lastBranch.current = id
    },
  }), [reset])
  if (!Choose) return <>{children}</>
  // A nested create inherits its parent's destination and cannot change it.
  if (inherited) return <ControlContext.Provider value={null}>{children}</ControlContext.Provider>
  return (
    <>
      <Choose
        key={`${model}:${epoch}`}
        model={model}
        branchId={branchId}
        onCancel={onCancel}
        reselect={reselect !== undefined}
        previousBranchId={reselect || undefined}
      >
        {(destination, options) => (
          <LegacyStampContext.Provider value={!destination && options?.legacy === true}>
            {destination
              ? (
                <ControlContext.Provider value={control}>
                  <div className="contents" onInputCapture={control.markDirty} onChangeCapture={control.markDirty}>
                    <ScopedCreate key={destination.branchId} destination={destination}>{children}</ScopedCreate>
                  </div>
                </ControlContext.Provider>
              )
              : children}
          </LegacyStampContext.Provider>
        )}
      </Choose>
      <span className="sr-only" aria-live="polite" aria-atomic="true">{announced}</span>
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('branch.change_destination_title', { defaultValue: 'Cambiar de sucursal' })}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('branch.change_destination_confirm', { defaultValue: 'Se descartará lo capturado hasta ahora. ¿Cambiar de sucursal?' })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel', { defaultValue: 'Cancelar' })}</AlertDialogCancel>
            <AlertDialogAction onClick={reset}>{t('branch.change_destination', { defaultValue: 'Cambiar sucursal' })}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

export type BranchCreateGateApi = {
  CreateDestination?: ComponentType<BranchCreateDestinationProps>
  ensureBranchForCreate: (model: string) => Promise<string | null | undefined>
}

const BranchCreateGateContext = createContext<BranchCreateGateApi | null>(null)

export function BranchCreateGateProvider({
  value,
  children,
}: {
  value: BranchCreateGateApi
  children: ReactNode
}) {
  return (
    <BranchCreateGateContext.Provider value={value}>
      {children}
    </BranchCreateGateContext.Provider>
  )
}

/** Hook for custom / federated create modals. Returns null when no host gate. */
export function useBranchCreateGate(): BranchCreateGateApi | null {
  return useContext(BranchCreateGateContext)
}
