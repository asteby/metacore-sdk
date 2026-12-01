/**
 * Server-side theme (S3): turns the content theme from
 * `content.theme()` into CSS custom properties so the first SSR byte already
 * carries the store's brand — no localStorage, no anti-flicker script.
 *
 * Token naming follows `@asteby/metacore-theme`: camelCase keys become
 * kebab-case (`primaryForeground` → `--primary-foreground`), and each color is
 * also exposed as a Tailwind 4 theme variable (`--color-primary-foreground`).
 * metacore-theme ships its tokens as static CSS with no reusable naming
 * helper, so this module is standalone and does not depend on it.
 */
import type { Theme } from '@asteby/storefront'

export type ThemeCssOptions = {
  /** Selector that receives the variables (default `:root`). */
  selector?: string
  /**
   * Variable names for color tokens:
   * `both` (default) → `--color-<name>` and `--<name>`;
   * `color` → only `--color-<name>` (Tailwind 4); `metacore` → only `--<name>`.
   */
  naming?: 'both' | 'color' | 'metacore'
  /** Fallback stack appended to every font (default system sans-serif). */
  fontFallback?: string
  /**
   * Store policy applied to the content theme before it becomes CSS (what OPS may change and what must keep contrast).
   * Without it every safe token passes through, as always.
   */
  policy?: ThemePolicy
  /**
   * Tokens named `dark.<token>` (e.g. `dark.background`) are emitted for the dark theme only, under the same two
   * selectors as the rest of the SDK (`:root[data-theme="dark"]` and the system preference unless the visitor forced light).
   */
  dark?: boolean
}

/**
 * Semantic tokens a store theme may set. They are the names the SDK stylesheets read (`tokens.css` documents each one),
 * so a store changes its look by changing values, never by inventing names.
 */
export const THEME_TOKEN_NAMES = [
  'background', 'foreground', 'muted', 'muted-foreground', 'border', 'tint', 'ring',
  'primary', 'primary-foreground', 'primary-text', 'secondary', 'accent', 'accent-foreground',
  'surface-1', 'surface-2', 'surface-3',
  'success', 'success-text', 'success-wash', 'success-line',
  'warning', 'warning-text', 'warning-wash', 'warning-line',
  'error', 'error-text', 'error-wash', 'error-line',
  'sale', 'ink', 'ink-foreground', 'shadow-soft',
  'radius-card', 'radius-control',
] as const

export type ThemePolicy = {
  /** Token names the content may set (kebab-case). `'any'` lets every safe name through. Default: `THEME_TOKEN_NAMES`. */
  allow?: readonly string[] | 'any'
  /**
   * Minimum WCAG contrast ratio of the text/background pairs below (hex colors only; other formats are not judged).
   * A failing pair is dropped as a whole so the stylesheet defaults (which pass) apply. `false` turns it off. Default 4.5.
   */
  minContrast?: number | false
  /** `[text, background]` token pairs to judge. Default: foreground/background, the `*-foreground` of primary/accent and the muted pair. */
  pairs?: readonly (readonly [string, string])[]
}

export type ThemeRejection = { token: string; reason: 'not-allowed' | 'contrast' }

