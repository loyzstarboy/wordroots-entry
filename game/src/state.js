// state.js — WORDROOTS canon ledger + mutable game state
//
// CANON SOURCE: ~/workspace/makefun/wordgame/LEDGER.md (user-confirmed 3 Dec 15:04 WIB).
// Mirror: spec/implementation-details/ledger-numbers.md.
// RULE: no number in this file may be changed. If a sum does not close, STOP
// and report to the coordinator — never "fix" a ledger number.
// Traces to FR-006, data-model §1/§5.
//
// The ledger is the single source of truth for every number in the game.
// Every HUD number is derived from this module or from state transitions
// defined in the ledger — no number is hardcoded in a second file.

// ---------------------------------------------------------------------------
// §6 — The 24 log words (ledger-fixed points; NOT formula-computed —
// LEDGER §2 Option A, user-confirmed). Order = point order.
// ---------------------------------------------------------------------------

export const LEDGER = Object.freeze([
  { word: 'AQUARIUM',  family: 'AQUA',  points: 247680 },
  { word: 'AQUEDUCT',  family: 'AQUA',  points: 156240 },
  { word: 'AQUATIC',   family: 'AQUA',  points:  98400 },
  { word: 'AQUIFER',   family: 'AQUA',  points:  68000 },
  { word: 'TERRAFORM', family: 'TERRA', points:  64000 },
  { word: 'LUMINOUS',  family: 'LUMEN', points:  60000 },
  { word: 'MORTALITY', family: 'MORT',  points:  56000 },
  { word: 'ASTRONAUT', family: 'ASTR',  points:  53000 },
  { word: 'CHRONICLE', family: 'CHRON', points:  49000 },
  { word: 'TRANSPORT', family: 'PORT',  points:  46000 },
  { word: 'IMMORTAL',  family: 'MORT',  points:  42000 },
  { word: 'VOCALIST',  family: 'VOC',   points:  39000 },
  { word: 'PORTABLE',  family: 'PORT',  points:  36000 },
  { word: 'SCRIBBLE',  family: 'SCRIB', points:  32360 }, // balancing value — only non-round number
  { word: 'SOLARIZE',  family: 'SOL',   points:  29000 },
  { word: 'SOLSTICE',  family: 'SOL',   points:  27000 },
  { word: 'VOCATION',  family: 'VOC',   points:  25000 },
  { word: 'AMOROUS',   family: 'AMOR',  points:  23000 },
  { word: 'TERRAIN',   family: 'TERRA', points:  21000 },
  { word: 'FLORIST',   family: 'FLOR',  points:  19000 },
  { word: 'ENAMOR',    family: 'AMOR',  points:  17000 },
  { word: 'PHOBIA',    family: 'PHOB',  points:  15000 },
  { word: 'LUNAR',     family: 'LUN',   points:  13000 },
  { word: 'LUCID',     family: 'LUMEN', points:  11000 },
]);

// §6/§7 — the cover total. LEDGER_FINAL === sum(LEDGER) === 1,247,680.
export const LEDGER_FINAL = 1247680;

// §6 — decomposition checks.
export const LEDGER_TOP3 = 502320;   // AQUARIUM + AQUEDUCT + AQUATIC
export const LEDGER_OTHER21 = 745360; // the other 21 words

export function ledgerSum() {
  return LEDGER.reduce((sum, entry) => sum + entry.points, 0);
}

export function ledgerTop3Sum() {
  return LEDGER.slice(0, 3).reduce((sum, entry) => sum + entry.points, 0);
}

export function ledgerOther21Sum() {
  return LEDGER.slice(3).reduce((sum, entry) => sum + entry.points, 0);
}

// The ledger closes: sum === LEDGER_FINAL, top 3 and other 21 both close too.
export function ledgerOk() {
  return ledgerSum() === LEDGER_FINAL
    && ledgerTop3Sum() === LEDGER_TOP3
    && ledgerOther21Sum() === LEDGER_OTHER21
    && LEDGER.length === 24;
}

// Boot assertion — the game asserts ledgerOk() at boot (main.js calls this).
// Throws loudly instead of ever playing with a broken ledger.
export function assertLedger() {
  if (!ledgerOk()) {
    throw new Error(
      `LEDGER DOES NOT CLOSE: sum=${ledgerSum()} (expected ${LEDGER_FINAL}), ` +
      `top3=${ledgerTop3Sum()} (expected ${LEDGER_TOP3}), ` +
      `other21=${ledgerOther21Sum()} (expected ${LEDGER_OTHER21}) — ` +
      `STOP and report to the coordinator; do not "fix" a ledger number.`
    );
  }
  return true;
}

