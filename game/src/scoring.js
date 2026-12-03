// scoring.js — WORDROOTS scoring (T013, FR-005/FR-006/FR-007, data-model §5–§7).
// Formula (LEDGER §2): points = 430 x (LENGTH x ROOT x AFFIX x STREAK).
// STREAK is the streak AFTER incrementing for that correct word (minimum 1,
// cap 10 — FR-005). ROOT is the family tier value (6/4/2), AFFIX = 1 + affix
// count (a word property — LEDGER §2.1 Reading A, never gated by the chain).
// THE TRADE x2 multiplies the RESULT afterwards, never inside the formula
// (LEDGER §11). A pending root cost (wilt while armed) makes ROOT = 1 for
// exactly one word (LEDGER §11). Live log entries carry FORMULA points;
// the 24 ledger-fixed points (LEDGER §6, Option A) live only in the staged
// cover log (shots.js) and in lexicon.json's `points` display field.
// Invariant: score === sum(log word points) + boss bonuses awarded, and
// latestFeedback.points === latest log entry points (data-model §5).
import { BASE, STREAK_CAP, scoreWord } from './state.js';

export function chainHeld(state) {
  return state.chainCount === 3;
}

/**
 * Score one correct word. Pure arithmetic — does NOT mutate state.
 * @param {object} entry lexicon entry {spelling, family, affixes}
 * @param {number} tierValue family tier value (6/4/2)
 * @param {number} streakAfter streak after incrementing for this word (1..10)
 * @param {object} opts { tradeArmed, pendingRootCost }
 * @returns {word, points, basePoints, length, root, affix, streak, multiplier,
 *           formula, doubled, rootCostApplied}
 */
export function computeScore(entry, tierValue, streakAfter, opts = {}) {
  const root = opts.pendingRootCost ? 1 : tierValue;
  const affix = 1 + (entry.affixes ?? 0);
  const length = entry.spelling.length;
  const streak = Math.max(1, Math.min(STREAK_CAP, streakAfter));
  const multiplier = length * root * affix * streak;
  const basePoints = scoreWord(length, root, affix, streak);
  const doubled = !!opts.tradeArmed;
  const points = doubled ? basePoints * 2 : basePoints;
  return {
    word: entry.spelling,
    points,
    basePoints,
    length,
    root,
    affix,
    streak,
    multiplier,
    formula: `${BASE} × ${multiplier}`,
    doubled,
    rootCostApplied: !!opts.pendingRootCost,
  };
}

/**
 * Apply a correct word to the game state (streak, chain, log, score,
 * feedback). Consumes trade arming and any pending root cost.
 * `opts.zeroPoints` (T026 — Zen / Chain Master unchained words): the word
 * still counts (streak, chain, log, words-found) but scores 0 points;
 * the feedback carries `opts.zeroReason` so the player sees WHY it is 0.
 * Returns the computeScore result.
 */
export function scoreCorrectWord(state, entry, tierValue, opts = {}) {
  const streakAfter = Math.min(state.streak + 1, STREAK_CAP);
  const result = computeScore(entry, tierValue, streakAfter, {
    tradeArmed: state.tradeArmed,
    pendingRootCost: state.pendingRootCost,
  });
  if (opts.zeroPoints) {
    result.points = 0;
    result.zeroPoints = true;
  }
  state.streak = streakAfter;
  if (state.streak > state.bestStreak) state.bestStreak = state.streak;
  // Chain: same root extends (cap 3, HELD at 3); different root restarts at 1.
  if (state.chainRoot === entry.family) {
    state.chainCount = Math.min(state.chainCount + 1, 3);
  } else {
    state.chainRoot = entry.family;
    state.chainCount = 1;
  }
  state.chainHeld = state.chainCount === 3;
  state.log.push({ word: entry.spelling, family: entry.family, points: result.points });
  state.score += result.points;
  state.latestFeedback = {
    word: entry.spelling,
    points: result.points,
    formula: result.formula,
    length: result.length,
    root: result.root,
    affix: result.affix,
    streak: result.streak,
    multiplier: result.multiplier,
    doubled: result.doubled,
    rootCostApplied: result.rootCostApplied,
    reason: opts.zeroPoints ? opts.zeroReason : undefined,
  };
  state.tradeArmed = false;
  state.pendingRootCost = false;
  return result;
}

/**
 * Apply a wrong word (short / not a word / already found): streak -> 0,
 * chain -> 0, +1 strike, why-you-lost entry (newest first), feedback shows
 * the reason. Consumes trade arming and any pending root cost (LEDGER §11
 * edge case: the penalty applied to this word's scoring — which is 0 —
 * and does not carry to the next word).
 */
export function scoreWrongWord(state, word, reason) {
  state.streak = 0;
  state.chainCount = 0;
  state.chainRoot = null;
  state.chainHeld = false;
  state.strikes += 1;
  state.whyLostLog.unshift(`W${state.round} ${reason}`);
  state.latestFeedback = { word, points: 0, formula: '', reason };
  state.tradeArmed = false;
  state.pendingRootCost = false;
  return { word, points: 0, reason };
}

/** Live invariant check (data-model §5): log sum + boss bonuses === score.
 * NOTE (T034): kept as the module's documented invariant even though no
 * caller invokes it at runtime — the check scripts assert the same sum
 * externally (ledger-check). It is the one-line form of the rule, not dead
 * weight: deleting it would remove the only in-code statement of it. */
export function scoreInvariantOk(state) {
  const logSum = state.log.reduce((s, e) => s + e.points, 0);
  const bonuses = state.bossBonusTotal ?? 0;
  return logSum + bonuses === state.score;
}
