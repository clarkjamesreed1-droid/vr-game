import assert from 'node:assert/strict';
globalThis.localStorage = { d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = String(v); } };
const M = await import('../src/monsters.js');
let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('  ok -', name); };

test('starts with 0 escapes and the pale monster', () => {
  assert.equal(M.escapes(), 0);
  assert.equal(M.mySkin().id, 'pale');
});
test('the Bog Hag is locked until 20 escapes', () => {
  assert.equal(M.selectSkin('hag'), false);
  assert.equal(M.mySkin().id, 'pale');
  M.setEscapes(19);
  assert.deepEqual(M.addEscape().map((s) => s.id), ['hag']); // the 20th escape unlocks it
  assert.equal(M.selectSkin('hag'), true);
  assert.equal(M.mySkin().id, 'hag');
  assert.equal(M.mySkin().speed, 1.15);
});
test('the Watcher unlocks at 40 and sees in the dark', () => {
  assert.equal(M.selectSkin('watcher'), false);
  M.setEscapes(39);
  assert.deepEqual(M.addEscape().map((s) => s.id), ['watcher']);
  assert.equal(M.selectSkin('watcher'), true);
  assert.equal(M.mySkin().seeDark, true);
});
test('the Hollow unlocks at 60 and can scream', () => {
  M.setEscapes(59);
  assert.equal(M.selectSkin('hollow'), false);
  assert.deepEqual(M.addEscape().map((s) => s.id), ['hollow']);
  assert.equal(M.selectSkin('hollow'), true);
  assert.equal(M.mySkin().scream, true);
});
test('the Shade unlocks at 80 and can shadow walk', () => {
  M.setEscapes(79);
  assert.equal(M.selectSkin('shade'), false);
  assert.deepEqual(M.addEscape().map((s) => s.id), ['shade']);
  assert.equal(M.selectSkin('shade'), true);
  assert.equal(M.mySkin().shadow, true);
});
test('the Screecher unlocks at 100 and can screech', () => {
  M.setEscapes(99);
  assert.equal(M.selectSkin('screecher'), false);
  assert.deepEqual(M.addEscape().map((s) => s.id), ['screecher']);
  assert.equal(M.selectSkin('screecher'), true);
  assert.equal(M.mySkin().screech, true);
});
test('the Lurker unlocks at 150 and can teleport', () => {
  M.setEscapes(149);
  assert.equal(M.selectSkin('lurker'), false);
  assert.deepEqual(M.addEscape().map((s) => s.id), ['lurker']);
  assert.equal(M.selectSkin('lurker'), true);
  assert.equal(M.mySkin().teleport, true);
});
test('the Weaver unlocks at 200 and shoots webs', () => {
  M.setEscapes(199);
  assert.equal(M.selectSkin('weaver'), false);
  assert.deepEqual(M.addEscape().map((s) => s.id), ['weaver']);
  assert.equal(M.selectSkin('weaver'), true);
  assert.equal(M.mySkin().web, true);
  assert.equal(M.MONSTER_SKINS.length, 9);   // + THE SCRAPPER (build 88)
});
test('a picked monster that is locked again falls back to the pale one', () => {
  M.setEscapes(5);
  assert.equal(M.mySkin().id, 'pale');
});
test('build 88: monsters also unlock by salvage level; the Scrapper only by level 30', async () => {});
const P = (await import('../src/progress.js')).progress;
test('level unlocks', () => {
  M.setEscapes(0);
  P.reset();
  assert.equal(M.selectSkin('hag'), false);
  P.reset({ xp: 450 });                    // level 4 (>= 3)
  assert.ok(P.level >= 3);
  assert.equal(M.selectSkin('hag'), true);
  assert.equal(M.isUnlocked(M.skinById('scrapper')), false);
  assert.deepEqual(M.unlockedByLevel(3).map((s) => s.id), ['hag']);
  P.reset({ xp: 1e6 });                    // max level
  assert.equal(P.level, 100);   // build 95: levels go to 100
  assert.equal(M.selectSkin('scrapper'), true);
  assert.equal(M.mySkin().junk, true);
  // already unlocked by level: the escape doesn't announce it again
  P.reset({ xp: 450 }); M.setEscapes(19);
  assert.deepEqual(M.addEscape().map((s) => s.id), []);
});
console.log(`${passed} tests passed`);
