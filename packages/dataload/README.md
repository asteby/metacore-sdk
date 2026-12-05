# @asteby/metacore-dataload

Typed client, hooks and UI for the kernel's generic bulk-load engine (`metacore-kernel/dataload`): declarative profiles and per-organization overrides, **dry-run and diff**, idempotent asynchronous runs with progress and history, a **review queue** for rows the extract stage held, **chunked uploads** for big files, and the status of the **immutable sha256 media backup**.

No niche, source-platform or flavor logic lives here: everything specific (a mapping from some source, an org's ignored columns, review codes) is a declarative profile / override / extract document registered by the host.

## Contract

The kernel package has no HTTP layer; the host (ops / an addon) mounts a handler at `basePath` (default `/dataload`) wrapping `dataload.Runner`, `Ledger`, `ReviewStore`, `Manifest` and `MediaQueue`. Responses use the usual `{ success, data }` envelope; errors carry `{ message }` and an HTTP status.

| Method | Path | Kernel call | Returns |
| --- | --- | --- | --- |
| GET | `/profiles` | every published version (shared base catalog + the organization's) | `ProfileSummary[]` |
| GET | `/profiles/:name/versions/:version[?base=1]` | one full version | `StoredProfileVersion` |
| POST | `/profiles` `{ name, version, profile? \| base + overrides, extract?, note? }` | `Registry.Publish` (immutable; same content = no-op, other content = 409) | `StoredProfileVersion` |
| POST | `/dry-run` | `Runner.DryRun` | `{ plan, run, source }` (`source` = id of the stored source) |
| POST | `/runs` | `Runner.Start` (returns at once) | `DataloadRun` |
| GET | `/runs?limit=` | `Ledger.List` | `DataloadRun[]` |
| GET | `/runs/:id` | `Runner.Status` | `DataloadRun` |
| GET | `/runs/:id/plan?action=&offset=&limit=` | page of the plan stored with the run (server default 100) | `PlanPage` |
| POST | `/runs/:id/cancel` | `Runner.Cancel` | `DataloadRun` |
| GET | `/reviews?entity=&state=&run_id=&code=&limit=&cursor=` | `ReviewStore.List` (cursor pages, limit ≤ 500) | `ReviewPage` (`items`, `counts`, `next`) |
| POST | `/reviews/decide` `{ decisions: ReviewDecision[] }` | `Runner.Decide` (all or nothing) | `ReviewEntry[]` |
| POST | `/reviews/apply` `{ entity }` | `Runner.ApplyApproved` | `DataloadRun` (`mode: apply_reviewed`) |
| POST | `/uploads` `{ name, size, contentType?, chunkSize? }` | host storage | `UploadSession` |
| GET | `/uploads/:id` | host storage | `UploadSession` (with `received` parts) |
| POST | `/uploads/:id/parts/:index` raw bytes | host storage | — |
| POST | `/uploads/:id/complete` `{ sha256? }` | host storage | `UploadSession` (with `sha256`) |
| POST | `/uploads/:id/abort` | host storage | — |
| GET | `/media/status?run_id=` | `MediaQueue.Stats` + manifest summary + dead jobs | `MediaBackupStatus` |
| GET | `/media/manifest` | `ExportManifest` | `ManifestEntry[]` |
| POST | `/media/verify` | `Backuper.VerifyAll` | `VerifyReport` |
| POST | `/media/retry` `{ run_id? }` | `MediaQueue.RetryFailed` | `{ requeued }` |

`dry-run` and `runs` take `{ profile: ref | inline profile, overrides?, source }`, where `ref` is `name@version` (the organization's) or `base/name@version` (the shared catalog, see `profileRef`) and `source` is `{ id }` (a source the server already stored: what the first dry-run returns), `{ format: 'csv'|'json'|'bundle', name, content, path? }` (inline text) or `{ format, name, uploadId, path? }` (a completed chunked upload); `runs` also takes `force`, `failOnInvalid` and **`expectPlanHash`**. The launcher applies exactly what was simulated: the registry version the dry-run resolved (`run.registry`), the stored source id (nothing is re-sent, so an import costs one upload) and the reviewed `planHash`; if the plan the server would apply now is different it answers **409** (`isPlanChanged`) and the UI drops the plan and asks to simulate again. Edited overrides are the complete set and go over the full base profile of the selected version. `src/__fixtures__/ops/` holds the server's real responses and `contract.test.ts` checks the client against them. An explicit `overrides: {}` means "no overrides" (omitting it lets the server use the ones stored with the profile). The organization and the actor always come from the session, never from the body. Tokens and passwords are never part of any payload.

**Reviews.** A decision carries the `hash` of the row the person saw; the server answers **409** when the row changed since (`ErrReviewStale`) or is closed (`ErrReviewClosed`), and the UI reloads the queue. Approved rows are written only by `/reviews/apply`.

**Chunked uploads.** The server chooses (or caps) `chunkSize` and answers which parts it already has, so an interrupted upload resumes without resending them. Each part is sent as `application/octet-stream` with `X-Content-Sha256` (hex) when the browser has WebCrypto, so the server can reject a corrupted part; parts can arrive again (idempotent by index). `complete` assembles the file and returns its sha256. The client never continues an upload whose `size` or `name` differ from the picked file (it discards it and starts a new one, so parts of two files are never mixed), and it refuses a `chunkSize` above 64 MB (each part is held in memory to hash it). The server should expire unfinished uploads. The row cap of the profile (`maxRows`) still applies when the file is read.

## Use

```tsx
import { createDataloadApi, DataloadLauncher, DataloadProvider } from '@asteby/metacore-dataload'

const api = createDataloadApi(axiosInstance) // or { basePath: '/api/dataload' }

<DataloadProvider locale='es-MX' capabilities={capsFromRole} notify={toast}>
  <DataloadLauncher api={api} defaultProfile='catalogo' onFinished={(run) => ...} />
</DataloadProvider>
```

A complete host page (roles to capabilities, review screen, settings screen, plugging i18next) is in [`example/dataload-page.tsx`](./example/dataload-page.tsx).

Components: `DataloadLauncher` (everything below in one flow), `PlanReview`, `RunProgressView`, `ReviewQueue`, `OverridesEditor`, `MediaBackupPanel`. Each accepts `t`, `locale`, `messages`, `capabilities` and `notify`, which win over `DataloadProvider`.

Hooks for custom screens: `useDataloadLauncher` (pick -> dry-run -> review -> execute state machine, with `setOverrides`), `useSourceFile` (inline or chunked, with `cancel` / `retry`), `useDataloadProfiles`, `useDataloadRuns`, `useDataloadRun` (polls until terminal), `useDataloadRunPlan`, `useDataloadReviews`, `useReviewActions` (decide, apply approved), `useMediaBackupStatus`, `useDataloadActions` (cancel, verify, retry media).

Pure helpers: `summarizePlan`, `filterRows`, `canApply`, `progressPercent`, `parseTime` (the kernel serializes unset times as `0001-01-01`), `mediaHealth`, `readSourceFile`, `uploadSourceFile`, `validateOverrides`, `resolveProfile`, `compactOverrides`, `resolveCapabilities`, `makeT`.

### Review queue

`ReviewQueue` lists the rows held for review (filter by state and reason code) in a table: row, identity, reasons (`revisar` / `info` with their code, field and detail from the extract document), what applying would do, and the state of the decision (who, when, comment). "Details" shows the field diff from the plan stored with the run that held the row (only if that plan still has the same version of the row) and the record that would be written. Select one or many, add a comment, approve or reject; "Apply approved (N)" writes them. With `hideWhenEmpty` it renders nothing while there is nothing to decide, or when the host has not mounted `/reviews` (404/405/501).

### Overrides editor

`OverridesEditor` edits one organization's overrides over a base profile: columns to ignore (exact or `prefix*`), extra headers per field, removed fields (never the identity), default values (typed by the field), and cleaning (replace the global rules, add rules per field, `drop_lines:<regex>`). Full field replacements and value translations are kept as they came. It validates as you type with the kernel's rules (`validateOverrides`: unknown or removed targets, unknown rules, invalid regexes, identity removal, another org's overrides), shows the resolved profile summary, runs a dry-run preview of the plan with the edited overrides when it has a `source`, and saves by publishing a NEW immutable version (`publishVersion`, base + overrides; versions are never rewritten). The server validates again and is the authority (JS RegExp only approximates Go RE2).

### Permissions

The host passes what the person may do; the UI hides or disables accordingly (the server must enforce the same rules):

| Capability | Without it |
| --- | --- |
| `launch` | dry-run is still offered; "Apply" is disabled with an explanation |
| `cancel` | no "Cancel load" button |
| `approve` | the review queue is read-only (no selection, decisions or apply) |
| `retryMedia` | no "Retry failed" in the media panel |
| `verifyMedia` | no "Verify backup" |
| `editOverrides` | the overrides editor is read-only and cannot save |

Without `capabilities` everything is offered. Once the host passes an object, **any capability it leaves out is denied**, so a capability added in a later version never appears enabled by accident.

### i18n

Components never write user-facing text of their own: every string is a key. Built-in catalogs: `DATALOAD_MESSAGES_ES_MX` (default) and `DATALOAD_MESSAGES_EN_US`, picked by `locale` (`en*` -> en-US, anything else -> es-MX). Resolution order per key: `messages[key]` -> `t(key, catalogText)` -> catalog. A `t` that returns the key itself (a missing translation in most libraries) falls back to the catalog. To add a language, pass a full catalog typed as `DataloadMessages` in `messages`. Server messages (validation errors) are shown as the server sends them.

## UI

Built on `@asteby/metacore-ui` and the host's design tokens (`bg-card`, `text-muted-foreground`, status badges), so light/dark themes apply with no extra CSS. Single column on phones; diff rows are cards, and wide tables (review queue, fields of a profile) scroll inside a focusable region instead of the page. Fields have labels, focus is visible, tables have a caption and column/row headers, progress is `role=progressbar`, and upload progress, run state and review decisions are announced through `aria-live`.

### Experimental Numbers container probe

`probeIWorkFile(blob)` checks a 16 MiB input limit **before** reading a browser Blob, then inspects ZIP metadata without decompressing or returning names or content. `probeIWorkBytes(bytes)` performs the same inspection on already-buffered bytes. A `numbers-candidate` result means only that the ZIP has recognizable Numbers entry names, not that it is safe, valid, or importable. Errors contain fixed codes and do not include file names or cell values. ZIP64, encrypted, multi-disk, and outer ZIP wrappers are not supported by the probe. It cannot enforce actual ZIP inflation limits, internal iWork/Snappy expansion, parser CPU/memory, or validate the content; declared ZIP sizes can be forged. Never use it as authorization to decompress untrusted input.

Numbers preview is opt-in and limited to the validated subset below; Numbers apply is disabled. `readSourceFile` and generic uploads do not read Numbers. SheetJS CE 0.20.3 (official distribution, Apache-2.0) documents browser and Numbers support, but throws on the checked-in synthetic multi-sheet fixture, including an empty table. Its own reader expands internal Snappy data, so central-directory limits alone cannot bound the work. No SheetJS dependency was added. See the [official installation](https://docs.sheetjs.com/docs/getting-started/installation/frameworks/), [format notes](https://docs.sheetjs.com/docs/miscellany/formats/), and [license information](https://cdn.sheetjs.com/).

The preview uses bounded decompression, a cancellable Worker, explicit sheet/table and column selection, typed JSON and sanitized errors. It rejects formulas, actual error cells and unsupported metadata rather than guessing. The fixtures are synthetic; no private source file is included.

Investigation details (2026-12-04): the unmodified official `xlsx-0.20.3.tgz` (SHA-256 `8dc73fc3b00203e72d176e85b50938627c7b086e607c682e8d3c22c02bb99fe8`) throws a `TypeError` in `parse_TST_TableModelArchive` when merge metadata has no field `[1]`. An exploratory, temporary guard at that call reaches another `TypeError` on the row-tree `[1].map` while processing the fixture; the guard was not retained, and neither change establishes correct decoding. The failure must not be generalized to every multiple-table file, and the sample does not establish preservation of cell types. SheetJS states that it exposes each Numbers table as a worksheet; preserving the original sheet/table relationship and testing ambiguous selection remain open.

Alternatives investigated: [numbers-parser](https://github.com/masaccio/numbers-parser) is MIT-licensed Python (with Snappy dependencies), not a browser JavaScript reader; it was used as an independent comparison for physical values, not as a bounded production decoder. [`@mdgate/numbers`](https://www.npmjs.com/package/%40mdgate/numbers) advertises browser support and Markdown output, but that output is not demonstrated to preserve typed values or missing/error cells; its compatibility and resource bounds remain unverified. Neither is enabled or added as a dependency. The initial SheetJS investigation tested only CE 0.20.3.

A subsequent evaluation of `cupertino-files` 0.7.0, including compatibility, typed values, browser execution, error handling and bounded demonstrations of unsafe expansion, is in [the research note](./research/cupertino-0.7.0.md). It remains disabled.

### Bounded iWork primitives

`IWorkSnappyDecoder` validates Apple IWA Snappy framing, literals and back-references before allocating the expanded stream. Use **one decoder per archive** so limits are cumulative across entries; a failed decode poisons that decoder. Hard ceilings are 16 MiB per input and 32 MiB aggregate input, 16 MiB per output and 64 MiB aggregate output, 64 KiB per block and 8,192 blocks in total; callers may lower but cannot raise them.

`extractStoredIWorkIwa(bytes)` checks a flat ZIP of at most 16 MiB and 1,024 entries before expansion: local and central headers must agree, paths cannot be duplicated, absolute or traversing, entry ranges cannot overlap, and CRCs must match. It uses one bounded Snappy decoder for the IWA entries. DEFLATE, nested ZIPs, encrypted inputs, ZIP64 directory records, data descriptors, and wrapper-directory packages are rejected. This is a deliberately limited format subset, not general ZIP support. Returned archive paths and raw IWA bytes are private application data; paths are not validated for writing to a filesystem.

`extractStoredIWorkIwaInWorker(blob, { signal, timeoutMs })` runs that restricted extraction in a browser module Worker, checks `Blob.size` before reading, and terminates on abort or timeout (default 15 seconds, maximum 30 seconds). The build must serve the emitted `iwork-stored-zip.worker.js` and its ESM imports next to the SDK module; verify the host bundler's worker handling. It reports fixed error codes and does not attach parser exceptions. Node environments without a browser Worker receive `unsupported`. A Worker improves responsiveness and enables cancellation; it is not a hard process-memory sandbox.

The extraction primitives alone do **not** parse IWA objects or cell values, guarantee a valid Numbers document, or make another parser safe. No full fork or parser dependency has been adopted.

`extractBoundedIWorkIwa(bytes)` and `extractBoundedIWorkIwaInWorker(blob)` additionally accept ZIP entries using DEFLATE, a single `Index.zip`, a single `.numbers` wrapper directory, or one embedded `.numbers` ZIP which may itself contain `Index.zip`. They reject ambiguous multiple documents, other nested archive types, encrypted inputs, ZIP64 directory records, data descriptors, and wrapper directories with unrelated siblings. The archive input is limited to 16 MiB, each expanded ZIP entry to 16 MiB, aggregate expanded ZIP bytes across all levels to 32 MiB, and aggregate ZIP entries to 1,024; separate Snappy ceilings above also apply. Limits can be lowered. DEFLATE checks actual produced bytes during inflation and checks the final size and CRC; a declared ZIP size is not trusted as an allocation request. The Worker form supports the same cancellation and timeout behavior as the stored-only form. These are still extraction primitives, not a cell parser or launcher integration.

The DEFLATE implementation is adapted from cupertino-files under MIT; the attribution and full license are included in [`THIRD-PARTY-NOTICES.md`](./THIRD-PARTY-NOTICES.md) and in the package distribution. No cupertino-files runtime dependency or full parser is included.

### Experimental Numbers table inspection

`inspectIWorkTables(components)` and `inspectIWorkTablesInWorker(blob)` expose sheet and table **metadata only** after a restricted v5 graph scan; `validateIWorkTableGraph` returns counts only. The scan follows document, sheet, table and tile references, checks unique object IDs, tile row counts, row coverage, offsets, string references, and limits on bytes, fields, objects, rows and records. It rejects missing tiles, unrecognized cell records, formulas, error cells and decimals whose JSON number representation would differ. `nonemptyCells` counts supported physical records, not visual cells. The revision is `cupertino-files-0.7.0-v5-integrity-7`; the field layouts are attributed in the package notice.

`selectIWorkTable(inspection, { sheetId, tableId })` uses opaque IDs and returns `selection_required` when a choice is ambiguous. Names in the inspection are private source metadata; errors contain fixed codes only. The committed synthetic multi-table fixture verifies that a sheet with two tables requires an explicit choice.

`capabilities={{ inspectNumbers: true }}` opts into inspection only. Add `previewNumbers: true` and an exact `numbersPreviewProfiles` mapping for the selected registered profile to enable the restricted dry-run flow. Both capabilities default to false. The mapping lists zero-based `sourceColumns` in profile-column order, exact source headers and roles, `requireUniqueIdentifiers: true`, optional numeric-identifier policy, and quantity-only missing markers. Set `unavailableFields` to names of excluded fields, such as an observation field, to label them unavailable for review. The user selects a sheet and table explicitly and prepares the preview; changing either selection clears the source. The original browser File remains selected, and no excluded values are substituted. The backend receives only the projected JSON when the person starts the dry-run; this flow does not upload the original file or allow apply. The separate review queue, including its apply-approved action, is hidden while a Numbers source is selected. An exact, unique destination match is a separate backend requirement.

```tsx
<DataloadLauncher
  api={api}
  capabilities={{ inspectNumbers: true, previewNumbers: true }}
  numbersPreviewProfiles={[{
    profile: 'catalogo@1',
    sourceColumns: [0, 1, 2, 3], // Explicit zero-based indices, verified against the headers below.
    unavailableFields: ['Observation'],
    mapping: { requireUniqueIdentifiers: true, columns: [
      { sourceHeader: 'SKU', role: 'identifier', numericIdentifierPolicy: 'safe_nonnegative_integer' },
      { sourceHeader: 'Description', role: 'text' },
      { sourceHeader: 'Quantity', role: 'quantity', missingTextValues: ['#N/D'] },
      { sourceHeader: 'Reserve', role: 'quantity', missingTextValues: ['#N/D'] },
    ] },
  }]}
/>
```

`prepareIWorkPreviewInWorker(file, selection, profile, options)` exposes the same restricted reader for hosts; it requires explicit IDs, column indices and exact-header mapping. It returns projected JSON, original values and per-cell source kinds, all of which are private application data. It enforces a 16 MiB JSON limit, terminates the Worker on cancellation or timeout, and returns sanitized errors. The host must bundle `iwork-preview.worker.js` and its ESM imports. `prepareIWorkPreview(bytes, selection, profile)` is the synchronous Node-compatible form; callers must isolate untrusted input appropriately. A Worker is not a hard process-memory sandbox. The UI also enforces its configured inline file limit for the generated JSON.

The separate research-only physical-record reader is not exported from the package root and must not be used to import. It does not validate number formats, merged cells or grouping. Text `#N/D` remains text unless mapped explicitly in a quantity profile; an actual error cell is rejected.

`iworkTableToRows` is a separate, bounded conversion utility for a table whose semantics the caller has **already** validated. It keeps JSON numbers, text and nulls distinct, returns per-cell source kinds and can reject numeric values in explicitly designated identifier columns. Headers must be unique, nonempty text; unknown or unsafe inputs fail with fixed error codes. CSV is not offered because it cannot preserve the same type and missing-value distinctions. `validateIWorkMergeRanges` checks a complete, already-decoded merge list for bounds, overlap, covered values and header intersections; it cannot discover missing ranges. `validateIWorkBasicFormat` checks a losslessly decoded descriptor against a narrow plain-text/automatic-number subset; it cannot detect fields silently discarded by another decoder. None of these utilities validates an iWork archive or activates a launcher source.

`iworkTableToProfileRows` resolves an explicit SDK-side mapping by exact header and permits missing-text mappings only for columns declared as quantities, for example `{ sourceHeader: 'quantity', role: 'quantity', missingTextValues: ['#N/D'] }`. Without that explicit mapping the text is not changed. Identifiers reject numbers by default; a profile may explicitly choose `numericIdentifierPolicy: 'safe_nonnegative_integer'` to convert nonnegative safe integer literals exactly to text without adding zeros. `sourceKinds` and `originalRows` retain the numeric origin for preview. `requireUniqueIdentifiers: true` requires exactly one identifier column and rejects missing, whitespace-padded, or duplicate source identifiers after conversion. This is source validation only: a backend must separately guarantee exact, unique destination matches. Numeric values in text fields and unmapped text in quantity fields are rejected. Mapped missing markers remain text in `sourceKinds` and unchanged in `originalRows`. Numeric zero remains a number. A genuine error cell remains unsupported and is not treated as that text marker. This mapping does not validate an archive or change the server profile.

`validateIWorkProjectedCellCombinations` accepts explicit sheet, table and zero-based column IDs. It performs whole-document graph, record-boundary and supported-merge checks, then checks formats and record combinations for the selected columns. It returns counts only. It does not resolve profile mappings, validate every table semantic, produce projected cells, or enable a dry-run. It must not be used alone as authorization to import.

The projected subset checks inactive category/filter/hidden states, UID-map dimensions and inverse mappings, header counts, tile-tree consistency and v5 storage versions. It accepts a coexisting pre-BNC buffer only when all its records are canonical empty compatibility stubs and its occupied slots agree with the v5 buffer; contradictory or unknown legacy records fail closed. It returns only explicitly selected cells. This is not generic Numbers support: active grouping, filters, hidden states, pivots, spills, formulas, actual errors, unsupported formats or metadata and other unvalidated variants are rejected. The original multi-table fixture contains unsupported cell metadata; a separately generated synthetic multi-table fixture exercises the supported preview path.

The experimental count-only `validateIWorkFormats` and `validateIWorkMerges` decode a restricted subset of format-table references and merge formulas directly from the bounded graph. Format fields outside plain text and automatic decimals are rejected; the merge scan rejects unknown encodings, cross-table references, header merges, overlaps and covered values. `validateIWorkCellCombinations` checks the whole table and accepts the observed literal numeric `suggest_id=1` and text `suggest_id=5` combinations, while returning `unsupported_cell_metadata` for other unvalidated metadata or nonzero reserved bytes. Whole-table rejection does not rule out a separately validated projection that excludes unsupported columns.
