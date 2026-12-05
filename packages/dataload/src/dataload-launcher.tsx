import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react'
import { FileUp, Play, RefreshCw, RotateCcw, Square, X } from 'lucide-react'
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Progress, cn } from '@asteby/metacore-ui'
import { apiErrorMessage, profileRef, type DataloadApi } from './api'
import { useDataloadUi, type DataloadUiProps } from './context'
import {
  useDataloadActions,
  useDataloadProfiles,
  useDataloadRuns,
  useDataloadLauncher,
  useResolvedVersion,
  useSourceFile,
  type SourceFileOptions,
} from './hooks'
import type { DataloadT } from './messages'
import { MediaBackupPanel } from './media-backup-panel'
import { OverridesEditor } from './overrides-editor'
import { PlanReview, RunProgressView } from './plan-review'
import { ReviewQueue } from './review-queue'
import type { DataloadOverrides, DataloadRun } from './types'
import { STATE_TONE, Step, checkCls, fieldCls, fmtDate } from './ui'
import { canApply, formatBytes, withJsonBundlePath } from './utils'
import { inspectIWorkTablesInWorker } from './iwork-stored-zip-worker'
import { prepareIWorkPreviewInWorker } from './iwork-preview-worker'
import type { IWorkTableInspection } from './iwork-graph'
import type { IWorkImportProfile } from './iwork-rows'
import type { IWorkPreviewResult } from './iwork-preview'

export interface DataloadNumbersPreviewProfile {
  /** Exact registered profile reference, e.g. catalog@1. */
  profile: string
  /** Zero-based column indices, in the same order as the exact-header mapping. */
  sourceColumns: readonly number[]
  mapping: IWorkImportProfile
  /** Excluded columns that the host wants to identify as unavailable in preview. */
  unavailableFields?: readonly string[]
}

export interface DataloadLauncherProps extends DataloadUiProps {
  api: DataloadApi
  /** Per-organization overrides sent with every dry-run / run (initial value when the editor is shown). */
  overrides?: DataloadOverrides
  /** Preselect a registered profile: `name@version`, `base/name@version`, or just a name (its newest version of the organization, else of the base). */
  defaultProfile?: string
  /** Explicit opt-in mappings; no column names or missing markers are guessed. */
  numbersPreviewProfiles?: readonly DataloadNumbersPreviewProfile[]
  /** Inline limit: bigger files are uploaded in parts (see `chunkedUpload`). Default 25 MB. */
  maxFileBytes?: number
  /** Upload files above `maxFileBytes` in parts. `false` keeps the inline limit as a hard cap. Default true. */
  chunkedUpload?: boolean | Omit<SourceFileOptions, 'inlineMaxBytes' | 'chunked'>
  /** Rows shown per page in the diff list. */
  pageSize?: number
  /** Show the media-backup panel, the history, the review queue and the overrides editor. All default to true. */
  showMedia?: boolean
  showHistory?: boolean
  showReviews?: boolean
  showOverrides?: boolean
  onFinished?: (run: DataloadRun) => void
  className?: string
}

