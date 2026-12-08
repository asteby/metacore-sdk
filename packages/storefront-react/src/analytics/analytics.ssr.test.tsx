import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AnalyticsProvider, useTrack } from './provider.js'

describe('analytics SSR', () => {
  it('renders children on the server without touching window, and track is a no-op', () => {
    function Child() {
      useTrack()('vehicle.clear')
      return <p>ok</p>
    }
    const html = renderToString(
      <AnalyticsProvider store="protek" market="mx" page={{ route: 'home', path: '/' }}>
        <Child />
      </AnalyticsProvider>,
    )
    expect(html).toBe('<p>ok</p>')
  })
})
