// Componentes pesados que el índice principal expone como envoltorios perezosos (mismo nombre y
// props). En un host federado el índice viaja entero en el chunk compartido del shell; estos
// módulos solo se usan al abrir un diálogo o una pantalla concreta, así que bajan entonces.
// Medido en el índice (minificado): InspectionChecklist ~10 KB, ImportDialog ~7, ExportDialog ~6.
// DynamicKanban (~100 KB): solo en vistas de tablero; mientras baja se ve un esqueleto de columnas.
// PermissionsManager y SidebarLayoutManager: solo en Configuración; mientras bajan se ve un bloque gris.
// DocumentEditor/DocumentLinesGrid NO: DocumentFormDialog debe pintar el editor en el primer frame.
import { lazy, Suspense, type ComponentProps, type ComponentType, type ReactNode } from 'react'
import { Skeleton } from '@asteby/metacore-ui/primitives'
import type * as InspectionChecklistModule from './business/inspection-checklist'
import type * as ImportModule from './dialogs/import'
import type * as ExportModule from './dialogs/export'
import type * as KanbanModule from './dynamic-kanban'
import type * as PermissionsModule from './permissions-manager'
import type * as SidebarLayoutModule from './sidebar-layout-manager'

function lazyNamed<M, K extends keyof M>(load: () => Promise<M>, name: K, label: string, fallback: ReactNode = null): M[K] {
    const Impl = lazy(() => load().then((m) => ({ default: m[name] as unknown as ComponentType<any> })))
    function LazyComponent(props: ComponentProps<M[K] & ComponentType<any>>) {
        return (
            <Suspense fallback={fallback}>
                <Impl {...props} />
            </Suspense>
        )
    }
    LazyComponent.displayName = `Lazy(${label})`
    return LazyComponent as unknown as M[K]
}

export const InspectionChecklist = lazyNamed<typeof InspectionChecklistModule, 'InspectionChecklist'>(
    () => import('./business/inspection-checklist'),
    'InspectionChecklist',
    'InspectionChecklist',
)
export const ImportDialog = lazyNamed<typeof ImportModule, 'ImportDialog'>(() => import('./dialogs/import'), 'ImportDialog', 'ImportDialog')
export const ExportDialog = lazyNamed<typeof ExportModule, 'ExportDialog'>(() => import('./dialogs/export'), 'ExportDialog', 'ExportDialog')
export const DynamicKanban = lazyNamed<typeof KanbanModule, 'DynamicKanban'>(
    () => import('./dynamic-kanban'),
    'DynamicKanban',
    'DynamicKanban',
    <div className="flex gap-3 overflow-hidden" data-testid="kanban-loading" aria-busy="true">
        {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-64 w-72 shrink-0 rounded-lg" />
        ))}
    </div>,
)
const screenSkeleton = <Skeleton className="h-96 w-full rounded-lg" aria-busy="true" data-testid="screen-loading" />
export const PermissionsManager = lazyNamed<typeof PermissionsModule, 'PermissionsManager'>(
    () => import('./permissions-manager'),
    'PermissionsManager',
    'PermissionsManager',
    screenSkeleton,
)
export const SidebarLayoutManager = lazyNamed<typeof SidebarLayoutModule, 'SidebarLayoutManager'>(
    () => import('./sidebar-layout-manager'),
    'SidebarLayoutManager',
    'SidebarLayoutManager',
    screenSkeleton,
)
