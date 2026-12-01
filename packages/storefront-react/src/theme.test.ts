import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { THEME_TOKEN_NAMES, applyThemePolicy, contrastRatio, themeToCss, themeToCssVariables } from './theme'

const theme = (tokens: Record<string, string>) => ({ tokens, fonts: {}, radius: '' })

describe('theme policy', () => {
  it('without policy nothing changes (every safe token passes)', () => {
    expect(themeToCssVariables(theme({ primary: '#123456', 'made-up': '#fff' }), { naming: 'metacore' })).toEqual({ '--primary': '#123456', '--made-up': '#fff' })
  })

  it('drops names outside the semantic set and reports them', () => {
    const { theme: t, rejected } = applyThemePolicy(theme({ primary: '#1d4ed8', 'made-up': '#fff', 'dark.surface-2': '#111111' }))
    expect(Object.keys(t.tokens!)).toEqual(['primary', 'dark.surface-2'])
    expect(rejected).toEqual([{ token: 'made-up', reason: 'not-allowed' }])
  })

  it('allow: "any" keeps custom names', () => {
    expect(applyThemePolicy(theme({ 'made-up': '#fff' }), { allow: 'any' }).rejected).toEqual([])
  })

  it('drops BOTH sides of a text/background pair that fails contrast, so the stylesheet defaults apply', () => {
    const { theme: t, rejected } = applyThemePolicy(theme({ primary: '#ffff00', 'primary-foreground': '#ffffff', foreground: '#111111', background: '#ffffff' }))
    expect(Object.keys(t.tokens!).sort()).toEqual(['background', 'foreground'])
    expect(rejected.map((r) => r.token).sort()).toEqual(['primary', 'primary-foreground'])
  })

  it('judges the dark pair on its own and ignores non-hex values', () => {
    const light = applyThemePolicy(theme({ foreground: 'oklch(0.2 0 0)', background: '#ffffff', 'dark.foreground': '#222222', 'dark.background': '#111111' }))
    expect(light.rejected.map((r) => r.token).sort()).toEqual(['dark.background', 'dark.foreground'])
    expect(light.theme.tokens).toEqual({ foreground: 'oklch(0.2 0 0)', background: '#ffffff' })
  })

  it('minContrast: false turns the check off; a lower floor is honoured', () => {
    const t = theme({ primary: '#777777', 'primary-foreground': '#ffffff' })
    expect(applyThemePolicy(t, { minContrast: false }).rejected).toEqual([])
    expect(applyThemePolicy(t, { minContrast: 4.5 }).rejected).toHaveLength(2)
    expect(applyThemePolicy(t, { minContrast: 4 }).rejected).toEqual([])
  })

  it('contrastRatio: black on white is 21, unknown formats are not judged', () => {
    expect(contrastRatio('#000', '#fff')).toBeCloseTo(21, 0)
    expect(contrastRatio('red', '#fff')).toBeNull()
  })

  it('themeToCss emits dark.* tokens under both dark selectors only when asked', () => {
    const t = theme({ background: '#ffffff', 'dark.background': '#0b0b0c' })
    expect(themeToCss(t, { naming: 'metacore' })).toBe(':root{--background:#ffffff;--dark-background:#0b0b0c}')
    const css = themeToCss(t, { naming: 'metacore', dark: true })
    expect(css).toContain(':root{--background:#ffffff}')
    expect(css).toContain(':root[data-theme="dark"]{--background:#0b0b0c}')
    expect(css).toContain('@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--background:#0b0b0c}}')
    expect(css).not.toContain('--dark-')
  })

  it('policy applies through themeToCss', () => {
    expect(themeToCss(theme({ primary: '#fff', 'primary-foreground': '#fff', 'made-up': '#000' }), { naming: 'metacore', policy: {} })).toBe('')
  })
})

describe('tokens.css', () => {
  const css = readFileSync(new URL('./tokens/tokens.css', import.meta.url), 'utf8')
  const dark = css.slice(css.indexOf('[data-theme="dark"]'))
  it('declares the semantic tokens the policy allows to set (except the ones the store owns)', () => {
    for (const name of THEME_TOKEN_NAMES) {
      if (['secondary', 'accent', 'accent-foreground', 'sale', 'ink', 'ink-foreground', 'muted', 'tint'].includes(name)) continue
      expect(css, name).toContain(`--${name}:`)
    }
  })
  it('every state color has a dark value (no light wash on a dark page)', () => {
    for (const state of ['success', 'warning', 'error']) for (const part of ['', '-text', '-wash', '-line']) expect(dark, `${state}${part}`).toContain(`--${state}${part}:`)
  })
  it('keeps defaults overridable (all inside :where) and the smallest text at 12px', () => {
    expect(css.replace(/\/\*[\s\S]*?\*\//g, '')).not.toMatch(/^:root/m)
    expect(css).toContain('--text-xs: max(12px, 0.75rem)')
  })
})
