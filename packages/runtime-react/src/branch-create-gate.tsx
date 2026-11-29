/**
 * Optional host gate for stamping `branch_id` on creates when the sidebar is
 * on "all branches" (no active scope).
 *
 * Ops (and other hosts) provide a provider that opens a confirm + branch
 * picker. The SDK's DynamicRecordDialog / ActionModalDispatcher call
 * `ensureBranchForCreate` right before POST — custom federated modals can use
 * the same hook so POS-style flows stay consistent.
 *
 * Return contract for `ensureBranchForCreate`:
 *   - `undefined` — model has no branch_id / gate not needed / already scoped
 *   - `string`    — branch id to stamp onto the payload
 *   - `null`      — user cancelled the picker (abort submit)
 */
import { createContext, useContext, useMemo, type ComponentType, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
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
  client: ApiClient
  currency?: string
  market?: string
  /** @deprecated Translation locales come from the modal metadata; ignored. */
  primaryLocale?: string
  /** @deprecated Translation locales come from the modal metadata; ignored. */
  locales?: string[]
}

export interface BranchCreateDestinationProps {
  /** Destination of a parent form when the host opens a sibling inline-create dialog. */
  branchId?: string
  model: string
  onCancel: () => void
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

export function BranchCreateDestinationSummary() {
  const destination = useBranchCreateDestination()
  const { t } = useTranslation()
  if (!destination) return null
  return (
    <div className="text-sm text-muted-foreground" role="status">
      <p>{t('branch.create_destination_summary', { defaultValue: 'Sucursal: {{branch}}', branch: destination.branchName || destination.branchId })}
        {destination.currency && <span> · {destination.currency}</span>}
      </p>
      {!!destination.sharedWith?.length && (
        <p>{t('branch.shared_dataset', { defaultValue: 'Se comparte con {{branches}}.', branches: destination.sharedWith.join(', ') })}</p>
      )}
    </div>
  )
}

function ScopedCreate({ destination, children }: { destination: BranchCreateDestination; children: ReactNode }) {
  const branch = useMemo(() => ({ id: destination.branchId }), [destination.branchId])
  const api = useMemo(() => createHostApi(destination.client, { batchGets: false }), [destination.client])
  return (
    <DestinationContext.Provider value={destination}>
      <BranchProvider branch={branch}>
        <ApiProvider client={destination.client} batch={false}>
          <HostApiContext.Provider value={api}>
            <AdminMarketProvider market={destination.market}>{children}</AdminMarketProvider>
          </HostApiContext.Provider>
        </ApiProvider>
      </BranchProvider>
    </DestinationContext.Provider>
  )
}

/** Mount the form only in its chosen scope. Changing destination discards its draft. */
export function CreateDestinationBoundary({ model, branchId, onCancel, children }: Omit<BranchCreateDestinationProps, 'children'> & { children: ReactNode }) {
  const Choose = useBranchCreateGate()?.CreateDestination
  const inherited = useBranchCreateDestination()
  if (!Choose || inherited) return <>{children}</>
  return (
    <Choose key={model} model={model} branchId={branchId} onCancel={onCancel}>
      {(destination, options) => (
        <LegacyStampContext.Provider value={!destination && options?.legacy === true}>
          {destination
            ? <ScopedCreate key={destination.branchId} destination={destination}>{children}</ScopedCreate>
            : children}
        </LegacyStampContext.Provider>
      )}
    </Choose>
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
