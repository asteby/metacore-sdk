// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import {
  NotificationPreferencesPanel,
  RoleNotificationCeilingPanel,
  createNotificationPreferencesClient,
  type NotificationPreferencesClient,
  type NotificationRuleGroup,
} from './preferences'

afterEach(cleanup)

const labels = {
  modeGroup: 'Mode',
  modeAll: 'All',
  modeAllHelp: 'h',
  modeCustom: 'Custom',
  modeCustomHelp: 'h',
  empty: 'nothing',
  save: 'Save',
  unsaved: 'Unsaved changes',
  discard: 'Discard',
  loading: 'Loading',
  error: 'Failed',
  retry: 'Retry',
  addonSwitch: (n: string) => `All of ${n}`,
  addonGroup: (n: string) => `Group ${n}`,
}
const roleLabels = { ...labels, help: 'help', heading: (r: string) => `Role ${r}` }

const rule = (key: string) => ({ id: `shop.${key}`, addon: 'shop', key, label: `Rule ${key}` })
const groups: NotificationRuleGroup[] = [{ addon: 'shop', addon_name: 'Shop', rules: [rule('a'), rule('b'), rule('c')] }]

const newQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } })
function wrap(ui: React.ReactElement) {
  return <QueryClientProvider client={newQc()}>{ui}</QueryClientProvider>
}

function makeClient(over: Partial<NotificationPreferencesClient> = {}): NotificationPreferencesClient {
  return {
    getCatalog: async () => ({ groups, preferences: { mode: 'custom', rules: [] } }),
    saveChoice: vi.fn().mockResolvedValue(undefined),
    listNotifications: async () => groups,
    getRoleCapabilities: async () => ({ denied: [] }),
    setRoleCapabilities: vi.fn().mockResolvedValue(undefined),
    ...over,
  }
}
const firstCall = (fn: unknown) => (fn as ReturnType<typeof vi.fn>).mock.calls[0] as unknown[]
const checked = (label: string) => screen.getByLabelText(label).getAttribute('aria-checked')

describe('createNotificationPreferencesClient', () => {
  it('maps to the endpoints and unwraps the envelope', async () => {
    const http = {
      get: vi.fn().mockResolvedValue({ data: { data: { groups: [], denied: ['a.*'] } } }),
      put: vi.fn().mockResolvedValue({}),
    }
    const c = createNotificationPreferencesClient(http)
    await c.getCatalog()
    expect(await c.listNotifications()).toEqual([])
    expect(await c.getRoleCapabilities('ventas')).toEqual({ denied: ['a.*'] })
    await c.saveChoice({ mode: 'custom', rules: ['a.b'] })
    await c.setRoleCapabilities('ventas', ['a.*'])
    expect(http.get).toHaveBeenCalledWith('/notifications/catalog')
    expect(http.get).toHaveBeenCalledWith('/notifications/roles/ventas/capabilities')
    expect(http.put).toHaveBeenCalledWith('/notifications/my-preferences', { mode: 'custom', rules: ['a.b'] })
    expect(http.put).toHaveBeenCalledWith('/notifications/roles/ventas/capabilities', { denied: ['a.*'] })
  })
})