function History({ api, t, locale }: { api: DataloadApi; t: DataloadT; locale: string }) {
  const runs = useDataloadRuns(api, 10)
  return (
    <Card className='py-4'>
      <CardHeader className='px-4'>
        <CardTitle className='text-base'><h2 className='m-0 text-base font-semibold'>{t('dataload.history')}</h2></CardTitle>
      </CardHeader>
      <CardContent className='px-4'>
        {runs.isError ? (
          <p role='alert' className='m-0 text-sm'>{t('dataload.history.load_error')}</p>
        ) : (runs.data ?? []).length === 0 ? (
          <p className='m-0 text-sm text-muted-foreground'>{runs.isLoading ? t('dataload.loading') : t('dataload.history.empty')}</p>
        ) : (
          <ul className='m-0 flex list-none flex-col gap-2 p-0'>
            {(runs.data ?? []).map((r) => (
              <li key={r.id} className='flex min-w-0 flex-col gap-1 rounded-xl border bg-card p-3 text-sm'>
                <span className='flex flex-wrap items-center gap-2'>
                  <Badge variant={STATE_TONE[r.state]}>{t(`dataload.state.${r.state}`)}</Badge>
                  <Badge variant='outline'>{t(`dataload.mode.${r.mode}`)}</Badge>
                  {r.replayOf ? <Badge variant='muted'>{t('dataload.history.replay')}</Badge> : null}
                  <span className='min-w-0 flex-1 truncate font-medium'>{r.profile}</span>
                </span>
                <span className='break-all text-xs text-muted-foreground'>{r.source}</span>
                <span className='flex flex-wrap gap-x-3 text-xs text-muted-foreground tabular-nums'>
                  <span>{fmtDate(r.createdAt, locale, t('dataload.empty_value'))}</span>
                  <span>{t('dataload.history.counts', { created: r.progress.created, updated: r.progress.updated, unchanged: r.progress.unchanged, invalid: r.progress.invalid })}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

/**
 * Launch a bulk load: choose a registered profile and a CSV/JSON file (big files
 * are uploaded in parts), adjust the organization's overrides, review the dry-run
 * and its diff, apply, follow the progress, decide the rows held for review and
 * check the media backup. Uses the host's design tokens, so light/dark themes
 * apply; single column on phones. Controls follow `capabilities`.
 */
export function DataloadLauncher({
  api,
  overrides,
  defaultProfile,
  numbersPreviewProfiles,
  maxFileBytes,
  chunkedUpload = true,
  pageSize,
  showMedia = true,
  showHistory = true,
  showReviews = true,
  showOverrides = true,
  onFinished,
  className,
  ...uiProps
}: DataloadLauncherProps) {
  const ui = useDataloadUi(uiProps)
  const { t, locale, caps, notify, i18n } = ui
  const profiles = useDataloadProfiles(api)
  const launcher = useDataloadLauncher(api, { overrides, onFinished })
  const actions = useDataloadActions(api)
  const file = useSourceFile(api, {
    inlineMaxBytes: maxFileBytes,
    chunked: chunkedUpload !== false,
    ...(typeof chunkedUpload === 'object' ? chunkedUpload : {}),
  })
  const [bundlePath, setBundlePath] = useState('')
  const [fileName, setFileName] = useState<string | undefined>()
  const [fileKey, setFileKey] = useState(0)
  const [numbers, setNumbers] = useState<{ phase: 'reading' | 'ready' | 'failed' | 'preparing'; inspection?: IWorkTableInspection; sheetId: string; tableId: string; preview?: IWorkPreviewResult; mappingKey?: string; previewError?: boolean }>()
  const [previewPage, setPreviewPage] = useState(0)
  const numbersFile = useRef<File | undefined>(undefined)
  // Retain the provenance even if capabilities change while a plan is pending.
  const numbersTaint = useRef(false)
  const numbersAbort = useRef<AbortController | undefined>(undefined)
  const fileSequence = useRef(0)
  useEffect(() => () => { fileSequence.current++; numbersAbort.current?.abort() }, [])
  useEffect(() => {
    if (!caps.inspectNumbers) {
      if (numbersAbort.current) {
        fileSequence.current++
        numbersAbort.current.abort()
        numbersAbort.current = undefined
      }
      setNumbers(undefined)
      numbersFile.current = undefined
      if (numbersTaint.current) launcher.setSource(undefined)
    }
  }, [caps.inspectNumbers])
  const profileId = useId()
  const fileId = useId()
  const pathId = useId()
  const uploadId = useId()
  const { phase, plan, run } = launcher
  const list = profiles.data ?? []
  const names = list.map(profileRef)
  const byDefault = defaultProfile
    ? names.includes(defaultProfile)
      ? defaultProfile
      : (() => {
          const own = list.filter((p) => p.name === defaultProfile && !p.shared)
          const pick = own.length ? own : list.filter((p) => p.name === defaultProfile)
          const last = [...pick].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).pop()
          return last ? profileRef(last) : ''
        })()
    : ''
  const profile = launcher.profile || byDefault
  const profileMappings = numbersPreviewProfiles?.filter((entry) => entry.profile === profile) ?? []
  const numbersMapping = profileMappings.length === 1 ? profileMappings[0] : undefined
  const mappingKey = numbersMapping ? JSON.stringify(numbersMapping) : ''
  const currentPreviewConfig = useRef({ mappingKey, enabled: caps.inspectNumbers && !!caps.previewNumbers })
  currentPreviewConfig.current = { mappingKey, enabled: caps.inspectNumbers && !!caps.previewNumbers }
  const validNumbersPreview = !!numbers?.preview && !!mappingKey && numbers.mappingKey === mappingKey && caps.inspectNumbers && !!caps.previewNumbers
  const lastPreviewConfig = useRef({ mappingKey, enabled: caps.inspectNumbers && !!caps.previewNumbers })
  useEffect(() => {
    const next = { mappingKey, enabled: caps.inspectNumbers && !!caps.previewNumbers }
    const changed = next.mappingKey !== lastPreviewConfig.current.mappingKey || next.enabled !== lastPreviewConfig.current.enabled
    lastPreviewConfig.current = next
    if (changed && numbersTaint.current && (numbers?.preview || numbers?.phase === 'preparing')) {
      fileSequence.current++
      numbersAbort.current?.abort()
      launcher.setSource(undefined)
      setNumbers((current) => current ? { ...current, phase: current.phase === 'preparing' ? 'ready' : current.phase, preview: undefined, mappingKey: undefined } : current)
    }
  }, [mappingKey, caps.inspectNumbers, caps.previewNumbers])
  const stored = list.find((p) => profileRef(p) === profile)
  const resolved = useResolvedVersion(api, stored)
  const suggestVersion = (() => {
    if (!stored) return ''
    const taken = new Set(list.filter((p) => p.name === stored.name && !p.shared).map((p) => p.version))
    const base = resolved.data?.baseKey.version ?? stored.version
    for (let n = 1; ; n++) if (!taken.has(`${base}-org.${n}`)) return `${base}-org.${n}`
  })()
  const isJson = !!fileName && fileName.toLowerCase().endsWith('.json')

  // The rows path only changes how the server reads the JSON: patch the source, never re-read or re-upload.
  const load = async (f: File | undefined) => {
    const sequence = ++fileSequence.current
    numbersAbort.current?.abort()
    numbersAbort.current = undefined
    numbersFile.current = undefined
    numbersTaint.current = !!f && !!caps.inspectNumbers && /\.(?:numbers|zip)$/i.test(f.name)
    setNumbers(undefined)
    setFileName(f?.name)
    launcher.setSource(undefined)
    if (f && caps.inspectNumbers && /\.(?:numbers|zip)$/i.test(f.name)) {
      file.clear()
      numbersFile.current = f
      const controller = new AbortController()
      numbersAbort.current = controller
      setNumbers({ phase: 'reading', sheetId: '', tableId: '' })
      try {
        const inspection = await inspectIWorkTablesInWorker(f, { signal: controller.signal })
        if (sequence === fileSequence.current) setNumbers({ phase: 'ready', inspection, sheetId: '', tableId: '' })
      } catch {
        if (sequence === fileSequence.current) setNumbers({ phase: 'failed', sheetId: '', tableId: '' })
      } finally {
        if (numbersAbort.current === controller) numbersAbort.current = undefined
      }
      return
    }
    const s = await file.pick(f)
    if (s && sequence === fileSequence.current) launcher.setSource(withJsonBundlePath(s, bundlePath))
  }
  const retryUpload = async () => {
    const s = await file.retry()
    if (s) launcher.setSource(withJsonBundlePath(s, bundlePath))
  }
  const onFile = (e: ChangeEvent<HTMLInputElement>) => void load(e.target.files?.[0])
  const onPath = (v: string) => {
    setBundlePath(v)
    if (launcher.source) launcher.setSource(withJsonBundlePath(launcher.source, v))
  }
  const setNumbersSelection = (sheetId: string, tableId: string) => {
    if (!numbers || numbers.phase !== 'ready') return
    fileSequence.current++
    numbersAbort.current?.abort()
    launcher.setSource(undefined)
    setNumbers({ ...numbers, sheetId, tableId, preview: undefined, mappingKey: undefined, previewError: false })
  }
  const prepareNumbers = async () => {
    if (!caps.previewNumbers || !numbersMapping || !numbersFile.current || !numbers?.inspection || !numbers.sheetId || !numbers.tableId || numbers.phase !== 'ready') return
    const sequence = ++fileSequence.current
    numbersAbort.current?.abort()
    const controller = new AbortController(); numbersAbort.current = controller
    const previous = numbers
    launcher.setSource(undefined)
    setNumbers({ ...numbers, phase: 'preparing', preview: undefined, previewError: false })
    try {
      const preview = await prepareIWorkPreviewInWorker(numbersFile.current, { sheetId: previous.sheetId, tableId: previous.tableId, columns: numbersMapping.sourceColumns }, numbersMapping.mapping, { signal: controller.signal })
      if (sequence !== fileSequence.current || currentPreviewConfig.current.mappingKey !== mappingKey || !currentPreviewConfig.current.enabled) {
        if (sequence === fileSequence.current) setNumbers({ ...previous, phase: 'ready', preview: undefined, mappingKey: undefined })
        return
      }
      const unavailable = numbersMapping.unavailableFields ?? []
      if (!Array.isArray(unavailable) || unavailable.length > 100 || unavailable.some((name) => typeof name !== 'string' || !name.trim() || name.length > 256 || preview.headers.includes(name)) || new Set(unavailable).size !== unavailable.length || new TextEncoder().encode(preview.json).byteLength > (maxFileBytes ?? 25 * 1024 * 1024)) throw new Error('invalid preview')
      setPreviewPage(0)
      setNumbers({ ...previous, phase: 'ready', preview, mappingKey })
      launcher.setSource({ format: 'json', name: 'numbers-preview.json', content: preview.json })
    } catch {
      if (sequence === fileSequence.current) setNumbers({ ...previous, phase: 'ready', preview: undefined, mappingKey: undefined, previewError: true })
    } finally {
      if (numbersAbort.current === controller) numbersAbort.current = undefined
    }
  }
  // Keep the hook's profile in sync with the default (first render only).
  if (profile && !launcher.profile) launcher.setProfile(profile)

  const guard = async (fn: () => Promise<unknown>, fallback: string, ok?: string) => {
    try {
      await fn()
      if (ok) notify?.success(ok)
    } catch (e) {
      notify?.error(numbersTaint.current ? fallback : apiErrorMessage(e, fallback))
    }
  }

  const inFlight = phase === 'running' || phase === 'starting'
  const showProgress = !!run && (phase === 'running' || phase === 'finished')
  const uploading = file.phase === 'uploading'
  const up = file.progress
  const upPct = up && up.total ? Math.floor((up.loaded / up.total) * 100) : 0
  const fileError = file.error && file.error !== 'aborted' && file.error !== 'failed' ? t(`dataload.file.${file.error}`) : undefined
  const hint = file.chunked
    ? t('dataload.file.hint', { inline: formatBytes(file.inlineMaxBytes), max: formatBytes(file.maxBytes) })
    : t('dataload.file.hint_inline', { max: formatBytes(file.inlineMaxBytes) })

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      <div className='min-w-0'>
        <h1 className='m-0 text-xl font-semibold tracking-tight'>{t('dataload.title')}</h1>
        <p className='m-0 mt-1 max-w-2xl text-sm text-muted-foreground'>{t('dataload.subtitle')}</p>
      </div>

      <Step n={1} title={t('dataload.step.source')}>
        <div className='flex flex-col gap-1.5'>
          <label htmlFor={profileId} className='text-sm font-medium'>{t('dataload.profile')}</label>
          <select id={profileId} className={fieldCls} value={profile} disabled={launcher.locked || profiles.isLoading || phase === 'planning' || numbers?.phase === 'preparing' || numbers?.phase === 'reading'} onChange={(e) => {
            if (numbers) { fileSequence.current++; numbersAbort.current?.abort(); launcher.setSource(undefined); setNumbers({ ...numbers, preview: undefined }) }
            launcher.setProfile(e.target.value)
          }}>
            <option value=''>{t('dataload.profile.choose')}</option>
            {list.map((p) => (
              <option key={profileRef(p)} value={profileRef(p)}>
                {t(p.shared ? 'dataload.profile.option.shared' : 'dataload.profile.option', { name: p.name, version: p.version })}
              </option>
            ))}
          </select>
          {profiles.isSuccess && names.length === 0 ? <p className='m-0 text-xs text-muted-foreground'>{t('dataload.profile.none')}</p> : null}
        </div>
        <div className='flex flex-col gap-1.5'>
          <label htmlFor={fileId} className='text-sm font-medium'>{t(caps.inspectNumbers ? 'dataload.numbers.file' : 'dataload.file')}</label>
          <input
            key={fileKey}
            id={fileId}
            type='file'
            accept={caps.inspectNumbers ? '.csv,.tsv,.txt,.json,.numbers,.zip,text/csv,application/json' : '.csv,.tsv,.txt,.json,text/csv,application/json'}
            className={cn(fieldCls, 'h-auto py-1.5 file:mr-3 file:rounded file:border-0 file:bg-secondary file:px-2 file:py-1 file:text-secondary-foreground')}
            disabled={launcher.locked || uploading || phase === 'planning' || numbers?.phase === 'preparing'}
            onChange={onFile}
            aria-describedby={`${fileId}-hint`}
          />
          <p id={`${fileId}-hint`} className='m-0 text-xs text-muted-foreground'>{numbers ? t('dataload.numbers.hint') : hint}</p>
          {caps.inspectNumbers && !numbers ? <p className='m-0 text-xs text-muted-foreground'>{t('dataload.numbers.hint')}</p> : null}
          {fileError ? <p role='alert' className='m-0 text-sm text-destructive'>{fileError}</p> : null}
          {caps.inspectNumbers && numbers?.phase === 'reading' ? <p role='status'>{t('dataload.numbers.reading')}</p> : null}
          {caps.inspectNumbers && numbers?.phase === 'preparing' ? <div><p role='status'>{t('dataload.numbers.preparing')}</p><Button size='sm' variant='outline' onClick={() => { fileSequence.current++; numbersAbort.current?.abort(); setNumbers({ ...numbers, phase: 'ready', preview: undefined, mappingKey: undefined }) }}>{t('dataload.numbers.cancel')}</Button></div> : null}
          {caps.inspectNumbers && numbers?.phase === 'failed' ? <p role='alert'>{t('dataload.numbers.failed')}</p> : null}
          {caps.inspectNumbers && numbers?.phase === 'ready' && numbers.inspection ? (
            <div className='flex flex-col gap-1.5'>
              <label htmlFor={`${fileId}-sheet`}>{t('dataload.numbers.sheet')}</label>
              <select id={`${fileId}-sheet`} className={fieldCls} value={numbers.sheetId} disabled={phase === 'planning'} onChange={(e) => setNumbersSelection(e.target.value, '')}>
                <option value=''>{t('dataload.numbers.choose')}</option>
                {numbers.inspection.sheets.map((s, i) => <option key={s.id} value={s.id}>{s.name || `${i + 1}`}</option>)}
              </select>
              {numbers.sheetId ? <>
                <label htmlFor={`${fileId}-table`}>{t('dataload.numbers.table')}</label>
                <select id={`${fileId}-table`} className={fieldCls} value={numbers.tableId} disabled={phase === 'planning'} onChange={(e) => setNumbersSelection(numbers.sheetId, e.target.value)}>
                  <option value=''>{t('dataload.numbers.choose')}</option>
                  {numbers.inspection.sheets.find((s) => s.id === numbers.sheetId)?.tables.map((table, i) => <option key={table.id} value={table.id}>{table.name || `${i + 1}`}</option>)}
                </select>
              </> : null}
              {caps.previewNumbers && numbersMapping ? <>
                <Button size='sm' variant='outline' className='self-start' disabled={!numbers.sheetId || !numbers.tableId || phase === 'planning'} onClick={() => void prepareNumbers()}>{t('dataload.numbers.prepare')}</Button>
                <p role='status'>{t('dataload.numbers.preview_only')}</p>
                {numbers.previewError ? <p role='alert'>{t('dataload.numbers.preview_failed')}</p> : null}
                {validNumbersPreview && numbers.preview ? <>
                  <p>{t('dataload.numbers.excluded')} {(numbersMapping.unavailableFields ?? []).join(', ')}</p>
                  <div className='overflow-x-auto'>
                    <table>
                      <caption>{t('dataload.numbers.caption')}</caption>
                      <thead><tr>{numbers.preview.headers.map((header) => <th key={header} scope='col'>{header}</th>)}</tr></thead>
                      <tbody>{numbers.preview.originalRows.slice(previewPage * 20, previewPage * 20 + 20).map((row, rowIndex) => <tr key={previewPage * 20 + rowIndex}>{numbers.preview!.headers.map((header, column) => <td key={header}>{row[header] === null ? '—' : String(row[header])}{numbersMapping.mapping.columns[column]?.role === 'identifier' && numbers.preview!.sourceKinds[previewPage * 20 + rowIndex]?.[column] === 'number' ? ` (${t('dataload.numbers.numeric_identifier')})` : ''}</td>)}</tr>)}</tbody>
                    </table>
                  </div>
                  {numbers.preview.originalRows.length > 20 ? <div>
                    <Button size='sm' variant='outline' disabled={previewPage === 0} onClick={() => setPreviewPage((p) => p - 1)}>{t('dataload.numbers.previous')}</Button>
                    <span>{t('dataload.numbers.page', { page: previewPage + 1, total: Math.ceil(numbers.preview.originalRows.length / 20) })}</span>
                    <Button size='sm' variant='outline' disabled={(previewPage + 1) * 20 >= numbers.preview.originalRows.length} onClick={() => setPreviewPage((p) => p + 1)}>{t('dataload.numbers.next')}</Button>
                  </div> : null}
                </> : null}
              </> : <p role='status'>{t('dataload.numbers.unavailable')}</p>}
            </div>
          ) : null}
          {uploading || file.phase === 'failed' || file.phase === 'aborted' ? (
            <div className='flex flex-col gap-2 rounded-lg border bg-background p-2.5'>
              {up ? (
                <>
                  <Progress id={uploadId} value={upPct} aria-label={t('dataload.upload.label')} aria-valuenow={upPct} aria-valuemin={0} aria-valuemax={100} />
                  <p className='m-0 text-xs text-muted-foreground tabular-nums' aria-live='polite'>
                    {t('dataload.upload.progress', { loaded: formatBytes(up.loaded), total: formatBytes(up.total), part: up.part, parts: up.parts })}
                  </p>
                </>
              ) : null}
              {file.phase === 'failed' && file.error === 'failed' ? <p role='alert' className='m-0 text-sm text-destructive'>{t('dataload.upload.failed')}</p> : null}
              {file.phase === 'aborted' ? <p role='status' className='m-0 text-sm text-muted-foreground'>{t('dataload.upload.aborted')}</p> : null}
              <div className='flex flex-wrap gap-2'>
                {uploading ? (
                  <Button size='sm' variant='outline' onClick={file.cancel}>
                    <X className='size-4' aria-hidden />
                    {t('dataload.upload.cancel')}
                  </Button>
                ) : null}
                {file.phase === 'failed' && file.error === 'failed' ? (
                  <Button size='sm' variant='outline' onClick={() => void retryUpload()}>
                    <RefreshCw className='size-4' aria-hidden />
                    {t('dataload.upload.retry')}
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}
          {launcher.source && (!numbersTaint.current || validNumbersPreview) ? (
            <p className='m-0 break-all text-xs' role='status'>
              {numbersTaint.current ? t('dataload.numbers.source_ready') : 'uploadId' in launcher.source ? t('dataload.upload.done', { name: launcher.source.name }) : t('dataload.file.selected', { name: launcher.source.name })}
            </p>
          ) : null}
        </div>
        {isJson ? (
          <div className='flex flex-col gap-1.5'>
            <label htmlFor={pathId} className='text-sm font-medium'>{t('dataload.bundle_path')}</label>
            <input
              id={pathId}
              className={fieldCls}
              value={bundlePath}
              disabled={launcher.locked || uploading}
              onChange={(e) => onPath(e.target.value)}
              aria-describedby={`${pathId}-hint`}
            />
            <p id={`${pathId}-hint`} className='m-0 text-xs text-muted-foreground'>{t('dataload.bundle_path.hint')}</p>
          </div>
        ) : null}
        {showOverrides && stored && resolved.data ? (
          <details className='rounded-lg border bg-background p-2.5'>
            <summary className='cursor-pointer text-sm font-medium focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50'>
              {t('dataload.overrides.title')}
            </summary>
            <OverridesEditor
              key={profileRef(stored)}
              className='mt-3'
              api={api}
              profile={resolved.data.profile}
              profileRef={resolved.data.baseRef}
              value={launcher.overrides ?? resolved.data.overrides}
              onChange={(o) => launcher.setOverrides(o, resolved.data!.baseRef)}
              publish={{ name: stored.name, base: resolved.data.baseKey, suggestVersion }}
              disabled={launcher.locked || phase === 'planning' || numbers?.phase === 'preparing'}
              embedded
              {...i18n}
              capabilities={caps}
              notify={notify}
            />
          </details>
        ) : null}
        <div className='flex flex-wrap gap-2'>
          <Button
            disabled={!launcher.ready || launcher.locked || phase === 'planning' || uploading || (numbersTaint.current && !validNumbersPreview)}
            onClick={() => { if (!numbersTaint.current || validNumbersPreview) void guard(() => launcher.dryRun(), t('dataload.dry_run.error')) }}
          >
            <FileUp className='size-4' aria-hidden />
            {phase === 'planning' ? t('dataload.dry_running') : t('dataload.dry_run')}
          </Button>
          {phase !== 'idle' || fileName ? (
            <Button
              variant='ghost'
              disabled={inFlight || phase === 'planning' || numbers?.phase === 'preparing'}
              onClick={() => {
                file.clear()
                fileSequence.current++
                numbersAbort.current?.abort()
                numbersFile.current = undefined
                numbersTaint.current = false
                setNumbers(undefined)
                launcher.reset()
                setFileName(undefined)
                setBundlePath('')
                setFileKey((k) => k + 1)
              }}
            >
              <RotateCcw className='size-4' aria-hidden />
              {t('dataload.reset')}
            </Button>
          ) : null}
        </div>
        {launcher.planChanged ? (
          <p role='alert' className='m-0 break-words text-sm text-destructive'>{t('dataload.plan.changed')}</p>
        ) : launcher.error && phase !== 'planning' ? (
          <p role='alert' className='m-0 break-words text-sm text-destructive'>{numbersTaint.current ? t('dataload.dry_run.error') : apiErrorMessage(launcher.error, t('dataload.dry_run.error'))}</p>
        ) : null}
      </Step>

      {plan ? (
        <Step n={2} title={t('dataload.step.review')}>
          {launcher.previewRun?.replayOf ? <p className='m-0 rounded-lg border bg-muted p-2.5 text-sm'>{t('dataload.summary.replay')}</p> : null}
          <PlanReview plan={plan} pageSize={pageSize} {...i18n} />
          {phase === 'planned' || phase === 'starting' ? (
            <div className='flex flex-col gap-2 border-t pt-3'>
              {caps.launch && !numbersTaint.current ? (
                <>
                  <label className='flex items-start gap-2 text-sm'>
                    <input type='checkbox' className={checkCls} checked={launcher.failOnInvalid} onChange={(e) => launcher.setFailOnInvalid(e.target.checked)} />
                    {t('dataload.fail_on_invalid')}
                  </label>
                  <label className='flex items-start gap-2 text-sm'>
                    <input type='checkbox' className={checkCls} checked={launcher.force} onChange={(e) => launcher.setForce(e.target.checked)} />
                    {t('dataload.force')}
                  </label>
                </>
              ) : null}
              {!canApply(plan) ? <p className='m-0 text-sm text-muted-foreground'>{t('dataload.nothing_to_apply')}</p> : null}
              {numbersTaint.current ? <p id={`${profileId}-noapply`} className='m-0 text-sm text-muted-foreground'>{t('dataload.numbers.preview_only')}</p> : !caps.launch ? <p id={`${profileId}-noapply`} className='m-0 text-sm text-muted-foreground'>{t('dataload.apply.forbidden')}</p> : null}
              <Button
                className='self-start'
                disabled={numbersTaint.current || !caps.launch || !canApply(plan) || phase === 'starting'}
                aria-describedby={numbersTaint.current || !caps.launch ? `${profileId}-noapply` : undefined}
                onClick={() => { if (!numbersTaint.current) void guard(() => launcher.execute(), t('dataload.apply.error'), t('dataload.apply.started')) }}
              >
                <Play className='size-4' aria-hidden />
                {phase === 'starting' ? t('dataload.applying') : t('dataload.apply')}
              </Button>
            </div>
          ) : null}
        </Step>
      ) : null}

      {showProgress && run ? (
        <Step n={3} title={t('dataload.step.progress')}>
          <div aria-live='polite' aria-atomic='false'>
            <RunProgressView run={run} {...i18n} />
          </div>
          {phase === 'running' && caps.cancel ? (
            <Button variant='outline' className='self-start' disabled={actions.cancel.isPending} onClick={() => guard(() => actions.cancel.mutateAsync(run.id), t('dataload.cancel.error'))}>
              <Square className='size-4' aria-hidden />
              {t('dataload.cancel')}
            </Button>
          ) : null}
        </Step>
      ) : null}

      {showReviews && !numbersTaint.current ? <ReviewQueue api={api} entity={plan?.entity} hideWhenEmpty {...i18n} capabilities={caps} notify={notify} /> : null}
      {showMedia ? <MediaBackupPanel api={api} watch={inFlight || phase === 'finished'} {...i18n} capabilities={caps} notify={notify} /> : null}
      {showHistory ? <History api={api} t={t} locale={locale} /> : null}
    </div>
  )
}
