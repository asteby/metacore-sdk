#!/usr/bin/env node
// Publica (o, si npm lo exige, prepara en staging) cada paquete publico del
// workspace cuya version local aun no esta publicada.
//
// Por paquete:
//   1) INTENTA `npm publish <tgz> --access public`. Con `id-token: write`,
//      npm >= 11.5 y un publicador confiable configurado (`npm trust github`),
//      npm autentica por OIDC: sin token y sin aprobacion humana. Este intento
//      corre con el entorno ambiente, SIN el secreto NPM_STAGE_TOKEN (el
//      workflow lo entrega con ese nombre, no como NODE_AUTH_TOKEN), asi que
//      solo puede autenticar por OIDC.
//   2) Si npm responde que exige staging (E_STAGE_REQUIRED / "staging area") o
//      rechaza por politica/autenticacion (E401/E403/E404), cae a
//      `npm stage publish`, ahora CON el token (NPM_STAGE_TOKEN) si existe; un
//      humano aprueba en npmjs.com -> Staged Packages.
//   3) Cualquier otro error es un fallo con el mensaje real de npm.
// - Solo tras confirmar la version exacta en el registro publico crea el tag
//   git local e imprime `New tag: n@v`, que
//   changesets/action usa para empujar tags y crear GitHub Releases.
//   Lo preparado en staging NO genera tag (no esta publicado hasta aprobar).
// - Idempotente: omite versiones ya publicadas o con etapa pendiente.
// - Sale 1 si hay fallos o etapas pendientes; bloquea dependientes nuevos
//   mientras una dependencia interna no este confirmada en el registro.
// - Usa `pnpm pack` (resuelve `workspace:*` y publishConfig) y pasa el .tgz a npm.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const DEAD_STATUSES = new Set([
  'rejected', 'failed', 'expired', 'cancelled', 'canceled', 'error', 'invalid',
])
const REGISTRY = 'https://registry.npmjs.org/'

// Bounded retry: npm can take time to make a newly published version visible.
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Independently verify the exact public version, its bytes and its tarball URL. */
export async function verifyPublic(pkg, tgzPath, { fetchImpl = fetch } = {}) {
  try {
    const url = `${REGISTRY}${encodeURIComponent(pkg.name)}/${encodeURIComponent(pkg.version)}`
    const options = { headers: { accept: 'application/json', 'cache-control': 'no-cache' }, signal: AbortSignal.timeout(15000), redirect: 'error' }
    const response = await fetchImpl(url, options)
    if (response.status === 404) return { state: 'missing', msg: 'version no disponible en npm (404)' }
    if (!response.ok) return { state: 'error', msg: `consulta del registro: HTTP ${response.status}` }
    const manifest = await response.json()
    if (manifest.name !== pkg.name || manifest.version !== pkg.version) return { state: 'error', msg: 'nombre o version no coinciden' }
    const expected = `sha512-${createHash('sha512').update(readFileSync(tgzPath)).digest('base64')}`
    if (!String(manifest.dist?.integrity ?? '').split(/\s+/).includes(expected)) return { state: 'error', msg: 'integridad del tarball publicado no coincide' }
    const tarball = new URL(manifest.dist.tarball)
    if (tarball.origin !== 'https://registry.npmjs.org' || tarball.username || tarball.password) return { state: 'error', msg: 'URL del tarball fuera del registro publico' }
    const artifact = await fetchImpl(tarball.href, { method: 'HEAD', signal: AbortSignal.timeout(15000), redirect: 'error' })
    if (!artifact.ok) return { state: 'error', msg: `tarball no disponible: HTTP ${artifact.status}` }
    return { state: 'published' }
  } catch (e) {
    return { state: 'error', msg: `no pude verificar el registro o el tarball: ${e.message}` }
  }
}

/** A successful command is not evidence unless npm returns the exact version. */
export function registryVersion(run, pkg) {
  const id = `${pkg.name}@${pkg.version}`
  const res = run('npm', ['view', id, 'version', '--json', '--registry', REGISTRY, '--prefer-online', '--fetch-retries=0', '--fetch-timeout=15000'])
  if (res.status === 0) {
    let version
    try { version = JSON.parse(res.stdout) } catch { /* invalid response */ }
    if (version === pkg.version) return { state: 'published' }
    return { state: 'error', msg: `respuesta inesperada para ${id}: no coincide la version exacta` }
  }
  const msg = npmErrorMessage(res)
  const data = parseJson(`${res.stdout}\n${res.stderr}`)
  if (data?.error?.code === 'E404' || /\b(?:code\s+)?E404\b/i.test(msg)) return { state: 'missing', msg }
  return { state: 'error', msg }
}

export function stagedConflict(msg) {
  return /cannot (?:publish|stage) over (?:a |the )?previously staged version/i.test(msg)
}

