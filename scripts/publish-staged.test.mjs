// Ejecutar: node --test scripts/publish-staged.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { writeFileSync, readFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { main as releaseMain, defaultRun, registryVersion, verifyPublic, confirmVersion, createTag, npmErrorMessage, distTag, sortByDeps, parseJson, needsStaging } from './publish-staged.mjs'
import { recoverPublishedTag, verifiedOrigin } from './recover-release.mjs'

const main = (options) => {
  let elapsed = 0
  return releaseMain({ verifyMaxWaitMs: 30, verifyInitialDelayMs: 10, verifyMaxDelayMs: 10, ...options,
    now: options.now ?? (() => elapsed),
    sleep: async (ms) => { elapsed += ms; await options.sleep?.(ms) },
    checkPublic: options.checkPublic ?? (async (pkg) => registryVersion(options.run, pkg)),
    recoverTag: options.recoverTag ?? (async () => ({})),
  })
}

const ok = (stdout = '') => ({ status: 0, stdout, stderr: '' })
const fail = (stdout = '', stderr = '') => ({ status: 1, stdout, stderr })

/** npm/pnpm simulado: `handlers` mapea "npm view", "npm stage list", ... a funciones. */
function fakeRun(handlers, calls = []) {
  return (cmd, args, opts) => {
    calls.push([cmd, ...args])
    const key = cmd === 'npm' && args[0] === 'stage' ? `npm stage ${args[1]}` : `${cmd} ${args[0]}`
    const h = handlers[key]
    if (!h) throw new Error(`comando no simulado: ${key}`)
    return h(args, opts)
  }
}

const pkg = (name, version, extra = {}) => ({ name, version, path: '/x/' + name, ...extra })

// pnpm pack simulado: crea el .tgz en --pack-destination
function pnpmPack(args) {
  const dest = args[args.indexOf('--pack-destination') + 1]
  writeFileSync(join(dest, 'pkg-1.0.0.tgz'), 'x')
  return ok('pkg-1.0.0.tgz')
}

const STAGE_REQ = fail('{"error":{"code":"E_STAGE_REQUIRED","summary":"This token can only publish to a staging area."}}')
const gitTag = () => ok()
const E404 = fail('{"error":{"code":"E404","summary":"Not Found"}}')

test('parseJson ignora avisos previos', async () => {
  assert.deepEqual(parseJson('npm warn algo\n{"a":1}\n'), { a: 1 })
  assert.equal(parseJson('sin json'), undefined)
})

test('npmErrorMessage usa el JSON de npm y nunca devuelve "undefined"', async () => {
  const m = npmErrorMessage(fail('{"error":{"code":"E_STAGE_REQUIRED","summary":"This token can only publish to a staging area.","detail":"use npm stage publish"}}'))
  assert.match(m, /E_STAGE_REQUIRED/)
  assert.match(m, /staging area/)
  assert.doesNotMatch(npmErrorMessage(fail('', 'npm error code E403\nnpm error 403 Forbidden')), /undefined/)
  assert.match(npmErrorMessage(fail('', 'npm warn x\nnpm error code E403\nnpm error 403 Forbidden')), /E403.*403 Forbidden/)
  assert.match(npmErrorMessage({ status: 1, stdout: '', stderr: '' }), /codigo 1/)
})

test('distTag', async () => {
  assert.equal(distTag('1.2.3'), undefined)
  assert.equal(distTag('0.3.0-next.1'), 'next')
})

test('sortByDeps pone dependencias internas primero', async () => {
  const out = sortByDeps([
    pkg('@a/ui', '1.0.0', { dependencies: { '@a/theme': 'workspace:*' } }),
    pkg('@a/theme', '1.0.0'),
  ])
  assert.deepEqual(out.map((p) => p.name), ['@a/theme', '@a/ui'])
})

