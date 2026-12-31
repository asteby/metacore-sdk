// Types and pure helpers of the permissions view, apart from the component so the
// package index can load the component on first use (./lazy-heavy).
import type { ActionFieldDef } from './types'

// ---------------------------------------------------------------------------
// Types (mirror of `GET /api/permissions/modules` + the host sidebar nav)
// ---------------------------------------------------------------------------

export interface PermissionActionDef {
    /** Canonical action key (`index`, `create`, …, a custom `pagar`, or `access`). */
    key: string
    /** Localized label ("Listar", "Pagar", "Acceder"). */
    label: string
    /**
     * Optional secondary line under the label (e.g. action name when the label
     * is the module — used by screen → API shortcut checkboxes).
     */
    description?: string
    /** Lucide icon name from the manifest action (optional). */
    icon?: string
    /**
     * `crud` for the derived CRUD set, `custom` for manifest actions,
     * `screen` for the single `access` action of a non-model screen.
     * `dependency` for a shortcut to another module's capability (see
     * {@link capability}).
     */
    kind?: 'crud' | 'custom' | 'screen' | 'dependency' | string
    /**
     * Full capability string override. When set, the grant uses this exact key
     * instead of `${moduleKey}.${key}` — hosts use it so a screen (Terminal)
     * can show checkboxes for other modules' caps (`product.index`, …) as
     * shortcuts without inventing `screen….product.index`.
     */
    capability?: string
    /**
     * Optional section title for the action grid (e.g. "Catálogo", "Ventas").
     * When any action on a module sets `group`, the right-hand panel renders
     * collapsible sections instead of one flat checkbox grid.
     */
    group?: string
}

export interface PermissionModuleDef {
    /**
     * Module key.
     * - model:  lowercase model table (`pos_orders`).
     * - screen: `screen.<navKey>` (the host prefixes it).
     */
    key: string
    /** Localized module label ("Pedidos POS", "Terminal"). */
    label: string
    /** Module icon (lucide name) — mirrors the sidebar entry. */
    icon?: string
    /** Whether this entry is a data model or a non-model screen. */
    kind?: 'model' | 'screen'
    /** Owning addon key (`pos`) — legacy shape only, used for grouping. */
    addon_key?: string
    /** Localized addon label ("Punto de venta") — legacy shape only. */
    addon_label?: string
    actions: PermissionActionDef[]
}

/**
 * A sidebar-style group: a grey (non-collapsible) header + its modules.
 * `title === ''` → no header (e.g. core/infra modules).
 */
export interface ModuleGroup {
    title: string
    modules: PermissionModuleDef[]
}

export interface GeneralPermissionDef {
    /** Full capability key (`general.work_after_hours`). */
    key: string
    label: string
    description?: string
}

/**
 * What `loadModules()` may return.
 *
 * New (preferred) shape — pre-grouped flat list, mirrors the host sidebar:
 *   { groups: ModuleGroup[], general }
 *
 * Legacy shape (still accepted, wrapped into a single untitled group) —
 *   { modules: PermissionModuleDef[], general }
 */
export interface GroupedPermissionsCatalog {
    groups: ModuleGroup[]
    general: GeneralPermissionDef[]
}

export interface FlatPermissionsCatalog {
    modules: PermissionModuleDef[]
    general: GeneralPermissionDef[]
}

export type PermissionsCatalog = GroupedPermissionsCatalog | FlatPermissionsCatalog

export interface RoleDef {
    id: string
    /** Stable role key ("cashier"). */
    name: string
    /** Human label ("Cajero"). Falls back to `name` when omitted. */
    label?: string
    /** Accent color (hex) for the role chip. */
    color?: string
    /** Lucide PascalCase name (or image path) for the role chip. */
    icon?: string
}

export interface RoleInput {
    name: string
    label?: string
    color?: string
    icon?: string
}

export interface PermissionsManagerProps {
    /** Loads the module×action universe + general flags (grouped or flat). */
    loadModules: () => Promise<PermissionsCatalog>
    /** Loads every assignable role. */
    loadRoles: () => Promise<RoleDef[]>
    /** Loads the capabilities currently granted to a role. */
    loadRolePermissions: (roleId: string) => Promise<string[]>
    /** Persists the FULL granted capability set of a role. */
    syncRolePermissions: (roleId: string, capabilities: string[]) => Promise<void>
    /** Optional role CRUD — omitting one hides its control. */
    createRole?: (input: RoleInput) => Promise<RoleDef | void>
    updateRole?: (roleId: string, input: RoleInput) => Promise<RoleDef | void>
    deleteRole?: (roleId: string) => Promise<void>
    /** Page heading. Defaults to "Permisos y Roles". */
    title?: string
    className?: string
}

