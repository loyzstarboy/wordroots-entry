// modes.js — WORDROOTS 9 modes + power-ups + badges (T026/T027, US3).
// Every mode is the SAME core loop with flags (data-model §13) — no mode
// is a separate game. Classic is the cover mode (ROUND 8/10). This module
// is pure (imports only ledger constants from state.js, no DOM), so it is
// Node-testable: `node -e "import('./modes.js').then(...)"`.
// Mode flags (data-model §13):
//   timerSeconds      round clock for the mode (Blitz 60 = the WHOLE run)
//   wiltDuration      per-letter wilt countdown (Wilt Survival 4.0, else 6.0)
//   timersOn          Zen false — no round clock, no wilt clock
//   scoringOn         Zen false — words log with 0 points, no score pressure
//   tradeOn           Zen false — THE TRADE disabled
//   bossOn            Zen false — no boss
//   onlyChainedScores Chain Master — a word scores only if it shares a root
//                     with the previous correct word (the chain starter
//                     scores 0 but still starts the chain)
//   oneLife           Streak Run — one wrong word ends the run
//   blitz             single 60 s run: timer 0 ends the game (no next round)
//   bossAnyWord       Boss Word — ANY traced word reveals boss letters
//                     (Classic: only words from the boss's family reveal)
//   rootRace          Root Race — find every traceable word of the round's
//                     root family before the round ends
//   daily             Daily Puzzle — one fixed puzzle (seed = puzzle id)
// Power-ups (spec Assumptions): HINT reveals a letter, SWAP exchanges two
// tiles, SHUFFLE re-deals the board, FREEZE pauses all wilt timers until
// the next word, once per round. Charges: HINT 3, SWAP 2, SHUFFLE 3,
// FREEZE 2 = 10 total; the cover counter is used/total (staged: 4/10).
// Badges (12): earned by play; the staged cover earns exactly 5 — FIRST
// WORD, CHAIN x3, STREAK 5, 24 WORDS, ROUND 8 — because the staged state's
// live counters (rescuedCount 0, bossBonusTotal 0, doubledWords 0,
// freezeUsed 0, score < WIN, round 8 < 10) leave the other 7 unearned.
import { DAILY_PUZZLES, DAILY_DAY } from './state.js';

export const MODE_LIST = Object.freeze([
  'Classic', 'Blitz', 'Wilt Survival', 'Boss Word', 'Daily Puzzle',
  'Chain Master', 'Zen', 'Root Race', 'Streak Run',
]);

const BASE_FLAGS = Object.freeze({
  timerSeconds: 60,
  wiltDuration: 6.0,
  timersOn: true,
  scoringOn: true,
  tradeOn: true,
  bossOn: true,
  onlyChainedScores: false,
  oneLife: false,
  blitz: false,
  bossAnyWord: false,
  rootRace: false,
  daily: false,
});

export const MODE_FLAGS = Object.freeze({
  'Classic': { ...BASE_FLAGS },
  'Blitz': { ...BASE_FLAGS, blitz: true },
  'Wilt Survival': { ...BASE_FLAGS, wiltDuration: 4.0 },
  'Boss Word': { ...BASE_FLAGS, bossAnyWord: true },
  'Daily Puzzle': { ...BASE_FLAGS, daily: true },
  'Chain Master': { ...BASE_FLAGS, onlyChainedScores: true },
  'Zen': {
    ...BASE_FLAGS, timersOn: false, scoringOn: false, tradeOn: false,
    bossOn: false,
  },
  'Root Race': { ...BASE_FLAGS, rootRace: true },
  'Streak Run': { ...BASE_FLAGS, oneLife: true },
});

/** One-line rule per mode, shown on the title screen (LEDGER §1). */
export const MODE_DESCRIPTIONS = Object.freeze({
  'Classic': '10 rounds — trace words, chain roots',
  'Blitz': '60 seconds — score as much as you can',
  'Wilt Survival': 'Letters wilt in 4.0s — survive',
  'Boss Word': 'The boss word is the focus',
  'Daily Puzzle': 'One fixed puzzle a day — 40 total',
  'Chain Master': 'Only chained words score',
  'Zen': 'No timer, no wilting, no score',
  'Root Race': 'Find every word from one root',
  'Streak Run': 'One life — one wrong word ends it',
});