test('prepara paquetes sin publicar, omite publicados y etapas pendientes, y continua tras un fallo', async () => {
  const calls = []
  const dir = mkdtempSync(join(tmpdir(), 'ps-test-'))
  const summaryFile = join(dir, 'summary.md')
  const logs = []
  const run = fakeRun({
    'npm view': (a) => (a[1] === '@a/pub@1.0.0' ? ok('"1.0.0"') : E404),
    'npm stage list': (a) => {
      if (a[2] === '@a/pend') return ok('[{"stageId":"s-old","version":"1.0.0","status":"validating"}]')
      if (a[2] === '@a/dead') return ok('[{"stageId":"s-dead","version":"1.0.0","status":"rejected"}]')
      return ok('[]')
    },
    'pnpm pack': pnpmPack,
    'npm publish': () => STAGE_REQ,
    'git tag': gitTag,
    'npm stage publish': (a, o) =>
      o.cwd.endsWith('/x')
        ? fail('{"error":{"code":"E403","summary":"Forbidden","detail":"no tienes permiso"}}')
        : ok('{"stageId":"s-' + calls.length + '"}'),
  }, calls)
  const packages = [pkg('@a/pub', '1.0.0'), pkg('@a/pend', '1.0.0'), pkg('@a/dead', '1.0.0'), pkg('@a/new', '2.0.0'), pkg('@a/x', '1.0.0')]
  const r = await main({ run, packages, summaryFile, log: (l) => logs.push(l), dryRun: false })

  assert.deepEqual(r.published, ['@a/pub@1.0.0'])
  assert.deepEqual(r.pending.map((p) => p.stageId), ['s-old'])
  assert.equal(r.staged.length, 2) // dead (se vuelve a preparar) + new
  assert.equal(r.failed.length, 1)
  assert.match(r.failed[0].msg, /E403.*Forbidden.*no tienes permiso/)
  assert.equal(r.exitCode, 1)
  const summary = readFileSync(summaryFile, 'utf8')
  assert.match(summary, /@a\/new@2\.0\.0/)
  assert.match(summary, /Fallaron/)
  assert.match(summary, /E403/)
  assert.ok(logs.every((l) => !/^New tag:/m.test(l)), 'no debe emitir New tag:')
  const pub = calls.find((c) => c[0] === 'npm' && c[1] === 'stage' && c[2] === 'publish')
  assert.ok(pub.includes('--access') && pub.includes('public') && pub[3].endsWith('.tgz'))
})

test('prerelease agrega --tag', async () => {
  const calls = []
  const run = fakeRun({
    'npm view': () => E404,
    'npm stage list': () => ok('[]'),
    'pnpm pack': pnpmPack,
    'npm publish': () => STAGE_REQ,
    'git tag': gitTag,
    'npm stage publish': () => ok('{"stageId":"s1"}'),
  }, calls)
  const r = await main({ run, packages: [pkg('@a/p', '1.0.0-next.1')], summaryFile: null, log() {}, dryRun: false })
  assert.equal(r.exitCode, 1) // staged is not yet a completed release
  const pub = calls.find((c) => c[1] === 'stage' && c[2] === 'publish')
  assert.deepEqual(pub.slice(-2), ['--tag', 'next'])
})

test('idempotente: segunda corrida no vuelve a preparar', async () => {
  const calls = []
  const run = fakeRun({
    'npm view': () => E404,
    'npm publish': () => STAGE_REQ,
    'npm stage list': () => ok('[{"id":"s1","version":"1.0.0","status":"validating"}]'),
  }, calls)
  const r = await main({ run, packages: [pkg('@a/p', '1.0.0')], summaryFile: null, log() {}, dryRun: false })
  assert.equal(r.exitCode, 1) // still awaiting approval
  assert.equal(r.pending.length, 1)
  assert.ok(!calls.some((c) => c[1] === 'publish' || c[2] === 'publish'))
})

test('error de red en npm view cuenta como fallo, no como "no publicado"', async () => {
  const run = fakeRun({ 'npm view': () => fail('', 'npm error code ETIMEDOUT') })
  const r = await main({ run, packages: [pkg('@a/p', '1.0.0')], summaryFile: null, log() {}, dryRun: false })
  assert.equal(r.exitCode, 1)
  assert.match(r.failed[0].msg, /ETIMEDOUT/)
})

test('dry-run no empaqueta ni prepara', async () => {
  const calls = []
  const run = fakeRun({ 'npm view': () => E404, 'npm stage list': () => ok('[]') }, calls)
  const r = await main({ run, packages: [pkg('@a/p', '1.0.0')], summaryFile: null, log() {}, dryRun: true })
  assert.equal(r.exitCode, 0)
  assert.equal(calls.length, 2)
})

