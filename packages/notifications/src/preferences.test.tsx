// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import {
  NotificationPreferencesPanel,
  createNotificationPreferencesClient,
  type NotificationPreferencesClient,
} from './preferences'

const labels = {
  modeAll: 'All',
  modeAllHelp: 'h',
  modeCustom: 'Custom',
  modeCustomHelp: 'h',
  empty: 'nothing',
  save: 'Save',
  ceilingHelp: 'c',
}

function wrap(ui: React.ReactElement) {
  return <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>
}

describe('createNotificationPreferencesClient', () => {
  it('maps to the endpoints', async () => {
    const http = {
      get: vi.fn().mockResolvedValue({ data: { data: { groups: [] } } }),
      put: vi.fn().mockResolvedValue({}),
    }
    const c = createNotificationPreferencesClient(http)
    await c.getCatalog()
    await c.saveChoice({ mode: 'custom', rules: ['a.b'] })
    await c.saveRoleCeiling('ventas', ['a.*'])
    expect(http.get).toHaveBeenCalledWith('/notifications/catalog')
    expect(http.put).toHaveBeenCalledWith('/notifications/my-preferences', { mode: 'custom', rules: ['a.b'] })
    expect(http.put).toHaveBeenCalledWith('/notifications/role-ceilings/ventas', { denied: ['a.*'] })
  })
})

describe('NotificationPreferencesPanel', () => {
  it('lists the catalog grouped by addon and saves the ticked rules in custom mode', async () => {
    const client: NotificationPreferencesClient = {
      getCatalog: async () => ({
        groups: [{ addon: 'shop', addon_name: 'Shop', rules: [{ id: 'shop.order', addon: 'shop', key: 'order', label: 'New order' }] }],
        preferences: { mode: 'custom', rules: [] },
      }),
      saveChoice: vi.fn().mockResolvedValue(undefined),
      getRoleCeilings: async () => ({ groups: [], roles: [], denied: {} }),
      saveRoleCeiling: vi.fn(),
    }
    render(wrap(<NotificationPreferencesPanel client={client} labels={labels} />))
    await screen.findByText('Shop')
    fireEvent.click(screen.getByLabelText('New order'))
    fireEvent.click(screen.getByText('Save'))
    await waitFor(() => expect(client.saveChoice).toHaveBeenCalled())
    expect((client.saveChoice as ReturnType<typeof vi.fn>).mock.calls[0][0]).toEqual({ mode: 'custom', rules: ['shop.order'] })
  })
})