async function confirmVersion(checkPublic, pkg, tgzPath, sleep, attempts, delayMs) {
  let result
  for (let i = 0; i < attempts; i++) {
    result = await checkPublic(pkg, tgzPath)
    if (result.state === 'published') return result
    if (i + 1 < attempts) await sleep(delayMs)
  }
  return result
}

// Do not advertise an existing tag pointing at an unrelated commit.
function createTag(run, id) {
  const result = run('git', ['tag', id])
  if (result.status === 0) return { ok: true }
  if (!/already exists/i.test(result.stderr ?? '')) return { ok: false, msg: npmErrorMessage(result) }
  const existing = run('git', ['rev-list', '-n', '1', `refs/tags/${id}`])
  const head = run('git', ['rev-parse', 'HEAD'])
  if (existing.status === 0 && head.status === 0 && existing.stdout.trim() && existing.stdout.trim() === head.stdout.trim()) return { ok: true }
  return { ok: false, msg: 'el tag existente no apunta al commit actual; revisarlo manualmente' }
}

/** Ejecucion real de un comando; en tests se inyecta un doble. */
export function defaultRun(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, {
    cwd: opts.cwd,
    env: opts.env ? { ...process.env, ...opts.env } : process.env,
    encoding: 'utf8',
    shell: process.platform === 'win32',
    maxBuffer: 64 * 1024 * 1024,
  })
  return { status: r.status ?? 1, stdout: r.stdout ?? '', stderr: r.stderr ?? '', error: r.error }
}

/** Extrae el primer JSON (objeto o array) de una salida que puede traer avisos. */
export function parseJson(text) {
  if (!text) return undefined
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== '{' && text[i] !== '[') continue
    for (let j = text.length; j > i; j--) {
      const c = text[j - 1]
      if (c !== '}' && c !== ']') continue
      try { return JSON.parse(text.slice(i, j)) } catch { /* seguir */ }
    }
  }
  return undefined
}

/** Mensaje real de npm (codigo + resumen/detalle), nunca "undefined". */
export function npmErrorMessage(res) {
  const out = `${res.stdout ?? ''}\n${res.stderr ?? ''}`
  const json = parseJson(out)
  const err = json && typeof json === 'object' ? (json.error ?? json) : undefined
  const parts = []
  if (err && typeof err === 'object' && (err.code || err.summary || err.detail)) {
    if (err.code) parts.push(`[${err.code}]`)
    if (err.summary) parts.push(String(err.summary))
    if (err.detail && err.detail !== err.summary) parts.push(String(err.detail))
  }
  if (parts.length) return parts.join(' ')
  const lines = out.split('\n').map((l) => l.trim()).filter((l) => l && !/^npm warn/i.test(l))
  const npmErr = lines.filter((l) => /^npm (error|ERR!)/i.test(l)).map((l) => l.replace(/^npm (error|ERR!)\s*/i, ''))
  const text = (npmErr.length ? npmErr : lines).join(' | ').slice(0, 1500)
  return text || (res.error ? String(res.error.message) : `npm termino con codigo ${res.status} sin salida`)
}

/** Errores del intento directo que justifican caer a staging (politica, no un fallo real). */
export function needsStaging(msg) {
  return /E_STAGE_REQUIRED|staging area|stage publish|\bE40[134]\b|\b40[134]\b/i.test(msg)
}

export function alreadyPublishedError(msg) {
  return /cannot publish over the previously published version/i.test(msg)
}

/** Dist-tag requerido por npm para prereleases (1.2.0-next.3 -> next). */
export function distTag(version) {
  const m = /-([0-9A-Za-z]+)/.exec(version)
  return m ? m[1] : undefined
}

/** Orden topologico (dependencias internas primero); tolera ciclos. */
export function sortByDeps(pkgs) {
  const byName = new Map(pkgs.map((p) => [p.name, p]))
  const done = new Set()
  const visiting = new Set()
  const out = []
  const visit = (p) => {
    if (done.has(p.name) || visiting.has(p.name)) return
    visiting.add(p.name)
    const deps = Object.keys({ ...p.dependencies, ...p.optionalDependencies, ...p.peerDependencies })
    for (const d of deps.sort()) if (byName.has(d)) visit(byName.get(d))
    visiting.delete(p.name)
    done.add(p.name)
    out.push(p)
  }
  for (const p of [...pkgs].sort((a, b) => a.name.localeCompare(b.name))) visit(p)
  return out
}

function collectStages(node, acc = []) {
  if (Array.isArray(node)) node.forEach((n) => collectStages(n, acc))
  else if (node && typeof node === 'object') {
    if (typeof node.version === 'string') acc.push(node)
    else Object.values(node).forEach((n) => collectStages(n, acc))
  }
  return acc
}