test('directo OK: publica por OIDC, crea tag, imprime New tag y no toca staging', async () => {
  const calls = []
  const logs = []
  const envs = []
  let views = 0
  const run = fakeRun({
    'npm view': () => ++views === 1 ? E404 : ok('"1.0.0"'),
    'npm stage list': () => ok('[]'),
    'pnpm pack': pnpmPack,
    'npm publish': (a, o) => { envs.push(o.env); return ok('+ @a/p@1.0.0') },
    'git tag': gitTag,
  }, calls)
  const r = await main({ run, packages: [pkg('@a/p', '1.0.0')], summaryFile: null, log: (l) => logs.push(l), dryRun: false, stageToken: 'SECRET' })
  assert.deepEqual(r.direct, ['@a/p@1.0.0'])
  assert.equal(r.exitCode, 0)
  assert.ok(logs.includes('New tag: @a/p@1.0.0'))
  assert.deepEqual(calls.find((c) => c[0] === 'git'), ['git', 'tag', '@a/p@1.0.0'])
  assert.ok(!calls.some((c) => c[1] === 'stage' && c[2] === 'publish'))
  assert.equal(envs[0], undefined, 'el intento directo no lleva el token')
  assert.equal(views, 2, 'verifica en el registro antes de etiquetar')
})

test('directo con E_STAGE_REQUIRED cae a staging con token y sin New tag', async () => {
  const calls = []
  const logs = []
  const envs = []
  const run = fakeRun({
    'npm view': () => E404,
    'npm stage list': () => ok('[]'),
    'pnpm pack': pnpmPack,
    'npm publish': () => STAGE_REQ,
    'npm stage publish': (a, o) => { envs.push(o.env); return ok('{"stageId":"s9"}') },
    'git tag': gitTag,
  }, calls)
  const r = await main({ run, packages: [pkg('@a/p', '1.0.0')], summaryFile: null, log: (l) => logs.push(l), dryRun: false, stageToken: 'SECRET' })
  assert.deepEqual(r.staged, [{ id: '@a/p@1.0.0', stageId: 's9' }])
  assert.equal(r.exitCode, 1)
  assert.equal(envs[0].NODE_AUTH_TOKEN, 'SECRET')
  assert.ok(logs.every((l) => !/^New tag:/.test(l)))
  assert.ok(!calls.some((c) => c[0] === 'git'))
})

test('error ajeno en el directo no cae a staging', async () => {
  const calls = []
  const run = fakeRun({
    'npm view': () => E404,
    'npm stage list': () => ok('[]'),
    'pnpm pack': pnpmPack,
    'npm publish': () => fail('{"error":{"code":"EPUBLISHCONFLICT","summary":"boom raro"}}'),
  }, calls)
  const r = await main({ run, packages: [pkg('@a/p', '1.0.0')], summaryFile: null, log() {}, dryRun: false })
  assert.equal(r.exitCode, 1)
  assert.match(r.failed[0].msg, /boom raro/)
  assert.ok(!calls.some((c) => c[1] === 'stage' && c[2] === 'publish'))
})

test('needsStaging reconoce politica/autenticacion', async () => {
  assert.ok(needsStaging('[E_STAGE_REQUIRED] x'))
  assert.ok(needsStaging('[E403] Forbidden'))
  assert.ok(needsStaging('npm error code E404'))
  assert.ok(!needsStaging('[ETIMEDOUT] red'))
})

test('exit 0 de npm publish con 404 persistente no crea tag ni afirma publicacion', async () => {
  const calls = [], logs = []
  const run = fakeRun({
    'npm view': () => E404,
    'npm stage list': () => fail('{"error":{"code":"E401","summary":"invalid token"}}'),
    'pnpm pack': pnpmPack,
    'npm publish': () => ok('+ @a/p@1.0.0'),
  }, calls)
  const r = await main({ run, packages: [pkg('@a/p', '1.0.0')], summaryFile: null, log: (s) => logs.push(s), dryRun: false })
  assert.equal(r.exitCode, 1)
  assert.equal(r.direct.length, 0)
  assert.equal(r.failed[0].step, 'verificar registro')
  assert.equal(calls.filter((c) => c[1] === 'view').length, 4)
  assert.ok(calls.filter((c) => c[1] === 'view').every((c) => c.includes('--prefer-online') && c.includes('https://registry.npmjs.org/')))
  assert.ok(!calls.some((c) => c[0] === 'git' || c[2] === 'publish'))
  assert.ok(!logs.some((s) => s.includes('New tag:')))
})