export function isMode(id) {
  return MODE_LIST.includes(id);
}

/** Flags for a mode id; unknown ids fall back to Classic (never throw). */
export function modeFlagsFor(modeId) {
  const flags = MODE_FLAGS[modeId] ?? MODE_FLAGS.Classic;
  return { ...flags };
}

// ---------------------------------------------------------------------------
// Daily Puzzle (spec edge case): 40 fixed puzzles; after the last one the
// daily mode offers the first puzzle of the NEXT season, never fails.
// ---------------------------------------------------------------------------

/** Puzzle id for a season day (1-based). Day 12 = puzzle 12 (LEDGER). */
export function dailyPuzzleIdForDay(day) {
  const d = Math.max(1, Math.floor(day ?? DAILY_DAY));
  return ((d - 1) % DAILY_PUZZLES) + 1;
}

/**
 * The next daily puzzle after completing puzzle `id` in `season`:
 * 40 -> puzzle 1 of the next season (rollover); anything else -> id + 1.
 */
export function nextDailyPuzzle(id, season = 1) {
  const n = Math.floor(id ?? 1);
  if (n >= DAILY_PUZZLES) return { id: 1, season: season + 1 };
  return { id: n + 1, season };
}

// ---------------------------------------------------------------------------
// Mode rules used by main.js (pure predicates — the arithmetic stays in
// scoring.js; these only decide WHETHER a rule applies).
// ---------------------------------------------------------------------------

/** Chain Master: does this correct word score? Only when it shares a root
 *  with the previous correct word (prevChainRoot null = no previous word
 *  = the chain starter, which scores 0). */
export function wordScoresInMode(flags, entryFamily, prevChainRoot) {
  if (!flags.onlyChainedScores) return true;
  return prevChainRoot !== null && entryFamily === prevChainRoot;
}

/** Boss Word: any traced word reveals boss letters; otherwise only words
 *  from the boss's (round's) family reveal. */
export function bossRevealEligible(flags, wordFamily, bossFamily) {
  if (!flags.bossOn) return false;
  if (flags.bossAnyWord) return true;
  return wordFamily === bossFamily;
}

/** Streak Run: a wrong word ends the run immediately. */
export function wrongWordEndsRun(flags) {
  return !!flags.oneLife;
}

/** Root Race target root for the round (the round's family). */
export function raceTargetRoot(flags, roundFamily) {
  return flags.rootRace ? roundFamily : null;
}

/** Root Race completes when every target-family word still traceable on
 *  the board has been found (found > 0) — a wilt that removes a letter
 *  shrinks the remaining set instead of deadlocking the race. */
export function raceComplete(foundTargetCount, traceableTargetRemaining) {
  return foundTargetCount > 0 && traceableTargetRemaining === 0;
}

// ---------------------------------------------------------------------------
// Power-ups (T027). Charges per type; total 10. `state.powerUps` holds
// { hint, swap, shuffle, freeze, used } — used/total is the cover counter.
// ---------------------------------------------------------------------------

export const POWERUP_TYPES = Object.freeze(['HINT', 'SWAP', 'SHUFFLE', 'FREEZE']);
// NOTE (T034): POWERUP_CHARGES / POWERUP_TOTAL / BADGE_TOTAL were removed —
// dead constants. Charges live in freshPowerUps() (3/2/3/2 = 10) and the
// totals live as literals in render.js + main.js ("POWER-UPS n/10",
// "BADGES n/12"); nothing imported the constants.

/** Fresh power-up state: full charges, nothing used. */
export function freshPowerUps() {
  return { HINT: 3, SWAP: 2, SHUFFLE: 3, FREEZE: 2, used: 0 };
}

/** Can this power-up be used right now? (charges left; FREEZE also needs
 *  a fresh round — once per round — and live wilt timers to freeze.) */
