// trade.js — WORDROOTS THE TRADE (T013, FR-011/FR-012/FR-013, data-model §9).
// Per word, BEFORE tracing: ROOT x2 doubles the formula result; BANK IT x1
// scores normally (the default — the player must actively arm). Arming
// ROOT x2 requires a HELD chain (chainCount === 3), checked AT ARMING TIME
// ONLY (LEDGER §11.1): the chain state during the armed window does not
// change the arithmetic, and a chain break after arming does not un-arm.
// A wilt while armed consumes the arming and makes the NEXT word score with
// ROOT = 1 for exactly one word (LEDGER §11: AQUARIUM-like word 247,680 ->
// 41,280, a loss of 206,400; break-even wilt probability 54.5%). At most
// one root cost per armed gamble, however many letters wilt. Arming does
// not carry across rounds. The TRADE x2 is SEPARATE from the formula's
// AFFIX 2 and is never shown inside the formula strip.
import { TRADE_ARM_CHAIN } from './state.js';

/** Arming requires a HELD chain (counter === 3). */
export function canArm(state) {
  return state.chainCount === TRADE_ARM_CHAIN;
}

/**
 * Arm ROOT x2 for the next word. Returns { ok, reason? } — when the chain
 * is not held the gamble is visibly unavailable WITH a reason, never
 * silently greyed out (FR-011): reason is 'CHAIN ×3 TO ARM'.
 */
export function armTrade(state) {
  if (!canArm(state)) return { ok: false, reason: 'CHAIN ×3 TO ARM' };
  state.tradeArmed = true;
  return { ok: true };
}

/**
 * A wilt while ROOT x2 is armed: the arming is consumed and the next word
 * pays the root cost (ROOT = 1). Returns true when a cost was imposed.
 * The normal wilt consequence (chain break) is handled by main.js.
 */
export function applyWiltWhileArmed(state) {
  if (!state.tradeArmed) return false;
  state.tradeArmed = false;
  state.pendingRootCost = true;
  return true;
}

/** A round end loses the arming (no carry across rounds). T028 F3: the
  root cost dies with it — it is the armed gamble's aftermath, and a cost
  carried silently into the next round's first word would punish a word
  traced with no arming visible. A fresh round is a fresh gamble state. */
export function clearArmingOnRoundEnd(state) {
  state.tradeArmed = false;
  state.pendingRootCost = false;
}