test('propagacion tardia se reintenta antes de generar el tag', async () => {
  const calls = [], sleeps = [], logs = []
  let views = 0
  const run = fakeRun({
    'npm view': () => ++views < 4 ? E404 : ok('"1.0.0"'),
    'npm stage list': () => ok('[]'),
    'pnpm pack': pnpmPack,
    'npm publish': () => ok(),
    'git tag': gitTag,
  }, calls)
  const r = await main({ run, packages: [pkg('@a/p', '1.0.0')], summaryFile: null, log: (s) => logs.push(s), dryRun: false, sleep: (ms) => sleeps.push(ms) })
  assert.equal(r.exitCode, 0)
  assert.deepEqual(sleeps, [10, 10])
  assert.ok(logs.includes('New tag: @a/p@1.0.0'))
  assert.ok(calls.findIndex((c) => c[0] === 'git') > calls.findLastIndex((c) => c[1] === 'view'))
})

test('respuestas incorrectas y errores de red no prueban publicacion', async () => {
  for (const response of [ok('"9.9.9"'), ok('garbage'), ok(''), fail('', 'npm error code ETIMEDOUT')]) {
    let views = 0
    const calls = []
    const run = fakeRun({
      'npm view': () => ++views === 1 ? E404 : response,
      'npm stage list': () => ok('[]'),
      'pnpm pack': pnpmPack,
      'npm publish': () => ok(),
    }, calls)
    const r = await main({ run, packages: [pkg('@a/p', '1.0.0')], summaryFile: null, log() {}, dryRun: false, verifyMaxWaitMs: 20 })
    assert.equal(r.failed[0].step, 'verificar registro')
    assert.ok(!calls.some((c) => c[0] === 'git'))
  }
})

test('E409 de version staged se informa pendiente incluso si stage list falla', async () => {
  for (const fallback of [false, true]) {
    const calls = []
    const conflict = fail('{"error":{"code":"E409","summary":"Cannot publish over previously staged version \\"1.0.0\\"."}}')
    const run = fakeRun({
      'npm view': () => E404,
      'npm stage list': () => fail('{"error":{"code":"E401"}}'),
      'pnpm pack': pnpmPack,
      'npm publish': () => fallback ? STAGE_REQ : conflict,
      'npm stage publish': () => conflict,
    }, calls)
    const r = await main({ run, packages: [pkg('@a/p', '1.0.0')], summaryFile: null, log() {}, dryRun: false })
    assert.equal(r.pending.length, 1)
    assert.equal(r.failed.length, 0)
    assert.equal(r.exitCode, 1)
    assert.ok(!calls.some((c) => c[0] === 'git'))
  }
})

test('un conflicto de version publicada requiere verificacion y no etiqueta origen desconocido', async () => {
  let views = 0
  const calls = []
  const run = fakeRun({
    'npm view': () => ++views === 1 ? E404 : ok('"1.0.0"'),
    'npm stage list': () => ok('[]'),
    'pnpm pack': pnpmPack,
    'npm publish': () => fail('', 'npm error Cannot publish over the previously published version'),
  }, calls)
  const r = await main({ run, packages: [pkg('@a/p', '1.0.0')], summaryFile: null, log() {}, dryRun: false, sleep() {} })
  assert.equal(r.exitCode, 1)
  assert.equal(r.published.length, 1)
  assert.ok(!calls.some((c) => c[0] === 'git'))
})

test('tag existente en otro commit o error de git no emiten New tag', async () => {
  for (const existing of [true, false]) {
    let views = 0
    const logs = []
    const run = fakeRun({
      'npm view': () => ++views === 1 ? E404 : ok('"1.0.0"'),
      'npm stage list': () => ok('[]'),
      'pnpm pack': pnpmPack,
      'npm publish': () => ok(),
      'git tag': () => existing ? fail('', "fatal: tag 'x' already exists") : fail('', 'fatal: permission denied'),
      'git rev-list': () => ok('old\n'),
      'git rev-parse': () => ok('new\n'),
    })
    const r = await main({ run, packages: [pkg('@a/p', '1.0.0')], summaryFile: null, log: (s) => logs.push(s), dryRun: false })
    assert.equal(r.exitCode, 1)
    assert.equal(r.failed[0].step, 'git tag')
    assert.ok(!logs.some((s) => s.startsWith('New tag:')))
  }
})

test('una dependencia pendiente bloquea publicar el dependiente', async () => {
  const calls = []
  const run = fakeRun({
    'npm view': () => E404,
    'npm stage list': () => ok('[{"version":"1.0.0","status":"validating"}]'),
  }, calls)
  const packages = [pkg('@a/ui', '1.0.0', { dependencies: { '@a/core': 'workspace:*' } }), pkg('@a/core', '1.0.0')]
  const r = await main({ run, packages, summaryFile: null, log() {}, dryRun: false })
  assert.equal(r.pending.length, 1)
  assert.equal(r.failed[0].step, 'dependencias')
  assert.equal(r.exitCode, 1)
  assert.ok(!calls.some((c) => c[1] === 'publish' || c[0] === 'pnpm'))
})

