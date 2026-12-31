import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import handler, { readable, validDraft } from './api/shaders.js';

test('a temporary link closes at two hours, a published link stays open', () => {
  const start = 1000;
  const expires = start + 2 * 60 * 60 * 1000;
  assert.ok(readable({ expires }, expires - 1));
  assert.ok(!readable({ expires }, expires));
  assert.ok(readable({ expires: null }, expires + 1));
  assert.ok(!readable(null));
});

test('shared snapshots must fit and cannot reference a local file or webcam', () => {
  const draft = { title: 'Demo', code: 'void mainImage() {}', layout: {}, tex: ['photo'] };
  assert.ok(validDraft(draft));
  for (const change of [{ tex: ['webcam'] }, { tex: ['file'] }, { code: 'x'.repeat(131072) }, { layout: { bad: null } }]) {
    assert.ok(!validDraft({ ...draft, ...change }));
  }
});

test('anonymous writes cannot publish, overwrite or remove shaders', async () => {
  for (const action of ['publish','remove']) {
    let status;
    const res = { setHeader() {}, status(n) { status = n; return this; }, json() {} };
    await handler({ method: 'POST', headers: { origin: 'https://shaddy.net', 'content-type': 'application/json' }, body: { action } }, res);
    assert.equal(status, 401);
  }
});
