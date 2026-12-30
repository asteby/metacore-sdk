/**
 * Glass stays glass: header, toasts, cards, menus and dialogs are translucent
 * with blur on every screen size. Only `data-surface="cover"` is opaque.
 *
 *  (a) --surface-cover paints the same over the page and over solid ink;
 *  (b) nothing but the opt-in uses it, and every floating slot keeps its blur;
 *  (c) every overlay slot of @asteby/metacore-ui is known to glass.css.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  NO_BACKDROP_FILTER,
  REDUCED_TRANSPARENCY,
  blockVars,
  pageColors,
  paintBackground,
  parseRules,
  readStyle,
  resolver,
  themeVars,
} from '../test/css.js'
import { contrastRatio, flatten, parseColor } from './contrast.js'

const GLASS = "[data-ui-theme='glass']"
const PHONE = '@media (max-width: 767px)'
const slot = (name: string) => `${GLASS} [data-slot='${name}']`

describe.each([
  ['default', []],
  ['no backdrop-filter', [NO_BACKDROP_FILTER]],
  ['reduced transparency', [REDUCED_TRANSPARENCY]],
] as const)('--surface-cover hides what is under it — %s', (_, ats) => {
  const vars = themeVars(...ats)
  it.each([
    ['light', vars.light, false],
    ['dark', vars.dark, false],
    ['glass light', vars.glassLight, true],
    ['glass dark', vars.glassDark, true],
  ] as const)('%s', (_name, v, glass) => {
    const ink = flatten(resolver(v)('--foreground'))
    const overInk = paintBackground(v, '--surface-cover', ink)
    for (const page of pageColors(v, glass)) {
      const ratio = contrastRatio(paintBackground(v, '--surface-cover', page), overInk)
      expect(ratio).toBeLessThanOrEqual(1.05)
    }
  })

  it('the glass backdrop is opaque', () => {
    for (const v of [vars.glassLight, vars.glassDark]) expect(parseColor(resolver(v)('--glass-backdrop'))!.a).toBe(1)
  })
})

it('the fallback at-rules exist (otherwise the cases above measure nothing)', () => {
  for (const at of [NO_BACKDROP_FILTER, REDUCED_TRANSPARENCY]) {
    expect(blockVars(readStyle('glass.css'), GLASS, at)['--background']).toBeDefined()
    expect(blockVars(readStyle('glass.css'), `.dark${GLASS}`, at)['--background']).toBeDefined()
  }
})

const rules = parseRules(readStyle('glass.css'))
const COVER = { background: 'var(--surface-cover)', '-webkit-backdrop-filter': 'none', 'backdrop-filter': 'none' }

const GLASS_SLOTS = [
  'dialog-content',
  'alert-dialog-content',
  'sheet-content',
  'responsive-dialog',
  'popover-content',
  'select-content',
  'dropdown-menu-content',
  'dropdown-menu-sub-content',
  'context-menu-content',
]

describe('glass.css overlay rules', () => {
  const INSET = `${GLASS} [data-slot='sidebar-inset']`

  it('only the opt-in layer is opaque', () => {
    const opaque = rules.filter(
      (r) => r.at !== NO_BACKDROP_FILTER && r.at !== REDUCED_TRANSPARENCY && r.selectors[0] !== INSET &&
        (Object.entries(r.decls).some(([k, v]) => k !== '--surface-cover' && v.includes('--surface-cover')) || r.decls['backdrop-filter'] === 'none'),
    )
    expect(opaque.map((r) => ({ at: r.at, selectors: r.selectors, decls: r.decls }))).toEqual([
      { at: '', selectors: [`${GLASS} [data-surface='cover']:not([data-glass])`], decls: COVER },
    ])
  })

  it.each(['.bg-background', '.bg-card'])('%s (header, toasts, panels) is blurred', (cls) => {
    const rule = rules.find((r) => r.at === '' && r.selectors.includes(`${GLASS} ${cls}`) && r.decls['backdrop-filter'])
    expect(rule?.decls['backdrop-filter']).toContain('blur')
  })

  it.each(GLASS_SLOTS)('%s is translucent and blurred on every screen size', (name) => {
    const painted = rules.filter((r) => r.at === '' && r.selectors.includes(slot(name)))
    expect(painted.some((r) => r.decls['background-color'] === 'var(--popover)')).toBe(true)
    expect(painted.some((r) => r.decls['backdrop-filter']?.includes('blur'))).toBe(true)
    expect(rules.filter((r) => r.at === PHONE && r.selectors.includes(slot(name)))).toEqual([])
  })

  // A frosted parent leaves the sharp text visible under a frosted child.
  it('the main panel, which holds the sticky header, has no blur of its own, and stays translucent', () => {
    const off = rules.filter((r) => r.selectors[0] === INSET && r.decls['backdrop-filter'] === 'none')
    expect(off.map((r) => ({ selectors: r.selectors, decls: r.decls }))).toEqual([
      { selectors: [INSET], decls: { '-webkit-backdrop-filter': 'none', 'backdrop-filter': 'none' } },
    ])
    const shell = rules.find((r) => r.selectors.includes(`${GLASS} [data-slot='sidebar-wrapper']::before`))!
    expect(shell.decls).toMatchObject({ position: 'fixed', 'z-index': '-1', 'backdrop-filter': 'saturate(1.8)' })
  })

  it('the page tints keep their transparency', () => {
    const vars = themeVars()
    for (const v of [vars.glassLight, vars.glassDark]) {
      for (const name of ['--background', '--card', '--popover']) expect(parseColor(resolver(v)(name))!.a).toBeLessThan(0.8)
    }
  })

  it('sticky table cells are frosted over a dense fill (their card is frosted too)', () => {
    const vars = themeVars()
    for (const v of [vars.glassLight, vars.glassDark]) expect(parseColor(resolver(v)('--glass-thead'))!.a).toBeGreaterThan(0.9)
    const cell = rules.find((r) => r.selectors.includes(`${slot('table-cell')}.sticky`))!
    expect(cell.decls['backdrop-filter']).toContain('blur')
  })

  it('full-screen phone dialogs lose the rim and the radius, by attribute', () => {
    const full = rules.find((r) => r.at === PHONE && r.selectors.includes(`${GLASS} [data-mobile-fullscreen]`))!
    expect(full.decls).toEqual({ 'border-radius': '0', border: '0' })
    const rounded = rules.filter((r) => r.selectors.includes(slot('dialog-content')) && r.decls['border-radius'])
    for (const r of rounded) expect(r.order).toBeLessThan(full.order)
  })

  it('never sets the brand accent', () => {
    for (const r of rules) for (const k of ['--primary', '--ring', '--sidebar-primary']) expect(r.decls).not.toHaveProperty(k)
  })
})

// ─── (c) Overlay slots of @asteby/metacore-ui ───

const uiSrc = resolve(dirname(fileURLToPath(import.meta.url)), '../../ui/src')

/** Overlay-looking slots that need no glass rule, and why. */
const ALLOWED: Record<string, string> = {
  'tooltip-content': 'solid bg-primary',
  'dialog-overlay': 'dimming veil, translucent by design',
  'alert-dialog-overlay': 'dimming veil, translucent by design',
  'sheet-overlay': 'dimming veil, translucent by design',
  'tabs-content': 'in the page flow',
  'collapsible-content': 'in the page flow',
  'sidebar-container': 'transparent layout box; sidebar-inner is the panel',
}