// ---------------------------------------------------------------------------
// Pure helpers (exported for hosts/tests)
// ---------------------------------------------------------------------------

/** Capability for a catalog module action: `lowercase(moduleKey).actionKey`,
 * or {@link PermissionActionDef.capability} when the action is a cross-module
 * shortcut. */
export function moduleActionCapability(
    moduleKey: string,
    actionKey: string,
    capability?: string,
): string {
    if (capability) return capability
    return `${moduleKey.toLowerCase()}.${actionKey}`
}

/** All capabilities of one module. */
export function moduleCapabilities(module: PermissionModuleDef): string[] {
    return module.actions.map((a) =>
        moduleActionCapability(module.key, a.key, a.capability),
    )
}

export interface ActionGroupSection {
    /** Empty string = ungrouped actions rendered above the collapsibles. */
    title: string
    actions: PermissionActionDef[]
}

/**
 * Split a module's actions into an optional ungrouped prefix + named sections
 * (first-seen order of `action.group`). Modules without any `group` yield a
 * single untitled section (flat grid, backward compatible).
 */
export function groupModuleActions(actions: PermissionActionDef[]): ActionGroupSection[] {
    const ungrouped: PermissionActionDef[] = []
    const byTitle = new Map<string, PermissionActionDef[]>()
    const order: string[] = []
    for (const action of actions) {
        const title = (action.group ?? '').trim()
        if (!title) {
            ungrouped.push(action)
            continue
        }
        let list = byTitle.get(title)
        if (!list) {
            list = []
            byTitle.set(title, list)
            order.push(title)
        }
        list.push(action)
    }
    const out: ActionGroupSection[] = []
    if (ungrouped.length > 0) out.push({ title: '', actions: ungrouped })
    for (const title of order) {
        out.push({ title, actions: byTitle.get(title)! })
    }
    return out
}

/** How many of the module's capabilities are in the granted set. */
export function grantedCountForModule(
    granted: ReadonlySet<string>,
    module: PermissionModuleDef,
): number {
    return moduleCapabilities(module).filter((c) => granted.has(c)).length
}

export function capabilitySetsEqual(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
    if (a.size !== b.size) return false
    for (const v of a) if (!b.has(v)) return false
    return true
}

/** Default lucide icon when the manifest action doesn't declare one. */
export function defaultActionIcon(actionKey: string, kind?: string): string {
    switch (actionKey) {
        case 'index':
            return 'List'
        case 'create':
            return 'Plus'
        case 'update':
            return 'Pencil'
        case 'delete':
            return 'Trash2'
        case 'export':
            return 'Download'
        case 'import':
            return 'Upload'
        case 'access':
            return 'Eye'
        default:
            if (kind === 'crud') return 'List'
            if (kind === 'screen') return 'Eye'
            if (kind === 'dependency') return 'Link2'
            return 'Zap'
    }
}

/** Group label fallback when a legacy module has no addon ("Sistema" = core). */
const SYSTEM_GROUP = 'Sistema'

function legacyGroupLabel(mod: PermissionModuleDef): string {
    return mod.addon_label || mod.addon_key || SYSTEM_GROUP
}

/** Accent-insensitive, lowercase fold for search. */
function fold(s: string): string {
    return s
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
}

export function slugify(label: string): string {
    return fold(label)
        .trim()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
}

/** Suggest a Lucide icon from the role label (create-dialog default). */
export function suggestRoleIcon(label: string): string {
    const s = fold(label)
    const rules: Array<[RegExp, string]> = [
        [/cajer|cash|teller|bank/, 'Banknote'],
        [/vend|seller|sales|shop|mostrador/, 'ShoppingBag'],
        [/mecanic|technic|wrench|taller/, 'Wrench'],
        [/jefe|lead|manager|gerente|supervisor/, 'HardHat'],
        [/almacen|ware|stock|invent/, 'Warehouse'],
        [/compr|purch|buyer/, 'Truck'],
        [/contad|account|ledger/, 'Calculator'],
        [/nomina|payroll|sueldo/, 'Wallet'],
        [/rh|hr|human|emplead|people/, 'Users'],
        [/fleet|flota|vehic/, 'Car'],
        [/admin|dueño|owner/, 'ShieldCheck'],
        [/view|observa|lectura|read/, 'Eye'],
    ]
    for (const [re, icon] of rules) {
        if (re.test(s)) return icon
    }
    return 'Shield'
}