test('una dependencia publica permite preparar el dependiente', async () => {
  const run = fakeRun({
    'npm view': (args) => args[1] === '@a/core@1.0.0' ? ok('"1.0.0"') : E404,
    'npm stage list': () => ok('[]'),
    'pnpm pack': pnpmPack,
    'npm publish': () => STAGE_REQ,
    'npm stage publish': () => ok('{"stageId":"s1"}'),
  })
  const packages = [pkg('@a/ui', '1.0.0', { dependencies: { '@a/core': 'workspace:*' } }), pkg('@a/core', '1.0.0')]
  const r = await main({ run, packages, summaryFile: null, log() {}, dryRun: false })
  assert.deepEqual(r.published, ['@a/core@1.0.0'])
  assert.deepEqual(r.staged, [{ id: '@a/ui@1.0.0', stageId: 's1' }])
  assert.equal(r.failed.length, 0)
})

test('publicacion historica sin procedencia deja aviso y no bloquea una dependencia nueva', async () => {
  const calls = [], logs = []
  const dir = mkdtempSync(join(tmpdir(), 'ps-warning-'))
  const summaryFile = join(dir, 'summary.md')
  const run = fakeRun({
    'npm view': (a) => a[1] === '@a/history@1.0.0' ? ok('"1.0.0"') : E404,
    'npm stage list': () => ok('[]'),
    'pnpm pack': pnpmPack,
    'npm publish': () => STAGE_REQ,
    'npm stage publish': () => ok('{"stageId":"new-stage"}'),
  }, calls)
  const r = await main({ run, packages: [pkg('@a/history', '1.0.0'), pkg('@a/new', '1.0.0', { dependencies: { '@a/history': '^1.0.0' } })], summaryFile, log: (s) => logs.push(s), dryRun: false, recoverTag: async () => ({ warning: 'sin procedencia verificable' }) })
  assert.deepEqual(r.published, ['@a/history@1.0.0'])
  assert.deepEqual(r.staged, [{ id: '@a/new@1.0.0', stageId: 'new-stage' }])
  assert.equal(r.failed.length, 0)
  assert.equal(r.exitCode, 1) // the new stage still needs approval
  assert.equal(r.warnings[0].id, '@a/history@1.0.0')
  assert.match(readFileSync(summaryFile, 'utf8'), /Tags sin recuperar.*revision manual/s)
  assert.equal(calls.filter(c => c[0] === 'npm' && c[1] === 'publish').length, 1)
  assert.ok(!calls.some(c => c[0] === 'git' && c[1] === 'tag'))
  assert.doesNotMatch(logs.join('\n'), /New tag:/)
})

test('aviso de tag historico no falla el job, pero un error real de recuperacion si', async () => {
  const run = fakeRun({ 'npm view': () => ok('"1.0.0"') })
  const options = { run, packages: [pkg('@a/history', '1.0.0')], summaryFile: null, log() {}, dryRun: false }
  const warning = await main({ ...options, recoverTag: async () => ({ warning: 'sin procedencia' }) })
  assert.equal(warning.exitCode, 0)
  assert.equal(warning.warnings.length, 1)
  assert.equal(warning.failed.length, 0)
  const error = await main({ ...options, recoverTag: async () => ({ error: 'integridad no coincide' }) })
  assert.equal(error.exitCode, 1)
  assert.equal(error.failed[0].step, 'recuperar tag')
})

test('tag existente en el mismo commit solo se anuncia tras verificar', async () => {
  let views = 0
  const logs = []
  const run = fakeRun({
    'npm view': () => ++views === 1 ? E404 : ok('"1.0.0"'),
    'npm stage list': () => ok('[]'),
    'pnpm pack': pnpmPack,
    'npm publish': () => ok(),
    'git tag': () => fail('', 'fatal: tag already exists'),
    'git rev-list': () => ok('abc\n'),
    'git rev-parse': () => ok('abc\n'),
  })
  const r = await main({ run, packages: [pkg('@a/p', '1.0.0')], summaryFile: null, log: (s) => logs.push(s), dryRun: false })
  assert.equal(r.exitCode, 0)
  assert.ok(logs.includes('New tag: @a/p@1.0.0'))
})

