import { describe, expect, it } from 'vitest'
import { renderToString } from 'react-dom/server'
import { Swatch } from './swatch'

describe('Swatch: image e icono', () => {
  it('kind="image": miniatura decorativa, lazy y con width/height', () => {
    const html = renderToString(<Swatch kind="image" src="/sabor.png" size={28} />)
    expect(html).toContain('aria-hidden="true"')
    expect(html).toContain('data-kind="image"')
    expect(html).toContain('loading="lazy"')
    expect(html).toContain('width="28"')
    expect(html).toContain('height="28"')
    expect(html).toContain('alt=""')
  })
  it('kind="image" sin src y kind="icon" sin icono devuelven null (el texto queda solo)', () => {
    expect(renderToString(<Swatch kind="image" />)).toBe('')
    expect(renderToString(<Swatch kind="icon" />)).toBe('')
  })
  it('kind="icon" dibuja el nodo de la tienda, aria-hidden', () => {
    const html = renderToString(<Swatch kind="icon" icon={<svg data-x="1" />} />)
    expect(html).toContain('data-kind="icon"')
    expect(html).toContain('data-x="1"')
    expect(html).toContain('aria-hidden="true"')
  })
})
