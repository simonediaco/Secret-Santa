'use strict';

const crypto = require('node:crypto');

const pairKey = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
const shuffle = (arr, rnd) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/**
 * Random assignment giver → recipient.
 * - nobody draws themselves, everybody gives and receives exactly once
 * - excluded pairs (couples) never draw each other, in either direction
 * - noReciprocal: avoid A→B and B→A together (ignored with 2 people, where it is unavoidable)
 * Returns Map(giver → recipient) or null when the constraints are impossible.
 */
function drawAssignments(ids, exclusions = [], { noReciprocal = true, rnd = crypto.randomInt } = {}) {
  if (ids.length < 2) return null;
  const banned = new Set(exclusions.map(([a, b]) => pairKey(a, b)));
  const avoidSwap = noReciprocal && ids.length > 2;
  const givers = shuffle(ids, rnd);
  const out = new Map();
  const used = new Set();
  let steps = 0;

  const ok = (g, r) => r !== g && !used.has(r) && !banned.has(pairKey(g, r)) && !(avoidSwap && out.get(r) === g);
  const solve = (i) => {
    if (++steps > 200000) return false;          // safety net; never reached with family sizes
    if (i === givers.length) return true;
    const g = givers[i];
    for (const r of shuffle(ids, rnd)) {
      if (!ok(g, r)) continue;
      out.set(g, r); used.add(r);
      if (solve(i + 1)) return true;
      out.delete(g); used.delete(r);
    }
    return false;
  };
  return solve(0) ? out : null;
}

const isFeasible = (ids, exclusions, opts) => drawAssignments(ids, exclusions, opts) !== null;

module.exports = { drawAssignments, isFeasible, pairKey };
