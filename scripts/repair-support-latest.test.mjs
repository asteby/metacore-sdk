import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { decision, verifyLatest } from './repair-support-latest.mjs';

const data = (latest, versions = ['1.0.0', '1.1.0', '1.2.1']) => ({ versions, 'dist-tags': { latest } });
test('repairs only the known incident and skips an already repaired tag', () => {
  assert.equal(decision(data('1.1.0')), 'repair');
  assert.equal(decision(data('1.2.1')), 'skip');
});
test('waits for eventual consistency after a successful write', async () => {
  let calls = 0, waits = 0;
  await verifyLatest('pkg', async () => data(++calls < 3 ? '1.1.0' : '1.2.1'), async ms => { assert.equal(ms, 5000); waits++; });
  assert.equal(calls, 3);
  assert.equal(waits, 2);
});
test('fails after bounded stale reads and immediately for an unexpected tag', async () => {
  let calls = 0;
  await assert.rejects(verifyLatest('pkg', async () => { calls++; return data('1.1.0'); }, async () => {}), /after 12 reads/);
  assert.equal(calls, 12);
  await assert.rejects(verifyLatest('pkg', async () => data('1.3.0'), async () => assert.fail('must not retry')), /Unexpected post-write latest/);
});
test('rejects unexpected tags, missing target and newer stable releases', () => {
  assert.throws(() => decision(data('1.3.0')));
  assert.throws(() => decision(data('1.1.0', ['1.1.0'])));
  assert.throws(() => decision(data('1.1.0', ['1.2.1', '1.3.0'])));
  assert.throws(() => decision({}));
});
