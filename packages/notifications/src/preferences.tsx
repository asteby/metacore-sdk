import { useCallback, useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { unwrapResponse } from '@asteby/metacore-lib/envelope'
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Label,
  RadioGroup,
  RadioGroupItem,
  Skeleton,
  Switch,
} from '@asteby/metacore-ui/primitives'
import {
  addRule,
  isAddonSelected,
  isRuleSelected,
  removeRule,
  sameSelection,
  setAddon,
} from './selection'

/**
 * Per-user notification choice and per-role capabilities (host contract:
 * metacore-kernel `notifications.Filter`).
 *
 * Every notification is the capability `notifications.<addon>.<key>`, granted
 * by default to whoever may read the rule's model. The role ceiling is NOT a
 * screen of its own: `RoleNotificationCeilingPanel` is embedded in the host's
 * role / permissions editor for ONE role (`roleId`).
 *
 * The catalog is whatever the installed addons declare in
 * `contributions/notifications`; the host serves it grouped by addon, so the
 * panels list nothing by hand. Rule ids are the stable `<addon>.<key>`; the
 * addon wildcard is `<addon>.*`.
 */
export interface NotificationRuleInfo {
  id: string
  addon: string
  key: string
  label: string
  severity?: string
}
export interface NotificationRuleGroup {
  addon: string
  addon_name?: string
  rules: NotificationRuleInfo[]
}
export type NotificationChoiceMode = 'all' | 'custom'
export interface NotificationChoice {
  mode: NotificationChoiceMode
  rules: string[]
}
export interface MyNotificationCatalog {
  groups: NotificationRuleGroup[]
  preferences: NotificationChoice
}
/** Capabilities of one role: rule ids (or `<addon>.*`) that are NOT granted. */
export interface RoleNotificationCapabilities {
  denied: string[]
}

/** Minimal HTTP surface, so the SDK does not pick an HTTP client for the host. */
export interface NotificationPreferencesClient {
  /** The caller's catalog (already cut by the role) and current choice. */
  getCatalog(): Promise<MyNotificationCatalog>
  saveChoice(choice: NotificationChoice): Promise<void>
  /** Full catalog grouped by addon, for the role editor. */
  listNotifications(): Promise<NotificationRuleGroup[]>
  getRoleCapabilities(roleId: string): Promise<RoleNotificationCapabilities>
  setRoleCapabilities(roleId: string, denied: string[]): Promise<void>
}

/** Client for the Ops-compatible endpoints under `basePath` (`/notifications`). */
export function createNotificationPreferencesClient(
  http: {
    get: (url: string) => Promise<{ data?: unknown }>
    put: (url: string, body: unknown) => Promise<unknown>
  },
  basePath = '/notifications',
): NotificationPreferencesClient {
  const role = (id: string) => `${basePath}/roles/${encodeURIComponent(id)}/capabilities`
  return {
    getCatalog: async () => unwrapResponse<MyNotificationCatalog>(await http.get(`${basePath}/catalog`)),
    saveChoice: async (c) => {
      await http.put(`${basePath}/my-preferences`, c)
    },
    listNotifications: async () => {
      const r = unwrapResponse<{ groups?: NotificationRuleGroup[] } | null>(await http.get(`${basePath}/rules`))
      return r?.groups ?? []
    },
    getRoleCapabilities: async (id) => {
      const r = unwrapResponse<Partial<RoleNotificationCapabilities> | null>(await http.get(role(id)))
      return { denied: r?.denied ?? [] }
    },
    setRoleCapabilities: async (id, denied) => {
      await http.put(role(id), { denied })
    },
  }
}

const KEY = ['metacore', 'notification-preferences'] as const

/** Loads the caller's catalog (already cut by the role) and saves the choice. */
export function useNotificationPreferences(client: NotificationPreferencesClient) {
  const qc = useQueryClient()
  const query = useQuery({ queryKey: [...KEY, 'catalog'], queryFn: () => client.getCatalog() })
  const save = useMutation({
    mutationFn: (c: NotificationChoice) => client.saveChoice(c),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  })
  return { ...query, save }
}

/** Loads the full catalog plus one role's capabilities, and saves that role. */
export function useRoleNotificationCapabilities(client: NotificationPreferencesClient, roleId: string) {
  const qc = useQueryClient()
  const groups = useQuery({ queryKey: [...KEY, 'rules'], queryFn: () => client.listNotifications() })
  const caps = useQuery({
    queryKey: [...KEY, 'role', roleId],
    queryFn: () => client.getRoleCapabilities(roleId),
    enabled: !!roleId,
  })
  const save = useMutation({
    mutationFn: (denied: string[]) => client.setRoleCapabilities(roleId, denied),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  })
  return {
    groups: groups.data,
    denied: caps.data?.denied,
    isLoading: groups.isLoading || caps.isLoading,
    isError: groups.isError || caps.isError,
    refetch: () => Promise.all([groups.refetch(), caps.refetch()]),
    save,
  }
}

