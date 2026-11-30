import { describe, it, expect } from 'vitest'
import { renderToString } from 'react-dom/server'
import {
  NativeSelect,
  NativeSelectOption,
  NativeSelectOptGroup,
} from './native-select'
import { NativeSelectBase } from './native-select-base'

describe('NativeSelect (SSR, no JS)', () => {
  it('renders a real <select> with its options so a plain form works', () => {
    const html = renderToString(
      <NativeSelect name='region' defaultValue='b' aria-label='Region'>
        <NativeSelectOption value='a'>Alpha</NativeSelectOption>
        <NativeSelectOption value='b'>Beta</NativeSelectOption>
      </NativeSelect>
    )
    expect(html).toMatch(/<select[^>]*name="region"/)
    expect(html).toContain('aria-label="Region"')
    expect(html).toContain('<option data-slot="native-select-option" value="a">Alpha</option>')
    expect(html).toMatch(/<option[^>]*value="b"[^>]*selected=""|<option[^>]*selected=""[^>]*value="b"/)
  })

  it('supports optgroup, required and disabled natively', () => {
    const html = renderToString(
      <NativeSelect required disabled>
        <NativeSelectOptGroup label='Group'>
          <NativeSelectOption value='x'>X</NativeSelectOption>
        </NativeSelectOptGroup>
      </NativeSelect>
    )
    expect(html).toContain('<optgroup')
    expect(html).toContain('label="Group"')
    expect(html).toMatch(/<select[^>]*required=""/)
    expect(html).toMatch(/<select[^>]*disabled=""/)
  })

  it('uses the shared theme tokens and hides the decorative chevron from AT', () => {
    const html = renderToString(<NativeSelect size='sm' className='extra' />)
    for (const token of ['border-input', 'focus-visible:ring-ring/50', 'aria-invalid:border-destructive', 'text-muted-foreground']) {
      expect(html).toContain(token)
    }
    expect(html).toContain('data-size="sm"')
    expect(html).toContain('extra')
    expect(html).toMatch(/<svg[^>]*aria-hidden="true"/)
  })
})

describe('NativeSelectBase (unstyled, no class merging)', () => {
  it('renders the same markup hooks as NativeSelect but only the classes it is given', () => {
    const html = renderToString(
      <NativeSelectBase size='sm' className='mine' wrapperClassName='wrap' iconClassName='ico' name='r'>
        <NativeSelectOption value='a'>A</NativeSelectOption>
      </NativeSelectBase>
    )
    expect(html).toContain('data-slot="native-select-wrapper"')
    expect(html).toContain('data-slot="native-select-icon"')
    expect(html).toContain('data-size="sm"')
    expect(html).toContain('class="mine"')
    expect(html).toContain('class="wrap"')
    expect(html).not.toContain('border-input')
  })

  it('forwards consumer hooks to the wrapper and the chevron', () => {
    const html = renderToString(
      <NativeSelectBase wrapperProps={{ 'data-mine': 'w' } as never} iconProps={{ 'data-mine': 'i' } as never} />
    )
    expect(html).toMatch(/<div data-slot="native-select-wrapper" data-mine="w"/)
    expect(html).toMatch(/<svg[^>]*data-mine="i"/)
  })

  it('is exactly what NativeSelect renders minus the default utilities', () => {
    const strip = (s: string) => s.replace(/ class="[^"]*"/g, '')
    const a = renderToString(<NativeSelect name='r'><NativeSelectOption value='a'>A</NativeSelectOption></NativeSelect>)
    const b = renderToString(<NativeSelectBase name='r'><NativeSelectOption value='a'>A</NativeSelectOption></NativeSelectBase>)
    expect(strip(b)).toBe(strip(a))
  })
})
