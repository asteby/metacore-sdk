// @vitest-environment happy-dom
// Phone layout of the pie/donut (stacked, top 4 + «Otros») and chart height.
import * as React from 'react'
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BarChartBody, DonutChartBody } from './bodies'
import { CHART_MUTED, paletteColor } from './format'

vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })

function viewport(phone: boolean, width: number) {
    vi.spyOn(window, 'matchMedia').mockImplementation(
        (query: string) => ({ matches: phone, media: query, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList,
    )
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(width)
}
afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
})

const point = (label: string, value: number) => ({ key: label, label, value })
const SIX = [point('A', 5), point('B', 50), point('C', 10), point('D', 20), point('E', 3), point('F', 12)]
const rows = (el: HTMLElement) => [...el.querySelectorAll('li')].map((li) => li.textContent)

describe('narrow charts', () => {
    it('stacks the donut legend with the top 4 plus the summed rest, keeping slice colours', () => {
        viewport(true, 300)
        const { container } = render(<DonutChartBody series={SIX} locale="en-US" />)
        expect(container.querySelector('[data-layout="stacked"]')).not.toBeNull()
        expect(rows(container)).toEqual(['B5050%', 'D2020%', 'F1212%', 'C1010%', 'Otros88%'])
        const colours = [...container.querySelectorAll<HTMLElement>('li > span:first-child')].map((s) => s.getAttribute('style'))
        expect(colours[0]).toContain(paletteColor(1))
        expect(colours[4]).toContain(CHART_MUTED)
    })
    it('takes the translated label and names every slice when there are 5 or fewer', () => {
        viewport(true, 300)
        const { container, rerender } = render(<DonutChartBody series={SIX} othersLabel="Others" />)
        expect(container.textContent).toContain('Others')
        rerender(<DonutChartBody series={SIX.slice(0, 5)} othersLabel="Others" />)
        expect(rows(container)).toHaveLength(5)
        expect(container.textContent).not.toContain('Others')
    })
    it.each([
        ['desktop with a narrow card', false, 250],
        ['phone in landscape with room', true, 640],
    ])('keeps the side legend with every slice: %s', (_name, phone, width) => {
        viewport(phone, width)
        const { container } = render(<DonutChartBody series={SIX} />)
        const root = container.firstElementChild as HTMLElement
        expect(root.dataset.layout).toBe('row')
        expect(root.style.height).toBe('190px')
        expect(rows(container)).toHaveLength(6)
    })
    it('uses 140px on phones, 190px on desktop, and an explicit height always wins', () => {
        viewport(true, 300)
        const height = (el: React.ReactElement) => (render(el).container.firstElementChild as HTMLElement).style.height
        expect(height(<BarChartBody series={SIX} />)).toBe('140px')
        expect(height(<BarChartBody series={SIX} height={220} />)).toBe('220px')
        viewport(false, 300)
        expect(height(<BarChartBody series={SIX} />)).toBe('190px')
    })
})