/** Paquetes publicos del workspace, con sus dependencias leidas de package.json. */
export function listPackages(run) {
  const r = run('pnpm', ['-r', 'ls', '--depth', '-1', '--json'])
  const json = r.status === 0 ? parseJson(r.stdout) : undefined
  if (!Array.isArray(json)) throw new Error(`no pude listar el workspace: ${npmErrorMessage(r)}`)
  return json
    .filter((p) => p.name && p.version && !p.private)
    .filter((p, i, a) => a.findIndex((q) => q.name === p.name) === i)
    .map((p) => {
      const m = JSON.parse(readFileSync(join(p.path, 'package.json'), 'utf8'))
      return { ...p, dependencies: m.dependencies, optionalDependencies: m.optionalDependencies, peerDependencies: m.peerDependencies }
    })
}

export async function main({
  run = defaultRun,
  log = console.log,
  summaryFile = process.env.GITHUB_STEP_SUMMARY,
  dryRun = process.env.DRY_RUN === '1' || process.argv.includes('--dry-run'),
  packages,
  stageToken = process.env.NPM_STAGE_TOKEN,
  sleep = wait,
  verifyAttempts = 4,
  verifyDelayMs = 3000,
  checkPublic = verifyPublic,
} = {}) {
  const pkgs = sortByDeps(packages ?? listPackages(run))
  const direct = []
  const staged = []
  const pending = []
  const published = []
  const failed = []
  const known = new Set(pkgs.map((p) => p.name))
  const confirmed = new Set()

  for (const pkg of pkgs) {
    const id = `${pkg.name}@${pkg.version}`
    // 1) ya publicada? (misma comprobacion que `changeset publish`)
    const view = registryVersion(run, pkg)
    if (view.state === 'published') {
      published.push(id)
      confirmed.add(pkg.name)
      log(`= ${id} ya publicado, omitido`)
      continue
    }

    // Do not publish a new dependent against an internal version whose own
    // release is pending or failed. Existing public packages were skipped above.
    const deps = Object.keys({ ...pkg.dependencies, ...pkg.optionalDependencies, ...pkg.peerDependencies })
      .filter((name) => name !== pkg.name && known.has(name) && !confirmed.has(name))
    if (deps.length) {
      const msg = `dependencias internas aun no confirmadas: ${deps.join(', ')}`
      failed.push({ id, step: 'dependencias', msg })
      log(`x ${id} ${msg}`)
      continue
    }
    if (view.state === 'error') {
      const msg = view.msg
      failed.push({ id, step: 'npm view', msg })
      log(`x ${id} no pude consultar el registro: ${msg}`)
      continue
    }

    // 2) ya hay etapa pendiente?
    const list = run('npm', ['stage', 'list', pkg.name, '--json', '--registry', REGISTRY])
    const stages = list.status === 0 ? parseJson(list.stdout) : undefined
    if (stages && typeof stages === 'object') {
      const mine = collectStages(stages).filter(
        (s) => s.version === pkg.version && !DEAD_STATUSES.has(String(s.status ?? '').toLowerCase()),
      )
      if (mine.length) {
        const stageId = mine[0].stageId ?? mine[0].id
        pending.push({ id, stageId, status: mine[0].status })
        log(`= ${id} ya tiene etapa pendiente (${stageId ?? '?'}, ${mine[0].status ?? '?'}), omitido`)
        continue
      }
    } else {
      log(`! ${pkg.name}: no pude consultar etapas (${list.status === 0 ? 'respuesta inesperada' : npmErrorMessage(list)}); el registro rechazara una etapa duplicada`)
    }

    if (dryRun) {
      log(`~ ${id} se prepararia (dry-run)`)
      continue
    }

    // 3) empaquetar (resuelve workspace:* y publishConfig) y preparar
    const dir = mkdtempSync(join(tmpdir(), 'stage-'))
    try {
      const pack = run('pnpm', ['pack', '--pack-destination', dir], { cwd: pkg.path })
      const tgz = pack.status === 0 ? readdirSync(dir).find((f) => f.endsWith('.tgz')) : undefined
      if (!tgz) {
        const msg = npmErrorMessage(pack)
        failed.push({ id, step: 'pnpm pack', msg })
        log(`x ${id} fallo el empaquetado: ${msg}`)
        continue
      }
      const tag = distTag(pkg.version)
      const tgzPath = join(dir, tgz)
      const extra = tag ? ['--tag', tag] : []

      // 1) intento directo (solo OIDC: entorno ambiente, sin NPM_STAGE_TOKEN)
      const pub = run('npm', ['publish', tgzPath, '--access', 'public', '--registry', REGISTRY, ...extra], { cwd: pkg.path })
      if (pub.status === 0 || alreadyPublishedError(npmErrorMessage(pub))) {
        const verified = await confirmVersion(checkPublic, pkg, tgzPath, sleep, Math.max(1, verifyAttempts), verifyDelayMs)
        if (verified.state !== 'published') {
          const msg = `npm no confirmo la version publica tras ${Math.max(1, verifyAttempts)} consultas: ${verified.msg}; verificar staging o el registro antes de reintentar`
          failed.push({ id, step: 'verificar registro', msg })
          log(`x ${id} ${msg}`)
          continue
        }
        confirmed.add(pkg.name)
        if (pub.status !== 0) {
          // A concurrent publisher may have uploaded different bytes. Its
          // version exists but we cannot attribute it to this commit.
          published.push(id)
          failed.push({ id, step: 'git tag', msg: 'version publicada por otro proceso; verificar su origen antes de etiquetar' })
          log(`! ${id} ya existe en npm; origen no verificado, sin tag`)
          continue
        }
        direct.push(id)
        log(`+ ${id} confirmado en el registro publico`)
        const t = createTag(run, id)
        if (t.ok) log(`New tag: ${id}`)
        else {
          failed.push({ id, step: 'git tag', msg: t.msg })
          log(`x ${id}: no pude crear el tag git: ${t.msg}`)
        }
        continue
      }
      const directMsg = npmErrorMessage(pub)
      if (stagedConflict(directMsg)) {
        pending.push({ id, status: 'staged (confirmado por conflicto npm)' })
        log(`= ${id} ya tiene una etapa pendiente; no se volvio a publicar`)
        continue
      }
      if (!needsStaging(directMsg)) {
        failed.push({ id, step: 'npm publish', msg: directMsg })
        log(`x ${id} fallo la publicacion directa: ${directMsg}`)
        continue
      }
      log(`~ ${id} publicacion directa no disponible (${directMsg}); preparo en staging`)

      // 2) fallback: staging, con token si existe
      const env = stageToken ? { NODE_AUTH_TOKEN: stageToken, NPM_TOKEN: stageToken } : undefined
      const res = run('npm', ['stage', 'publish', tgzPath, '--access', 'public', '--json', '--registry', REGISTRY, ...extra], { cwd: pkg.path, env })
      if (res.status !== 0) {
        const msg = npmErrorMessage(res)
        if (stagedConflict(msg)) {
          pending.push({ id, status: 'staged (confirmado por conflicto npm)' })
          log(`= ${id} ya tiene una etapa pendiente; no se creo otra`)
          continue
        }
        failed.push({ id, step: 'npm stage publish', msg: `${msg} (publicacion directa: ${directMsg})` })
        log(`x ${id} fallo al preparar: ${msg}`)
        continue
      }
      const json = parseJson(res.stdout) ?? {}
      const stageId = json.stageId ?? json.id ?? json.stage?.stageId
      staged.push({ id, stageId })
      log(`+ ${id} preparado en staging (stageId ${stageId ?? 'desconocido'})`)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }

  const lines = ['## Release npm', '']
  if (direct.length) {
    lines.push('### Publicados directo (OIDC)', '')
    direct.forEach((d) => lines.push('- `' + d + '`'))
    lines.push('')
  }
  if (staged.length) {
    lines.push('### Preparados (pendientes de aprobacion humana)', '', '| Paquete | stageId |', '|---|---|')
    staged.forEach((s) => lines.push(`| \`${s.id}\` | \`${s.stageId ?? '?'}\` |`))
    lines.push('', 'Aprobar con 2FA en npmjs.com -> Staged Packages (o `npm stage approve <stageId>`).', '')
  }
  if (pending.length) {
    lines.push('### Ya tenian etapa pendiente (no duplicados)', '')
    pending.forEach((s) => lines.push(`- \`${s.id}\` stageId \`${s.stageId ?? '?'}\` (${s.status ?? '?'})`))
    lines.push('')
  }
  if (failed.length) {
    lines.push('### Fallaron', '', '| Paquete | Paso | Mensaje de npm |', '|---|---|---|')
    failed.forEach((f) => lines.push(`| \`${f.id}\` | ${f.step} | ${f.msg.replace(/\|/g, '\\|').replace(/\n/g, ' ')} |`))
    lines.push('')
  }
  if (!direct.length && !staged.length && !pending.length && !failed.length) lines.push('Nada que preparar: todas las versiones ya estan publicadas.', '')
  lines.push(`Ya publicados (omitidos): ${published.length}`)
  const summary = lines.join('\n') + '\n'
  log('\n' + summary)
  if (summaryFile) {
    try { appendFileSync(summaryFile, summary) } catch (e) { log(`! no pude escribir el resumen: ${e.message}`) }
  }
  return { direct, staged, pending, published, failed, exitCode: failed.length || staged.length || pending.length ? 1 : 0 }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    process.exit((await main()).exitCode)
  } catch (e) {
    console.error(`publish-staged: ${e.message}`)
    process.exit(1)
  }
}