export function canUsePowerUp(state, type) {
  if (!POWERUP_TYPES.includes(type)) return { ok: false, reason: 'NO SUCH POWER-UP' };
  if ((state.powerUps?.[type] ?? 0) <= 0) return { ok: false, reason: `${type} EMPTY` };
  if (type === 'FREEZE' && state.freezeUsedThisRound) {
    return { ok: false, reason: 'FREEZE ONCE PER ROUND' };
  }
  if (type === 'FREEZE' && (!state.wiltSlots || state.wiltSlots.length === 0)) {
    return { ok: false, reason: 'NOTHING WILTS' };
  }
  if (state.screen !== 'play' || state.stagedShot) {
    return { ok: false, reason: 'NOT PLAYING' };
  }
  return { ok: true };
}

/** Consume one charge of a power-up (caller already checked canUse). */
export function consumePowerUp(state, type) {
  state.powerUps[type] -= 1;
  state.powerUps.used += 1;
  return state.powerUps[type];
}

/** HINT: pick a random traceable unfound word and reveal its first tile.
 *  Returns { word, row, col, letter } or null when nothing is traceable.
 *  The caller (main.js) highlights the tile + shows the feedback line. */
export function pickHint(traceable, rng) {
  if (!traceable || traceable.length === 0) return null;
  const pick = traceable[Math.floor(rng() * traceable.length)];
  const first = pick.path[0];
  return { word: pick.word, row: first.row, col: first.col, letter: pick.word[0] };
}

/** SWAP: two non-wilting tiles whose letters exchange. Returns the two
 *  positions, or null when fewer than two swappable tiles exist. Wilting
 *  tiles are never swapped (their slots are positions + letters). */
export function pickSwap(board, wiltSlots, rng) {
  const wilting = new Set((wiltSlots ?? []).map((w) => `${w.row},${w.col}`));
  const free = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 8; c++) {
      if (!wilting.has(`${r},${c}`)) free.push({ row: r, col: c });
    }
  }
  if (free.length < 2) return null;
  const a = free[Math.floor(rng() * free.length)];
  let b = free[Math.floor(rng() * free.length)];
  let guard = 0;
  while ((b.row === a.row && b.col === a.col) && guard++ < 20) {
    b = free[Math.floor(rng() * free.length)];
  }
  if (b.row === a.row && b.col === a.col) return null;
  return [a, b];
}

// ---------------------------------------------------------------------------
// Badges (T027). 12 badges; each test reads live state only, so the staged
// cover earns exactly the 5 its counters support (see header).
// ---------------------------------------------------------------------------

export const BADGES = Object.freeze([
  { id: 'FIRST_WORD', name: 'FIRST WORD', test: (s) => (s.wordsFound ?? 0) >= 1 },
  { id: 'CHAIN_X3', name: 'CHAIN ×3 HELD', test: (s) => (s.chainCount ?? 0) === 3 },
  { id: 'STREAK_5', name: 'STREAK 5', test: (s) => (s.streak ?? 0) >= 5 },
  { id: 'WORDS_24', name: '24 WORDS', test: (s) => (s.wordsFound ?? 0) >= 24 },
  { id: 'ROUND_8', name: 'ROUND 8', test: (s) => (s.round ?? 0) >= 8 },
  { id: 'STREAK_10', name: 'STREAK 10', test: (s) => (s.streak ?? 0) >= 10 },
  { id: 'RESCUE', name: 'RESCUE', test: (s) => (s.rescuedCount ?? 0) >= 1 },
  { id: 'BOSS_BEATEN', name: 'BOSS BEATEN', test: (s) => (s.bossBonusTotal ?? 0) > 0 },
  { id: 'TRADE_DOUBLED', name: 'TRADE DOUBLED', test: (s) => (s.doubledWords ?? 0) >= 1 },
  { id: 'FREEZE_USED', name: 'FREEZE USED', test: (s) => (s.freezeUsed ?? 0) >= 1 },
  { id: 'WINNER', name: 'WINNER', test: (s) => (s.score ?? 0) >= 1750000 },
  { id: 'ROUND_10', name: 'ROUND 10', test: (s) => (s.round ?? 0) >= 10 },
]);
// NOTE (T034): BADGE_TOTAL (= 12, = BADGES.length) was removed — dead; the
// "/12" total is a literal in render.js + main.js, and BADGES.length is the
// live count if code ever needs it.

/** Badges earned by this state (ids, in definition order). */
export function earnedBadges(state) {
  return BADGES.filter((b) => {
    try { return !!b.test(state); } catch { return false; }
  }).map((b) => b.id);
}