export interface NotificationPreferencesLabels {
  modeGroup: string
  modeAll: string
  modeAllHelp: string
  modeCustom: string
  modeCustomHelp: string
  empty: string
  save: string
  /** Shown while there are unsaved changes. */
  unsaved: string
  discard: string
  loading: string
  error: string
  retry: string
  /** Accessible name of the "whole addon" switch. */
  addonSwitch: (addonName: string) => string
  /** Accessible name of each addon group. */
  addonGroup: (addonName: string) => string
}

export interface RoleNotificationCeilingLabels
  extends Pick<
    NotificationPreferencesLabels,
    'empty' | 'save' | 'unsaved' | 'discard' | 'loading' | 'error' | 'retry' | 'addonSwitch' | 'addonGroup'
  > {
  /** Explanation under the heading. */
  help: string
  /** Heading for the role. */
  heading: (roleName: string) => string
}

function Loading({ label }: { label: string }) {
  return (
    <div role="status" aria-busy="true" aria-label={label}>
      <Skeleton className="h-40 w-full" />
    </div>
  )
}

function LoadError(props: { message: string; retry: string; onRetry: () => void }) {
  return (
    <div role="alert" className="space-y-2">
      <p className="text-destructive text-sm">{props.message}</p>
      <Button variant="outline" onClick={props.onRetry}>
        {props.retry}
      </Button>
    </div>
  )
}

