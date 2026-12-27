import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { actionsOf, inputFromWords, inputProblems } from 'openfilm/testing/actions';
import { evidence, evidenceRevision } from './evidence.mjs';
import { chunkStore, chunksOf } from './render-resume.mjs';
import { runFilmCommand } from './film-command.mjs';

function project(t) {
  const dir = mkdtempSync(join(tmpdir(), 'of-proof-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const root = join(dir, 'project');
  mkdirSync(root);
  const source = join(root, 'film.html');
  writeFileSync(source, 'timeline');
  return { dir, root, source };
}

test('film output switch coexists with JSON action inputs and is opt-in', () => {
  const manifest = JSON.parse(readFileSync(new URL('../plugin.json', import.meta.url)));
  const actions = actionsOf(manifest.extensions['dev.openfilm'].actions, 'film', '.');
  for (const name of ['look', 'render']) {
    const action = actions.find(a => a.name === name);
    const input = inputFromWords(action, ['0-2', '--json']);
    assert.deepEqual(input, { json: true, target: ['0-2'] });
    assert.deepEqual(inputProblems(action, input), []);
    assert.deepEqual(inputFromWords(action, ['--json', '{"target":["1-2"]}']), { target: ['1-2'] });
    assert.deepEqual(inputFromWords(action, ['--json', '-'], { stdin: () => '{"json":true}' }), { json: true });
  }
  assert.throws(() => inputFromWords(actions.find(a => a.name === 'track'), ['--json']), /input as JSON/);
});

test('missing project reports one structured failure without starting Studio', async t => {
  const { dir } = project(t);
  const answer = await runFilmCommand('look', [], { json: true }, { cwd: dir });
  assert.equal(answer.usage, true);
  assert.equal(answer.lines.length, 1);
  const result = JSON.parse(answer.lines[0]);
  assert.equal(result.ok, false);
  assert.match(result.lines[0], /not in a project/);
});

test('receipt binds the sampled frames and distinct project files to their bytes', async t => {
  const { root, source } = project(t);
  const thumb = join(root, 'frame.png');
  const digest = text => createHash('sha256').update(text).digest('hex');
  const proof = evidence('look', root, source, { at: null, range: [0, 1] });
  proof.remember(source);
  proof.remember(join(root, 'absent.svg'), false);
  writeFileSync(thumb, 'sample');
  const seek = { performed: true, passed: true };
  const actual = { width: 640, height: 360, duration: 1, times: [0, 0.5] };
  const receipt = await proof.finish({ files: [thumb], actual, seek });
  assert.deepEqual(receipt.dependencies, [
    { path: 'absent.svg', present: false },
    { path: 'film.html', present: true, sha256: digest('timeline') },
  ]);
  assert.deepEqual(receipt.actual, actual);
  assert.deepEqual(receipt.seek, seek);
  assert.deepEqual(receipt.artifacts, ['frame.png']);
  assert.equal(receipt.artifactHashes['frame.png'], digest('sample'));
  assert.deepEqual(receipt.diagnostics, []);
});

test('unavailable, replaced and newly appeared files invalidate evidence', async t => {
  const { root, source } = project(t);
  const absent = join(root, 'absent.svg');
  const proof = evidence('render', root, source, { at: null, range: null });
  proof.remember(absent, false);
  proof.remember(join(root, 'unavailable'));
  writeFileSync(source, 'replaced edit');
  writeFileSync(absent, 'now present');
  const result = await proof.finish({ files: [], actual: null });
  for (const name of ['film.html', 'absent.svg', 'unavailable']) {
    assert.ok(result.diagnostics.some(d => d.severity === 'error' && d.message.includes(name)));
    assert.ok(!result.dependencies.find(d => d.path === name)?.sha256);
  }
});

test('out-of-project bytes cannot be attested through an artifact or symlink', t => {
  const { root, source, dir } = project(t);
  const outside = join(dir, 'outside');
  writeFileSync(outside, 'private');
  const link = join(root, 'link');
  symlinkSync(dir, link, process.platform === 'win32' ? 'junction' : 'dir');
  const proof = evidence('look', root, source, { at: 0, range: null });
  proof.remember(join(link, 'outside'));
  proof.remember(outside);
  return proof.finish({ files: [outside, join(link, 'outside')], actual: null }).then(receipt => {
    assert.deepEqual(receipt.artifacts, []);
    assert.ok(receipt.diagnostics.some(d => d.kind === 'dependency'));
    assert.ok(receipt.diagnostics.some(d => d.kind === 'artifact'));
    assert.ok(!receipt.dependencies.find(d => d.path === 'link/outside').sha256);
    assert.ok(!JSON.stringify(receipt).includes(dir));
  });
});

test('a resumed receipt retains earlier inputs and rejects a change after checkpoint validation', async t => {
  const { root, source } = project(t);
  const output = join(root, 'candidate.mp4');
  const asset = join(root, 'old.svg');
  writeFileSync(asset, 'first');
  const fingerprint = file => evidenceRevision(file) ?? '';
  const open = () => chunkStore(join(root, 'parts'), output, '.mp4', { fingerprint });
  const [first] = chunksOf(0, 90, 30);
  let store = open();
  await store.start('settings');
  writeFileSync(store.drawing(first), 'checkpoint');
  await store.finished(first, new Map([[asset, fingerprint(asset)]]));
  store.close(false);
  store = open();
  await store.start('settings');
  assert.equal(store.done(first), true);
  const inputs = store.dependencies();
  assert.deepEqual(inputs, [[asset, fingerprint(asset)]]);
  writeFileSync(asset, 'second');
  const proof = evidence('render', root, source, { at: null, range: null });
  for (const [file, stamp] of inputs) proof.remember(file, Boolean(stamp), stamp);
  const result = await proof.finish({ files: [], actual: null });
  assert.ok(result.diagnostics.some(d => d.kind === 'unstable-file'));
  store.close(false);
  store = open();
  await store.start('settings');
  assert.equal(store.done(first), false);
  assert.deepEqual(store.dependencies(), []);
  store.close(true);
});