// ---------------------------------------------------------------------------
// §1 — The 14 root families (counts sum to 600; tier value = ROOT factor)
// ---------------------------------------------------------------------------

export const FAMILIES = Object.freeze([
  { root: 'AQUA',  meaning: 'water',       origin: 'Latin', tier: 3, tierValue: 6, wordCount: 64 },
  { root: 'ASTR',  meaning: 'star',        origin: 'Greek', tier: 3, tierValue: 6, wordCount: 58 },
  { root: 'CHRON', meaning: 'time',        origin: 'Greek', tier: 3, tierValue: 6, wordCount: 54 },
  { root: 'TERRA', meaning: 'earth',       origin: 'Latin', tier: 2, tierValue: 4, wordCount: 50 },
  { root: 'LUMEN', meaning: 'light',       origin: 'Latin', tier: 2, tierValue: 4, wordCount: 48 },
  { root: 'MORT',  meaning: 'death',       origin: 'Latin', tier: 2, tierValue: 4, wordCount: 46 },
  { root: 'SOL',   meaning: 'sun',         origin: 'Latin', tier: 2, tierValue: 4, wordCount: 44 },
  { root: 'PHOB',  meaning: 'fear',        origin: 'Greek', tier: 2, tierValue: 4, wordCount: 42 },
  { root: 'AMOR',  meaning: 'love',        origin: 'Latin', tier: 2, tierValue: 4, wordCount: 40 },
  { root: 'VOC',   meaning: 'voice / call', origin: 'Latin', tier: 1, tierValue: 2, wordCount: 38 },
  { root: 'SCRIB', meaning: 'write',       origin: 'Latin', tier: 1, tierValue: 2, wordCount: 34 },
  { root: 'PORT',  meaning: 'carry',       origin: 'Latin', tier: 1, tierValue: 2, wordCount: 32 },
  { root: 'LUN',   meaning: 'moon',        origin: 'Latin', tier: 1, tierValue: 2, wordCount: 28 },
  { root: 'FLOR',  meaning: 'flower',      origin: 'Latin', tier: 1, tierValue: 2, wordCount: 22 },
]);

export const LEXICON_SIZE = 600;
export const FAMILY_COUNT = 14;

export function familyWordCountSum() {
  return FAMILIES.reduce((sum, f) => sum + f.wordCount, 0);
}

export function lexiconOk() {
  return FAMILIES.length === FAMILY_COUNT && familyWordCountSum() === LEXICON_SIZE;
}

// §6 — Family totals (derived from the log, for the Shot 4 bar chart, LINEAR).
// Sum = 1,247,680. AQUA = 45.7% of total.
export const FAMILY_TOTALS = Object.freeze([
  { root: 'AQUA',  words: 4, points: 570320 },
  { root: 'MORT',  words: 2, points:  98000 },
  { root: 'TERRA', words: 2, points:  85000 },
  { root: 'PORT',  words: 2, points:  82000 },
  { root: 'LUMEN', words: 2, points:  71000 },
  { root: 'VOC',   words: 2, points:  64000 },
  { root: 'SOL',   words: 2, points:  56000 },
  { root: 'ASTR',  words: 1, points:  53000 },
  { root: 'CHRON', words: 1, points:  49000 },
  { root: 'AMOR',  words: 2, points:  40000 },
  { root: 'SCRIB', words: 1, points:  32360 },
  { root: 'FLOR',  words: 1, points:  19000 },
  { root: 'PHOB',  words: 1, points:  15000 },
  { root: 'LUN',   words: 1, points:  13000 },
]);

export function familyTotalsSum() {
  return FAMILY_TOTALS.reduce((sum, f) => sum + f.points, 0);
}

export function familyTotalsOk() {
  if (familyTotalsSum() !== LEDGER_FINAL) return false;
  // Each family total must equal the sum of its log words.
  for (const ft of FAMILY_TOTALS) {
    const fromLog = LEDGER.filter((e) => e.family === ft.root)
      .reduce((sum, e) => sum + e.points, 0);
    if (fromLog !== ft.points) return false;
    const count = LEDGER.filter((e) => e.family === ft.root).length;
    if (count !== ft.words) return false;
  }
  return true;
}

// ---------------------------------------------------------------------------
// §2 — Scoring formula: points = BASE × (LENGTH × ROOT × AFFIX × STREAK)
// ---------------------------------------------------------------------------

