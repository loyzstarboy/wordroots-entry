// wilt.js — WORDROOTS timed wilting (T013, FR-008/FR-009/FR-010, data-model §8).
// At most 3 letters wilt at once (the 3 rarest on the board — board.js
// rarestSlots). Each gets a FIXED 6.0 s countdown (Classic; 4.0 s in Wilt
// Survival), started STAGGERED (offsets 0 / 1.4 / 3.1 s after the round
// starts — the cover's 2.7 / 4.1 / 5.8 s remainders are the same rule seen
// 3.3 s into the round). A new letter starts wilting every 8 s (cadence)
// while a slot is free. A wilting letter used in a word before 0 is
// RESCUED (timer stops). At 0 the letter is removed + replaced, the chain
// breaks, the wilt is logged — the score is kept and the STREAK IS NOT
// reset (LEDGER §8, user-confirmed).
// The controller owns timing only; main.js owns the consequences (tile
// replacement, chain break, log, TRADE root cost).
import { rarestSlots, replacementLetter } from './board.js';
import { WILT_DURATION, WILT_CADENCE, WILT_MAX_SLOTS } from './state.js';

/** Stagger offsets (s) for the round's first three wilt starts. */
export const WILT_START_OFFSETS = Object.freeze([0, 1.4, 3.1]);

export function createWilt(board, opts = {}) {
  const duration = opts.duration ?? WILT_DURATION;
  const cadence = opts.cadence ?? WILT_CADENCE;
  const rng = opts.rng;
  const initial = rarestSlots(board, WILT_MAX_SLOTS);
  return {
    board,
    duration,
    cadence,
    rng,
    now: 0,
    lastStartAt: -cadence,
    // Pending starts: { letter, row, col, startAt } — not yet wilting.
    pending: initial.map((s, i) => ({ ...s, startAt: WILT_START_OFFSETS[i] ?? i * 1.4 })),
    slots: [], // active slots live in state.wiltSlots (same array reference)
  };
}

/** Bind the controller to a state object (state.wiltSlots === wilt.slots). */
export function bindWilt(state, wilt) {
  state.wiltSlots = wilt.slots;
  return wilt;
}

/** The nearest threat (shortest remaining), or null when nothing wilts. */
export function nearestThreat(wilt) {
  if (wilt.slots.length === 0) return null;
  return wilt.slots.reduce((a, b) => (a.remaining <= b.remaining ? a : b));
}

/** Wilt meter fill (nearest remaining / duration), 0 when nothing wilts. */
export function wiltMeterFill(wilt) {
  const n = nearestThreat(wilt);
  return n ? n.remaining / wilt.duration : 0;
}

/**
 * Advance the wilt clock by dt seconds (call ONLY while playing and not
 * paused — pausing freezes all timers, FR-009/edge case). Returns events:
 * [{ type: 'started', slot }, { type: 'fired', slot }].
 */
export function tickWilt(wilt, dt) {
  const events = [];
  wilt.now += dt;
  const startedThisTick = new Set();
  // Start pending slots whose time has come (if a slot is free).
  wilt.pending = wilt.pending.filter((p) => {
    if (p.startAt > wilt.now) return true;
    if (wilt.slots.length >= WILT_MAX_SLOTS) return true; // wait for a free slot
    // Remaining accounts for the time since the scheduled start, so a slot
    // that starts mid-tick does not lose the whole tick.
    const slot = { letter: p.letter, row: p.row, col: p.col, remaining: Math.max(0, wilt.duration - (wilt.now - p.startAt)), duration: wilt.duration };
    wilt.slots.push(slot);
    startedThisTick.add(slot);
    wilt.lastStartAt = wilt.now;
    events.push({ type: 'started', slot });
    return false;
  });
  // Cadence: when a slot is free and 8 s passed since the last start, start
  // the next-rarest non-wilting letter on the board.
  if (wilt.slots.length < WILT_MAX_SLOTS && wilt.now - wilt.lastStartAt >= wilt.cadence) {
    const wilting = new Set(wilt.slots.map((s) => `${s.row},${s.col}`));
    const pendingPos = new Set(wilt.pending.map((p) => `${p.row},${p.col}`));
    const next = rarestSlots(wilt.board, 10)
      .find((s) => !wilting.has(`${s.row},${s.col}`) && !pendingPos.has(`${s.row},${s.col}`));
    if (next) {
      const slot = { letter: next.letter, row: next.row, col: next.col, remaining: wilt.duration, duration: wilt.duration };
      wilt.slots.push(slot);
      startedThisTick.add(slot);
      wilt.lastStartAt = wilt.now;
      events.push({ type: 'started', slot });
    } else {
      // Nothing new to wilt right now — do not spin: wait for the next tick.
      wilt.lastStartAt = wilt.now;
    }
  }
  // Decay active slots; fire at 0 (exactly at 0.0 the rescue window closes).
  // Slots started this tick already carry their elapsed time in `remaining`
  // (a slot whose scheduled start is already past its duration fires now).
  for (let i = wilt.slots.length - 1; i >= 0; i--) {
    const slot = wilt.slots[i];
    if (!startedThisTick.has(slot)) slot.remaining = Math.max(0, slot.remaining - dt);
    if (slot.remaining <= 0) {
      wilt.slots.splice(i, 1);
      events.push({ type: 'fired', slot });
    }
  }
  return events;
}

/**
 * Rescue: any active slot whose tile is used in the traced path stops
 * wilting. Returns the rescued slots (may be empty). A word completed at
 * 0.0 s or later does NOT rescue — tickWilt fires first (main.js ticks
 * before judging a trace that lands exactly at 0).
 */
export function rescueWilt(wilt, path) {
  const used = new Set(path.map((t) => `${t.row},${t.col}`));
  const rescued = [];
  for (let i = wilt.slots.length - 1; i >= 0; i--) {
    const slot = wilt.slots[i];
    if (used.has(`${slot.row},${slot.col}`)) {
      wilt.slots.splice(i, 1);
      rescued.push(slot);
    }
  }
  // A rescued tile's pending start (if any) is cancelled too.
  wilt.pending = wilt.pending.filter((p) => !used.has(`${p.row},${p.col}`));
  return rescued;
}

/** Replace a wilted tile's letter with a new seeded letter (main.js calls it). */
export function wiltReplacementLetter(wilt) {
  return replacementLetter(wilt.rng);
}
