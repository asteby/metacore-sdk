import { describe, it, expect } from 'vitest'
import { renderToString } from 'react-dom/server'
import {
  NativeSelect,
  NativeSelectOption,
  NativeSelectOptGroup,
} from './native-select'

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