export const BASE = 430;            // per-word base, same for every word
export const STREAK_CAP = 10;       // streak multiplier stops growing at 10
// NOTE (T034): TIER_VALUES ({1: 2, 2: 4, 3: 6}) was removed — dead; the tier
// value lives on each family record and lexicon.js tierValueOf() reads it.

// Cover word AQUARIUM: 8 × 6 × 2 × 6 = 576; 430 × 576 = 247,680.
export const COVER_WORD = 'AQUARIUM';
export const COVER_LENGTH = 8;
export const COVER_ROOT = 6;        // AQUA is Tier 3
export const COVER_AFFIX = 2;       // 1 suffix (-ARIUM) → 1 + 1
export const COVER_STREAK = 6;      // streak at the cover moment
export const COVER_MULTIPLIER = 576; // 8 × 6 × 2 × 6
export const COVER_FEEDBACK = 247680; // 430 × 576

export function scoreWord(length, root, affix, streak) {
  return BASE * (length * root * affix * streak);
}

export function formulaOk() {
  return COVER_LENGTH * COVER_ROOT * COVER_AFFIX * COVER_STREAK === COVER_MULTIPLIER
    && scoreWord(COVER_LENGTH, COVER_ROOT, COVER_AFFIX, COVER_STREAK) === COVER_FEEDBACK;
}

// §3 — Streak-10 ramp check: 430 × (8 × 6 × 2 × 10) = 430 × 960 = 412,800.
// (The 960 multiplier is written out in this comment; the old
// STREAK10_MULTIPLIER constant was dead and removed in T034.)
export const STREAK10_AQUARIUM = 412800;

export function streakRampOk() {
  return scoreWord(COVER_LENGTH, COVER_ROOT, COVER_AFFIX, STREAK_CAP) === STREAK10_AQUARIUM;
}

// ---------------------------------------------------------------------------
// §3 + §7 — WIN / pace / pre-feedback score
// ---------------------------------------------------------------------------

export const WIN = 1750000;         // WIN: 1,750,000 PTS in 10 rounds
export const ROUNDS_TOTAL = 10;
export const LOSE_STRIKES = 3;      // LOSE at 3 strikes
export const WIN_GAP = 502320;      // 1,750,000 − 1,247,680
export const WIN_PACE = 251160;     // 502,320 ÷ 2 rounds left
export const ROUNDS_LEFT = 2;       // rounds 9–10
export const AVG_PER_ROUND = 155960; // 1,247,680 ÷ 8
// Pace ratio 251,160 ÷ 155,960 = 1.61× (the old PACE_RATIO constant was dead
// and removed in T034; the ratio is stated here, not computed anywhere.)
export const PRE_FEEDBACK_SCORE = 1000000; // 1,247,680 − 247,680 (forced, not chosen)
export const BEST = 1180400;        // BEST score shown on the cover
// WIN progress at the cover moment: 1,247,680 / 1,750,000 = 71.3% (the old
// WIN_PROGRESS constant was dead and removed in T034; render.js computes
// the live percentage from score / WIN).

export function winOk() {
  return WIN - LEDGER_FINAL === WIN_GAP
    && WIN_GAP / ROUNDS_LEFT === WIN_PACE
    && LEDGER_FINAL - COVER_FEEDBACK === PRE_FEEDBACK_SCORE
    && LEDGER_FINAL / 8 === AVG_PER_ROUND; // 1,247,680 ÷ 8 rounds so far = 155,960
}

// ---------------------------------------------------------------------------
// §5 — Cover board (4 rows × 8 columns, 32 tiles)
// ---------------------------------------------------------------------------

export const BOARD_ROWS = Object.freeze([
  'SUNLIGHT', // row 1
  'AQUARIUM', // row 2 — gold, traced
  'STARFISH', // row 3
  'ENQUIZEX', // row 4 — contains QUIZ + EX; Q col 3 wilting, Z col 6, X col 8
]);
// Board: 4 rows × 8 columns = 32 tiles, 13 vowels (13/32 = 41%). The old
// BOARD_COLS / BOARD_TILES / BOARD_VOWELS constants were dead (nothing
// imported them; board.js uses the row strings) and removed in T034.

// ---------------------------------------------------------------------------
// §8 — Wilt (Classic mode: fixed 6.0s, staggered start, new letter every 8s)
// ---------------------------------------------------------------------------

export const WILT_MAX_SLOTS = 3;
export const WILT_DURATION = 6.0;   // seconds, fixed for every letter (Classic)
export const WILT_CADENCE = 8.0;    // seconds between new wilt starts
// Wilt Survival mode uses a 4.0s countdown — carried by the mode flags in
// modes.js (wiltDuration), not by a constant here (the old
// WILT_SURVIVAL_DURATION was dead and removed in T034).