describe('NotificationPreferencesPanel', () => {
  it('saves the ticked rules in custom mode', async () => {
    const client = makeClient()
    render(wrap(<NotificationPreferencesPanel client={client} labels={labels} />))
    await screen.findByText('Shop')
    fireEvent.click(screen.getByLabelText('Rule a'))
    fireEvent.click(screen.getByText('Save'))
    await waitFor(() => expect(client.saveChoice).toHaveBeenCalled())
    expect(firstCall(client.saveChoice)[0]).toEqual({ mode: 'custom', rules: ['shop.a'] })
  })

  it('expands the addon wildcard when one rule is unticked', async () => {
    const client = makeClient({
      getCatalog: async () => ({ groups, preferences: { mode: 'custom', rules: ['shop.*'] } }),
    })
    render(wrap(<NotificationPreferencesPanel client={client} labels={labels} />))
    await screen.findByText('Shop')
    fireEvent.click(screen.getByLabelText('Rule b'))
    fireEvent.click(screen.getByText('Save'))
    await waitFor(() => expect(client.saveChoice).toHaveBeenCalled())
    expect((firstCall(client.saveChoice)[0] as { rules: string[] }).rules.sort()).toEqual(['shop.a', 'shop.c'])
  })

  it('the addon switch ticks the whole addon with the wildcard', async () => {
    const client = makeClient()
    render(wrap(<NotificationPreferencesPanel client={client} labels={labels} />))
    await screen.findByText('Shop')
    fireEvent.click(screen.getByRole('switch', { name: 'All of Shop' }))
    expect(checked('Rule c')).toBe('true')
    fireEvent.click(screen.getByText('Save'))
    await waitFor(() => expect(client.saveChoice).toHaveBeenCalled())
    expect(firstCall(client.saveChoice)[0]).toEqual({ mode: 'custom', rules: ['shop.*'] })
  })

  it('shows the empty state', async () => {
    const client = makeClient({ getCatalog: async () => ({ groups: [], preferences: { mode: 'all', rules: [] } }) })
    render(wrap(<NotificationPreferencesPanel client={client} labels={labels} />))
    expect(await screen.findByText('nothing')).toBeTruthy()
  })

  it('shows a busy skeleton while loading', () => {
    const client = makeClient({ getCatalog: () => new Promise(() => {}) })
    render(wrap(<NotificationPreferencesPanel client={client} labels={labels} />))
    expect(screen.getByRole('status', { name: 'Loading' }).getAttribute('aria-busy')).toBe('true')
  })

  it('shows an error with retry', async () => {
    const getCatalog = vi
      .fn()
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValue({ groups, preferences: { mode: 'custom', rules: [] } })
    render(wrap(<NotificationPreferencesPanel client={makeClient({ getCatalog })} labels={labels} />))
    expect((await screen.findByRole('alert')).textContent).toContain('Failed')
    fireEvent.click(screen.getByText('Retry'))
    expect(await screen.findByText('Shop')).toBeTruthy()
  })

  it('reports unsaved changes and can discard them', async () => {
    const onDirty = vi.fn()
    render(wrap(<NotificationPreferencesPanel client={makeClient()} labels={labels} onDirtyChange={onDirty} />))
    await screen.findByText('Shop')
    expect((screen.getByText('Save') as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByLabelText('Rule a'))
    expect(screen.getByText('Unsaved changes')).toBeTruthy()
    expect(onDirty).toHaveBeenLastCalledWith(true)
    fireEvent.click(screen.getByText('Discard'))
    expect(screen.queryByText('Unsaved changes')).toBeNull()
    expect(onDirty).toHaveBeenLastCalledWith(false)
  })

  it('is operable by keyboard: labelled radio group, focusable switches', async () => {
    render(wrap(<NotificationPreferencesPanel client={makeClient()} labels={labels} />))
    await screen.findByText('Shop')
    expect(screen.getByRole('radiogroup', { name: 'Mode' })).toBeTruthy()
    expect(screen.getByRole('group', { name: 'Group Shop' })).toBeTruthy()
    const sw = screen.getByLabelText('Rule a')
    expect(sw.tagName).toBe('BUTTON')
    expect(sw.getAttribute('tabindex')).not.toBe('-1')
    sw.focus()
    expect(document.activeElement).toBe(sw)
  })
})

describe('RoleNotificationCeilingPanel', () => {
  it('re-enabling a rule under a denied addon wildcard denies only the others', async () => {
    const client = makeClient({ getRoleCapabilities: async () => ({ denied: ['shop.*'] }) })
    render(wrap(<RoleNotificationCeilingPanel client={client} roleId="ventas" labels={roleLabels} />))
    await screen.findByText('Shop')
    expect(checked('Rule a')).toBe('false')
    fireEvent.click(screen.getByLabelText('Rule a'))
    fireEvent.click(screen.getByText('Save'))
    await waitFor(() => expect(client.setRoleCapabilities).toHaveBeenCalled())
    const [role, denied] = firstCall(client.setRoleCapabilities) as [string, string[]]
    expect(role).toBe('ventas')
    expect(denied.sort()).toEqual(['shop.b', 'shop.c'])
  })

  it('the addon switch denies the whole addon', async () => {
    const client = makeClient()
    render(wrap(<RoleNotificationCeilingPanel client={client} roleId="r1" roleName="Sales" labels={roleLabels} />))
    expect(await screen.findByText('Role Sales')).toBeTruthy()
    fireEvent.click(screen.getByRole('switch', { name: 'All of Shop' }))
    expect(checked('Rule b')).toBe('false')
    fireEvent.click(screen.getByText('Save'))
    await waitFor(() => expect(client.setRoleCapabilities).toHaveBeenCalled())
    expect(firstCall(client.setRoleCapabilities)).toEqual(['r1', ['shop.*']])
  })

  it('keeps unsaved edits per role when roleId changes', async () => {
    const client = makeClient()
    const qc = newQc()
    const ui = (id: string) => (
      <QueryClientProvider client={qc}>
        <RoleNotificationCeilingPanel client={client} roleId={id} labels={roleLabels} />
      </QueryClientProvider>
    )
    const { rerender } = render(ui('r1'))
    await screen.findByText('Shop')
    fireEvent.click(screen.getByLabelText('Rule a'))
    rerender(ui('r2'))
    await screen.findByText('Role r2')
    await waitFor(() => expect(checked('Rule a')).toBe('true'))
    rerender(ui('r1'))
    await screen.findByText('Role r1')
    await waitFor(() => expect(checked('Rule a')).toBe('false'))
    expect(screen.getByText('Unsaved changes')).toBeTruthy()
  })

  it('shows empty, loading and error states', async () => {
    const empty = makeClient({ listNotifications: async () => [] })
    const a = render(wrap(<RoleNotificationCeilingPanel client={empty} roleId="r" labels={roleLabels} />))
    expect(await screen.findByText('nothing')).toBeTruthy()
    a.unmount()
    const loading = makeClient({ listNotifications: () => new Promise(() => {}) })
    const b = render(wrap(<RoleNotificationCeilingPanel client={loading} roleId="r" labels={roleLabels} />))
    expect(screen.getByRole('status', { name: 'Loading' }).getAttribute('aria-busy')).toBe('true')
    b.unmount()
    const bad = makeClient({
      getRoleCapabilities: async () => {
        throw new Error('x')
      },
    })
    render(wrap(<RoleNotificationCeilingPanel client={bad} roleId="r" labels={roleLabels} />))
    expect((await screen.findByRole('alert')).textContent).toContain('Failed')
  })
})
