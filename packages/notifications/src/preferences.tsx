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
  addonWildcard,
  allowedByChoice,
  catalogOf,
  sameSelection,
  setGranted,
  tick,
  untick,
  type NotificationChoice,
  type NotificationChoiceMode,
} from './selection'

export type { NotificationChoice, NotificationChoiceMode }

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
export interface MyNotificationCatalog {
  groups: NotificationRuleGroup[]
  preferences: NotificationChoice
}
/** Capabilities of one role: the concrete rule ids whose capability is granted. */
export interface RoleNotificationCapabilities {
  granted: string[]
}

/** Minimal HTTP surface, so the SDK does not pick an HTTP client for the host. */
export interface NotificationPreferencesClient {
  /** The caller's catalog (already cut by the role) and current choice. */
  getCatalog(): Promise<MyNotificationCatalog>
  getChoice(): Promise<NotificationChoice>
  saveChoice(choice: NotificationChoice): Promise<void>
  /** Full catalog grouped by addon, for the role editor. */
  listNotifications(): Promise<NotificationRuleGroup[]>
  /** Capabilities `notifications.<addon>.<key>` the role holds (the host resolves them from permissions). */
  getRoleCapabilities(roleId: string): Promise<RoleNotificationCapabilities>
  /** Replaces the notification capabilities of the role; the host implements it on its permissions store. */
  setRoleCapabilities(roleId: string, granted: string[]): Promise<void>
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
    getChoice: async () =>
      normalizeChoice(unwrapResponse<Partial<NotificationChoice> | null>(await http.get(`${basePath}/my-preferences`))),
    saveChoice: async (c) => {
      await http.put(`${basePath}/my-preferences`, { mode: c.mode, rules: c.rules, except: c.except ?? [] })
    },
    listNotifications: async () => {
      const r = unwrapResponse<{ groups?: NotificationRuleGroup[] } | null>(await http.get(`${basePath}/rules`))
      return r?.groups ?? []
    },
    getRoleCapabilities: async (id) => {
      const r = unwrapResponse<Partial<RoleNotificationCapabilities> | null>(await http.get(role(id)))
      return { granted: r?.granted ?? [] }
    },
    setRoleCapabilities: async (id, granted) => {
      await http.put(role(id), { granted })
    },
  }
}