test('verificacion publica consulta version exacta y confirma integridad y disponibilidad del tarball', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ps-public-'))
  const tgz = join(dir, 'p.tgz')
  writeFileSync(tgz, 'archive')
  const integrity = 'sha512-' + createHash('sha512').update('archive').digest('base64')
  const manifest = { name: '@a/p', version: '1.0.0', dist: { integrity, tarball: 'https://registry.npmjs.org/@a/p/-/p-1.0.0.tgz' } }
  const calls = []
  const fetchImpl = async (url, options) => {
    calls.push([url, options])
    return calls.length === 1 ? { status: 200, ok: true, json: async () => manifest } : { status: 200, ok: true, body: (async function* () { yield Buffer.from('archive') })() }
  }
  const r = await verifyPublic(pkg('@a/p', '1.0.0'), tgz, { fetchImpl })
  assert.equal(r.state, 'published')
  assert.equal(calls[0][0], 'https://registry.npmjs.org/%40a%2Fp/1.0.0')
  assert.equal(calls[0][1].headers['cache-control'], 'no-cache')
  assert.notEqual(calls[1][1].method, 'HEAD')
})

test('verificacion publica falla cerrada ante 404, metadatos, integridad o tarball erroneos', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ps-public-'))
  const tgz = join(dir, 'p.tgz')
  writeFileSync(tgz, 'archive')
  const integrity = 'sha512-' + createHash('sha512').update('archive').digest('base64')
  const valid = { name: '@a/p', version: '1.0.0', dist: { integrity, tarball: 'https://registry.npmjs.org/@a/p/-/p.tgz' } }
  const cases = [
    { status: 404 },
    { manifest: { ...valid, version: '1.0.1' } },
    { manifest: { ...valid, dist: { ...valid.dist, integrity: 'sha512-wrong' } } },
    { manifest: { ...valid, dist: { ...valid.dist, tarball: 'https://other.example/p.tgz' } } },
    { manifest: valid, tarballStatus: 404 },
    { throws: true },
  ]
  for (const c of cases) {
    let calls = 0
    const fetchImpl = async () => {
      calls++
      if (c.throws) throw new Error('network down')
      if (c.status) return { status: c.status, ok: false }
      if (calls === 1) return { status: 200, ok: true, json: async () => c.manifest }
      return { status: c.tarballStatus, ok: false }
    }
    const r = await verifyPublic(pkg('@a/p', '1.0.0'), tgz, { fetchImpl })
    assert.notEqual(r.state, 'published')
    if (!c.tarballStatus) assert.equal(calls, 1)
  }
})

test('sondeo con reloj inyectado cubre mas de seis minutos y limita espera a diez', async () => {
  for (const visibleAt of [390000, Infinity]) {
    let clock = 0
    const delays = [], timeouts = []
    const result = await confirmVersion(async (_p, _path, opts) => {
      timeouts.push(opts.timeoutMs)
      return clock >= visibleAt ? { state: 'published' } : { state: 'missing', msg: '404' }
    }, {}, '', { now: () => clock, sleep: async (ms) => { delays.push(ms); clock += ms }, maxWaitMs: 600000, initialDelayMs: 2000, maxDelayMs: 30000, requestTimeoutMs: 15000 })
    assert.equal(result.state, visibleAt === Infinity ? 'missing' : 'published')
    assert.ok(clock <= 600000)
    if (visibleAt !== Infinity) assert.ok(clock >= 390000)
    else assert.equal(clock, 600000)
    assert.deepEqual(delays.slice(0, 5), [2000, 4000, 8000, 16000, 30000])
    assert.ok(timeouts.every((ms) => ms > 0 && ms <= 15000))
  }
})

test('sondeo limita el timeout a tiempo restante y termina de inmediato en discrepancia fatal', async () => {
  let clock = 0, probes = 0
  const r = await confirmVersion(async (_p, _t, o) => {
    probes++
    assert.equal(o.timeoutMs, 1000)
    return { state: 'fatal', msg: 'integridad' }
  }, {}, '', { now: () => clock, sleep: async (ms) => { clock += ms }, maxWaitMs: 1000, initialDelayMs: 100, maxDelayMs: 100, requestTimeoutMs: 15000 })
  assert.equal(r.state, 'fatal')
  assert.equal(probes, 1)
  assert.equal(clock, 0)
})

