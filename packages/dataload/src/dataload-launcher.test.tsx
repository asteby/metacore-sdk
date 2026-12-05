// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { DataloadLauncher } from './dataload-launcher'
import { MediaBackupPanel } from './media-backup-panel'
import { DATALOAD_MESSAGES_EN_US, DATALOAD_MESSAGES_ES_MX } from './messages'
import { media, plan, review, run } from './fixtures'
import { fakeApi, wrap } from './test-utils'
import * as iworkWorker from './iwork-stored-zip-worker'
import * as previewWorker from './iwork-preview-worker'
import { prepareIWorkPreview } from './iwork-preview'
import { readFileSync } from 'node:fs'
import { extractBoundedIWorkIwa } from './iwork-zip'
import { inspectIWorkTables, readIWorkPhysicalCellsForResearch } from './iwork-graph'
import { iworkTableToProfileRows } from './iwork-rows'

afterEach(() => { cleanup(); vi.restoreAllMocks() })

const pick = (label: RegExp, name: string, content: string) => {
  const input = screen.getByLabelText(label) as HTMLInputElement
  const f = new File([content], name, { type: 'text/csv' })
  fireEvent.change(input, { target: { files: [f] } })
}
const previewMapping = { requireUniqueIdentifiers: true, columns: [
  { sourceHeader: 'SKU', role: 'identifier' as const, numericIdentifierPolicy: 'safe_nonnegative_integer' as const },
  { sourceHeader: 'Description', role: 'text' as const },
  { sourceHeader: 'Quantity', role: 'quantity' as const, missingTextValues: ['#N/D'] },
  { sourceHeader: 'Reserve', role: 'quantity' as const, missingTextValues: ['#N/D'] },
] }

