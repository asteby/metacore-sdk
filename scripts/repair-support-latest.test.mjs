import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { decision } from './repair-support-latest.mjs';

const data = (latest, versions = ['1.0.0', '1.1.0', '1.2.1']) => ({ versions, 'dist-tags': { latest } });
test('repairs only the known incident and skips an already repaired tag', () => {
  assert.equal(decision(data('1.1.0')), 'repair');
  assert.equal(decision(data('1.2.1')), 'skip');
});
test('rejects unexpected tags, missing target and newer stable releases', () => {
  assert.throws(() => decision(data('1.3.0')));
  assert.throws(() => decision(data('1.1.0', ['1.1.0'])));
  assert.throws(() => decision(data('1.1.0', ['1.2.1', '1.3.0'])));
  assert.throws(() => decision({}));
});
