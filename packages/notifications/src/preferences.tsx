import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Badge,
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

/**
 * Per-user notification choice and per-role ceiling (host contract:
 * metacore-kernel `notifications.Filter`).
 *
 * The catalog is whatever the installed addons declare in
 * `contributions/notifications`; the host serves it grouped by addon, so the
 * panels list nothing by hand and follow install / update / uninstall on their
 * own. Rule ids are the stable `<addon>.<key>`.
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
export interface RoleCeilingData {
  groups: NotificationRuleGroup[]
  roles: string[]
  denied: Record<string, string[]>
}

/** Minimal HTTP surface, so the SDK does not pick an HTTP client for the host. */
export interface NotificationPreferencesClient {
  getCatalog(): Promise<MyNotificationCatalog>
  saveChoice(choice: NotificationChoice): Promise<void>
  getRoleCeilings(): Promise<RoleCeilingData>
  saveRoleCeiling(role: string, denied: string[]): Promise<void>
}

/** Client for the Ops-compatible endpoints under `basePath` (`/notifications`). */
export function createNotificationPreferencesClient(
  http: {
    get: (url: string) => Promise<{ data: { data: unknown } }>
    put: (url: string, body: unknown) => Promise<unknown>
  },
  basePath = '/notifications',
): NotificationPreferencesClient {
  return {
    getCatalog: async () => (await http.get(`${basePath}/catalog`)).data.data as MyNotificationCatalog,
    saveChoice: async (c) => {
      await http.put(`${basePath}/my-preferences`, c)
    },
    getRoleCeilings: async () => (await http.get(`${basePath}/role-ceilings`)).data.data as RoleCeilingData,
    saveRoleCeiling: async (role, denied) => {
      await http.put(`${basePath}/role-ceilings/${encodeURIComponent(role)}`, { denied })
    },
  }
}

const KEY = ['metacore', 'notification-preferences'] as const

/** Loads the caller's catalog (already cut by the role ceiling) and saves the choice. */
export function useNotificationPreferences(client: NotificationPreferencesClient) {
  const qc = useQueryClient()
  const query = useQuery({ queryKey: [...KEY, 'catalog'], queryFn: () => client.getCatalog() })
  const save = useMutation({
    mutationFn: (c: NotificationChoice) => client.saveChoice(c),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  })
  return { ...query, save }
}

/** Admin: loads the role deny rows and saves one role. */
export function useRoleNotificationCeilings(client: NotificationPreferencesClient) {
  const qc = useQueryClient()
  const query = useQuery({ queryKey: [...KEY, 'ceilings'], queryFn: () => client.getRoleCeilings() })
  const save = useMutation({
    mutationFn: (v: { role: string; denied: string[] }) => client.saveRoleCeiling(v.role, v.denied),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  })
  return { ...query, save }
}

export interface NotificationPreferencesLabels {
  modeAll: string
  modeAllHelp: string
  modeCustom: string
  modeCustomHelp: string
  empty: string
  save: string
  ceilingHelp: string
}

function RuleGroups(props: {
  groups: NotificationRuleGroup[]
  isOn: (r: NotificationRuleInfo) => boolean
  onToggle: (r: NotificationRuleInfo, on: boolean) => void
  disabled?: boolean
}) {
  return (
    <div className="space-y-4">
      {props.groups.map((g) => (
        <Card key={g.addon}>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{g.addon_name || g.addon}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {g.rules.map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-4">
                <Label htmlFor={`ntf-rule-${r.id}`} className="flex-1 font-normal">
                  {r.label}
                </Label>
                <Switch
                  id={`ntf-rule-${r.id}`}
                  checked={props.isOn(r)}
                  disabled={props.disabled}
                  onCheckedChange={(on) => props.onToggle(r, on)}
                />
              </div>
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

/**
 * "All" or "Custom" selector plus one switch per notification, grouped by
 * addon. In "custom" mode notifications that appear later stay off until the
 * user ticks them; in "all" they are included.
 */
export function NotificationPreferencesPanel(props: {
  client: NotificationPreferencesClient
  labels: NotificationPreferencesLabels
  onSaved?: () => void
  onError?: (e: unknown) => void
}) {
  const { data, isLoading, save } = useNotificationPreferences(props.client)
  const [mode, setMode] = useState<NotificationChoiceMode>('all')
  const [ticked, setTicked] = useState<Set<string>>(new Set())
  useEffect(() => {
    if (data) {
      setMode(data.preferences.mode)
      setTicked(new Set(data.preferences.rules))
    }
  }, [data])
  if (isLoading || !data) return <Skeleton className="h-40 w-full" />
  const L = props.labels
  return (
    <div className="space-y-6">
      <RadioGroup value={mode} onValueChange={(v) => setMode(v as NotificationChoiceMode)} className="space-y-2">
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
          disabled={mode === 'all'}
          isOn={(r) => mode === 'all' || ticked.has(r.id) || ticked.has(`${r.addon}.*`)}
          onToggle={(r, on) =>
            setTicked((prev) => {
              const next = new Set(prev)
              if (on) next.add(r.id)
              else {
                next.delete(r.id)
                next.delete(`${r.addon}.*`)
              }
              return next
            })
          }
        />
      )}
      <Button
        disabled={save.isPending}
        onClick={() => save.mutate({ mode, rules: [...ticked] }, { onSuccess: props.onSaved, onError: props.onError })}
      >
        {L.save}
      </Button>
    </div>
  )
}

/** Admin panel: what each role may receive. Off = denied for that role. */
export function RoleNotificationCeilingPanel(props: {
  client: NotificationPreferencesClient
  labels: Pick<NotificationPreferencesLabels, 'ceilingHelp' | 'save'>
  onSaved?: () => void
  onError?: (e: unknown) => void
}) {
  const { data, isLoading, save } = useRoleNotificationCeilings(props.client)
  const [role, setRole] = useState('')
  const [denied, setDenied] = useState<Set<string>>(new Set())
  useEffect(() => {
    if (data && !role && data.roles.length) setRole(data.roles[0] ?? '')
  }, [data, role])
  useEffect(() => {
    if (data && role) setDenied(new Set(data.denied?.[role] ?? []))
  }, [data, role])
  if (isLoading || !data) return <Skeleton className="h-40 w-full" />
  return (
    <div className="space-y-6">
      <p className="text-muted-foreground text-sm">{props.labels.ceilingHelp}</p>
      <div className="flex flex-wrap gap-2">
        {data.roles.map((r) => (
          <Badge key={r} variant={r === role ? 'default' : 'outline'} className="cursor-pointer" onClick={() => setRole(r)}>
            {r}
          </Badge>
        ))}
      </div>
      <RuleGroups
        groups={data.groups}
        isOn={(r) => !denied.has(r.id) && !denied.has(`${r.addon}.*`)}
        onToggle={(r, on) =>
          setDenied((prev) => {
            const next = new Set(prev)
            if (on) next.delete(r.id)
            else next.add(r.id)
            return next
          })
        }
      />
      <Button
        disabled={save.isPending || !role}
        onClick={() => save.mutate({ role, denied: [...denied] }, { onSuccess: props.onSaved, onError: props.onError })}
      >
        {props.labels.save}
      </Button>
    </div>
  )
}
