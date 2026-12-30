/**
 * Layers that cover content must be opaque (`--surface-cover`,
 * `data-surface="cover"`), so the text underneath never mixes with their own.
 *
 *  (a) --surface-cover paints the same over the page and over solid ink;
 *  (b) glass.css keeps the net rule and the phone block, in the right order;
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
const net = rules.find((r) => r.at === '' && r.selectors.includes(`${GLASS} [data-surface='cover']`))
const phone = rules.find((r) => r.at === PHONE && r.decls['background'] === 'var(--surface-cover)')

const DENSE_SLOTS = ['dialog-content', 'alert-dialog-content', 'sheet-content']
const PHONE_SLOTS = [
  ...DENSE_SLOTS,
  'responsive-dialog',
  'popover-content',
  'select-content',
  'dropdown-menu-content',
  'dropdown-menu-sub-content',
  'context-menu-content',
]

describe('glass.css overlay rules', () => {
  it('the net rule is opaque and leaves the three dialog slots out', () => {
    expect(net).toBeDefined()
    expect(net!.decls).toEqual(COVER)
    const background = net!.selectors.find((s) => s.startsWith(`${GLASS} .bg-background`))!
    expect(background).toContain(':where(.fixed, .sticky, .absolute)')
    const excluded = /:where\(:not\((.*)\)\)$/.exec(background)?.[1] ?? ''
    for (const name of DENSE_SLOTS) expect(excluded).toContain(`[data-slot='${name}']`)
    expect(net!.selectors).toContain(`${GLASS} .bg-card:where(.fixed, .sticky, .absolute)`)
    expect(net!.selectors).toContain(`${GLASS} .bg-popover:where(.absolute)`)
  })

  it('goes after the blur rule and before the dialog group, which keeps the desktop glass', () => {
    const blur = rules.find((r) => r.selectors.includes(`${GLASS} .bg-background`))!
    const dense = rules.find((r) => r.at === '' && r.selectors.includes(slot('dialog-content')) && r.decls['background'])!
    expect(dense.selectors).toEqual([...DENSE_SLOTS.map(slot), `${slot('responsive-dialog')}[data-variant='dialog']`])
    // Shorthand: a background-color would stay hidden under the net rule's gradient.
    expect(dense.decls['background']).toBe('var(--popover)')
    expect(dense.decls['backdrop-filter']).toContain('blur')
    expect(blur.order).toBeLessThan(net!.order)
    expect(net!.order).toBeLessThan(dense.order)
  })

  it('on phones every floating layer is opaque, after every rule that paints it', () => {
    expect(phone).toBeDefined()
    expect(phone!.decls).toEqual(COVER)
    for (const name of PHONE_SLOTS) expect(phone!.selectors).toContain(slot(name))
    // Same specificity as the rules they replace.
    expect(phone!.selectors).toContain(`${GLASS} [data-mobile='true'][data-slot='sidebar']`)
    expect(phone!.selectors).toContain(`${slot('responsive-dialog')}[data-variant='dialog']`)
    const later = rules.filter(
      (r) => r.order > phone!.order && r.selectors.some((s) => phone!.selectors.includes(s)) && (r.decls['background'] || r.decls['background-color']),
    )
    expect(later).toEqual([])
  })

  it('full-screen phone dialogs lose the rim and the radius, by attribute', () => {
    const full = rules.find((r) => r.at === PHONE && r.selectors.includes(`${GLASS} [data-mobile-fullscreen]`))!
    expect(full.decls).toEqual({ 'border-radius': '0', border: '0' })
    const rounded = rules.filter((r) => r.selectors.includes(slot('dialog-content')) && r.decls['border-radius'])
    for (const r of rounded) expect(r.order).toBeLessThan(full.order)
  })

  it('--surface-cover is never used as background-color', () => {
    for (const r of rules) expect(r.decls['background-color'] ?? '').not.toContain('--surface-cover')
  })

  it('the card of an unstyled custom toast is opaque', () => {
    const selector = `${GLASS} [data-sonner-toast] .bg-card`
    const toast = rules.filter((r) => r.selectors.includes(selector))
    expect(toast.map((r) => ({ at: r.at, decls: r.decls }))).toEqual([{ at: '', decls: COVER }])
    // More specific than `.bg-card` alone, and after the blur rule anyway.
    expect(toast[0]!.order).toBeGreaterThan(rules.find((r) => r.selectors.includes(`${GLASS} .bg-card`))!.order)
  })

  it('sticky table cells are opaque', () => {
    expect(rules.find((r) => r.selectors.includes(`${slot('table-cell')}.sticky`))!.decls).toEqual(COVER)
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

/** Opaque through the net rule: `.bg-background` + position (SheetContent and DialogContent carry both). */
const inNet = (e: UiElement) =>
  /^(Sheet|Dialog)Content$/.test(e.tag) || (/(?<![\w:-])bg-background(?![\w/-])/.test(e.text) && /(?<![\w:-])fixed(?![\w:-])/.test(e.text))

describe('overlay slots of packages/ui', () => {
  const overlays = elements.filter((e) => e.slot && isOverlay(e))

  it('the scan sees the known primitives', () => {
    const found = overlays.map((e) => e.slot)
    for (const name of [...PHONE_SLOTS, 'tooltip-content']) expect(found).toContain(name)
  })

  it('each one is covered on phones, by the net rule or allowlisted', () => {
    const phoneSlots = new Set(phone!.selectors.map((s) => /\[data-slot='([\w-]+)'\]/.exec(s)![1]))
    const missing = overlays.filter((e) => !phoneSlots.has(e.slot!) && !(e.slot! in ALLOWED) && !inNet(e))
    expect(missing.map((e) => `${e.file}: ${e.slot}`)).toEqual([])
  })

  it('translucent page colors on fixed or sticky layers declare data-surface', () => {
    const bad = elements.filter(
      (e) =>
        /(?<![\w:-])(fixed|sticky)(?![\w:-])/.test(e.text) &&
        /(?<![\w:-])bg-(background|card|popover)\/\d/.test(e.text) &&
        !/data-surface=["']cover["']/.test(e.text),
    )
    expect(bad.map((e) => `${e.file}: <${e.tag}>`)).toEqual([])
  })
})