/** Label of the synthetic module that hosts the general (non-model) flags. */
export const GENERAL_MODULE_LABEL = 'Permisos generales'

/**
 * The general flags (`general.work_after_hours`, …) as a synthetic module, so
 * they are picked from the module combobox and edited in the same two-column
 * action grid as any module's actions (#1021). Each flag keeps its full
 * capability key through `PermissionActionDef.capability`.
 */
export function generalPermissionsModule(general: GeneralPermissionDef[]): PermissionModuleDef {
    return {
        key: 'general',
        label: GENERAL_MODULE_LABEL,
        icon: 'SlidersHorizontal',
        kind: 'model',
        actions: general.map((g) => ({
            key: g.key.replace(/^general\./, ''),
            label: g.label,
            description: g.description,
            capability: g.key,
            kind: 'custom',
        })),
    }
}

/**
 * Normalize whatever `loadModules` returned into the canonical grouped shape.
 *
 * - New shape (`{ groups }`): passed through (modules default to kind:'model').
 * - Legacy flat shape (`{ modules }`): grouped by `addon_label`/`addon_key`
 *   (falling back to "Sistema") so old hosts keep their familiar buckets,
 *   every module defaulting to kind:'model'. The grey headers still render,
 *   just derived from the addon instead of the sidebar group.
 */
export function normalizeCatalogGroups(catalog: PermissionsCatalog): ModuleGroup[] {
    const withKind = (m: PermissionModuleDef): PermissionModuleDef => ({
        ...m,
        kind: m.kind ?? 'model',
    })

    if ('groups' in catalog && Array.isArray(catalog.groups)) {
        return catalog.groups.map((g) => ({
            title: g.title ?? '',
            modules: g.modules.map(withKind),
        }))
    }

    const modules = ('modules' in catalog && catalog.modules) || []
    const order: string[] = []
    const byGroup = new Map<string, PermissionModuleDef[]>()
    for (const raw of modules) {
        const mod = withKind(raw)
        const g = legacyGroupLabel(mod)
        if (!byGroup.has(g)) {
            byGroup.set(g, [])
            order.push(g)
        }
        byGroup.get(g)!.push(mod)
    }
    return order.map((title) => ({ title, modules: byGroup.get(title)! }))
}

/** Flat list of every module across groups, in render order. */
/** Identity of one picker entry: its group index and its index in the group. */
export function moduleEntryId(groupIndex: number, moduleIndex: number): string {
    return `${groupIndex}:${moduleIndex}`
}

/** The first entry of the catalog, or null when it has no modules. */
export function firstModuleEntryId(groups: ModuleGroup[]): string | null {
    const gi = groups.findIndex((g) => g.modules.length > 0)
    return gi < 0 ? null : moduleEntryId(gi, 0)
}

/** Resolve an entry id back to its module and group. */
export function moduleAtEntry(
    groups: ModuleGroup[] | null | undefined,
    id: string | null,
): { module: PermissionModuleDef; group: ModuleGroup } | null {
    if (!groups || !id) return null
    const [gi, mi] = id.split(':').map(Number)
    const group = groups[gi!]
    const module = group?.modules[mi!]
    return group && module ? { module, group } : null
}

export function flattenGroups(groups: ModuleGroup[]): PermissionModuleDef[] {
    return groups.flatMap((g) => g.modules)
}

/** Filter the grouped flat list by a folded query against module + group titles. */
export function filterModuleGroups(groups: ModuleGroup[], query: string): ModuleGroup[] {
    const q = fold(query).trim()
    if (!q) return groups
    const out: ModuleGroup[] = []
    for (const g of groups) {
        const groupMatches = g.title.length > 0 && fold(g.title).includes(q)
        const mods = groupMatches
            ? g.modules
            : g.modules.filter((m) => fold(m.label).includes(q) || fold(m.key).includes(q))
        if (mods.length) out.push({ title: g.title, modules: mods })
    }
    return out
}