describe('DataloadLauncher', () => {
  it('walks pick -> dry-run -> diff -> apply -> finished', async () => {
    const api = fakeApi()
    const onFinished = vi.fn()
    const notify = { success: vi.fn(), error: vi.fn() }
    wrap(<DataloadLauncher api={api} notify={notify} onFinished={onFinished} />)

    const dryBtn = screen.getByRole('button', { name: 'Simular carga' }) as HTMLButtonElement
    expect(dryBtn.disabled).toBe(true)

    await waitFor(() => expect(screen.getByRole('option', { name: /catalogo/ })).toBeTruthy())
    fireEvent.change(screen.getByLabelText('Perfil'), { target: { value: 'catalogo@1' } })
    pick(/Archivo/, 'catalogo.csv', 'sku,name\nSKU-1,Uno')
    await waitFor(() => expect(dryBtn.disabled).toBe(false))

    fireEvent.click(dryBtn)
    await waitFor(() => expect(api.dryRun).toHaveBeenCalled())
    expect(api.dryRun).toHaveBeenCalledWith({ profile: 'catalogo@1', source: { format: 'csv', name: 'catalogo.csv', content: 'sku,name\nSKU-1,Uno' } })

    // Default filter shows only the rows with changes; the field diff is visible.
    await screen.findByText('SKU-2')
    expect(screen.getByText('SKU-1')).toBeTruthy()
    expect(screen.queryByText('SKU-3')).toBeNull()
    expect(screen.getByText('DOS')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Inválidas' }))
    expect(screen.getByText(/no es un número/)).toBeTruthy()

    fireEvent.click(screen.getByLabelText(/No aplicar nada si alguna fila es inválida/))
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar carga' }))
    await waitFor(() => expect(api.execute).toHaveBeenCalled())
    expect(api.execute).toHaveBeenCalledWith(expect.objectContaining({ profile: 'catalogo@1', source: { id: 'src-sha' }, expectPlanHash: 'plh', force: false, failOnInvalid: true }))

    await waitFor(() => expect(onFinished).toHaveBeenCalledTimes(1))
    expect(onFinished.mock.calls[0]?.[0].state).toBe('succeeded')
    expect(screen.getByRole('progressbar', { name: 'Avance de la carga' })).toBeTruthy()
    expect(notify.success).toHaveBeenCalledWith('Carga iniciada')
  })

  it('rejects unsupported files without calling the API', async () => {
    const api = fakeApi()
    wrap(<DataloadLauncher api={api} showMedia={false} showHistory={false} />)
    pick(/Archivo/, 'catalogo.xlsx', 'x')
    await screen.findByText(/Formato no soportado/)
    expect(api.dryRun).not.toHaveBeenCalled()
  })

  it.each(['synthetic.numbers', 'synthetic.zip'])('keeps %s disabled until a fail-closed cell reader is available', async (name) => {
    const api = fakeApi()
    wrap(<DataloadLauncher api={api} showMedia={false} showHistory={false} />)
    pick(/Archivo/, name, 'not-a-document')
    await screen.findByText(/Formato no soportado/)
    expect(api.dryRun).not.toHaveBeenCalled()
  })

  it('offers opt-in Numbers table selection without creating an import source', async () => {
    const api = fakeApi()
    vi.spyOn(iworkWorker, 'inspectIWorkTablesInWorker').mockResolvedValue({
      summary: { sheets: 2, tables: 3, tiles: 0, rows: 0, records: 0, nonemptyCells: 0 },
      sheets: [
        { id: '1', name: 'Hoja sintética', tables: [{ id: '10', name: 'Primera', rows: 0, columns: 0 }, { id: '11', name: 'Segunda', rows: 0, columns: 0 }] },
        { id: '2', name: 'Otra hoja', tables: [{ id: '12', name: 'Otra tabla', rows: 0, columns: 0 }] },
      ],
    })
    wrap(<DataloadLauncher api={api} defaultProfile='catalogo' capabilities={{ inspectNumbers: true }} showMedia={false} showHistory={false} />)
    pick(/Archivo/, 'synthetic.numbers', 'synthetic')
    const sheet = await screen.findByLabelText('Hoja Numbers')
    expect((sheet as HTMLSelectElement).value).toBe('')
    expect(screen.queryByLabelText('Tabla Numbers')).toBeNull()
    fireEvent.change(sheet, { target: { value: '1' } })
    const table = screen.getByLabelText('Tabla Numbers') as HTMLSelectElement
    expect(table.value).toBe('')
    fireEvent.change(table, { target: { value: '11' } })
    expect(table.value).toBe('11')
    expect(screen.getByText('La importación Numbers aún no está disponible.')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Simular carga' }) as HTMLButtonElement).disabled).toBe(true)
    expect(api.dryRun).not.toHaveBeenCalled()
  })

  it('inspects the real synthetic multi-table fixture through the launcher without writes', async () => {
    const fixtureBytes = readFileSync('src/__fixtures__/iwork/synthetic-multitable.numbers')
    const expected = inspectIWorkTables(extractBoundedIWorkIwa(fixtureBytes))
    const multi = expected.sheets.find((sheet) => sheet.tables.length === 2)!
    const api = fakeApi()
    // happy-dom has no module Worker; only the worker transport is replaced.
    vi.spyOn(iworkWorker, 'inspectIWorkTablesInWorker').mockImplementation(async (file) => inspectIWorkTables(extractBoundedIWorkIwa(new Uint8Array(await file.arrayBuffer()))))
    wrap(<DataloadLauncher api={api} defaultProfile='catalogo' capabilities={{ inspectNumbers: true }} showMedia={false} showHistory={false} />)
    const input = screen.getByLabelText(/Archivo/) as HTMLInputElement
    fireEvent.change(input, { target: { files: [new File([fixtureBytes], 'synthetic.numbers')] } })
    const sheet = await screen.findByLabelText('Hoja Numbers')
    fireEvent.change(sheet, { target: { value: multi.id } })
    const table = screen.getByLabelText('Tabla Numbers') as HTMLSelectElement
    expect(table.options.length).toBe(3)
    expect(table.value).toBe('')
    fireEvent.change(table, { target: { value: multi.tables[1]!.id } })
    expect(table.value).toBe(multi.tables[1]!.id)
    expect((screen.getByRole('button', { name: 'Simular carga' }) as HTMLButtonElement).disabled).toBe(true)
    expect(api.dryRun).not.toHaveBeenCalled()
    expect(api.execute).not.toHaveBeenCalled()
  })

  it('selects a supported Numbers table and simulates projected rows without allowing apply', async () => {
    const fixtureBytes = readFileSync('src/__fixtures__/iwork/synthetic-preview-multitable.numbers')
    const inspection = inspectIWorkTables(extractBoundedIWorkIwa(fixtureBytes)), sheet = inspection.sheets[0]!
    const api = fakeApi()
    vi.spyOn(iworkWorker, 'inspectIWorkTablesInWorker').mockImplementation(async (file) => inspectIWorkTables(extractBoundedIWorkIwa(new Uint8Array(await file.arrayBuffer()))))
    vi.spyOn(previewWorker, 'prepareIWorkPreviewInWorker').mockImplementation(async (file, selection, profile) => prepareIWorkPreview(new Uint8Array(await file.arrayBuffer()), selection, profile))
    wrap(<DataloadLauncher api={api} defaultProfile='catalogo' capabilities={{ inspectNumbers: true, previewNumbers: true, launch: true }} numbersPreviewProfiles={[{ profile: 'catalogo@1', sourceColumns: [0, 1, 2, 3], mapping: previewMapping, unavailableFields: ['Observation'] }]} showMedia={false} showHistory={false} showReviews={false} />)
    await waitFor(() => expect(screen.getByRole('option', { name: /catalogo/ })).toBeTruthy())
    const original = new File([fixtureBytes], 'synthetic.numbers')
    const input = screen.getByLabelText(/Archivo/) as HTMLInputElement
    fireEvent.change(input, { target: { files: [original] } })
    fireEvent.change(await screen.findByLabelText('Hoja Numbers'), { target: { value: sheet.id } })
    const table = screen.getByLabelText('Tabla Numbers') as HTMLSelectElement
    expect(table.value).toBe('')
    expect(table.options.length).toBe(3)
    fireEvent.change(table, { target: { value: sheet.tables[1]!.id } })
    fireEvent.click(screen.getByRole('button', { name: 'Preparar vista previa' }))
    await screen.findByText(/Las columnas excluidas no están disponibles/)
    expect(screen.getByText(/Observation/)).toBeTruthy()
    expect(screen.getByText(/456 \(Identificador numérico\)/)).toBeTruthy()
    expect(screen.getByText('#N/D')).toBeTruthy()
    expect(input.files?.[0]).toBe(original)
    const button = screen.getByRole('button', { name: 'Simular carga' }) as HTMLButtonElement
    expect(button.disabled).toBe(false)
    fireEvent.click(button)
    await waitFor(() => expect(api.dryRun).toHaveBeenCalledTimes(1))
    const source = vi.mocked(api.dryRun).mock.calls[0]![0].source as { format: string; content: string }
    expect(source.format).toBe('json')
    expect(JSON.parse(source.content)).toEqual([
      { SKU: '00012', Description: 'Synthetic A', Quantity: 0, Reserve: null },
      { SKU: '456', Description: 'Synthetic B', Quantity: null, Reserve: 0 },
    ])
    expect(source.content).not.toContain('Synthetic note')
    await screen.findByText('SKU-2')
    expect((screen.getByRole('button', { name: 'Aplicar carga' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar carga' }))
    expect(api.execute).not.toHaveBeenCalled()
    fireEvent.change(screen.getByLabelText('Tabla Numbers'), { target: { value: sheet.tables[0]!.id } })
    expect((screen.getByRole('button', { name: 'Simular carga' }) as HTMLButtonElement).disabled).toBe(true)
    expect(screen.queryByText(/Identificador numérico/)).toBeNull()
  })

  it('cancels a pending Numbers preview and discards a late Worker response', async () => {
    const bytes = readFileSync('src/__fixtures__/iwork/synthetic-preview-multitable.numbers')
    const sheet = inspectIWorkTables(extractBoundedIWorkIwa(bytes)).sheets[0]!
    const api = fakeApi()
    vi.spyOn(iworkWorker, 'inspectIWorkTablesInWorker').mockResolvedValue(inspectIWorkTables(extractBoundedIWorkIwa(bytes)))
    let resolve!: (value: ReturnType<typeof prepareIWorkPreview>) => void
    const worker = vi.spyOn(previewWorker, 'prepareIWorkPreviewInWorker').mockImplementation(() => new Promise((r) => { resolve = r }))
    wrap(<DataloadLauncher api={api} defaultProfile='catalogo' capabilities={{ inspectNumbers: true, previewNumbers: true, launch: true }} numbersPreviewProfiles={[{ profile: 'catalogo@1', sourceColumns: [0, 1, 2, 3], mapping: previewMapping }]} showMedia={false} showHistory={false} showReviews={false} />)
    await waitFor(() => expect(screen.getByRole('option', { name: /catalogo/ })).toBeTruthy())
    fireEvent.change(screen.getByLabelText(/Archivo/), { target: { files: [new File([bytes], 'synthetic.numbers')] } })
    fireEvent.change(await screen.findByLabelText('Hoja Numbers'), { target: { value: sheet.id } })
    fireEvent.change(screen.getByLabelText('Tabla Numbers'), { target: { value: sheet.tables[0]!.id } })
    fireEvent.click(screen.getByRole('button', { name: 'Preparar vista previa' }))
    const signal = worker.mock.calls[0]?.[3]?.signal
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(signal?.aborted).toBe(true)
    resolve(prepareIWorkPreview(bytes, { sheetId: sheet.id, tableId: sheet.tables[0]!.id, columns: [0, 1, 2, 3] }, previewMapping))
    await waitFor(() => expect((screen.getByRole('button', { name: 'Simular carga' }) as HTMLButtonElement).disabled).toBe(true))
    expect(screen.queryByText(/Identificador numérico/)).toBeNull()
    expect(api.dryRun).not.toHaveBeenCalled()
    expect(api.execute).not.toHaveBeenCalled()
  })

  it('does not expose a backend error containing private data for a Numbers dry-run', async () => {
    const bytes = readFileSync('src/__fixtures__/iwork/synthetic-preview-multitable.numbers')
    const inspection = inspectIWorkTables(extractBoundedIWorkIwa(bytes)), sheet = inspection.sheets[0]!
    const api = fakeApi({ dryRun: vi.fn(async () => { throw new Error('private server value') }) })
    const notify = { success: vi.fn(), error: vi.fn() }
    vi.spyOn(iworkWorker, 'inspectIWorkTablesInWorker').mockResolvedValue(inspection)
    vi.spyOn(previewWorker, 'prepareIWorkPreviewInWorker').mockImplementation(async (file, selection, profile) => prepareIWorkPreview(new Uint8Array(await file.arrayBuffer()), selection, profile))
    const { container } = wrap(<DataloadLauncher api={api} notify={notify} defaultProfile='catalogo' capabilities={{ inspectNumbers: true, previewNumbers: true }} numbersPreviewProfiles={[{ profile: 'catalogo@1', sourceColumns: [0, 1, 2, 3], mapping: previewMapping }]} showMedia={false} showHistory={false} showReviews={false} />)
    await waitFor(() => expect(screen.getByRole('option', { name: /catalogo/ })).toBeTruthy())
    fireEvent.change(screen.getByLabelText(/Archivo/), { target: { files: [new File([bytes], 'synthetic.numbers')] } })
    fireEvent.change(await screen.findByLabelText('Hoja Numbers'), { target: { value: sheet.id } })
    fireEvent.change(screen.getByLabelText('Tabla Numbers'), { target: { value: sheet.tables[0]!.id } })
    fireEvent.click(screen.getByRole('button', { name: 'Preparar vista previa' }))
    await waitFor(() => expect((screen.getByRole('button', { name: 'Simular carga' }) as HTMLButtonElement).disabled).toBe(false))
    fireEvent.click(screen.getByRole('button', { name: 'Simular carga' }))
    await screen.findByText('No se pudo simular la carga.')
    expect(notify.error).toHaveBeenCalledWith('No se pudo simular la carga.')
    expect(container.textContent).not.toContain('private server value')
    expect(api.execute).not.toHaveBeenCalled()
  })

  it('reports an unsupported preview without leaking the error and keeps table selection available', async () => {
    const bytes = readFileSync('src/__fixtures__/iwork/synthetic-preview-multitable.numbers')
    const inspection = inspectIWorkTables(extractBoundedIWorkIwa(bytes)), sheet = inspection.sheets[0]!
    const api = fakeApi()
    vi.spyOn(iworkWorker, 'inspectIWorkTablesInWorker').mockResolvedValue(inspection)
    vi.spyOn(previewWorker, 'prepareIWorkPreviewInWorker').mockRejectedValue(new Error('private source value'))
    const { container } = wrap(<DataloadLauncher api={api} defaultProfile='catalogo' capabilities={{ inspectNumbers: true, previewNumbers: true }} numbersPreviewProfiles={[{ profile: 'catalogo@1', sourceColumns: [0, 1, 2, 3], mapping: previewMapping }]} showMedia={false} showHistory={false} showReviews={false} />)
    await waitFor(() => expect(screen.getByRole('option', { name: /catalogo/ })).toBeTruthy())
    fireEvent.change(screen.getByLabelText(/Archivo/), { target: { files: [new File([bytes], 'synthetic.numbers')] } })
    fireEvent.change(await screen.findByLabelText('Hoja Numbers'), { target: { value: sheet.id } })
    fireEvent.change(screen.getByLabelText('Tabla Numbers'), { target: { value: sheet.tables[0]!.id } })
    fireEvent.click(screen.getByRole('button', { name: 'Preparar vista previa' }))
    await screen.findByText(/No se pudo preparar la selección/)
    expect(container.textContent).not.toContain('private source value')
    expect((screen.getByRole('button', { name: 'Simular carga' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.change(screen.getByLabelText('Tabla Numbers'), { target: { value: sheet.tables[1]!.id } })
    expect(screen.queryByText(/No se pudo preparar la selección/)).toBeNull()
    expect(api.dryRun).not.toHaveBeenCalled()
  })

  it('keeps apply disabled if Numbers capability is revoked during a pending dry-run', async () => {
    const bytes = readFileSync('src/__fixtures__/iwork/synthetic-preview-multitable.numbers')
    const inspection = inspectIWorkTables(extractBoundedIWorkIwa(bytes)), sheet = inspection.sheets[0]!
    let finish!: (value: { plan: typeof plan; run: ReturnType<typeof run> }) => void
    const api = fakeApi({ dryRun: vi.fn(() => new Promise((resolve) => { finish = resolve })) })
    vi.spyOn(iworkWorker, 'inspectIWorkTablesInWorker').mockResolvedValue(inspection)
    vi.spyOn(previewWorker, 'prepareIWorkPreviewInWorker').mockImplementation(async (file, selection, profile) => prepareIWorkPreview(new Uint8Array(await file.arrayBuffer()), selection, profile))
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const profiles = [{ profile: 'catalogo@1', sourceColumns: [0, 1, 2, 3], mapping: previewMapping }]
    const view = (enabled: boolean) => <QueryClientProvider client={qc}><DataloadLauncher api={api} defaultProfile='catalogo' capabilities={{ inspectNumbers: enabled, previewNumbers: enabled, launch: true }} numbersPreviewProfiles={profiles} showMedia={false} showHistory={false} showReviews={false} /></QueryClientProvider>
    const mounted = render(view(true))
    await waitFor(() => expect(screen.getByRole('option', { name: /catalogo/ })).toBeTruthy())
    fireEvent.change(screen.getByLabelText(/Archivo/), { target: { files: [new File([bytes], 'synthetic.numbers')] } })
    fireEvent.change(await screen.findByLabelText('Hoja Numbers'), { target: { value: sheet.id } })
    fireEvent.change(screen.getByLabelText('Tabla Numbers'), { target: { value: sheet.tables[0]!.id } })
    fireEvent.click(screen.getByRole('button', { name: 'Preparar vista previa' }))
    await waitFor(() => expect((screen.getByRole('button', { name: 'Simular carga' }) as HTMLButtonElement).disabled).toBe(false))
    fireEvent.click(screen.getByRole('button', { name: 'Simular carga' }))
    await waitFor(() => expect(api.dryRun).toHaveBeenCalledTimes(1))
    mounted.rerender(view(false))
    finish({ plan, run: run({ mode: 'dry_run' }) })
    await screen.findByText('SKU-2')
    expect((screen.getByRole('button', { name: 'Aplicar carga' }) as HTMLButtonElement).disabled).toBe(true)
    expect(api.execute).not.toHaveBeenCalled()
  })

  it('hides the separate apply-approved queue while a Numbers source is selected', async () => {
    const api = fakeApi({ reviews: vi.fn(async (filter) => ({ items: filter?.state === 'approved' ? [review({ state: 'approved' })] : [], counts: {} })) })
    vi.spyOn(iworkWorker, 'inspectIWorkTablesInWorker').mockResolvedValue({ summary: { sheets: 1, tables: 0, tiles: 0, rows: 0, records: 0, nonemptyCells: 0 }, sheets: [{ id: '1', tables: [] }] })
    wrap(<DataloadLauncher api={api} capabilities={{ inspectNumbers: true, previewNumbers: true, launch: true, approve: true }} showMedia={false} showHistory={false} />)
    await screen.findByRole('button', { name: /Aplicar aprobadas/ })
    pick(/Archivo/, 'synthetic.numbers', 'synthetic')
    await screen.findByLabelText('Hoja Numbers')
    expect(screen.queryByRole('button', { name: /Aplicar aprobadas/ })).toBeNull()
    expect(api.applyApproved).not.toHaveBeenCalled()
    expect(api.execute).not.toHaveBeenCalled()
  })

  it('simulates projected synthetic rows through the existing JSON launcher path without applying', async () => {
    const fixtureBytes = readFileSync('src/__fixtures__/iwork/synthetic-rows-multitable.numbers')
    const components = extractBoundedIWorkIwa(fixtureBytes)
    const sheet = inspectIWorkTables(components).sheets[0]!
    const selected = readIWorkPhysicalCellsForResearch(components, { sheetId: sheet.id, tableId: sheet.tables[0]!.id })
    // This test constructs only synthetic data. It does not make the
    // research-only cell reader an authorization to import Numbers files.
    const cells = selected.cells.filter((cell) => cell.row < 4 && (cell.row !== 2 || cell.column !== 1) && (cell.row !== 3 || cell.column !== 0))
    cells.push({ row: 2, column: 1, value: '#N/D' })
    cells.push({ row: 3, column: 0, value: 456 })
    const converted = iworkTableToProfileRows({ ...selected.table, rows: 4, cells }, { requireUniqueIdentifiers: true, columns: [
      { sourceHeader: 'column_0', role: 'identifier', numericIdentifierPolicy: 'safe_nonnegative_integer' },
      { sourceHeader: 'column_1', role: 'quantity', missingTextValues: ['#N/D'] },
    ] })
    expect(converted.originalRows[1]).toMatchObject({ column_0: '#N/D', column_1: '#N/D' })
    expect(converted.rows[1]).toMatchObject({ column_0: '#N/D', column_1: null })
    expect(converted.rows[0]).toMatchObject({ column_0: '00012', column_1: 0 })
    expect(converted.rows[2]?.column_0).toBe('456')
    expect(converted.originalRows[2]?.column_0).toBe(456)
    expect(converted.sourceKinds[2]?.[0]).toBe('number')
    const api = fakeApi()
    wrap(<DataloadLauncher api={api} defaultProfile='catalogo' showMedia={false} showHistory={false} />)
    await waitFor(() => expect(screen.getByRole('option', { name: /catalogo/ })).toBeTruthy())
    const input = screen.getByLabelText(/Archivo/) as HTMLInputElement
    fireEvent.change(input, { target: { files: [new File([JSON.stringify(converted.rows)], 'synthetic.json', { type: 'application/json' })] } })
    const button = screen.getByRole('button', { name: 'Simular carga' }) as HTMLButtonElement
    await waitFor(() => expect(button.disabled).toBe(false))
    fireEvent.click(button)
    await waitFor(() => expect(api.dryRun).toHaveBeenCalledTimes(1))
    expect(api.dryRun).toHaveBeenCalledWith(expect.objectContaining({ source: { format: 'json', name: 'synthetic.json', content: JSON.stringify(converted.rows) } }))
    expect(api.execute).not.toHaveBeenCalled()
  })

  it('discards a stale Numbers inspection after another file is selected', async () => {
    let finish!: (value: Awaited<ReturnType<typeof iworkWorker.inspectIWorkTablesInWorker>>) => void
    const inspect = vi.spyOn(iworkWorker, 'inspectIWorkTablesInWorker').mockImplementation(() => new Promise((resolve) => { finish = resolve }))
    const api = fakeApi()
    wrap(<DataloadLauncher api={api} defaultProfile='catalogo' capabilities={{ inspectNumbers: true }} showMedia={false} showHistory={false} />)
    pick(/Archivo/, 'synthetic.numbers', 'synthetic')
    const signal = inspect.mock.calls[0]?.[1]?.signal
    pick(/Archivo/, 'a.csv', 'sku\n1')
    expect(signal?.aborted).toBe(true)
    finish({ summary: { sheets: 1, tables: 0, tiles: 0, rows: 0, records: 0, nonemptyCells: 0 }, sheets: [{ id: '1', tables: [] }] })
    await waitFor(() => expect((screen.getByRole('button', { name: 'Simular carga' }) as HTMLButtonElement).disabled).toBe(false))
    expect(screen.queryByLabelText('Hoja Numbers')).toBeNull()
  })

  it('shows a fixed inspection failure without leaking parser errors', async () => {
    const api = fakeApi()
    vi.spyOn(iworkWorker, 'inspectIWorkTablesInWorker').mockRejectedValue(new Error('private source content'))
    const { container } = wrap(<DataloadLauncher api={api} capabilities={{ inspectNumbers: true }} showMedia={false} showHistory={false} />)
    pick(/Archivo/, 'synthetic.numbers', 'synthetic')
    await screen.findByText(/No se pudo inspeccionar/)
    expect(container.textContent).not.toContain('private source content')
    expect(api.dryRun).not.toHaveBeenCalled()
  })

  it('shows the dry-run error from the server', async () => {
    const api = fakeApi({ dryRun: vi.fn(async () => { throw { response: { data: { message: 'perfil inválido' } } } }) })
    const notify = { success: vi.fn(), error: vi.fn() }
    wrap(<DataloadLauncher api={api} notify={notify} defaultProfile='catalogo' showMedia={false} showHistory={false} />)
    await waitFor(() => expect(screen.getByRole('option', { name: /catalogo/ })).toBeTruthy())
    pick(/Archivo/, 'a.csv', 'sku\n1')
    const btn = screen.getByRole('button', { name: 'Simular carga' }) as HTMLButtonElement
    await waitFor(() => expect(btn.disabled).toBe(false))
    fireEvent.click(btn)
    await screen.findByText('perfil inválido', { selector: 'p' })
    expect(notify.error).toHaveBeenCalledWith('perfil inválido')
  })

  it('does not offer to apply a plan without valid rows', async () => {
    const api = fakeApi({ dryRun: vi.fn(async () => ({ plan: { ...plan, counts: { invalid: 2 }, rows: [] }, run: run({ mode: 'dry_run' }) })) })
    wrap(<DataloadLauncher api={api} defaultProfile='catalogo' showMedia={false} showHistory={false} />)
    await waitFor(() => expect(screen.getByRole('option', { name: /catalogo/ })).toBeTruthy())
    pick(/Archivo/, 'a.csv', 'sku\n1')
    const btn = screen.getByRole('button', { name: 'Simular carga' }) as HTMLButtonElement
    await waitFor(() => expect(btn.disabled).toBe(false))
    fireEvent.click(btn)
    await screen.findByText('No hay filas válidas para aplicar.')
    expect((screen.getByRole('button', { name: 'Aplicar carga' }) as HTMLButtonElement).disabled).toBe(true)
  })
})

async function toPlan(api: ReturnType<typeof fakeApi>, label = 'Simular carga', fileLabel = /Archivo/) {
  await waitFor(() => expect(screen.getByRole('option', { name: /catalogo/ })).toBeTruthy())
  pick(fileLabel, 'a.csv', 'sku\n1')
  const btn = screen.getByRole('button', { name: label }) as HTMLButtonElement
  await waitFor(() => expect(btn.disabled).toBe(false))
  fireEvent.click(btn)
  await waitFor(() => expect(api.dryRun).toHaveBeenCalled())
}

describe('DataloadLauncher: review rows, permissions, i18n, big files', () => {
  it('shows rows held for review with their reason and outcome', async () => {
    const api = fakeApi()
    wrap(<DataloadLauncher api={api} defaultProfile='catalogo' showMedia={false} showHistory={false} showReviews={false} />)
    await toPlan(api)
    await screen.findByText('1 filas esperan una decisión y no se cargarán solas.')
    fireEvent.click(screen.getByRole('button', { name: 'Por revisar' }))
    expect(screen.getByText('value_suspect')).toBeTruthy()
    expect(screen.getByText('Se actualizaría')).toBeTruthy()
    expect(screen.getByRole('table', { name: 'Fila 5' })).toBeTruthy()
  })

  it('lets a person without launch simulate but not apply, and hides cancel', async () => {
    const api = fakeApi({ run: vi.fn(async () => run({ state: 'running' })) })
    wrap(<DataloadLauncher api={api} defaultProfile='catalogo' capabilities={{}} showMedia={false} showHistory={false} showReviews={false} />)
    await toPlan(api)
    await screen.findByText('Puedes simular, pero no tienes permiso para aplicar cargas.')
    const apply = screen.getByRole('button', { name: 'Aplicar carga' }) as HTMLButtonElement
    expect(apply.disabled).toBe(true)
    expect(apply.getAttribute('aria-describedby')).toBeTruthy()
    expect(screen.queryByLabelText(/No aplicar nada/)).toBeNull()
  })

  it('offers cancel only with the cancel capability', async () => {
    const api = fakeApi({ run: vi.fn(async () => run({ state: 'running' })) })
    wrap(<DataloadLauncher api={api} defaultProfile='catalogo' capabilities={{ launch: true }} showMedia={false} showHistory={false} showReviews={false} />)
    await toPlan(api)
    fireEvent.click(await screen.findByRole('button', { name: 'Aplicar carga' }))
    await screen.findByRole('progressbar', { name: 'Avance de la carga' })
    expect(screen.queryByRole('button', { name: /Cancelar carga/ })).toBeNull()
  })

  it('renders in en-US with no Spanish text left', async () => {
    const api = fakeApi()
    const { container } = wrap(<DataloadLauncher api={api} locale='en-US' defaultProfile='catalogo' />)
    await toPlan(api, 'Simulate load', /File/)
    await screen.findByText('With changes')
    await screen.findByText('Image backup')
    const text = container.textContent ?? ''
    const spanishOnly = Object.entries(DATALOAD_MESSAGES_ES_MX)
      .filter(([k, v]) => v.length > 3 && !v.includes('{{') && DATALOAD_MESSAGES_EN_US[k as keyof typeof DATALOAD_MESSAGES_EN_US] !== v)
      .map(([, v]) => v)
    expect(spanishOnly.filter((v) => text.includes(v))).toEqual([])
    expect(screen.getByRole('button', { name: 'Apply load' })).toBeTruthy()
  })

  it('uploads files above the inline limit in parts and dry-runs by upload id', async () => {
    const api = fakeApi()
    wrap(<DataloadLauncher api={api} defaultProfile='catalogo' maxFileBytes={4} chunkedUpload={{ upload: { chunkSize: 4, hashParts: false } }} showMedia={false} showHistory={false} showReviews={false} />)
    await waitFor(() => expect(screen.getByRole('option', { name: /catalogo/ })).toBeTruthy())
    pick(/Archivo/, 'big.csv', 'sku,name\nSKU-1,Uno')
    await screen.findByText('Archivo subido: big.csv')
    expect(api.uploadPart).toHaveBeenCalledTimes(5)
    expect(api.completeUpload).toHaveBeenCalledWith('up1')
    const btn = screen.getByRole('button', { name: 'Simular carga' }) as HTMLButtonElement
    await waitFor(() => expect(btn.disabled).toBe(false))
    fireEvent.click(btn)
    await waitFor(() => expect(api.dryRun).toHaveBeenCalledWith({ profile: 'catalogo@1', source: { format: 'csv', name: 'big.csv', uploadId: 'up1' } }))
  })

  it('retries an interrupted upload from where it stopped', async () => {
    let fail = true
    const api = fakeApi({
      uploadPart: vi.fn(async () => {
        if (fail) {
          fail = false
          throw { response: { status: 400 } }
        }
      }),
    })
    wrap(<DataloadLauncher api={api} defaultProfile='catalogo' maxFileBytes={4} chunkedUpload={{ upload: { chunkSize: 4, hashParts: false } }} showMedia={false} showHistory={false} showReviews={false} />)
    await waitFor(() => expect(screen.getByRole('option', { name: /catalogo/ })).toBeTruthy())
    pick(/Archivo/, 'big.csv', 'abcdefgh')
    await screen.findByText(/La subida se interrumpió/)
    fireEvent.click(screen.getByRole('button', { name: /Reintentar subida/ }))
    await screen.findByText('Archivo subido: big.csv')
    expect(api.upload).toHaveBeenCalledWith('up1')
  })
})

describe('MediaBackupPanel', () => {
  it('hides verify and retry without those capabilities', async () => {
    const api = fakeApi()
    wrap(<MediaBackupPanel api={api} watch={false} capabilities={{ launch: true }} />)
    await screen.findByText('Requiere atención')
    expect(screen.queryByRole('button', { name: /Verificar respaldo/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Reintentar fallidas/ })).toBeNull()
  })

  it('shows integrity, dead jobs, and verifies / retries', async () => {
    const api = fakeApi()
    const notify = { success: vi.fn(), error: vi.fn() }
    wrap(<MediaBackupPanel api={api} notify={notify} watch={false} />)
    await screen.findByText('Requiere atención')
    expect(screen.getByText('3.0 MB')).toBeTruthy()
    expect(screen.getByText('https://origen.test/a.jpg')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Verificar respaldo/ }))
    await waitFor(() => expect(notify.success).toHaveBeenCalledWith('Respaldo verificado: 5 de 5 íntegros.'))

    fireEvent.click(screen.getByRole('button', { name: /Reintentar fallidas/ }))
    await waitFor(() => expect(api.mediaRetry).toHaveBeenCalledWith(undefined))
    expect(notify.success).toHaveBeenCalledWith('1 imágenes vuelven a la cola.')
  })

  it('reports a failed verification', async () => {
    const entry = { ...media.dead[0]! } as never
    const api = fakeApi({ mediaVerify: vi.fn(async () => ({ checked: 5, ok: 4, missing: [], corrupt: [entry] })) })
    const notify = { success: vi.fn(), error: vi.fn() }
    wrap(<MediaBackupPanel api={api} notify={notify} watch={false} />)
    await screen.findByText('Requiere atención')
    fireEvent.click(screen.getByRole('button', { name: /Verificar respaldo/ }))
    await waitFor(() => expect(notify.error).toHaveBeenCalledWith('Verificación: 1 con problemas de 5.'))
  })
})