// Cover moment (remaining time, 1 decimal). Q started first → shortest.
export const WILT_SLOTS = Object.freeze([
  { letter: 'Q', row: 4, col: 3, remaining: 2.7 },
  { letter: 'X', row: 4, col: 8, remaining: 4.1 },
  { letter: 'Z', row: 4, col: 6, remaining: 5.8 },
]);

export const WILT_METER_FILL = 0.45; // 2.7 / 6.0 = 45.0%, red (#C0392B —
// the fill colour is the literal in render.js CSS; the old WILT_METER_COLOR
// constant was dead and removed in T034. The threat label ("LETTER 'Q'
// WILTS IN 2.7s") is built live in render.js from the nearest slot — the
// old WILT_THREAT_LABEL constant duplicated that one cover value and was
// also removed.)
export const WILT_CONSEQUENCE = 'IF Q WILTS: CHAIN BREAKS';

export function wiltOk() {
  const [q, x, z] = WILT_SLOTS;
  return WILT_SLOTS.length === WILT_MAX_SLOTS
    && q.remaining < x.remaining && x.remaining < z.remaining // Q nearest threat
    && Math.abs(q.remaining / WILT_DURATION - WILT_METER_FILL) < 1e-9;
}

// Wilt mini-meter fills (Shot 3B): Q 45.0%, X 68.3%, Z 96.7%.
export function wiltMeterFill(remaining) {
  return remaining / WILT_DURATION;
}

// ---------------------------------------------------------------------------
// §11 / §11.1 — THE TRADE (ROOT ×2 vs BANK IT ×1)
// ---------------------------------------------------------------------------

export const TRADE_DOUBLE = 495360; // 247,680 × 2 (AQUARIUM armed)
export const ROOT_COST = 41280;     // next word at ROOT=1: 430 × (8 × 1 × 2 × 6)
export const ROOT_COST_LOSS = 206400; // 247,680 − 41,280
export const TRADE_BREAK_EVEN = 0.545; // p = 247,680 / 454,080 = 54.5%
export const TRADE_ARM_CHAIN = 3;   // arming requires chain HELD (counter = 3)

export function tradeOk() {
  return COVER_FEEDBACK * 2 === TRADE_DOUBLE
    && scoreWord(COVER_LENGTH, 1, COVER_AFFIX, COVER_STREAK) === ROOT_COST
    && COVER_FEEDBACK - ROOT_COST === ROOT_COST_LOSS;
}

// ---------------------------------------------------------------------------
// §12 — Boss word (round 8)
// ---------------------------------------------------------------------------

export const BOSS_WORD = 'AQUICULTURE';
export const BOSS_LETTERS = 11;
export const BOSS_BONUS = 50000;    // flat, awarded immediately on beating
export const BOSS_PHASE = 2;        // PHASE 2/3 = REVEAL (1–10 revealed)
export const BOSS_REVEALED_COUNT = 7;
export const BOSS_REVEALED_POSITIONS = Object.freeze([1, 2, 3, 4, 6, 9, 10]);
// Positions 5, 7, 8, 11 hidden. Bar fills BY POSITION, never left-to-right.

export function bossOk() {
  return BOSS_WORD.length === BOSS_LETTERS
    && BOSS_REVEALED_POSITIONS.length === BOSS_REVEALED_COUNT
    && BOSS_REVEALED_POSITIONS.every((p) => p >= 1 && p <= BOSS_LETTERS);
}

// ---------------------------------------------------------------------------
// §4 — Palette (Pop v2). FORBIDDEN: dark gold (0x), old sketch gold (0x),
// white text on teal #00BFA8 (2.33:1). (Banned hexes are named, not written,
// so a palette scan finds 0 occurrences of them in this file.)
// ---------------------------------------------------------------------------
// §4 — Palette (Pop v2), the full list: teal #00BFA8, coral #FF6B6B, deep
// coral #D92B2B, yellow #FFD93D, ink #1B2A4A, parchment #FFF3D6, white
// #FFFFFF, dark text #1A1A1A, dark teal #00695C, red #C0392B, cream #F5E9C8.
// LEDGER.md §4 has the measured contrasts for each pair.
// NOTE (T034): the old PALETTE object was removed — dead; every colour in
// render.js is a literal hex, and no code imported PALETTE. The hexes above
// are the palette; a grep for any other hex in game/src is a defect.
// ---------------------------------------------------------------------------
// §1 — P1 strip + session counters (cover HUD)
// ---------------------------------------------------------------------------