/** Fills the optional lists so a stored choice (or the zero value = mode all) is always complete. */
export function normalizeChoice(c: Partial<NotificationChoice> | null | undefined): NotificationChoice {
  const mode = (c?.mode || 'all') as NotificationChoiceMode
  const out: NotificationChoice = { mode, rules: [...(c?.rules ?? [])] }
  if (c?.except?.length) out.except = [...c.except]
  return out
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
    mutationFn: (granted: string[]) => client.setRoleCapabilities(roleId, granted),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  })
  return {
    groups: groups.data,
    granted: caps.data?.granted,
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
  /** Shown when a change is rejected (unknown rule, empty catalog); the choice is left as it was. */
  choiceError: string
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
  labels: Pick<NotificationPreferencesLabels, 'addonSwitch' | 'addonGroup'>
  isOn: (ruleId: string) => boolean
  onToggleRule: (ruleId: string, on: boolean) => void
  onToggleAddon: (addon: string, on: boolean) => void
}) {
  return (
    <div className="space-y-4">
      {props.groups.map((g) => {
        const name = g.addon_name || g.addon
        const addonOn = g.rules.length > 0 && g.rules.every((r) => props.isOn(r.id))
        return (
          <Card key={g.addon} role="group" aria-label={props.labels.addonGroup(name)}>
            <CardHeader className="flex flex-row items-center justify-between gap-4 pb-2">
              <CardTitle className="text-base">{name}</CardTitle>
              <Switch
                aria-label={props.labels.addonSwitch(name)}
                checked={addonOn}
                disabled={g.rules.length === 0}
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
                    checked={props.isOn(r.id)}
                    onCheckedChange={(v) => props.onToggleRule(r.id, v)}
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
 * "All" (everything, minus the exceptions the user switches off) or "Custom"
 * (only what the user switches on), plus one switch per notification grouped
 * by addon and one per addon (`<addon>.*`). Rules added later reach "all" and
 * never "custom". The choice logic is `tick` / `untick` (kernel parity); when
 * one throws (unknown rule, empty catalog...) the choice stays as it was and
 * `labels.choiceError` is shown. Changes are a draft until "Save";
 * `onDirtyChange` lets the host guard navigation.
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
  const [rules, setRules] = useState<string[]>([])
  const [except, setExcept] = useState<string[]>([])
  const [failed, setFailed] = useState(false)
  const L = props.labels
  const reset = useCallback(() => {
    if (data) {
      const c = normalizeChoice(data.preferences)
      setMode(c.mode)
      setRules(c.rules)
      setExcept(c.except ?? [])
      setFailed(false)
    }
  }, [data])
  useEffect(reset, [reset])
  const dirty = useMemo(() => {
    if (!data) return false
    const s = normalizeChoice(data.preferences)
    if (mode !== s.mode) return true
    return mode === 'custom'
      ? !sameSelection(new Set(rules), new Set(s.rules))
      : !sameSelection(new Set(except), new Set(s.except ?? []))
  }, [data, mode, rules, except])
  const { onDirtyChange } = props
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange])
  useBeforeUnload(dirty)
  if (isError) return <LoadError message={L.error} retry={L.retry} onRetry={() => void refetch()} />
  if (isLoading || !data) return <Loading label={L.loading} />
  const catalog = catalogOf(data.groups)
  const draft: NotificationChoice = { mode, rules, except }
  const apply = (fn: (c: NotificationChoice, id: string, cat: string[]) => NotificationChoice, id: string) => {
    try {
      const next = fn(draft, id, catalog)
      if (mode === 'custom') setRules(next.rules)
      else setExcept(next.except ?? [])
      setFailed(false)
    } catch (e) {
      setFailed(true)
      props.onError?.(e)
    }
  }
  const toggle = (id: string, on: boolean) => apply(on ? tick : untick, id)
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
      {failed && (
        <p role="alert" className="text-destructive text-sm">
          {L.choiceError}
        </p>
      )}
      {data.groups.length === 0 ? (
        <p className="text-muted-foreground text-sm">{L.empty}</p>
      ) : (
        <RuleGroups
          groups={data.groups}
          labels={L}
          isOn={(id) => allowedByChoice(draft, id)}
          onToggleRule={toggle}
          onToggleAddon={(addon, on) => toggle(addonWildcard(addon), on)}
        />
      )}
      <SaveBar
        dirty={dirty}
        pending={save.isPending}
        labels={L}
        onDiscard={reset}
        onSave={() =>
          save.mutate(
            mode === 'custom' ? { mode, rules, except: [] } : { mode, rules: [], except },
            { onSuccess: props.onSaved, onError: props.onError },
          )
        }
      />
    </div>
  )
}

/**
 * Embeddable in the role / permissions editor: the notifications grouped by
 * addon with one switch each (capability granted or not) for ONE role. The
 * ceiling is the capability `notifications.<addon>.<key>` derived from
 * permissions; saving is delegated to the injected client
 * (`setRoleCapabilities`), the host owns the storage. The addon switch grants
 * or revokes every rule of the addon. Drafts are kept per role, so switching
 * `roleId` does not lose edits; they are dropped on "Discard" or after saving.
 * `onDirtyChange` reports whether the current role has unsaved changes.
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
  const { groups, granted, isLoading, isError, refetch, save } = useRoleNotificationCapabilities(props.client, roleId)
  const L = props.labels
  const [drafts, setDrafts] = useState<Record<string, Set<string>>>({})
  const server = useMemo(() => new Set(granted ?? []), [granted])
  const current = drafts[roleId] ?? server
  const dirty = !!granted && !sameSelection(current, server)
  const edit = (ids: string[], on: boolean) =>
    setDrafts((d) => ({ ...d, [roleId]: setGranted(d[roleId] ?? server, ids, on) }))
  const drop = () =>
    setDrafts((d) => {
      const { [roleId]: _gone, ...rest } = d
      return rest
    })
  const { onDirtyChange } = props
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange])
  useBeforeUnload(dirty)
  if (isError) return <LoadError message={L.error} retry={L.retry} onRetry={() => void refetch()} />
  if (isLoading || !groups || !granted) return <Loading label={L.loading} />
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
          labels={L}
          isOn={(id) => current.has(id)}
          onToggleRule={(id, on) => edit([id], on)}
          onToggleAddon={(addon, on) =>
            edit(groups.find((g) => g.addon === addon)?.rules.map((r) => r.id) ?? [], on)
          }
        />
      )}
      <SaveBar
        dirty={dirty}
        pending={save.isPending}
        labels={L}
        onDiscard={drop}
        onSave={() =>
          save.mutate([...current].sort(), {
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
