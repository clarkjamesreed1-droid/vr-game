import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { UPDATES } from '../src/updates.js';

test('update board: newest first, no gaps from 13 up, and it lists the current build', () => {
  const nums = UPDATES.filter((u) => typeof u[0] === 'number').map((u) => u[0]);
  for (let i = 1; i < nums.length; i++) assert.equal(nums[i], nums[i - 1] - 1, `gap after build ${nums[i - 1]}`);
  assert.equal(nums[nums.length - 1], 13);
  const build = +readFileSync(new URL('../src/main.js', import.meta.url), 'utf8').match(/BUILD = '.*build (\d+)'/)[1];
  assert.equal(nums[0], build, 'add the new build to the top of UPDATES in src/updates.js');
  for (const [, title, text] of UPDATES) { assert.ok(title.length <= 30, title); assert.ok(text.length <= 125, text); }
});
