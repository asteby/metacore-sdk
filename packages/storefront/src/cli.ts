import { createInterface } from 'node:readline'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createStorefrontClient, type FetchLike } from './client.js'
import { maskToken, repairPath } from './diagnose.js'
import { formatChanges, parityDiff, paritySnapshot, parseSnapshot, serializeSnapshot, snapshotTargets, type ParityOptions } from './parity.js'
import { ConnectError, SDK_VERSION, redeemConnectionCode, saveConnection, stateFromGrant, writeFileAtomic } from './node.js'

export type CliIO = {
  stdout: (line: string) => void
  stderr: (line: string) => void
  /** Reads the connection code from the terminal. Must refuse when stdin is not a TTY. */
  promptCode: () => Promise<string>
  fetch?: FetchLike
  env?: Record<string, string | undefined>
  cwd?: string
}

const HELP = `Uso: npx @asteby/storefront connect --ops <url> [--env-file <ruta>] [--token-file <ruta>]
     npx @asteby/storefront parity snapshot|diff ...   (npx @asteby/storefront parity --help)

Conecta esta tienda con OPS. El código de conexión (K7QM-2XPA) se pide en la terminal; nunca va como argumento.

  --ops          Dirección de OPS (https://ops.ejemplo.com). También OPS_URL.
  --token-file   Dónde guardar la clave (por omisión ./storefront_token). Modo 0600, escritura atómica.
  --env-file     Archivo .env donde dejar SOLO OPS_URL y STOREFRONT_TOKEN_FILE (nunca la clave).
`

const PARITY_HELP = `Uso: npx @asteby/storefront parity snapshot <url-base> [opciones]
     npx @asteby/storefront parity diff <base.json> <url-base | otra.json> [opciones]

Prueba que una migración no cambia nada observable: estado HTTP, redirects, cabeceras, canonical/hreflang,
title, robots, tipos JSON-LD y el conjunto de URLs del sitemap. diff sale con código 1 si algo cambió, 2 si falló.

  --out <ruta>            Escribe el resultado ahí (snapshot) o el reporte (diff) en vez de la salida estándar.
  --url <ruta>            URL extra a sondear (repetible). --urls-file <ruta>: una por línea, # comenta.
  --sitemap <ruta>        Sitemap (por omisión /sitemap.xml). --no-sitemap lo omite.
  --header <nombre>       Cabecera a registrar (repetible; reemplaza la lista por omisión).
  --alias-origin <url>    Otro dominio que significa «esta tienda» (p. ej. producción al rastrear staging).
  --request-header 'N: v' Cabecera a enviar (repetible, p. ej. Accept-Language). Solo se guarda el nombre.
  --limit <n> --concurrency <n> --timeout <ms>

En diff contra una URL se reutiliza la configuración de la instantánea base salvo lo que indiques.
`

type ParityFlags = { values: Record<string, string[]>; bools: Set<string> }

function parseParityFlags(args: string[]): { positional: string[]; flags: ParityFlags; bad?: string } {
  const valued = new Set(['out', 'url', 'urls-file', 'sitemap', 'header', 'alias-origin', 'request-header', 'limit', 'concurrency', 'timeout'])
  const flags: ParityFlags = { values: {}, bools: new Set() }
  const positional: string[] = []
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!
    if (!a.startsWith('--')) {
      positional.push(a)
      continue
    }
    const eq = a.indexOf('=')
    const key = a.slice(2, eq > 0 ? eq : undefined)
    if (key === 'no-sitemap') {
      flags.bools.add(key)
      continue
    }
    if (!valued.has(key)) return { positional, flags, bad: a }
    const val = eq > 0 ? a.slice(eq + 1) : args[++i]
    if (val === undefined || val === '') return { positional, flags, bad: a }
    ;(flags.values[key] ??= []).push(val)
  }
  return { positional, flags }
}

function intFlag(f: ParityFlags, key: string): number | undefined | 'bad' {
  const v = f.values[key]?.at(-1)
  if (v === undefined) return undefined
  return /^\d+$/.test(v) && Number(v) > 0 ? Number(v) : 'bad'
}