export const P1_STRIP = '600 WORDS · 14 CATEGORIES · 9 MODES · 40 DAILY PUZZLES · STREAK: 30 DAYS';
export const MODES = Object.freeze([
  'Classic', 'Blitz', 'Wilt Survival', 'Boss Word', 'Daily Puzzle',
  'Chain Master', 'Zen', 'Root Race', 'Streak Run',
]);
export const DAILY_PUZZLES = 40;
export const DAY_STREAK = 30;       // STREAK: 30 DAYS
export const DAILY_DAY = 12;         // DAY 12/30
export const DAILY_SEASON = 30;      // 30-day season
export const DAILY_SEASON_LEFT = 18; // 30 − 12
export const HINTS = 2;
export const POWER_UPS = '4/10';     // HINT, SWAP, SHUFFLE, FREEZE
export const BADGES = '5/12';
export const ONE_RULE = 'TRACE A ROOT TO UNLOCK THE LEXICON';
export const RESTART_LINE = 'R = INSTANT RESTART';
export const WIN_LINE = 'WIN: 1,750,000 PTS IN 10 ROUNDS · LOSE: 3 STRIKES';
export const BEST_STREAK = 10;

// ---------------------------------------------------------------------------
// §9 / Shot 4 — wilt log + why-you-lost log (cover moment)
// ---------------------------------------------------------------------------

export const WILT_LOG = Object.freeze([
  'W7 · Q WILTED',
  'W5 · X WILTED',
  'W3 · Z RESCUED',
]);
export const WHY_LOST_LOG = Object.freeze([
  'W8 MISSED ROOT',
  'W6 WRONG ROOT',
  'W3 SHORT WORD',
]);

// Shot 4: BEST word block — AQUARIUM beats #2 (AQUEDUCT) by 91,440.
export const BEST_WORD_GAP = 91440; // 247,680 − 156,240

// ---------------------------------------------------------------------------
// Cover moment — the staged state every shot renders from (data-model §5–§12)
// ---------------------------------------------------------------------------

export const COVER = Object.freeze({
  score: LEDGER_FINAL,
  preFeedbackScore: PRE_FEEDBACK_SCORE,
  best: BEST,
  latestFeedback: Object.freeze({ word: COVER_WORD, points: COVER_FEEDBACK, formula: '430 × 576' }),
  round: 8,
  roundsTotal: ROUNDS_TOTAL,
  timeLeftSeconds: 45,               // 0:45
  roundFamily: 'AQUA',
  streak: COVER_STREAK,
  bestStreak: BEST_STREAK,
  chainCount: 3,                     // CHAIN ×3 HELD
  chainRoot: 'AQUA',
  trade: 'BANK IT ×1',               // cover moment: unarmed (could have armed, chose not to)
  tradeArmed: false,
  pendingRootCost: false,
  strikes: 0,
  wordsFound: 24,
  win: WIN,
  winGap: WIN_GAP,
  winPace: WIN_PACE,
  roundsLeft: ROUNDS_LEFT,
});

// ---------------------------------------------------------------------------
// Mutable game state (created fresh by main.js at boot; NOT ledger canon)
// ---------------------------------------------------------------------------

export function createInitialState() {
  assertLedger();
  return {
    screen: 'title',
    mode: 'Classic',
    seed: 1,
    stagedShot: null,
    board: BOARD_ROWS.map((row) => row.split('')),
    score: 0,
    best: BEST,
    streak: 0,
    bestStreak: 0,
    chainCount: 0,
    chainRoot: null,
    strikes: 0,
    round: 1,
    timeLeftSeconds: 0,
    wiltSlots: [],
    tradeArmed: false,
    pendingRootCost: false,
    boss: { word: BOSS_WORD, revealed: new Array(BOSS_LETTERS).fill(false), phase: 'HUNT', bonusAwarded: false },
    log: [],
    wiltLog: [],
    whyLostLog: [],
    latestFeedback: null,
    paused: false,
  };
}

// Full canon self-check: every derived number closes against the ledger.
export function canonOk() {
  return ledgerOk()
    && lexiconOk()
    && familyTotalsOk()
    && formulaOk()
    && streakRampOk()
    && winOk()
    && wiltOk()
    && tradeOk()
    && bossOk()
    && LEDGER[0].points - LEDGER[1].points === BEST_WORD_GAP;
}

// Fail loudly at import time if the canon does not close — a broken ledger
// must never reach the game. (main.js also calls assertLedger() at boot.)
assertLedger();
