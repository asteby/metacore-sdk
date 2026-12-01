import { describe, expect, it } from 'vitest'
import {
    DEFAULT_DASHBOARD_FILTER,
    dashboardFilterEquals,
    dashboardFilterFromSearch,
    dashboardFilterKey,
    dashboardFilterToSearch,
    formatDashboardRange,
    isDashboardFilterIncomplete,
    normalizeDashboardFilter,
    resolveDashboardPeriod,
    searchHasDashboardFilter,
    todayIn,
} from '../dashboard-filter'
import type { DashboardFilter } from '../dashboard-types'

// 20 Nov 2026, midday UTC.
const NOW = new Date('2026-11-20T18:00:00Z')

const period = (f: Partial<DashboardFilter>, now = NOW) => resolveDashboardPeriod(f, now)

describe('resolveDashboardPeriod', () => {
    it('resolves every preset to inclusive days', () => {
        expect(period({ preset: 'today' })).toEqual({ from: '2026-11-20', to: '2026-11-20' })
        expect(period({ preset: 'last_7_days' })).toEqual({ from: '2026-11-14', to: '2026-11-20' })
        expect(period({ preset: 'last_30_days' })).toEqual({ from: '2026-10-22', to: '2026-11-20' })
        expect(period({ preset: 'this_month' })).toEqual({ from: '2026-11-01', to: '2026-11-20' })
        expect(period({ preset: 'last_month' })).toEqual({ from: '2026-10-01', to: '2026-10-31' })
        expect(period({ preset: 'this_year' })).toEqual({ from: '2026-01-01', to: '2026-11-20' })
        expect(period({ preset: 'custom', from: '2026-03-02', to: '2026-03-09' })).toEqual({
            from: '2026-03-02',
            to: '2026-03-09',
        })
    })

    it('defaults to this month (month to date) with no filter', () => {
        expect(resolveDashboardPeriod(undefined, NOW)).toEqual({ from: '2026-11-01', to: '2026-11-20' })
        expect(DEFAULT_DASHBOARD_FILTER.preset).toBe('this_month')
    })

    it('resolves "today" in the filter time zone, not the machine zone', () => {
        const lateUtc = new Date('2026-12-01T03:00:00Z') // still 30 Nov in Mexico City
        expect(todayIn(lateUtc, 'America/Mexico_City')).toBe('2026-11-30')
        expect(period({ preset: 'today', tz: 'America/Mexico_City' }, lateUtc).from).toBe('2026-11-30')
        expect(period({ preset: 'today', tz: 'Asia/Tokyo' }, lateUtc).from).toBe('2026-12-01')
        // An invalid zone never throws.
        expect(() => period({ preset: 'today', tz: 'Not/AZone' })).not.toThrow()
    })

    it('has no comparison window unless asked', () => {
        expect(period({ preset: 'this_month' }).compare).toBeUndefined()
        expect(period({ preset: 'this_month', compare: 'none' }).compare).toBeUndefined()
    })

    it('compares calendar presets like-for-like with the previous month / year', () => {
        expect(period({ preset: 'this_month', compare: 'previous_period' }).compare).toEqual({
            from: '2026-10-01',
            to: '2026-10-20',
        })
        expect(period({ preset: 'last_month', compare: 'previous_period' }).compare).toEqual({
            from: '2026-09-01',
            to: '2026-09-30',
        })
        expect(period({ preset: 'this_year', compare: 'previous_period' }).compare).toEqual({
            from: '2025-01-01',
            to: '2025-11-20',
        })
    })

    it('clamps the previous month when it is shorter', () => {
        const mar31 = new Date('2026-03-31T12:00:00Z')
        expect(period({ preset: 'this_month', compare: 'previous_period' }, mar31).compare).toEqual({
            from: '2026-02-01',
            to: '2026-02-28',
        })
    })

    it('compares rolling ranges with the window of equal length right before', () => {
        expect(period({ preset: 'last_7_days', compare: 'previous_period' }).compare).toEqual({
            from: '2026-11-07',
            to: '2026-11-13',
        })
        expect(period({ preset: 'last_30_days', compare: 'previous_period' }).compare).toEqual({
            from: '2026-09-22',
            to: '2026-10-21',
        })
        expect(period({ preset: 'today', compare: 'previous_period' }).compare).toEqual({
            from: '2026-11-19',
            to: '2026-11-19',
        })
        expect(
            period({ preset: 'custom', from: '2026-03-01', to: '2026-03-10', compare: 'previous_period' }).compare,
        ).toEqual({ from: '2026-02-19', to: '2026-02-28' })
    })

    it('shifts same_period_last_year by a year, clamping 29 Feb', () => {
        expect(period({ preset: 'this_month', compare: 'same_period_last_year' }).compare).toEqual({
            from: '2025-11-01',
            to: '2025-11-20',
        })
        expect(
            period({ preset: 'custom', from: '2024-02-29', to: '2024-02-29', compare: 'same_period_last_year' }).compare,
        ).toEqual({ from: '2023-02-28', to: '2023-02-28' })
    })

    it('falls back to the default period while a custom range is incomplete', () => {
        expect(period({ preset: 'custom', from: '2026-03-02' })).toEqual({ from: '2026-11-01', to: '2026-11-20' })
        expect(isDashboardFilterIncomplete({ preset: 'custom', from: '2026-03-02' })).toBe(true)
        expect(isDashboardFilterIncomplete({ preset: 'custom', from: '2026-03-02', to: '2026-03-03' })).toBe(false)
        expect(isDashboardFilterIncomplete({ preset: 'today' })).toBe(false)
    })
})