async function runParity(args: string[], io: CliIO): Promise<number> {
  const fail = (m: string) => (io.stderr(`${m}\n${PARITY_HELP}`), 2)
  const [sub, ...rest] = args
  if (sub === 'help' || sub === '--help') return io.stdout(PARITY_HELP), 0
  if (!sub) return fail('Falta el subcomando (snapshot o diff).')
  if (sub !== 'snapshot' && sub !== 'diff') return fail(`Subcomando desconocido: parity ${sub}`)
  const { positional, flags, bad } = parseParityFlags(rest)
  if (bad) return fail(`Argumento no válido: ${bad}`)
  const need = sub === 'snapshot' ? 1 : 2
  if (positional.length !== need) return fail(sub === 'snapshot' ? 'Falta <url-base>.' : 'Faltan <base.json> y <url-base | otra.json>.')
  const cwd = io.cwd ?? process.cwd()
  const limit = intFlag(flags, 'limit')
  const concurrency = intFlag(flags, 'concurrency')
  const timeoutMs = intFlag(flags, 'timeout')
  if (limit === 'bad' || concurrency === 'bad' || timeoutMs === 'bad') return fail('--limit, --concurrency y --timeout son enteros positivos.')
  const requestHeaders: Record<string, string> = {}
  for (const h of flags.values['request-header'] ?? []) {
    const i = h.indexOf(':')
    if (i < 1) return fail(`--request-header debe ser 'Nombre: valor'.`)
    requestHeaders[h.slice(0, i).trim()] = h.slice(i + 1).trim()
  }

  const readText = (p: string) => readFileSync(resolve(cwd, p), 'utf8')
  try {
    const baseline = sub === 'diff' ? parseSnapshot(readText(positional[0]!)) : null
    const target = positional[need - 1]!

    let after
    if (baseline && !/^https?:\/\//.test(target)) {
      after = parseSnapshot(readText(target))
    } else {
      const fileUrls = (flags.values['urls-file'] ?? []).flatMap((p) =>
        readText(p)
          .split(/\r?\n/)
          .map((l) => l.replace(/#.*/, '').trim())
          .filter(Boolean),
      )
      const urls = [...(flags.values.url ?? []), ...fileUrls]
      const sitemapFlag = flags.bools.has('no-sitemap') ? null : flags.values.sitemap?.at(-1)
      const cfg = baseline?.config
      const opts: ParityOptions = {
        baseUrl: target,
        urls: baseline ? [...snapshotTargets(baseline), ...urls] : urls,
        ...(sitemapFlag !== undefined ? { sitemap: sitemapFlag } : cfg ? { sitemap: cfg.sitemap } : {}),
        ...(flags.values.header ? { headers: flags.values.header } : cfg ? { headers: cfg.headers } : {}),
        aliasOrigins: flags.values['alias-origin'] ?? [],
        requestHeaders,
        ...(limit !== undefined ? { limit } : cfg?.limit !== undefined ? { limit: cfg.limit } : {}),
        ...(concurrency !== undefined ? { concurrency } : {}),
        ...(timeoutMs !== undefined ? { timeoutMs } : {}),
        userAgent: `storefront-parity/${SDK_VERSION}`,
        ...(io.fetch ? { fetch: io.fetch } : {}),
      }
      after = await paritySnapshot(opts)
    }

    const outFile = flags.values.out?.at(-1)
    if (!baseline) {
      const text = serializeSnapshot(after)
      if (outFile) {
        writeFileAtomic(resolve(cwd, outFile), text, 0o644)
        io.stdout(`Instantánea guardada en ${outFile} · ${Object.keys(after.pages).length} URLs.`)
      } else io.stdout(text.replace(/\n$/, ''))
      return 0
    }
    const changes = parityDiff(baseline, after)
    const report = formatChanges(changes).join('\n')
    if (outFile) writeFileAtomic(resolve(cwd, outFile), report ? report + '\n' : '', 0o644)
    else if (report) io.stdout(report)
    if (!changes.length) {
      io.stdout(`Paridad intacta · ${Object.keys(after.pages).length} URLs comparadas.`)
      return 0
    }
    io.stderr(`Paridad rota · ${changes.length} diferencia${changes.length === 1 ? '' : 's'}.`)
    return 1
  } catch (err) {
    io.stderr(err instanceof Error ? err.message : 'No se pudo completar la comparación.')
    return 2
  }
}

function parseArgs(argv: string[]): { cmd?: string; flags: Record<string, string>; bad?: string } {
  const flags: Record<string, string> = {}
  const [cmd, ...rest] = argv
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i]!
    const eq = a.indexOf('=')
    const key = (eq > 0 ? a.slice(0, eq) : a).replace(/^--/, '')
    if (!a.startsWith('--') || !['ops', 'env-file', 'token-file', 'code'].includes(key)) return { cmd, flags, bad: a }
    if (key === 'code') return { cmd, flags, bad: '--code (el código se pide en la terminal, no como argumento)' }
    const val = eq > 0 ? a.slice(eq + 1) : rest[++i]
    if (!val) return { cmd, flags, bad: a }
    flags[key] = val
  }
  return { cmd, flags }
}

