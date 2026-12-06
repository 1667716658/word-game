// Headless tests of the pure game core embedded in game/index.html.
// Run: node --test tests/logic.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../game/index.html', import.meta.url), 'utf8');
const core = html.split('/*CORE-START*/')[1].split('/*CORE-END*/')[0];
const { WORDS, checkMove, shortestPath, distanceTo, makeRound, scoreForMove, finishBonus } =
  new Function(core + '; return { WORDS, checkMove, shortestPath, distanceTo, makeRound, scoreForMove, finishBonus };')();

test('word list is four-letter, unique and contains the example ladder', () => {
  assert.equal(new Set(WORDS).size, WORDS.length);
  assert.ok(WORDS.every(w => /^[a-z]{4}$/.test(w)));
  for (const w of ['cold', 'cord', 'word', 'ward', 'warm']) assert.ok(WORDS.includes(w), w);
});

test('checkMove enforces one letter, list membership and the fuse', () => {
  assert.deepEqual(checkMove('cold', 'cord', -1), { ok: true, pos: 2 });
  assert.equal(checkMove('cold', 'cold', -1).ok, false);
  assert.equal(checkMove('cold', 'warm', -1).ok, false);
  assert.equal(checkMove('cold', 'zzzz', -1).ok, false);
  assert.equal(checkMove('cord', 'cold', 2).ok, false, 'fused position cannot change back');
  assert.equal(checkMove('cord', 'word', 2).ok, true);
});

test('shortestPath honours the fuse rule (COLD to WARM in 4)', () => {
  const path = shortestPath('cold', 'warm', -1);
  assert.equal(path.length - 1, 4);
  assert.equal(path[0], 'cold');
  assert.equal(path[path.length - 1], 'warm');
  let fused = -1;
  for (let i = 1; i < path.length; i++) {
    const check = checkMove(path[i - 1], path[i], fused);
    assert.equal(check.ok, true, `${path[i - 1]} -> ${path[i]}`);
    fused = check.pos;
  }
  assert.equal(distanceTo('cold', 'warm', -1), 4);
});

test('makeRound returns a pair at exactly the requested par', () => {
  let seed = 42;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (const par of [3, 4, 5, 6]) {
    const round = makeRound(par, rand);
    assert.equal(distanceTo(round.start, round.target, -1), par, `${round.start}->${round.target}`);
  }
});

test('scoring rewards closer steps, streaks, par and spare time', () => {
  assert.equal(scoreForMove(false, 0), 100);
  assert.ok(scoreForMove(true, 3) > scoreForMove(true, 1));
  assert.equal(finishBonus(4, 4, 10), 600);
  assert.equal(finishBonus(5, 4, 10), 350);
  assert.equal(finishBonus(9, 4, 0), 0);
});
