import { useCallback, useEffect, useState } from 'react'
import { Loader2, Monitor, Smartphone } from 'lucide-react'
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@asteby/metacore-ui/primitives'
import { ConfirmDialog } from '@asteby/metacore-ui/dialogs'
import type { AxiosInstance } from 'axios'
import { unwrapResponse } from '@asteby/metacore-lib/envelope'

/** One signed-in device, as returned by `GET /auth/sessions`. */
export interface SessionDevice {
  id: string
  label: string
  user_agent: string
  ip: string
  remember: boolean
  created_at: string
  last_used_at: string
  expires_at: string
  current: boolean
}

export interface SessionsApi {
  list: () => Promise<SessionDevice[]>
  revoke: (id: string) => Promise<void>
  revokeOthers: () => Promise<void>
}

/** Default API over an axios client already pointing at the host `/api`. */
export function createSessionsApi(client: AxiosInstance, base = '/auth/sessions'): SessionsApi {
  return {
    list: async () => unwrapResponse<SessionDevice[]>(await client.get(base)) ?? [],
    revoke: async (id) => {
      await client.delete(`${base}/${encodeURIComponent(id)}`)
    },
    revokeOthers: async () => {
      await client.post(`${base}/revoke-others`)
    },
  }
}

export interface SessionsPanelLabels {
  title: string
  description: string
  current: string
  remembered: string
  lastUsed: string
  expires: string
  revoke: string
  revokeOthers: string
  empty: string
  confirmRevokeTitle: string
  confirmRevokeDesc: string
  confirmOthersTitle: string
  confirmOthersDesc: string
  confirm: string
  error: string
  unknownDevice: string
  loading: string
}

/** Spanish defaults; hosts pass their own translated labels. */
export const DEFAULT_SESSIONS_LABELS: SessionsPanelLabels = {
  title: 'Sesiones y dispositivos',
  description: 'Dispositivos donde tu cuenta tiene la sesión abierta. Cierra los que no reconozcas.',
  current: 'Este dispositivo',
  remembered: 'Recordado',
  lastUsed: 'Último uso',
  expires: 'Vence',
  revoke: 'Cerrar sesión',
  revokeOthers: 'Cerrar las demás sesiones',
  empty: 'No hay sesiones activas.',
  confirmRevokeTitle: 'Cerrar esta sesión',
  confirmRevokeDesc: 'El dispositivo tendrá que iniciar sesión de nuevo.',
  confirmOthersTitle: 'Cerrar las demás sesiones',
  confirmOthersDesc: 'Todos los dispositivos excepto este tendrán que iniciar sesión de nuevo.',
  confirm: 'Cerrar',
  error: 'No se pudo completar la acción. Inténtalo de nuevo.',
  unknownDevice: 'Dispositivo desconocido',
  loading: 'Cargando sesiones',
}

export interface SessionsPanelProps {
  api: SessionsApi
  labels?: Partial<SessionsPanelLabels>
  /** Locale for dates. Default: the browser's. */
  locale?: string
  /** Called after the CURRENT session was revoked (host should sign out locally). */
  onCurrentRevoked?: () => void
}

const isMobile = (ua: string) => /android|iphone|ipad|mobile/i.test(ua)

export function SessionsPanel({ api, labels, locale, onCurrentRevoked }: SessionsPanelProps) {
  const l = { ...DEFAULT_SESSIONS_LABELS, ...labels }
  const [rows, setRows] = useState<SessionDevice[] | null>(null)
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)
  const [target, setTarget] = useState<SessionDevice | 'others' | null>(null)

  const load = useCallback(async () => {
    try {
      setRows(await api.list())
      setError(false)
    } catch {
      setError(true)
      setRows((r) => r ?? [])
    }
  }, [api])

  useEffect(() => {
    void load()
  }, [load])

  const fmt = (iso: string) =>
    new Date(iso).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' })

  async function confirm() {
    if (!target) return
    setBusy(true)
    try {
      if (target === 'others') await api.revokeOthers()
      else {
        await api.revoke(target.id)
        if (target.current) onCurrentRevoked?.()
      }
      setTarget(null)
      await load()
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  const others = (rows ?? []).filter((r) => !r.current).length

  return (
    <Card>
      <CardHeader>
        <CardTitle>{l.title}</CardTitle>
        <CardDescription>{l.description}</CardDescription>
      </CardHeader>
      <CardContent className='space-y-3'>
        {rows === null && (
          <div role='status' className='flex items-center gap-2 text-sm text-muted-foreground'>
            <Loader2 className='size-4 animate-spin' aria-hidden='true' />
            <span>{l.loading}</span>
          </div>
        )}
        {rows?.length === 0 && !error && <p className='text-sm text-muted-foreground'>{l.empty}</p>}
        {error && (
          <p role='alert' className='text-sm text-destructive'>
            {l.error}
          </p>
        )}
        {rows?.map((s) => {
          const Icon = isMobile(s.user_agent) ? Smartphone : Monitor
          return (
            <div key={s.id} className='flex items-start justify-between gap-3 rounded-md border p-3'>
              <div className='flex gap-3 min-w-0'>
                <Icon className='size-5 mt-0.5 shrink-0 text-muted-foreground' aria-hidden='true' />
                <div className='min-w-0 space-y-1'>
                  <div className='flex flex-wrap items-center gap-2'>
                    <span className='text-sm font-medium truncate'>{s.label || l.unknownDevice}</span>
                    {s.current && <Badge>{l.current}</Badge>}
                    {s.remember && <Badge variant='secondary'>{l.remembered}</Badge>}
                  </div>
                  <p className='text-xs text-muted-foreground'>
                    {s.ip && `${s.ip} · `}
                    {l.lastUsed}: {fmt(s.last_used_at)} · {l.expires}: {fmt(s.expires_at)}
                  </p>
                </div>
              </div>
              <Button
                variant='outline'
                size='sm'
                aria-label={`${l.revoke}: ${s.label || l.unknownDevice}${s.current ? ` (${l.current})` : ''}`}
                onClick={() => setTarget(s)}
              >
                {l.revoke}
              </Button>
            </div>
          )
        })}
        {others > 0 && (
          <Button variant='destructive' size='sm' onClick={() => setTarget('others')}>
            {l.revokeOthers}
          </Button>
        )}
      </CardContent>
      <ConfirmDialog
        open={target !== null}
        onOpenChange={(o) => !o && !busy && setTarget(null)}
        title={target === 'others' ? l.confirmOthersTitle : l.confirmRevokeTitle}
        desc={target === 'others' ? l.confirmOthersDesc : l.confirmRevokeDesc}
        confirmText={l.confirm}
        destructive
        isLoading={busy}
        handleConfirm={confirm}
        className='sm:max-w-sm'
      />
    </Card>
  )
}
