import { describe, expect, it, vi } from 'vitest'
import type { AxiosInstance } from 'axios'
vi.mock('@asteby/metacore-ui/primitives', () => ({}))
vi.mock('@asteby/metacore-ui/dialogs', () => ({}))

const { createSessionsApi } = await import('../components/sessions-panel')

const device = { id: 's1', label: 'Chrome', current: true }

function client(body: unknown): AxiosInstance {
  return { get: async () => ({ data: body }) } as unknown as AxiosInstance
}

describe('createSessionsApi.list', () => {
  it('unwraps the {success,data:[...]} envelope the server sends', async () => {
    const rows = await createSessionsApi(client({ success: true, data: [device] })).list()
    expect(rows).toEqual([device])
  })

  it('accepts a bare array and an empty/absent body', async () => {
    expect(await createSessionsApi(client([device])).list()).toEqual([device])
    expect(await createSessionsApi(client({ success: true, data: null })).list()).toEqual([])
  })
})
