import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

function generate(t, content, fromOutside = false) {
  const dir = mkdtempSync(join(tmpdir(), 'primelocale-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const script = join(dir, 'script-genimports.js');
  copyFileSync(new URL('./script-genimports.js', import.meta.url), script);
  writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
  writeFileSync(join(dir, 'en.json'), content);
  const result = spawnSync(process.execPath, [script], {
    cwd: fromOutside ? tmpdir() : dir,
    encoding: 'utf8'
  });
  if (result.error) throw result.error;
  return { dir, ...result };
}

test('reads locales next to the generator when invoked from another directory', t => {
  const { dir, status, stderr } = generate(t, '{"en":{"accept":"Yes"}}', true);
  assert.equal(status, 0, stderr);
  for (const format of ['js', 'cjs']) {
    assert.match(readFileSync(join(dir, format, 'en.js'), 'utf8'), /"accept": "Yes"/);
  }
});

test('reports a failed build for malformed locale JSON', t => {
  const { status, stderr } = generate(t, '{"en":');
  assert.match(stderr, /SyntaxError/);
  assert.equal(status, 1);
});
