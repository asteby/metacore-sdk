// tsup only emits JS: copy the plain stylesheet of `/css` to dist.
import { copyFileSync, mkdirSync } from 'node:fs'

mkdirSync(new URL('../dist/', import.meta.url), { recursive: true })
copyFileSync(new URL('../src/css/kit.css', import.meta.url), new URL('../dist/css.css', import.meta.url))