/** Sets `KEY=value` lines in an env file, keeping every other line. */
export function upsertEnv(text: string, values: Record<string, string>): string {
  const lines = text === '' ? [] : text.replace(/\n$/, '').split('\n')
  for (const [k, v] of Object.entries(values)) {
    const i = lines.findIndex((l) => new RegExp(`^\\s*(export\\s+)?${k}\\s*=`).test(l))
    if (i >= 0) lines[i] = `${k}=${v}`
    else lines.push(`${k}=${v}`)
  }
  return lines.join('\n') + '\n'
}

/** Runs the CLI. Resolves with the exit code; never prints a full token. */
export async function runCli(argv: string[], io: CliIO): Promise<number> {
  if (argv[0] === 'parity') return runParity(argv.slice(1), io)
  const { cmd, flags, bad } = parseArgs(argv)
  if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') {
    io.stdout(HELP)
    return cmd ? 0 : 1
  }
  if (cmd !== 'connect') {
    io.stderr(`Comando desconocido: ${cmd}\n${HELP}`)
    return 1
  }
  if (bad) {
    io.stderr(`Argumento no válido: ${bad}\n${HELP}`)
    return 1
  }
  const env = io.env ?? process.env
  const cwd = io.cwd ?? process.cwd()
  const opsUrl = (flags.ops ?? env.OPS_URL ?? '').trim().replace(/\/+$/, '')
  if (!/^https?:\/\//.test(opsUrl)) {
    io.stderr('Falta --ops con la dirección de OPS (https://…).')
    return 1
  }
  const tokenFile = resolve(cwd, flags['token-file'] ?? 'storefront_token')
  const envFile = flags['env-file'] ? resolve(cwd, flags['env-file']) : null

  let code: string
  try {
    code = (await io.promptCode()).trim()
  } catch (err) {
    io.stderr(err instanceof Error ? err.message : 'No se pudo leer el código.')
    return 1
  }
  if (!code) {
    io.stderr('No escribiste ningún código.')
    return 1
  }

  try {
    const r = await redeemConnectionCode({ opsUrl, code, ...(io.fetch ? { fetch: io.fetch } : {}) })
    saveConnection(tokenFile, r, stateFromGrant(r, opsUrl, null))
    if (envFile) {
      const current = existsSync(envFile) ? readFileSync(envFile, 'utf8') : ''
      if (/^\s*(export\s+)?STOREFRONT_TOKEN\s*=/m.test(current)) {
        io.stderr('Aviso: tu .env aún tiene STOREFRONT_TOKEN con una clave anterior; bórrala, el archivo de clave tiene prioridad.')
      }
      writeFileAtomic(envFile, upsertEnv(current, { OPS_URL: opsUrl, STOREFRONT_TOKEN_FILE: tokenFile }), 0o600)
    }
    io.stdout(`Conectada ✓ · ${r.scopes.length} alcances · ${maskToken(r.token)}`)
    io.stdout(`Clave guardada en ${tokenFile} (modo 0600).${envFile ? ` Variables en ${envFile}.` : ` Usa STOREFRONT_TOKEN_FILE=${tokenFile}.`}`)

    // Verify with the freshly written credential, through the same path the store will use.
    const base = r.api_base || `${opsUrl}/api/gw`
    const sf = createStorefrontClient({ baseUrl: base, token: r.token, ...(io.fetch ? { fetch: io.fetch } : {}), timeoutMs: 10_000 })
    try {
      const info = await sf.token.introspect()
      if (info.missing_scopes?.length) {
        io.stderr(`Aviso: a la clave le faltan permisos (${info.missing_scopes.join(', ')}). Repáralo en ${repairPath()}.`)
      } else {
        io.stdout(`Verificada con OPS · entorno ${info.environment ?? r.connection.environment}.`)
      }
    } catch {
      io.stderr('Aviso: la clave se guardó pero no pudimos verificarla con OPS todavía.')
    }
    return 0
  } catch (err) {
    io.stderr(err instanceof ConnectError ? err.message : 'No se pudo completar la conexión.')
    return 1
  }
}

function ttyPrompt(): Promise<string> {
  if (!process.stdin.isTTY) return Promise.reject(new Error('El código se escribe en la terminal (TTY); no se acepta por argumento ni por tubería.'))
  const rl = createInterface({ input: process.stdin, output: process.stderr })
  return new Promise((res) => rl.question('Código de conexión: ', (a) => (rl.close(), res(a))))
}

// Only run when executed as the binary (not when imported by tests).
const entry = process.argv[1] ?? ''
if (/(^|[\\/])(storefront|cli)(\.js)?$/.test(entry) && !process.env.VITEST) {
  void runCli(process.argv.slice(2), {
    stdout: (l) => console.log(l),
    stderr: (l) => console.error(l),
    promptCode: ttyPrompt,
  }).then((c) => process.exit(c))
}

export { SDK_VERSION }