describe('normalizeDashboardFilter / identity', () => {
    it('swaps an inverted custom range, drops junk and duplicates', () => {
        expect(
            normalizeDashboardFilter({
                preset: 'custom',
                from: '2026-05-10',
                to: '2026-05-01',
                compare: 'bogus' as never,
                branches: ['a', 'a', '', 'b'],
            }),
        ).toEqual({ preset: 'custom', from: '2026-05-01', to: '2026-05-10', compare: 'none', branches: ['a', 'b'] })
        expect(normalizeDashboardFilter({ preset: 'nope' as never }).preset).toBe('this_month')
        expect(normalizeDashboardFilter({ preset: 'custom', from: '2026-02-31', to: 'x' })).toEqual({
            preset: 'custom',
            compare: 'none',
        })
    })

    it('ignores from/to when the preset is not custom', () => {
        expect(normalizeDashboardFilter({ preset: 'today', from: '2026-01-01', to: '2026-01-02' }).from).toBeUndefined()
    })

    it('compares by value and ignores branch order', () => {
        expect(dashboardFilterEquals({ preset: 'today', branches: ['a', 'b'] }, { preset: 'today', branches: ['b', 'a'] })).toBe(true)
        expect(dashboardFilterEquals({ preset: 'today' }, { preset: 'last_7_days' })).toBe(false)
        expect(dashboardFilterKey({ preset: 'today' })).toBe(dashboardFilterKey({ preset: 'today', compare: 'none' }))
        expect(dashboardFilterKey(undefined)).toBe('')
    })
})

describe('URL round trip', () => {
    it('serializes only what differs from the default', () => {
        expect(dashboardFilterToSearch(DEFAULT_DASHBOARD_FILTER).toString()).toBe('')
        expect(dashboardFilterToSearch({ preset: 'last_7_days', compare: 'previous_period', branches: ['a', 'b'] }).toString()).toBe(
            'preset=last_7_days&compare=previous_period&branches=a%2Cb',
        )
        expect(
            dashboardFilterToSearch({ preset: 'custom', from: '2026-01-01', to: '2026-01-31', compare: 'same_period_last_year' }).toString(),
        ).toBe('preset=custom&from=2026-01-01&to=2026-01-31&compare=same_period_last_year')
    })

    it('parses what it serializes', () => {
        const f: DashboardFilter = {
            preset: 'custom',
            from: '2026-01-01',
            to: '2026-01-31',
            compare: 'previous_period',
            branches: ['11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222'],
        }
        expect(dashboardFilterFromSearch(dashboardFilterToSearch(f))).toEqual(f)
        expect(dashboardFilterFromSearch('?preset=today&compare=previous_period')).toEqual({
            preset: 'today',
            compare: 'previous_period',
        })
    })

    it('ignores invalid parameters and keeps unrelated ones when writing', () => {
        expect(dashboardFilterFromSearch('?preset=evil&compare=x&from=nope&branches=')).toEqual(DEFAULT_DASHBOARD_FILTER)
        expect(dashboardFilterToSearch({ preset: 'today' }, '?tab=sales&preset=old&branches=z').toString()).toBe(
            'tab=sales&preset=today',
        )
        expect(searchHasDashboardFilter('?tab=1')).toBe(false)
        expect(searchHasDashboardFilter('?compare=none')).toBe(true)
        expect(dashboardFilterFromSearch({ preset: 'last_30_days' }).preset).toBe('last_30_days')
    })
})

describe('formatDashboardRange', () => {
    it('formats long and short ranges in the locale', () => {
        const r = { from: '2026-10-01', to: '2026-10-31' }
        expect(formatDashboardRange(r, 'es-MX')).toBe('01/10/2026 – 31/10/2026')
        expect(formatDashboardRange(r, 'es-MX', true)).toBe('01/10–31/10')
        expect(formatDashboardRange({ from: '2026-12-20', to: '2027-01-10' }, 'es-MX', true)).toBe('20/12/2026–10/01/2027')
        expect(formatDashboardRange({ from: '2026-10-05', to: '2026-10-05' }, 'es-MX')).toBe('05/10/2026')
        expect(formatDashboardRange({ from: 'x', to: 'y' })).toBe('')
    })
})
