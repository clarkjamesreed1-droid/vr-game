import assert from 'node:assert/strict';
globalThis.localStorage = { d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = String(v); } };
const A = await import('../src/accessories.js');
let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('  ok -', name); };

test('starts with no coins and nothing on', () => {
  assert.equal(A.coins(), 0);
  assert.deepEqual(A.wearing(), { hat: null, face: null, back: null });
});
test('coins: 3 per scroll, 5 per escape, 5 per kill', () => {
  assert.deepEqual(A.COINS, { scroll: 3, escape: 5, kill: 5 });
  A.addCoins(3); A.addCoins(5);
  assert.equal(A.coins(), 8);
});
test("can't buy what you can't afford", () => {
  assert.equal(A.buy('crown'), 'poor');
  assert.equal(A.coins(), 8);
  assert.equal(A.isOwned('crown'), false);
});
test('buying takes the coins and puts it on', () => {
  A.setCoins(50);
  assert.equal(A.buy('tophat'), 'bought');
  assert.equal(A.coins(), 15);
  assert.equal(A.wearing().hat, 'tophat');
  assert.equal(A.buy('tophat'), 'owned');
  assert.equal(A.coins(), 15);
});
test('one item per slot; the button takes it off and puts it back on', () => {
  assert.equal(A.buy('party'), 'bought');
  assert.equal(A.wearing().hat, 'party');
  assert.equal(A.toggleWear('tophat'), true);
  assert.equal(A.wearing().hat, 'tophat');
  assert.equal(A.toggleWear('tophat'), false);
  assert.equal(A.wearing().hat, null);
});
test('network list round trip ignores junk', () => {
  A.toggleWear('party');
  assert.deepEqual(A.wearList(), ['party', '', '']);
  assert.deepEqual(A.wearFromList(['party', 'cape', 'nope']), { hat: 'party', face: null, back: null });
});
console.log(`${passed} tests passed`);