interface UiElement {
  file: string
  tag: string
  text: string
  slot?: string
}

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? sources(join(dir, e.name)) : /(?<!\.test)\.tsx$/.test(e.name) ? [join(dir, e.name)] : [],
  )
}

/** Opening tags with their attributes (up to the next tag: enough for class names and data-*). */
const elements: UiElement[] = sources(uiSrc).flatMap((path) => {
  const text = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '')
  return [...text.matchAll(/<([A-Za-z][\w.]*)(?=[\s>])([\s\S]*?)(?=<\/?[A-Za-z]|$)/g)].map((m) => ({
    file: relative(uiSrc, path),
    tag: m[1]!,
    text: m[2]!,
    slot: /data-slot=\{?["']([\w-]+)["']/.exec(m[2]!)?.[1],
  }))
})

const isOverlay = (e: UiElement) =>
  /(Primitive\.(Sub)?Content|(Dialog|Sheet|Popover|Menu|Drawer)Content|Overlay)$/.test(e.tag) || /(?<![\w:-])fixed(?![\w:-])/.test(e.text)

/** Frosted through the `.bg-background` rule (SheetContent and DialogContent carry both). */
const inNet = (e: UiElement) =>
  /^(Sheet|Dialog)Content$/.test(e.tag) || (/(?<![\w:-])bg-background(?![\w/-])/.test(e.text) && /(?<![\w:-])fixed(?![\w:-])/.test(e.text))

describe('overlay slots of packages/ui', () => {
  const overlays = elements.filter((e) => e.slot && isOverlay(e))

  it('the scan sees the known primitives', () => {
    const found = overlays.map((e) => e.slot)
    for (const name of [...GLASS_SLOTS, 'tooltip-content']) expect(found).toContain(name)
  })

  it('each one has its glass rule, is a `.bg-background` layer or is allowlisted', () => {
    const known = new Set(GLASS_SLOTS)
    const missing = overlays.filter((e) => !known.has(e.slot!) && !(e.slot! in ALLOWED) && !inNet(e))
    expect(missing.map((e) => `${e.file}: ${e.slot}`)).toEqual([])
  })
})