/** Warns before leaving the page while there are unsaved changes. */
function useBeforeUnload(active: boolean) {
  useEffect(() => {
    if (!active || typeof window === 'undefined') return
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [active])
}

function RuleGroups(props: {
  groups: NotificationRuleGroup[]
  selection: ReadonlySet<string>
  labels: Pick<NotificationPreferencesLabels, 'addonSwitch' | 'addonGroup'>
  /** True when a selected rule means "on" (user ticks); false when it means "off" (denied). */
  selectedMeansOn: boolean
  onToggleRule: (r: NotificationRuleInfo, on: boolean) => void
  onToggleAddon: (addon: string, on: boolean) => void
  disabled?: boolean
  forceOn?: boolean
}) {
  const on = (selected: boolean) => (props.forceOn ? true : props.selectedMeansOn ? selected : !selected)
  return (
    <div className="space-y-4">
      {props.groups.map((g) => {
        const name = g.addon_name || g.addon
        const addonOn = on(isAddonSelected(props.selection, g))
        return (
          <Card key={g.addon} role="group" aria-label={props.labels.addonGroup(name)}>
            <CardHeader className="flex flex-row items-center justify-between gap-4 pb-2">
              <CardTitle className="text-base">{name}</CardTitle>
              <Switch
                aria-label={props.labels.addonSwitch(name)}
                checked={addonOn}
                disabled={props.disabled}
                onCheckedChange={(v) => props.onToggleAddon(g.addon, v)}
              />
            </CardHeader>
            <CardContent className="space-y-3">
              {g.rules.map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-4">
                  <Label htmlFor={`ntf-rule-${r.id}`} className="flex-1 font-normal">
                    {r.label}
                  </Label>
                  <Switch
                    id={`ntf-rule-${r.id}`}
                    checked={on(isRuleSelected(props.selection, r))}
                    disabled={props.disabled}
                    onCheckedChange={(v) => props.onToggleRule(r, v)}
                  />
                </div>
              ))}
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}

function SaveBar(props: {
  dirty: boolean
  pending: boolean
  labels: Pick<NotificationPreferencesLabels, 'save' | 'unsaved' | 'discard'>
  onSave: () => void
  onDiscard: () => void
}) {
  return (
    <div className="flex items-center gap-3">
      <Button disabled={props.pending || !props.dirty} onClick={props.onSave}>
        {props.labels.save}
      </Button>
      {props.dirty && (
        <>
          <Button variant="ghost" disabled={props.pending} onClick={props.onDiscard}>
            {props.labels.discard}
          </Button>
          <span role="status" className="text-muted-foreground text-sm">
            {props.labels.unsaved}
          </span>
        </>
      )}
    </div>
  )
}


/**
 * "All" or "Custom" selector plus one switch per notification, grouped by
 * addon, with a switch per addon (`<addon>.*`). In "custom" mode notifications
 * that appear later stay off unless their addon is ticked as a whole.
 * Changes are kept as a draft until "Save"; `onDirtyChange` lets the host guard
 * navigation.
 */
export function NotificationPreferencesPanel(props: {
  client: NotificationPreferencesClient
  labels: NotificationPreferencesLabels
  onSaved?: () => void
  onError?: (e: unknown) => void
  onDirtyChange?: (dirty: boolean) => void
}) {
  const { data, isLoading, isError, refetch, save } = useNotificationPreferences(props.client)
  const [mode, setMode] = useState<NotificationChoiceMode>('all')
  const [ticked, setTicked] = useState<Set<string>>(new Set())
  const L = props.labels
  const reset = useCallback(() => {
    if (data) {
      setMode(data.preferences.mode)
      setTicked(new Set(data.preferences.rules))
    }
  }, [data])
  useEffect(reset, [reset])
  const dirty = useMemo(
    () => !!data && (mode !== data.preferences.mode || !sameSelection(ticked, new Set(data.preferences.rules))),
    [data, mode, ticked],
  )
  const { onDirtyChange } = props
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange])
  useBeforeUnload(dirty)
  if (isError) return <LoadError message={L.error} retry={L.retry} onRetry={() => void refetch()} />
  if (isLoading || !data) return <Loading label={L.loading} />
  return (
    <div className="space-y-6">
      <RadioGroup
        aria-label={L.modeGroup}
        value={mode}
        onValueChange={(v) => setMode(v as NotificationChoiceMode)}
        className="space-y-2"
      >
        <div className="flex items-start gap-3">
          <RadioGroupItem value="all" id="ntf-mode-all" />
          <Label htmlFor="ntf-mode-all" className="font-normal">
            <span className="block font-medium">{L.modeAll}</span>
            <span className="text-muted-foreground text-sm">{L.modeAllHelp}</span>
          </Label>
        </div>
        <div className="flex items-start gap-3">
          <RadioGroupItem value="custom" id="ntf-mode-custom" />
          <Label htmlFor="ntf-mode-custom" className="font-normal">
            <span className="block font-medium">{L.modeCustom}</span>
            <span className="text-muted-foreground text-sm">{L.modeCustomHelp}</span>
          </Label>
        </div>
      </RadioGroup>
      {data.groups.length === 0 ? (
        <p className="text-muted-foreground text-sm">{L.empty}</p>
      ) : (
        <RuleGroups
          groups={data.groups}
          selection={ticked}
          labels={L}
          selectedMeansOn
          forceOn={mode === 'all'}
          disabled={mode === 'all'}
          onToggleRule={(r, on) => setTicked((p) => (on ? addRule(p, r) : removeRule(p, data.groups, r)))}
          onToggleAddon={(addon, on) => setTicked((p) => setAddon(p, data.groups, addon, on))}
        />
      )}
      <SaveBar
        dirty={dirty}
        pending={save.isPending}
        labels={L}
        onDiscard={reset}
        onSave={() => save.mutate({ mode, rules: [...ticked] }, { onSuccess: props.onSaved, onError: props.onError })}
      />
    </div>
  )
}

/**
 * Embeddable in the role / permissions editor: the notifications grouped by
 * addon with one switch each (granted or not) for ONE role. Off = the
 * capability `notifications.<addon>.<key>` is not granted to the role.
 * Drafts are kept per role, so switching `roleId` does not lose edits; they
 * are only dropped on "Discard" or after saving. `onDirtyChange` reports
 * whether the current role has unsaved changes.
 */
export function RoleNotificationCeilingPanel(props: {
  client: NotificationPreferencesClient
  roleId: string
  /** Display name of the role; defaults to `roleId`. */
  roleName?: string
  labels: RoleNotificationCeilingLabels
  onSaved?: () => void
  onError?: (e: unknown) => void
  onDirtyChange?: (dirty: boolean) => void
}) {
  const { roleId } = props
  const { groups, denied, isLoading, isError, refetch, save } = useRoleNotificationCapabilities(props.client, roleId)
  const L = props.labels
  const [drafts, setDrafts] = useState<Record<string, Set<string>>>({})
  const server = useMemo(() => new Set(denied ?? []), [denied])
  const current = drafts[roleId] ?? server
  const dirty = !!denied && !sameSelection(current, server)
  const edit = (fn: (p: Set<string>) => Set<string>) =>
    setDrafts((d) => ({ ...d, [roleId]: fn(d[roleId] ?? server) }))
  const drop = () =>
    setDrafts((d) => {
      const { [roleId]: _gone, ...rest } = d
      return rest
    })
  const { onDirtyChange } = props
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange])
  useBeforeUnload(dirty)
  if (isError) return <LoadError message={L.error} retry={L.retry} onRetry={() => void refetch()} />
  if (isLoading || !groups || !denied) return <Loading label={L.loading} />
  const title = L.heading(props.roleName ?? roleId)
  return (
    <section aria-label={title} className="space-y-6">
      <div>
        <h3 className="font-medium">{title}</h3>
        <p className="text-muted-foreground text-sm">{L.help}</p>
      </div>
      {groups.length === 0 ? (
        <p className="text-muted-foreground text-sm">{L.empty}</p>
      ) : (
        <RuleGroups
          groups={groups}
          selection={current}
          labels={L}
          selectedMeansOn={false}
          onToggleRule={(r, on) => edit((p) => (on ? removeRule(p, groups, r) : addRule(p, r)))}
          onToggleAddon={(addon, on) => edit((p) => setAddon(p, groups, addon, !on))}
        />
      )}
      <SaveBar
        dirty={dirty}
        pending={save.isPending}
        labels={L}
        onDiscard={drop}
        onSave={() =>
          save.mutate([...current], {
            onSuccess: () => {
              drop()
              props.onSaved?.()
            },
            onError: props.onError,
          })
        }
      />
    </section>
  )
}
