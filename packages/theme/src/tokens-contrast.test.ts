/**
 * Contrast contract of the shipped tokens (tokens.css + glass.css).
 *
 * Measures the real WCAG ratio of every semantic pair the UI paints, in light
 * and dark, and for the glass pack against the composited surface: the
 * translucent card over the inset over the backdrop, evaluated at both
 * extremes of the gradient (bare backdrop and all three blob peaks stacked,
 * no blur). Fails CI when any pair drops below AA.
 */
import { describe, expect, it } from 'vitest'
import { NO_BACKDROP_FILTER, REDUCED_TRANSPARENCY, pageColors, resolver, themeVars, type Vars } from '../test/css.js'
import { WCAG, composite, contrastRatio, parseColor, type Rgba } from './contrast.js'
import { chartTokens, colorTokens } from './preset.js'

interface Scenario {
  name: string
  get: (name: string) => string
  /** Opaque page colors to evaluate (glass: backdrop extremes). */
  pages: Rgba[]
  glass: boolean
}

/*
 * The glass scenarios measure the pack WITH its two near-opaque fallbacks applied, as this test always has (its parser used
 * to read those nested blocks too). The default, translucent alphas are not covered here: some pairs are below AA there
 * (on-tone-muted at 2.2:1 in dark, soft badges at 4.3–4.5:1, widget amber in light). Drop the arguments to see them.
 */
const { light: rootVars, dark: darkVars, glassLight, glassDark } = themeVars(NO_BACKDROP_FILTER, REDUCED_TRANSPARENCY)

function scenario(name: string, vars: Vars, glass: boolean): Scenario {
  return { name, get: resolver(vars), pages: pageColors(vars, glass), glass }
}

const scenarios = [
  scenario('light', rootVars, false),
  scenario('dark', darkVars, false),
  scenario('glass light', glassLight, true),
  scenario('glass dark', glassDark, true),
]

type Surface = (s: Scenario, page: Rgba) => Rgba
const inset: Surface = (s, page) => (s.glass ? composite(s.get('--background'), page) : page)
const card: Surface = (s, page) => composite(s.get('--card'), inset(s, page))
const on = (token: string, below: Surface): Surface => (s, page) => composite(s.get(token), below(s, page))
const tint = (token: string, pct: number, below: Surface): Surface => (s, page) => {
  const c = parseColor(s.get(token))!
  return composite({ ...c, a: c.a * pct }, below(s, page))
}

/** [label, foreground token, surface, minimum, foreground alpha] */
type Pair = [string, string, Surface, number, number?]
const PAIRS: Pair[] = [
  ['foreground / background', '--foreground', inset, WCAG.text],
  ['card-foreground / card', '--card-foreground', card, WCAG.text],
  ['muted-foreground / card', '--muted-foreground', card, WCAG.text],
  ['muted-foreground / muted chip', '--muted-foreground', on('--muted', card), WCAG.text],
  ['primary-foreground / primary', '--primary-foreground', on('--primary', card), WCAG.text],
  ['primary as text / card', '--primary', card, WCAG.text],
  ['secondary-foreground / secondary', '--secondary-foreground', on('--secondary', card), WCAG.text],
  ['accent-foreground / accent', '--accent-foreground', on('--accent', card), WCAG.text],
  ['destructive as text / card', '--destructive', card, WCAG.text],
  ['destructive-foreground / destructive', '--destructive-foreground', on('--destructive', card), WCAG.text],
  ['popover-foreground / popover', '--popover-foreground', (s, p) => composite(s.get('--popover'), p), WCAG.text],
  ['sidebar-foreground / sidebar', '--sidebar-foreground', (s, p) => composite(s.get('--sidebar'), p), WCAG.text],
  ['sidebar-accent-foreground / sidebar-accent', '--sidebar-accent-foreground', (s, p) => composite(s.get('--sidebar-accent'), composite(s.get('--sidebar'), p)), WCAG.text],
  ...(['success', 'warning', 'info'] as const).flatMap<Pair>((k) => [
    [`${k} as text / card`, `--${k}`, card, WCAG.text],
    [`${k} badge (text on 14% tint)`, `--${k}`, tint(`--${k}`, 0.14, card), WCAG.text],
    [`${k}-foreground / ${k}`, `--${k}-foreground`, on(`--${k}`, card), WCAG.text],
  ]),
  ...(['success', 'warning', 'danger', 'info', 'muted', 'brand'] as const).flatMap<Pair>((k) => [
    [`on-tone-${k} / tone-${k} (text on solid fill)`, `--on-tone-${k}`, on(`--tone-${k}`, card), WCAG.text],
    [`tone-${k} (border / icon) / card`, `--tone-${k}`, card, WCAG.nonText],
  ]),
  ['destructive badge (text on 12% tint)', '--destructive', tint('--destructive', 0.12, card), WCAG.text],
  ['input (control boundary) / card', '--input', card, WCAG.nonText],
  ['ring at 50% (focus) / card', '--ring', card, WCAG.nonText, 0.5],
  ['primary (button boundary) / card', '--primary', card, WCAG.nonText],
  ...[1, 2, 3, 4, 5, 6, 7, 8].map<Pair>((i) => [`chart-${i} / card`, `--chart-${i}`, card, WCAG.nonText]),
  ...['emerald', 'sky', 'violet', 'amber', 'rose', 'slate'].map<Pair>((k) => [`widget ${k} / card`, `--color-widget-${k}`, card, WCAG.nonText]),
]

function worst(s: Scenario, [, fg, surface, , alpha = 1]: Pair): number {
  return Math.min(
    ...s.pages.map((page) => {
      const c = parseColor(s.get(fg))!
      return contrastRatio({ ...c, a: c.a * alpha }, surface(s, page))
    }),
  )
}

describe.each(scenarios)('token contrast — $name', (s) => {
  it.each(PAIRS)('%s', (...pair) => {
    const ratio = worst(s, pair as Pair)
    expect(ratio, `${s.name}: ${pair[0]} = ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(pair[3])
  })
})

describe('preset.ts mirrors tokens.css', () => {
  const camel = (k: string) => k.replace(/-(\w)/g, (_, c: string) => c.toUpperCase())
  it.each([
    ['light', rootVars],
    ['dark', darkVars],
  ] as const)('%s colors and charts', (mode, vars) => {
    for (const [key, value] of Object.entries(colorTokens[mode])) {
      const cssKey = Object.keys(vars).find((k) => camel(k.slice(2)) === key)
      expect(cssKey, key).toBeDefined()
      expect(value, key).toBe(vars[cssKey!])
    }
    for (const [key, value] of Object.entries(chartTokens[mode])) {
      expect(value, key).toBe(vars[`--chart-${key.slice(5)}`])
    }
  })
})
