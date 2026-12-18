import test from 'node:test';
import assert from 'node:assert/strict';
import { isDevCode, checkDev, sha256Hex, DEV_HASH } from '../src/dev.js';

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };

test('wrong codes are not the developer', async () => {
  assert.equal(await isDevCode(''), false);
  assert.equal(await isDevCode('1234'), false);
  assert.equal(await isDevCode(undefined), false);
  assert.equal(DEV_HASH.length, 64);
  assert.equal(await sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});

test('a wrong link code is not saved', async () => {
  const s = mem();
  assert.equal(await checkDev(new URLSearchParams('dev=NOPE'), s), false);
  assert.equal(s.getItem('hush.dev'), null);
  assert.equal(await checkDev(new URLSearchParams(''), s), false);
});

test('a saved wrong code does nothing, dev=off forgets', async () => {
  const s = mem(); s.setItem('hush.dev', 'FAKE');
  assert.equal(await checkDev(new URLSearchParams(''), s), false);
  await checkDev(new URLSearchParams('dev=off'), s);
  assert.equal(s.getItem('hush.dev'), null);
});
