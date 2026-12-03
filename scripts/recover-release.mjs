// Recover an interrupted release only from npm-verified provenance and bytes.
import { createHash } from 'node:crypto'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { isAbsolute, join, relative, sep } from 'node:path'

const REGISTRY = 'https://registry.npmjs.org/'
const REPO = 'https://github.com/asteby/metacore-sdk'
const WORKFLOW = '.github/workflows/release-npm.yml'
const PROVENANCE = 'https://slsa.dev/provenance/v1'
const MAX_BYTES = 100 * 1024 * 1024
class IntegrityError extends Error {}

// npm audit signatures verifies registry signatures, Sigstore and the SLSA
// bundle. Inspect only its verified output; a raw registry assertion is not proof.
export function verifiedOrigin(audit, pkg, digest) {
  const entries = (audit.verified ?? []).filter((x) => x.name === pkg.name && x.version === pkg.version && x.registry === REGISTRY)
  if (entries.length !== 1 || (audit.invalid ?? []).length || (audit.missing ?? []).length) throw new Error('firma o atestacion npm no verificada')
  const matches = []
  for (const item of entries[0].attestationBundles ?? []) {
    if (item.predicateType !== PROVENANCE) continue
    let statement
    try { statement = JSON.parse(Buffer.from(item.bundle.dsseEnvelope.payload, 'base64').toString('utf8')) } catch { continue }
    const def = statement.predicate?.buildDefinition
    const wf = def?.externalParameters?.workflow
    const subject = `pkg:npm/${encodeURIComponent('@asteby')}/${pkg.name.slice('@asteby/'.length)}@${pkg.version}`
    if (statement.predicateType !== PROVENANCE || !statement.subject?.some((s) => s.name === subject && s.digest?.sha512 === digest)) continue
    if (def?.buildType !== 'https://slsa-framework.github.io/github-actions-buildtypes/workflow/v1' || wf?.repository !== REPO || wf?.path !== WORKFLOW || wf?.ref !== 'refs/heads/main') continue
    for (const dep of def.resolvedDependencies ?? []) {
      if (dep.uri === `git+${REPO}@refs/heads/main` && /^[a-f0-9]{40}$/.test(dep.digest?.gitCommit ?? '')) matches.push(dep.digest.gitCommit)
    }
  }
  if (new Set(matches).size !== 1) throw new Error('procedencia SLSA esperada ausente o ambigua')
  return matches[0]
}

async function publicBytes(pkg, fetchImpl) {
  const opts = () => ({ signal: AbortSignal.timeout(30000), redirect: 'error' })
  const res = await fetchImpl(`${REGISTRY}${encodeURIComponent(pkg.name)}/${encodeURIComponent(pkg.version)}`, { ...opts(), headers: { 'cache-control': 'no-cache', accept: 'application/json' } })
  if (!res.ok) throw new Error(`registro HTTP ${res.status}`)
  const manifest = await res.json()
  if (manifest.name !== pkg.name || manifest.version !== pkg.version) throw new IntegrityError('nombre o version no coinciden')
  const url = new URL(manifest.dist?.tarball)
  if (url.origin !== 'https://registry.npmjs.org' || url.username || url.password) throw new IntegrityError('tarball fuera del registro publico')
  const response = await fetchImpl(url.href, opts())
  if (!response.ok || !response.body) throw new Error(`tarball HTTP ${response.status}`)
  const hash = createHash('sha512')
  let size = 0
  for await (const chunk of response.body) {
    size += chunk.length
    if (size > MAX_BYTES) throw new Error('tarball excede el limite de 100 MiB')
    hash.update(chunk)
  }
  const bytes = hash.digest()
  if (!String(manifest.dist.integrity ?? '').split(/\s+/).includes(`sha512-${bytes.toString('base64')}`)) throw new IntegrityError('integridad del tarball no coincide')
  return bytes.toString('hex')
}

export async function recoverPublishedTag({ pkg, run, createTag, fetchImpl = fetch, repoRoot = process.cwd() }) {
  const id = `${pkg.name}@${pkg.version}`
  const tag = run('git', ['show-ref', '--verify', '--quiet', `refs/tags/${id}`])
  if (tag.status === 0) return { tagged: false }
  if (tag.status !== 1) return { error: 'no se pudo consultar el tag existente' }
  if (!/^@asteby\/[a-z0-9][a-z0-9._-]*$/.test(pkg.name)) return { warning: 'nombre de paquete no admitido para recuperacion automatica' }
  const dir = mkdtempSync(join(tmpdir(), 'npm-release-proof-'))
  let tagging = false
  try {
    const digest = await publicBytes(pkg, fetchImpl)
    const mod = join(dir, 'node_modules', ...pkg.name.split('/'))
    mkdirSync(mod, { recursive: true })
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'release-proof', version: '1.0.0', private: true, dependencies: { [pkg.name]: pkg.version } }))
    // Arborist needs an installed node. This minimal manifest has no scripts or
    // transitive dependencies; npm verifies the registry's signed attestation.
    writeFileSync(join(mod, 'package.json'), JSON.stringify({ name: pkg.name, version: pkg.version }))
    const audit = run('npm', ['audit', 'signatures', '--json', '--include-attestations', '--registry', REGISTRY], { cwd: dir, timeout: 90000 })
    let auditData
    try { auditData = JSON.parse(audit.stdout) } catch { /* npm may fail without JSON */ }
    if (Array.isArray(auditData?.invalid) && auditData.invalid.length) throw new IntegrityError('npm detecto firmas o atestaciones invalidas')
    if (audit.status !== 0) throw new Error('npm no pudo verificar firmas y procedencia')
    const commit = verifiedOrigin(auditData, pkg, digest)
    const path = relative(repoRoot, pkg.path).split(sep).join('/')
    if (!path || path.startsWith('../') || isAbsolute(path)) throw new Error('ruta del paquete fuera del repositorio')
    if (run('git', ['merge-base', '--is-ancestor', commit, 'HEAD']).status !== 0) throw new Error('commit de procedencia no pertenece a la historia actual')
    const source = run('git', ['show', `${commit}:${path}/package.json`])
    if (source.status !== 0) throw new Error('manifiesto del commit de origen no disponible')
    const original = JSON.parse(source.stdout)
    if (original.name !== pkg.name || original.version !== pkg.version) throw new Error('version del commit de origen no coincide')
    tagging = true
    const result = createTag(run, id, commit)
    if (!result.ok) throw new Error(result.msg)
    return { tagged: true, commit }
  } catch (e) {
    const message = `tag sin recuperar; revisar procedencia e integridad: ${e.message}`
    return tagging || e instanceof IntegrityError ? { error: message } : { warning: message }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