const DEFAULT_PAIRS: readonly (readonly [string, string])[] = [
  ['foreground', 'background'],
  ['primary-foreground', 'primary'],
  ['accent-foreground', 'accent'],
  ['muted-foreground', 'muted'],
  ['ink-foreground', 'ink'],
]

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i
function relLuminance(hex: string): number {
  const h = hex.slice(1)
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  const ch = (i: number) => {
    const v = parseInt(full.slice(i, i + 2), 16) / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * ch(0) + 0.7152 * ch(2) + 0.0722 * ch(4)
}
/** WCAG contrast ratio (1 to 21) of two hex colors; `null` when either is not `#rgb` / `#rrggbb`. */
export function contrastRatio(a: string, b: string): number | null {
  const x = a.trim()
  const y = b.trim()
  if (!HEX.test(x) || !HEX.test(y)) return null
  const [hi, lo] = [relLuminance(x), relLuminance(y)].sort((m, n) => n - m) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

const DARK_KEY = /^dark[.:]/i

/**
 * Applies a `ThemePolicy` to the tokens of a content theme. Pure: returns the theme to render and what was dropped (so a
 * store can log it or show it in its editor). The `dark.` prefix is judged against its own dark pairs.
 */
export function applyThemePolicy(theme: Partial<Theme> | null | undefined, policy: ThemePolicy = {}): { theme: Partial<Theme>; rejected: ThemeRejection[] } {
  const rejected: ThemeRejection[] = []
  const allow = policy.allow === 'any' ? null : new Set<string>(policy.allow ?? THEME_TOKEN_NAMES)
  const tokens: Record<string, string> = {}
  for (const [key, value] of Object.entries(theme?.tokens ?? {})) {
    if (allow && !allow.has(tokenName(key.replace(DARK_KEY, '')))) rejected.push({ token: key, reason: 'not-allowed' })
    else tokens[key] = value
  }
  const min = policy.minContrast === undefined ? 4.5 : policy.minContrast
  if (min !== false) {
    for (const dark of [false, true]) {
      const get = (n: string) => {
        const k = Object.keys(tokens).find((key) => DARK_KEY.test(key) === dark && tokenName(key.replace(DARK_KEY, '')) === n)
        return k ? { key: k, value: tokens[k]! } : null
      }
      for (const [fg, bg] of policy.pairs ?? DEFAULT_PAIRS) {
        const f = get(fg)
        const b = get(bg)
        if (!f || !b) continue
        const ratio = contrastRatio(f.value, b.value)
        if (ratio !== null && ratio < min) {
          delete tokens[f.key]
          delete tokens[b.key]
          rejected.push({ token: f.key, reason: 'contrast' }, { token: b.key, reason: 'contrast' })
        }
      }
    }
  }
  return { theme: { ...theme, tokens }, rejected }
}

const DEFAULT_FONT_FALLBACK = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif'
const MONO_FALLBACK = 'ui-monospace, SFMono-Regular, Menlo, monospace'

/** `primaryForeground`, `primary_foreground`, `--color-primary-foreground` → `primary-foreground`. */
export function tokenName(key: string): string {
  return key
    .trim()
    .replace(/^-+/, '')
    .replace(/^color-/, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[\s_.]+/g, '-')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

/** Rejects values that could escape the declaration or the `<style>` element. */
export function isSafeCssValue(value: string): boolean {
  if (!value || value.length > 200) return false
  if (/[;{}<>\\]/.test(value)) return false
  if (/url\s*\(|expression\s*\(|@import/i.test(value)) return false
  return true
}

function fontStack(family: string, role: string, fallback: string): string | null {
  const name = family.replace(/["']/g, '').trim()
  if (!name || !isSafeCssValue(name)) return null
  return `"${name}", ${role === 'mono' ? MONO_FALLBACK : fallback}`
}

/** CSS declarations (`--x:value`) for a theme, without selector. */
export function themeToCssVariables(theme: Partial<Theme> | null | undefined, options: ThemeCssOptions = {}): Record<string, string> {
  const naming = options.naming ?? 'both'
  const vars: Record<string, string> = {}
  const source = options.policy ? applyThemePolicy(theme, options.policy).theme : theme
  for (const [key, raw] of Object.entries(source?.tokens ?? {})) {
    if (options.dark && DARK_KEY.test(key)) continue
    const name = tokenName(key)
    const value = String(raw).trim()
    if (!name || !isSafeCssValue(value)) continue
    if (naming !== 'metacore') vars[`--color-${name}`] = value
    if (naming !== 'color') vars[`--${name}`] = value
  }
  const fallback = options.fontFallback ?? DEFAULT_FONT_FALLBACK
  for (const [role, family] of Object.entries(source?.fonts ?? {})) {
    const name = tokenName(role)
    const stack = typeof family === 'string' ? fontStack(family, name, fallback) : null
    if (name && stack) vars[`--font-${name}`] = stack
  }
  if (source?.radius && isSafeCssValue(source.radius.trim())) vars['--radius'] = source.radius.trim()
  return vars
}

/** Declarations of the `dark.<token>` entries (prefix removed); the policy was already applied by the caller. */
function darkVariables(theme: Partial<Theme> | null | undefined, options: ThemeCssOptions): Record<string, string> {
  const source = options.policy ? applyThemePolicy(theme, options.policy).theme : theme
  const tokens: Record<string, string> = {}
  for (const [key, value] of Object.entries(source?.tokens ?? {})) if (DARK_KEY.test(key)) tokens[key.replace(DARK_KEY, '')] = value
  return themeToCssVariables({ tokens }, { ...options, policy: undefined, dark: false })
}

/** `:root{--color-primary:#0f766e;--primary:#0f766e;...}` from a content theme. */
export function themeToCss(theme: Partial<Theme> | null | undefined, options: ThemeCssOptions = {}): string {
  const decl = (vars: Record<string, string>) =>
    Object.entries(vars)
      .map(([k, v]) => `${k}:${v}`)
      .join(';')
  const body = decl(themeToCssVariables(theme, options))
  const selector = (options.selector ?? ':root').replace(/[{}<>]/g, '')
  let css = body ? `${selector}{${body}}` : ''
  const dark = options.dark ? decl(darkVariables(theme, options)) : ''
  if (dark) css += `${selector}[data-theme="dark"]{${dark}}@media (prefers-color-scheme:dark){${selector}:not([data-theme="light"]){${dark}}}`
  return css
}

/** Google Fonts stylesheet URL for the theme fonts (or `null` when there are none). */
export function themeFontsHref(theme: Partial<Theme> | null | undefined, weights: number[] = [400, 500, 600, 700]): string | null {
  const families = [...new Set(Object.values(theme?.fonts ?? {}).map((f) => String(f).replace(/["']/g, '').trim()).filter((f) => f && isSafeCssValue(f)))]
  if (!families.length) return null
  const params = families.map((f) => `family=${encodeURIComponent(f).replace(/%20/g, '+')}:wght@${weights.join(';')}`).join('&')
  return `https://fonts.googleapis.com/css2?${params}&display=swap`
}

export type ThemeStyleProps = ThemeCssOptions & {
  theme: Partial<Theme> | null | undefined
  nonce?: string
  id?: string
}

/** Emits the theme variables as a `<style>` (render it in `<head>` from the root route). */
export function ThemeStyle({ theme, nonce, id = 'storefront-theme', ...options }: ThemeStyleProps) {
  const css = themeToCss(theme, options)
  if (!css) return null
  return <style id={id} nonce={nonce} data-storefront-theme="" dangerouslySetInnerHTML={{ __html: css }} />
}