test('stage list recibe token solo en su proceso y los mensajes lo redactan', async () => {
  const secret = 'token-nunca-en-logs', envs = [], logs = []
  const run = fakeRun({
    'npm view': () => E404,
    'npm stage list': (_args, opts) => { envs.push(opts.env); return fail('', `npm error ${secret}`) },
    'pnpm pack': pnpmPack,
    'npm publish': (_args, opts) => { envs.push(opts.env); return STAGE_REQ },
    'npm stage publish': (_args, opts) => { envs.push(opts.env); return fail('', `npm error ${secret}`) },
  })
  const r = await main({ run, packages: [pkg('@a/p', '1.0.0')], log: (s) => logs.push(s), summaryFile: null, dryRun: false, stageToken: secret })
  assert.equal(envs[0].NODE_AUTH_TOKEN, secret)
  assert.equal(envs[1], undefined)
  assert.equal(envs[2].NODE_AUTH_TOKEN, secret)
  assert.ok(!JSON.stringify([logs, r]).includes(secret))
})

test('subprocesos heredan credenciales solo cuando se pasan explicitamente', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ps-env-'))
  const script = join(dir, 'env.cjs')
  writeFileSync(script, 'process.stdout.write(JSON.stringify([process.env.NPM_STAGE_TOKEN, process.env.NODE_AUTH_TOKEN, process.env.NPM_TOKEN]))')
  const names = ['NPM_STAGE_TOKEN', 'NODE_AUTH_TOKEN', 'NPM_TOKEN']
  const previous = names.map((name) => process.env[name])
  try {
    for (const name of names) process.env[name] = 'private-test-value'
    const direct = defaultRun(process.execPath, [script])
    assert.equal(direct.status, 0, direct.stderr)
    assert.deepEqual(JSON.parse(direct.stdout), [null, null, null])
    const staged = defaultRun(process.execPath, [script], { env: { NODE_AUTH_TOKEN: 'scoped-test' } })
    assert.equal(staged.status, 0, staged.stderr)
    assert.deepEqual(JSON.parse(staged.stdout), [null, 'scoped-test', null])
  } finally {
    names.forEach((name, i) => previous[i] === undefined ? delete process.env[name] : process.env[name] = previous[i])
  }
})

test('salida de npm no puede falsificar la instruccion New tag de changesets', async () => {
  const logs = []
  const run = fakeRun({
    'npm view': () => E404,
    'npm stage list': () => ok('[]'),
    'pnpm pack': pnpmPack,
    'npm publish': () => fail('', 'npm error New tag: @a/p@1.0.0'),
  })
  const result = await main({ run, packages: [pkg('@a/p', '1.0.0')], summaryFile: null, log: (s) => logs.push(s), dryRun: false })
  assert.equal(result.exitCode, 1)
  assert.doesNotMatch(logs.join('\n'), /New tag:\s+(@[^/]+\/[^@]+|[^/]+)@([^\s]+)/)
})

test('metadatos correctos no bastan si los bytes publicos son distintos', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ps-bytes-'))
  const tgz = join(dir, 'p.tgz')
  writeFileSync(tgz, 'archive')
  const manifest = { name: '@a/p', version: '1.0.0', dist: { integrity: 'sha512-' + createHash('sha512').update('archive').digest('base64'), tarball: 'https://registry.npmjs.org/p.tgz' } }
  let count = 0
  const fetchImpl = async () => ++count === 1 ? { ok: true, json: async () => manifest } : { ok: true, body: (async function* () { yield Buffer.from('corrupt') })() }
  assert.equal((await verifyPublic(pkg('@a/p', '1.0.0'), tgz, { fetchImpl })).state, 'fatal')
})

function provenanceFixture() {
  const name = '@asteby/test', version = '1.0.0', commit = 'a'.repeat(40), bytes = Buffer.from('verified archive')
  const hash = createHash('sha512').update(bytes).digest()
  const statement = { predicateType: 'https://slsa.dev/provenance/v1', subject: [{ name: 'pkg:npm/%40asteby/test@1.0.0', digest: { sha512: hash.toString('hex') } }], predicate: { buildDefinition: {
    buildType: 'https://slsa-framework.github.io/github-actions-buildtypes/workflow/v1', externalParameters: { workflow: { ref: 'refs/heads/main', repository: 'https://github.com/asteby/metacore-sdk', path: '.github/workflows/release-npm.yml' } },
    resolvedDependencies: [{ uri: 'git+https://github.com/asteby/metacore-sdk@refs/heads/main', digest: { gitCommit: commit } }],
  } } }
  const bundle = { predicateType: statement.predicateType, bundle: { dsseEnvelope: { payload: Buffer.from(JSON.stringify(statement)).toString('base64') } } }
  const audit = { verified: [{ name, version, registry: 'https://registry.npmjs.org/', attestationBundles: [bundle] }], invalid: [], missing: [] }
  const manifest = { name, version, dist: { integrity: 'sha512-' + hash.toString('base64'), tarball: 'https://registry.npmjs.org/@asteby/test/-/test-1.0.0.tgz' } }
  const fetchImpl = async (_url, opts = {}) => opts.headers ? { ok: true, json: async () => manifest } : { ok: true, body: (async function* () { yield bytes })() }
  return { name, version, commit, hash, statement, audit, manifest, fetchImpl }
}

