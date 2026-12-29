/** CSS reading helpers shared by the token tests (tokens-contrast, overlay-opacity). */
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { composite, flatten, parseColor, type Rgba } from '../src/contrast.js'

const stylesDir = resolve(dirname(fileURLToPath(import.meta.url)), '../styles')
export const readStyle = (f: string) => readFileSync(resolve(stylesDir, f), 'utf8')

export type Vars = Record<string, string>

export interface CssRule {
  /** Enclosing at-rule prelude ('' at top level). */
  at: string
  selectors: string[]
  /** Last value of each property, custom ones included. */
  decls: Vars
  /** Position in the source order. */
  order: number
}

/** Split on top-level commas: `a, b(c, d)` → [`a`, `b(c, d)`]. */
export function splitTop(value: string): string[] {
  const out: string[] = []
  let depth = 0
  let cur = ''
  for (const ch of value) {
    if (ch === '(') depth++
    else if (ch === ')') depth--
    if (ch === ',' && depth === 0) {
      out.push(cur.trim())
      cur = ''
    } else cur += ch
  }
  out.push(cur.trim())
  return out
}

/** Flat list of the style rules of `css`, in source order. */
export function parseRules(css: string): CssRule[] {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const rules: CssRule[] = []
  const walk = (text: string, at: string) => {
    let i = 0
    for (;;) {
      const open = text.indexOf('{', i)
      if (open < 0) return
      // Statement at-rules (`@import …;`) before the prelude are not part of it.
      const prelude = text.slice(i, open).split(';').pop()!.trim().replace(/\s+/g, ' ')
      let depth = 1
      let j = open + 1
      while (depth && j < text.length) {
        if (text[j] === '{') depth++
        else if (text[j] === '}') depth--
        j++
      }
      const body = text.slice(open + 1, j - 1)
      if (prelude.startsWith('@') && body.includes('{')) walk(body, at ? `${at} ${prelude}` : prelude)
      else {
        const decls: Vars = {}
        for (const m of body.matchAll(/([\w-]+)\s*:\s*([^;{}]+);/g)) decls[m[1]!] = m[2]!.trim().replace(/\s+/g, ' ')
        rules.push({ at, selectors: splitTop(prelude), decls, order: rules.length })
      }
      i = j
    }
  }
  walk(src, '')
  return rules
}

/** `--x: value;` declarations of the blocks whose selector is exactly `selector`, directly under `at` (default: top level). */
export function blockVars(css: string, selector: string, at = ''): Vars {
  const out: Vars = {}
  for (const rule of parseRules(css)) {
    if (rule.at !== at || rule.selectors.length !== 1 || rule.selectors[0] !== selector) continue
    for (const [k, v] of Object.entries(rule.decls)) if (k.startsWith('--')) out[k] = v
  }
  return out
}

export function resolver(vars: Vars) {
  const get = (name: string, depth = 0): string => {
    const v = vars[name]
    if (v === undefined || depth > 12) throw new Error(`Missing token ${name}`)
    const ref = /^var\((--[\w-]+)(?:,\s*(.+))?\)$/.exec(v)
    return ref ? get(ref[1]!, depth + 1) : v
  }
  return get
}

export const gradientPeaks = (vars: Vars) =>
  ['--glass-gradient-1', '--glass-gradient-2', '--glass-gradient-3'].flatMap((k) =>
    [...(vars[k] ?? '').matchAll(/oklch\([^)]*\)/g)].map((m) => m[0]),
  )

/** Paint a `background` token (color layers and flat two-stop gradients) over an opaque color. */
export function paintBackground(vars: Vars, name: string, below: Rgba): Rgba {
  const get = resolver(vars)
  const color = (v: string): Rgba => {
    const ref = /^var\((--[\w-]+)\)$/.exec(v)
    const parsed = parseColor(ref ? get(ref[1]!) : v)
    if (!parsed) throw new Error(`Not a color: ${v}`)
    return parsed
  }
  // First layer is painted last.
  return splitTop(get(name)).reduceRight((under, layer) => {
    const gradient = /^linear-gradient\((.*)\)$/.exec(layer)
    if (!gradient) return composite(color(layer), under)
    const stops = splitTop(gradient[1]!)
    if (stops.length !== 2 || stops[0] !== stops[1]) throw new Error(`Not a flat gradient: ${layer}`)
    return composite(color(stops[0]!), under)
  }, below)
}

const GLASS = "[data-ui-theme='glass']"
const DARK_GLASS = `.dark${GLASS}`

/** At-rules of glass.css that redefine its tokens. */
export const NO_BACKDROP_FILTER = '@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))'
export const REDUCED_TRANSPARENCY = '@media (prefers-reduced-transparency: reduce)'

/** Token sets of the four themes, with the glass overrides of the given at-rules applied on top. */
export function themeVars(...ats: string[]) {
  const tokens = readStyle('tokens.css')
  const glass = readStyle('glass.css')
  const light = blockVars(tokens, ':root')
  const dark = { ...light, ...blockVars(tokens, '.dark') }
  const pack = (sel: string): Vars => Object.assign({}, ...['', ...ats].map((at) => blockVars(glass, sel, at)))
  const glassLight: Vars = { ...light, ...pack(GLASS) }
  const glassDark: Vars = { ...dark, ...pack(GLASS), ...pack(DARK_GLASS) }
  return { light, dark, glassLight, glassDark }
}

/** Opaque page colors to evaluate (glass: bare backdrop and all gradient peaks stacked). */
export function pageColors(vars: Vars, glass: boolean): Rgba[] {
  const get = resolver(vars)
  return glass
    ? [flatten(get('--glass-backdrop')), flatten(get('--glass-backdrop'), ...gradientPeaks(vars))]
    : [flatten(get('--background'))]
}
