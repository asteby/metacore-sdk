import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const packages = ['@asteby/metacore-support-ui', '@asteby/metacore-support-embed'];
const target = '1.2.1';

export function decision(data) {
  if (!data || !Array.isArray(data.versions) || !data['dist-tags']) throw new Error('Invalid registry metadata');
  if (!data.versions.includes(target)) throw new Error('Target version is absent');
  const latest = data['dist-tags'].latest;
  if (latest === target) return 'skip';
  // This is an incident repair, not a generic promotion command. Fail closed on
  // any unexpected state, including any newly published stable version.
  if (latest !== '1.1.0') throw new Error(`Unexpected latest: ${latest}`);
  for (const version of data.versions) {
    const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
    if (m && (BigInt(m[1]) > 1n || (BigInt(m[1]) === 1n && (BigInt(m[2]) > 2n || (BigInt(m[2]) === 2n && BigInt(m[3]) > 1n))))) throw new Error(`Newer stable version exists: ${version}`);
  }
  return 'repair';
}

async function metadata(name) {
  const response = await fetch(`https://registry.npmjs.org/${encodeURIComponent(name)}?repair=${Date.now()}`, { headers: { 'cache-control': 'no-cache' }, signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`Registry read failed for ${name}: ${response.status}`);
  const data = await response.json();
  return { versions: Object.keys(data.versions || {}), 'dist-tags': data['dist-tags'] };
}

export async function verifyLatest(name, read = metadata, sleep = ms => new Promise(resolve => setTimeout(resolve, ms))) {
  const attempts = 12;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const after = await read(name);
    const latest = after?.['dist-tags']?.latest;
    if (latest === target) return;
    // Only the observed previous tag can be propagation delay. Never mask a
    // concurrent change to another version as an eventually consistent read.
    if (latest !== '1.1.0') throw new Error(`Unexpected post-write latest for ${name}: ${latest}`);
    if (attempt < attempts) await sleep(5000);
  }
  throw new Error(`Registry did not show latest=${target} for ${name} after ${attempts} reads`);
}

async function main() {
  for (const name of packages) {
    const state = decision(await metadata(name));
    if (state === 'skip') { console.log(`${name}: already ${target}`); continue; }
    // Re-read immediately before writing; workflow concurrency serializes this
    // against other runs of this workflow, but not external npm writers.
    if (decision(await metadata(name)) === 'skip') continue;
    console.log(`${name}: promoting ${target} to latest`);
    const result = spawnSync('npm', ['dist-tag', 'add', `${name}@${target}`, 'latest', '--registry=https://registry.npmjs.org/'], { stdio: 'inherit' });
    if (result.status !== 0) throw new Error(`dist-tag failed for ${name}`);
    await verifyLatest(name);
    console.log(`${name}: verified latest=${target}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch(error => { console.error(error.message); process.exitCode = 1; });