test('reanudacion usa integridad y procedencia verificadas para etiquetar el commit original', async () => {
  const f = provenanceFixture(), calls = []
  const root = process.cwd()
  const run = fakeRun({
    'git show-ref': () => fail(),
    'npm audit': () => ok(JSON.stringify(f.audit)),
    'git merge-base': () => ok(),
    'git show': () => ok(JSON.stringify({ name: f.name, version: f.version })),
    'git tag': () => ok(),
  }, calls)
  const pkgInfo = { name: f.name, version: f.version, path: join(root, 'packages', 'test') }
  const r = await recoverPublishedTag({ pkg: pkgInfo, run, createTag, fetchImpl: f.fetchImpl, repoRoot: root })
  assert.deepEqual(r, { tagged: true, commit: f.commit })
  assert.deepEqual(calls.find((c) => c[1] === 'tag'), ['git', 'tag', `${f.name}@${f.version}`, f.commit])
  assert.ok(calls.some((c) => c[1] === 'audit' && c.includes('--include-attestations')))
})

test('reanudacion rechaza origen, integridad, firma o historia no verificables', async () => {
  for (const cause of ['integrity', 'signature', 'origin', 'history', 'version']) {
    const f = provenanceFixture(), calls = []
    if (cause === 'integrity') f.manifest.dist.integrity = 'sha512-wrong'
    if (cause === 'origin') f.audit.verified[0].attestationBundles[0].bundle.dsseEnvelope.payload = Buffer.from(JSON.stringify({ ...f.statement, predicate: {} })).toString('base64')
    const run = fakeRun({
      'git show-ref': () => fail(),
      'npm audit': () => cause === 'signature' ? fail() : ok(JSON.stringify(f.audit)),
      'git merge-base': () => cause === 'history' ? fail() : ok(),
      'git show': () => ok(JSON.stringify({ name: f.name, version: cause === 'version' ? '9.0.0' : f.version })),
    }, calls)
    const r = await recoverPublishedTag({ pkg: { name: f.name, version: f.version, path: join(process.cwd(), 'packages', 'test') }, run, createTag, fetchImpl: f.fetchImpl })
    assert.ok(cause === 'integrity' ? r.error : r.warning, cause)
    assert.ok(!calls.some((c) => c[0] === 'git' && c[1] === 'tag'), cause)
  }
})

test('firma invalida y fallo al crear tag siguen siendo fallos', async () => {
  for (const cause of ['invalid', 'tag']) {
    const f = provenanceFixture(), calls = []
    if (cause === 'invalid') f.audit.invalid = [{ code: 'EATTESTATIONVERIFY' }]
    const run = fakeRun({
      'git show-ref': () => fail(),
      'npm audit': () => cause === 'invalid' ? fail(JSON.stringify(f.audit)) : ok(JSON.stringify(f.audit)),
      'git merge-base': () => ok(),
      'git show': () => ok(JSON.stringify({ name: f.name, version: f.version })),
      'git tag': () => fail('', 'fatal: cannot create tag'),
    }, calls)
    const r = await recoverPublishedTag({ pkg: { name: f.name, version: f.version, path: join(process.cwd(), 'packages', 'test') }, run, createTag, fetchImpl: f.fetchImpl })
    assert.ok(r.error, cause)
    assert.ok(!r.tagged, cause)
    if (cause === 'invalid') assert.ok(!calls.some(c => c[0] === 'git' && c[1] === 'tag'))
  }
})

test('reanudacion mantiene tag existente y señala falta de procedencia', async () => {
  const f = provenanceFixture(), calls = []
  const run = fakeRun({ 'git show-ref': () => ok() }, calls)
  const r = await recoverPublishedTag({ pkg: f, run, createTag, fetchImpl: () => { throw new Error('no consultar') } })
  assert.deepEqual(r, { tagged: false })
  assert.equal(calls.length, 1)
  assert.throws(() => verifiedOrigin({ verified: [] }, f, f.hash.toString('hex')), /firma|atestacion/)
})
