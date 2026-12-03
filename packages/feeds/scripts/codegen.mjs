#!/usr/bin/env node
// Codegen de feeds/v1 (patrón schema-sync de packages/genui):
//   schema/feeds-v1.schema.json -> src/generated/feeds.ts (tipos TS)
//                               -> src/generated/feeds-schema.ts (esquema embebido)
// Determinista: correr `pnpm --filter @asteby/metacore-feeds codegen` y verificar sin diff.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compile } from 'json-schema-to-typescript'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const schemaPath = resolve(root, 'schema/feeds-v1.schema.json')
const outDir = resolve(root, 'src/generated')
const schema = JSON.parse(readFileSync(schemaPath, 'utf8'))

mkdirSync(outDir, { recursive: true })

const banner =
  '/* eslint-disable */\n' +
  '// GENERADO por packages/feeds/scripts/codegen.mjs desde schema/feeds-v1.schema.json.\n' +
  '// No editar a mano: corre `pnpm --filter @asteby/metacore-feeds codegen`.\n'

const ts = await compile(structuredClone(schema), 'FeedsV1Contract', {
  bannerComment: '',
  additionalProperties: false,
  unreachableDefinitions: true,
  declareExternallyReferenced: true,
  style: { singleQuote: true, semi: false },
})

writeFileSync(resolve(outDir, 'feeds.ts'), banner + ts)
writeFileSync(
  resolve(outDir, 'feeds-schema.ts'),
  banner + `export const FEEDS_V1_SCHEMA = ${JSON.stringify(schema, null, 2)} as const\n`,
)

console.log(`feeds codegen: ${Object.keys(schema.$defs ?? {}).length} definiciones generadas`)
