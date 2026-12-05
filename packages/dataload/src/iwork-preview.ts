import { extractBoundedIWorkIwa } from './iwork-zip'
import { readIWorkProjectedSubset } from './iwork-graph'
import { iworkTableToProfileRows, IWorkRowsError, type IWorkImportProfile, type IWorkRowsResult } from './iwork-rows'

/** The host supplies exact column indices and a profile for the selected table. */
export interface IWorkPreviewSelection { sheetId: string; tableId: string; columns: readonly number[] }
export interface IWorkPreviewResult extends IWorkRowsResult { json: string }

/** Bounded synchronous preparation for Node; browser hosts should use the Worker wrapper. */
export function prepareIWorkPreview(input: Uint8Array, selection: IWorkPreviewSelection, profile: IWorkImportProfile): IWorkPreviewResult {
  if (!profile || profile.requireUniqueIdentifiers !== true) throw new IWorkRowsError('invalid_table')
  const projected = readIWorkProjectedSubset(extractBoundedIWorkIwa(input), selection)
  const rows = iworkTableToProfileRows({ ...projected.table, cells: projected.cells }, profile)
  if (rows.sourceColumns.length !== selection.columns.length || rows.sourceColumns.some((column, index) => column !== selection.columns[index])) throw new IWorkRowsError('invalid_header')
  const json = JSON.stringify(rows.rows)
  if (new TextEncoder().encode(json).byteLength > 16 * 1024 * 1024) throw new IWorkRowsError('limit_exceeded')
  return { ...rows, json }
}
