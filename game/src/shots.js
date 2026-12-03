// shots.js — WORDROOTS shot stager (T017, T023, FR-020, contracts/shot-driver.md).
// `?shot=N` stages the ledger cover moment into the SAME state objects
// live play uses (no separate scene, no edited image). Timers are frozen,
// the frame is painted twice, then window.__shotReady = true. Staging
// never writes storage and never advances the game.
// Shot 1 (US1): the cover — live board at the ledger moment.
// Shots 2-4 (US2, T020-T023): the same cover moment rendered as the depth
// views — LEXICON (screen 'lexicon'), WILT VIEW ('wiltview'), ROUND LEDGER
// ('ledger') — built by render.js from the same state objects.
// An unknown or missing `shot` value behaves as no staging (live game).
import {
  LEDGER, LEDGER_FINAL, BEST, COVER, WILT_SLOTS, WILT_LOG, WHY_LOST_LOG,
  WILT_DURATION, DAILY_DAY,
} from './state.js';
import { createCoverBoard } from './board.js';
import { createCoverBoss } from './boss.js';
import { modeFlagsFor } from './modes.js';

/** The staged cover moment (LEDGER §5-§12), written into live state. */
export function stageCoverMoment(state) {
  state.screen = 'play';
  state.mode = 'Classic';
  state.modeFlags = modeFlagsFor('Classic');
  state.dailyPuzzleId = DAILY_DAY;
  state.dailySeason = 1;
  state.raceFound = 0;
  state.raceRemaining = 0;
  state.raceComplete = false;
  state.endReason = null;
  // Cover counters (LEDGER §1 / spec Assumptions): POWER-UPS 4/10 —
  // 4 charges used (HINT 1, SWAP 1, SHUFFLE 1, FREEZE 1) of 10 total;
  // BADGES 5/12 — earnedBadges() over the counters below yields exactly
  // FIRST WORD, CHAIN x3, STREAK 5, 24 WORDS, ROUND 8 (see modes.js).
  state.powerUps = { HINT: 2, SWAP: 1, SHUFFLE: 2, FREEZE: 1, used: 4 };
  state.rescuedCount = 0;
  state.doubledWords = 0;
  state.freezeUsed = 0;
  state.freezeActive = false;
  state.freezeUsedThisRound = false;
  state.hintTile = null;
  state.seed = 1;
  state.board = createCoverBoard();
  state.score = LEDGER_FINAL;
  state.best = BEST;
  state.streak = COVER.streak;
  state.bestStreak = COVER.bestStreak;
  state.chainCount = COVER.chainCount;
  state.chainRoot = COVER.chainRoot;
  state.chainHeld = true;
  state.round = COVER.round;
  state.timeLeftSeconds = COVER.timeLeftSeconds;
  state.roundFamily = COVER.roundFamily;
  state.strikes = COVER.strikes;
  state.tradeArmed = false;
  state.pendingRootCost = false;
  state.log = LEDGER.map((e) => ({ word: e.word, family: e.family, points: e.points }));
  state.wordsFound = state.log.length;
  state.wiltLog = [...WILT_LOG];
  state.whyLostLog = [...WHY_LOST_LOG];
  state.latestFeedback = {
    word: COVER.latestFeedback.word,
    points: COVER.latestFeedback.points,
    formula: COVER.latestFeedback.formula,
    multiplier: 576,
    length: 8,
    root: 6,
    affix: 2,
    streak: 6,
  };
  state.boss = createCoverBoss();
  state.bossBonusTotal = 0;
  // Wilt slots: ledger positions (1-based in WILT_SLOTS) -> 0-based tiles.
  state.wiltSlots = WILT_SLOTS.map((s) => ({
    letter: s.letter,
    row: s.row - 1,
    col: s.col - 1,
    remaining: s.remaining,
    duration: WILT_DURATION,
  }));
  // The traced row (AQUARIUM, row 2) — gold + trace line behind letters.
  state.lastTracePath = Array.from({ length: 8 }, (_, c) => ({ row: 1, col: c }));
  state.trace = null;
  state.paused = false;
  return state;
}

/**
 * Parse `?shot=N` from the page URL. Returns 1-4, or null (live game).
 * Parsed with a regex (no URL base needed — the game must contain no
 * http(s) literal anywhere, kit-check row 2).
 */
export function shotFromUrl(url) {
  const m = String(url).match(/[?&]shot=([1-4])(?:[&#]|$)/);
  return m ? Number(m[1]) : null;
}

// Screen staged per shot (data-model §14): 1 = live board, 2 = lexicon,
// 3 = wilt view, 4 = round ledger. Same ledger moment, same frozen timers.
export const SHOT_SCREENS = Object.freeze({
  1: 'play', 2: 'lexicon', 3: 'wiltview', 4: 'ledger',
});

/** Stage shot N (1-4) into the game state. Returns the shot number. */
export function stageShot(state, n) {
  state.stagedShot = n;
  stageCoverMoment(state);
  state.screen = SHOT_SCREENS[n] ?? 'play';
  return n;
}
