import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// The index ships whole in the shell of a federated host. A static import of the
// board from any index module would put ~100 KB back into the first load.
const read = (file: string) => readFileSync(resolve(__dirname, '..', file), 'utf8')
const staticImport = /(?:import|export)\s+(?!type\b)[^'"]*?from\s+'\.\/dynamic-kanban'/

describe('DynamicKanban stays out of the package index', () => {
    it.each(['index.ts', 'dynamic-view.tsx', 'kanban-helpers.ts', 'lazy-heavy.tsx'])('%s has no static import of the board', (file) => {
        expect(read(file)).not.toMatch(staticImport)
    })

    it('exports the board as a lazy wrapper', async () => {
        const { DynamicKanban } = await import('../index')
        expect((DynamicKanban as { displayName?: string }).displayName).toBe('Lazy(DynamicKanban)')
    }, 30000)
})
