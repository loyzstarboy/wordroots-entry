// main.js — WORDROOTS boot + loop + screens (T015, FR-001/FR-002/FR-015/FR-016/FR-021).
// Boot explicitly initialises the mutable game state (board, score, chain,
// streak, wilt slots, trade arming, boss, round, log, screen, mode), runs
// a fixed-step loop (1/60 s), and owns the screen machine:
// title / howto / play / paused / roundover / victory / gameover
// (depth views lexicon / wiltview / ledger land in Wave 3, T020-T022 —
// staged by shots.js from the same ledger moment as the cover).
// The probe hook (window.__probe) is set EVERY frame, staged or live.
// `?shot=N` dispatches to shots.js; window.__shotReady is set after two
// paints. Win: score >= 1,750,000 -> victory. Lose: strikes = 3, or round
// 10 ends below WIN -> game over. Timer 0 -> round over.
// R restarts instantly from any screen. No network, no storage writes.
import {
  assertLedger, createInitialState, WIN, ROUNDS_TOTAL,
  LOSE_STRIKES, WILT_DURATION, BASE, WIN_PACE, LEXICON_SIZE, DAILY_DAY,
} from './state.js';
import { loadLexicon } from './lexicon.js';
import {
  generateBoard, findPath, traceableWords, validateTrace, mulberry32,
  seededShuffle,
} from './board.js';
import { scoreCorrectWord, scoreWrongWord, chainHeld } from './scoring.js';
import {
  createWilt, bindWilt, tickWilt, rescueWilt, wiltReplacementLetter,
} from './wilt.js';
import { armTrade, applyWiltWhileArmed, clearArmingOnRoundEnd } from './trade.js';
import { createBoss, revealFromWord, roundFamilyFor } from './boss.js';
import {
  isMode, modeFlagsFor, wordScoresInMode, bossRevealEligible,
  wrongWordEndsRun, raceTargetRoot, raceComplete, nextDailyPuzzle,
  dailyPuzzleIdForDay, freshPowerUps, canUsePowerUp, consumePowerUp,
  pickHint, pickSwap, earnedBadges,
} from './modes.js';
import { buildProbe } from './probe.js';
import { buildSkeleton, render, tileCenter as tileCenterOf } from './render.js';
import { attachInput } from './input.js';
import { shotFromUrl, stageShot } from './shots.js';

// Mobile fit (M1, F-MOBILE): scale the fixed 1024x640 stage to the viewport
// so the whole game is visible on a phone. scale = min(vw/1024, vh/640);
// the body flex-centers the stage and the #1B2A4A page background is the
// letterbox. Internal layout stays 1024x640 — only this CSS transform
// changes, and tileCenter()/tileFromEvent use getBoundingClientRect /
// elementFromPoint, which are transform-aware, so input mapping is intact.
// At a 1024x640 viewport scale is EXACTLY 1, so NO transform is set at all
// (the staged screenshots render pixel-identical — M3 gate).
function fitStage() {
  const el = document.getElementById('game');
  if (!el) return;
  const s = Math.min(window.innerWidth / 1024, window.innerHeight / 640);
  el.style.transform = s === 1 ? '' : `scale(${s})`;
  el.style.transformOrigin = 'center center';
}
fitStage();
window.addEventListener('resize', fitStage);
window.addEventListener('orientationchange', fitStage);

const STEP = 1 / 60; // fixed-step loop

function freshState(modeId, dailyId) {
  const s = createInitialState();
  const mode = isMode(modeId) ? modeId : 'Classic';
  s.mode = mode;
  s.modeFlags = modeFlagsFor(mode);
  // Daily Puzzle: fixed puzzle id (default day 12 = puzzle 12, LEDGER §1);
  // `?daily=N` overrides for testing (incl. the 40 -> season 2 rollover).
  s.dailyPuzzleId = dailyId ?? dailyPuzzleIdForDay(DAILY_DAY);
  s.dailySeason = 1;
  s.seed = 1;
  s.stagedShot = null;
  s.board = null;
  s.bossBonusTotal = 0;
  s.roundScore = 0;
  s.wordsFound = 0;
  s.chainHeld = false;
  s.roundFamily = 'AQUA';
  s.trace = null;
  s.lastTracePath = null;
  s.paused = false;
  // Root Race progress (T026): target-family words found this round +
  // target-family words still traceable on the board right now.
  s.raceFound = 0;
  s.raceRemaining = 0;
  s.raceComplete = false;
  s.endReason = null;
  // Power-ups + badges (T027): charges HINT 3 / SWAP 2 / SHUFFLE 3 /
  // FREEZE 2 = 10 total; used/total is the cover counter. Badge counters
  // are live counts (rescued / doubled / freeze uses) for earnedBadges().
  s.powerUps = freshPowerUps();
  s.rescuedCount = 0;
  s.doubledWords = 0;
  s.freezeUsed = 0;
  s.freezeActive = false;
  s.freezeUsedThisRound = false;
  s.hintTile = null;
  return s;
}

const game = {
  state: null,
  camera: { x: 0, y: 0, w: 1024, h: 640 },
  layout: {},
  lexicon: null,
  wilt: null,
  rng: null,
  foundSet: new Set(),
  maxFrameGapMs: 0,
  pendingMode: 'Classic', // from ?mode= or the title mode grid
  pendingDaily: null, // from ?daily=N (Daily Puzzle id override, testing)
};

function startRound(round) {
  const s = game.state;
  const flags = s.modeFlags;
  const family = roundFamilyFor(round);
  s.round = round;
  s.roundFamily = family;
  // Daily Puzzle: the board is fixed by the puzzle id (seed = puzzle id),
  // not by the generic seed — one fixed puzzle per day, 40 total.
  const boardSeed = flags.daily ? s.dailyPuzzleId : s.seed;
  s.board = generateBoard(boardSeed, round, family, game.lexicon);
  s.boss = createBoss(round, family, game.lexicon); // always created so
  // probe/render never see null; Zen disables it via bossOn (no reveal).
  s.timeLeftSeconds = flags.timerSeconds;
  s.roundScore = 0;
  s.trace = null;
  s.lastTracePath = null;
  s.raceFound = 0;
  s.raceComplete = false;
  s.freezeActive = false; // a freeze never survives a round boundary
  s.freezeUsedThisRound = false;
  s.hintTile = null;
  clearArmingOnRoundEnd(s);
  game.rng = mulberry32(boardSeed * 1000 + round);
  // Zen has no wilting at all (no controller, no slots); other modes wilt
  // on their own duration (Wilt Survival 4.0 s, Classic 6.0 s).
  game.wilt = flags.timersOn
    ? createWilt(s.board, { duration: flags.wiltDuration, rng: game.rng })
    : null;
  if (game.wilt) bindWilt(s, game.wilt);
  else s.wiltSlots = [];
  // Root Race: how many target-family words are traceable right now.
  s.raceRemaining = flags.rootRace ? countRaceRemaining() : 0;
}

function countRaceRemaining() {
  const s = game.state;
  if (!s.modeFlags?.rootRace) return 0;
  const target = raceTargetRoot(s.modeFlags, s.roundFamily);
  return traceableWords(s.board, game.lexicon, game.foundSet)
    .filter((w) => w.family === target).length;
}

function setupFreshGame(modeId, dailyId) {
  // Restart keeps the selected mode (and daily puzzle); a fresh boot
  // defaults to the pending mode (?mode= / title selection) or Classic.
  const mode = isMode(modeId) ? modeId
    : (game.state?.mode ?? game.pendingMode ?? 'Classic');
  game.state = freshState(mode, dailyId ?? game.pendingDaily ?? game.state?.dailyPuzzleId);
  game.foundSet = new Set();
  game.maxFrameGapMs = 0;
  startRound(1);
}

function endRound() {
  const s = game.state;
  clearArmingOnRoundEnd(s);
  // T028 F2: a trace in progress dies with the round — it must not linger
  // on the round-over screen, and it must never be judged afterwards.
  s.trace = null;
  // Blitz is one 60 s run: timer 0 ends the game, there is no next round.
  if (s.modeFlags?.blitz) {
    s.endReason = 'blitz';
    s.screen = s.score >= WIN ? 'victory' : 'gameover';
    return;
  }
  if (s.round >= ROUNDS_TOTAL) {
    s.endReason = 'rounds';
    s.screen = s.score >= WIN ? 'victory' : 'gameover';
    return;
  }
  s.endReason = 'time';
  s.screen = 'roundover';
}

function checkWin() {
  const s = game.state;
  if (s.score >= WIN) s.screen = 'victory';
}

// ---- trace judging (data-model §4) ----
function judgeTrace(path, snapshot) {
  const s = game.state;
  const v = validateTrace({ letters: snapshot }, path);
  if (!v.ok) return; // defensive: input only builds adjacent paths
  // A traced word ends FREEZE (it pauses wilt timers until the next word).
  // This sits here — not at the end of the function — because the correct
  // word branch returns early below; both paths must clear the freeze.
  s.freezeActive = false;
  const word = v.word;
  // A judged word consumes the HINT highlight (the hint is stale now).
  s.hintTile = null;
  if (word.length < 3) {
    scoreWrongWord(s, word, 'SHORT WORD');
  } else {
    const entry = game.lexicon.lookup(word);
    if (!entry) {
      scoreWrongWord(s, word, 'NOT A WORD');
    } else if (game.foundSet.has(word)) {
      scoreWrongWord(s, word, 'ALREADY FOUND');
    } else {
      // Rescue first: a wilting tile used in this word stops wilting.
      const rescued = game.wilt ? rescueWilt(game.wilt, path) : [];
      s.rescuedCount += rescued.length; // badge counter (RESCUE)
      const tierValue = game.lexicon.tierValueOf(entry.family);
      // Mode scoring (T026): Zen scores nothing; Chain Master scores only
      // a word that shares a root with the previous correct word (the
      // chain starter logs with 0 points but still starts the chain).
      const prevChainRoot = s.chainRoot;
      const scores = s.modeFlags.scoringOn
        && wordScoresInMode(s.modeFlags, entry.family, prevChainRoot);
      const zeroReason = !s.modeFlags.scoringOn ? 'ZEN — NO SCORE'
        : 'UNCHAINED — ONLY CHAINED WORDS SCORE';
      const result = scoreCorrectWord(s, entry, tierValue,
        scores ? {} : { zeroPoints: true, zeroReason });
      if (result.doubled) s.doubledWords += 1; // badge counter (TRADE DOUBLED)
      game.foundSet.add(word);
      s.wordsFound = s.log.length;
      s.roundScore += result.points;
      s.lastTracePath = path.slice();
      // Boss reveal: Boss Word mode reveals from ANY word; otherwise only
      // words from the boss's (round's) family reveal. Zen: boss disabled.
      if (bossRevealEligible(s.modeFlags, entry.family, s.roundFamily)) {
        const rev = revealFromWord(s.boss, word);
        if (rev.beaten) {
          s.score += rev.bonus;
          s.bossBonusTotal += rev.bonus;
          s.roundScore += rev.bonus;
        }
      }
      // Root Race: a target-family word counts toward the race; the race
      // completes when no target-family word is still traceable.
      if (s.modeFlags.rootRace && entry.family === s.roundFamily) {
        s.raceFound += 1;
        s.raceRemaining = countRaceRemaining();
        if (raceComplete(s.raceFound, s.raceRemaining)) {
          s.raceComplete = true;
          checkWin();
          if (s.screen === 'play') endRound();
          return;
        }
      }
      checkWin();
      return;
    }
  }
  // Streak Run: one wrong word ends the run (one life).
  if (wrongWordEndsRun(s.modeFlags)) s.strikes = LOSE_STRIKES;
  if (s.strikes >= LOSE_STRIKES) {
    s.endReason = 'strikes';
    s.screen = 'gameover';
  }
}

// ---- game methods (called by input.js / render.js buttons) ----
game.beginTrace = (tile) => {
  const s = game.state;
  if (s.screen !== 'play' || s.stagedShot) return;
  s.trace = { path: [tile], snapshot: s.board.letters.map((r) => r.slice()) };
};
game.extendTrace = (tile) => {
  const s = game.state;
  if (!s.trace || s.screen !== 'play' || s.stagedShot) return;
  const path = s.trace.path;
  const last = path[path.length - 1];
  if (last.row === tile.row && last.col === tile.col) return;
  if (path.some((t) => t.row === tile.row && t.col === tile.col)) return;
  if (Math.abs(last.row - tile.row) > 1 || Math.abs(last.col - tile.col) > 1) return;
  path.push(tile);
};
game.endTrace = () => {
  const s = game.state;
  if (!s.trace) return;
  // T028 F2: a trace is only judged while playing. If the round already
  // ended (timer hit 0 mid-drag), the word does not count — it must never
  // score after round-over and flip the screen to victory via checkWin().
  if (s.screen !== 'play') { s.trace = null; return; }
  const { path, snapshot } = s.trace;
  s.trace = null;
  if (path.length === 0) return;
  judgeTrace(path, snapshot);
};
game.cancelTrace = () => { game.state.trace = null; };
game.keyTrace = (letter) => {
  const s = game.state;
  if (s.screen !== 'play' || s.stagedShot) return;
  if (!s.trace) {
    outer: for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 8; c++) {
        if (s.board.letters[r][c] === letter) { game.beginTrace({ row: r, col: c }); break outer; }
      }
    }
    return;
  }
  const last = s.trace.path[s.trace.path.length - 1];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const r = last.row + dr;
      const c = last.col + dc;
      if (r < 0 || r > 3 || c < 0 || c > 7) continue;
      if (s.trace.path.some((t) => t.row === r && t.col === c)) continue;
      if (s.board.letters[r][c] === letter) { game.extendTrace({ row: r, col: c }); return; }
    }
  }
};
game.completeTrace = () => { game.endTrace(); };
game.dropLastTraceTile = () => {
  const s = game.state;
  if (!s.trace) return;
  s.trace.path.pop();
  if (s.trace.path.length === 0) s.trace = null;
};
game.pauseToggle = () => {
  const s = game.state;
  if (s.stagedShot) return;
  if (s.screen === 'play') {
    s.screen = 'paused'; s.paused = true;
    // T028 F1: a trace in progress dies on pause — no stale trace line
    // survives on the pause screen, and the next trace starts clean.
    s.trace = null;
  }
  else if (s.screen === 'paused') { s.screen = 'play'; s.paused = false; }
};
game.start = () => {
  if (game.state.stagedShot) return;
  setupFreshGame(game.pendingMode ?? game.state?.mode ?? 'Classic');
  game.state.screen = 'play';
};
// Mode select (T026): pick a mode on the title screen and start in it.
game.startMode = (modeId) => {
  if (game.state.stagedShot) return false;
  if (!isMode(modeId)) return false;
  game.pendingMode = modeId;
  setupFreshGame(modeId);
  game.state.screen = 'play';
  return true;
};
game.restart = () => {
  // R restarts instantly from ANY screen. A staged shot re-stages itself.
  if (game.state.stagedShot) {
    stageShot(game.state, game.state.stagedShot);
    return;
  }
  setupFreshGame();
  game.state.screen = 'play';
};
game.nextRound = () => {
  const s = game.state;
  if (s.screen !== 'roundover' || s.stagedShot) return;
  // Daily Puzzle: the next round is the NEXT PUZZLE (rollover at 40 ->
  // puzzle 1 of the next season); the round number stays 1.
  if (s.modeFlags?.daily) {
    const next = nextDailyPuzzle(s.dailyPuzzleId, s.dailySeason);
    s.dailyPuzzleId = next.id;
    s.dailySeason = next.season;
    startRound(1);
    s.screen = 'play';
    return;
  }
  if (s.round >= ROUNDS_TOTAL) return;
  startRound(s.round + 1);
  s.screen = 'play';
};
game.showHowto = () => { if (!game.state.stagedShot) game.state.screen = 'howto'; };
game.backToTitle = () => { if (!game.state.stagedShot) game.state.screen = 'title'; };
// Depth views (T029): open from play or from another depth view; Escape
// (input.js) returns to play. Staged shots take no input at all.
const DEPTH_SCREENS = ['play', 'lexicon', 'wiltview', 'ledger'];
game.showLexicon = () => { if (!game.state.stagedShot && DEPTH_SCREENS.includes(game.state.screen)) game.state.screen = 'lexicon'; };
game.showWiltView = () => { if (!game.state.stagedShot && DEPTH_SCREENS.includes(game.state.screen)) game.state.screen = 'wiltview'; };
game.showLedger = () => { if (!game.state.stagedShot && DEPTH_SCREENS.includes(game.state.screen)) game.state.screen = 'ledger'; };
game.backToPlay = () => { if (!game.state.stagedShot && ['lexicon', 'wiltview', 'ledger'].includes(game.state.screen)) game.state.screen = 'play'; };
game.armTrade = () => {
  const s = game.state;
  if (s.screen !== 'play' || s.stagedShot) return { ok: false, reason: 'NOT PLAYING' };
  if (!s.modeFlags?.tradeOn) return { ok: false, reason: 'ZEN — NO TRADE' };
  return armTrade(s);
};
game.disarmTrade = () => { game.state.tradeArmed = false; };

// ---- Power-ups (T027, modes.js) ----
// HINT reveals a letter (feedback line: letter + row/col of a traceable
// unfound word's first tile). SWAP exchanges two non-wilting tiles.
// SHUFFLE re-deals the board (same 32 letters, new arrangement) and
// restarts the wilt controller (fresh stagger). FREEZE pauses all wilt
// timers until the next word, once per round. Charges are consumed only
// when the effect actually applies.
game.usePowerUp = (type) => {
  const s = game.state;
  const gate = canUsePowerUp(s, type);
  if (!gate.ok) return gate;
  if (type === 'HINT') {
    const hint = pickHint(traceableWords(s.board, game.lexicon, game.foundSet), game.rng);
    if (!hint) return { ok: false, reason: 'NO WORD TO HINT' };
    consumePowerUp(s, type);
    s.hintTile = hint;
    s.latestFeedback = {
      word: hint.word, points: 0, formula: '',
      reason: `HINT — '${hint.letter}' AT ROW ${hint.row + 1} · COL ${hint.col + 1}`,
    };
    return { ok: true, ...hint };
  }
  if (type === 'SWAP') {
    const pair = pickSwap(s.board, s.wiltSlots, game.rng);
    if (!pair) return { ok: false, reason: 'NOTHING TO SWAP' };
    consumePowerUp(s, type);
    const [a, b] = pair;
    const tmp = s.board.letters[a.row][a.col];
    s.board.letters[a.row][a.col] = s.board.letters[b.row][b.col];
    s.board.letters[b.row][b.col] = tmp;
    s.trace = null;
    s.lastTracePath = null;
    return { ok: true, pair };
  }
  if (type === 'SHUFFLE') {
    consumePowerUp(s, type);
    const flat = seededShuffle(s.board.letters.flat(), game.rng);
    s.board.letters = [flat.slice(0, 8), flat.slice(8, 16), flat.slice(16, 24), flat.slice(24, 32)];
    s.trace = null;
    s.lastTracePath = null;
    // New board, new wilt stagger (the old slots' positions are stale).
    game.wilt = s.modeFlags.timersOn
      ? createWilt(s.board, { duration: s.modeFlags.wiltDuration, rng: game.rng })
      : null;
    if (game.wilt) bindWilt(s, game.wilt);
    else s.wiltSlots = [];
    if (s.modeFlags.rootRace) s.raceRemaining = countRaceRemaining();
    return { ok: true };
  }
  if (type === 'FREEZE') {
    consumePowerUp(s, type);
    s.freezeActive = true;
    s.freezeUsedThisRound = true;
    s.freezeUsed += 1; // badge counter (FREEZE USED)
    return { ok: true };
  }
  return { ok: false, reason: 'NO SUCH POWER-UP' };
};

// ---- fixed-step loop ----
let lastT = null;
let acc = 0;
let paints = 0;

function step(dt) {
  const s = game.state;
  if (s.stagedShot || s.screen !== 'play') return; // frozen when staged/paused/etc.
  if (s.modeFlags?.timersOn === false) return; // Zen: no clocks run at all
  s.timeLeftSeconds = Math.max(0, s.timeLeftSeconds - dt);
  // FREEZE pauses the wilt clock only (the round clock keeps running, so
  // a freeze can never deadlock the round — see loop-invariant-review.md).
  if (game.wilt && !s.freezeActive) {
    for (const ev of tickWilt(game.wilt, dt)) {
      if (ev.type !== 'fired') continue;
      const slot = ev.slot;
      // The letter is removed + replaced; chain breaks; wilt is logged.
      // Score is kept and the streak is NOT reset (LEDGER §8).
      s.board.letters[slot.row][slot.col] = wiltReplacementLetter(game.wilt);
      s.chainCount = 0;
      s.chainRoot = null;
      s.chainHeld = false;
      s.wiltLog.unshift(`W${s.round} ${slot.letter} WILTED`);
      applyWiltWhileArmed(s); // wilt while armed -> next word at ROOT=1
    }
  }
  if (s.timeLeftSeconds <= 0) endRound();
}

function extraCanon() {
  const s = game.state;
  const fb = s.latestFeedback ?? {};
  const byLetter = {};
  for (const slot of s.wiltSlots) byLetter[slot.letter] = Math.round(slot.remaining * 10) / 10;
  return {
    base: BASE,
    length: fb.length ?? (fb.word?.length ?? 0),
    root: fb.root ?? 0,
    affix: fb.affix ?? 0,
    streak: s.streak,
    multiplier: fb.multiplier ?? 0,
    feedback: fb.points ?? 0,
    preFeedback: s.score - (fb.points ?? 0),
    win: WIN,
    gap: WIN - s.score,
    pacePerRound: WIN_PACE,
    chain: s.chainCount,
    chainHeld: chainHeld(s),
    wiltQ: byLetter.Q ?? 0,
    wiltX: byLetter.X ?? 0,
    wiltZ: byLetter.Z ?? 0,
    wiltDuration: game.wilt?.duration ?? WILT_DURATION,
    wiltSlots: s.wiltSlots.length,
    bossReveal: s.boss.revealCount,
    bossTotal: s.boss.word.length,
    bossPositions: s.boss.revealed.map((r, i) => (r ? i + 1 : 0)).filter(Boolean),
    wordsFound: s.log.length,
    lexiconTotal: LEXICON_SIZE,
    round: s.round,
    roundsTotal: ROUNDS_TOTAL,
    timeLeft: Math.ceil(s.timeLeftSeconds),
    best: s.best,
    strikes: s.strikes,
    tradeArmed: s.tradeArmed,
    mode: s.mode,
    dailyPuzzleId: s.dailyPuzzleId,
    dailySeason: s.dailySeason,
  };
}

// ---- Power-up / badge HUD sync (T027) ----
// The right panel's POWER-UPS + BADGES counters are STATIC markup in
// render.js (the cover's "4/10" + "5/12"); live play must show the TRUE
// counts, so main.js syncs them after every render — but ONLY when the
// play panels are showing (depth views render their own panels).
// No signature cache: restorePlayPanels() rebuilds the panel's innerHTML
// when returning from a depth view, so the DOM itself is the source of
// truth — mismatched text is re-applied, matching text is left alone
// (textContent reads are cheap; no layout is forced).
function syncPowerUpHud(game) {
  const s = game.state;
  if (game._depthPanels || !s.powerUps) return;
  const right = document.getElementById('rightPanel');
  if (!right) return;
  const earned = earnedBadges(s).length;
  const h3 = right.querySelector('h3');
  const wantH3 = `POWER-UPS ${s.powerUps.used}/10`;
  if (h3 && h3.textContent.startsWith('POWER-UPS') && h3.textContent !== wantH3) {
    h3.textContent = wantH3;
  }
  const types = ['HINT', 'SWAP', 'SHUFFLE', 'FREEZE'];
  for (const row of right.querySelectorAll('.row')) {
    const label = row.querySelector('span:first-child');
    const dots = row.querySelector('span:last-child');
    if (!label || !dots) continue;
    const name = label.textContent.trim();
    if (types.includes(name)) {
      const want = s.powerUps[name] > 0 ? '●'.repeat(s.powerUps[name]) : '—';
      if (dots.textContent !== want) dots.textContent = want;
    } else if (name.startsWith('BADGES')) {
      const want = `BADGES ${earned}/12`;
      if (label.textContent !== want) label.textContent = want;
    }
  }
}

function frame(t) {
  requestAnimationFrame(frame);
  if (lastT !== null) {
    const gapMs = t - lastT;
    const s = game.state;
    if (s.screen === 'play' && !s.stagedShot && gapMs > 0) {
      game.maxFrameGapMs = Math.max(game.maxFrameGapMs, gapMs);
    }
    const dt = Math.min(0.1, gapMs / 1000);
    acc = Math.min(0.25, acc + dt);
    let n = 0;
    while (acc >= STEP && n < 5) { step(STEP); acc -= STEP; n++; }
    if (n === 5) acc = 0; // drop backlog rather than spiral
  }
  lastT = t;
  // Title liveness (T029): the title screen shows the live board behind a
  // translucent overlay, with a demo trace cycling through traceable words
  // and a pulsing halo. titleAnimTick advances once per frame on title
  // (the contrast check reads it); staged shots are never animated.
  {
    const s = game.state;
    const halo = document.getElementById('halo');
    if (s.screen === 'title' && !s.stagedShot) {
      game.titleAnimTick = (game.titleAnimTick ?? 0) + 1;
      if (halo) halo.style.opacity = String(0.35 + 0.15 * Math.sin(game.titleAnimTick / 30));
      if (game.titleAnimTick % 90 === 1) {
        const sig = JSON.stringify(s.board.letters);
        if (game._titleDemo?.sig !== sig) {
          game._titleDemo = {
            sig,
            words: traceableWords(s.board, game.lexicon, game.foundSet).slice(0, 6),
            idx: 0,
          };
        }
        const demo = game._titleDemo;
        if (demo.words.length > 0) {
          const w = demo.words[demo.idx % demo.words.length];
          demo.idx += 1;
          s.lastTracePath = findPath(s.board, w.word);
        }
      }
    } else if (halo && halo.style.opacity !== '') {
      halo.style.opacity = ''; // back to the CSS default off-title
    }
  }
  render(game);
  syncPowerUpHud(game);
  window.__probe = buildProbe(game, extraCanon());
  if (game.state.stagedShot && !window.__shotReady) {
    paints += 1;
    if (paints >= 2) window.__shotReady = true;
  }
}

// ---- boot ----
async function boot() {
  assertLedger();
  game.lexicon = await loadLexicon();
  setupFreshGame();
  game.state.screen = 'title';
  buildSkeleton(game);
  attachInput(game, document.getElementById('grid'));
  const shot = shotFromUrl(window.location.href);
  const params = new URLSearchParams(window.location.search);
  const modeParam = params.get('mode');
  if (modeParam && isMode(modeParam)) game.pendingMode = modeParam;
  const dailyParam = params.get('daily');
  if (dailyParam && Number(dailyParam) >= 1 && Number(dailyParam) <= 40) {
    game.pendingDaily = Number(dailyParam);
  }
  if (shot) {
    const seedParam = params.get('seed');
    if (seedParam) game.state.seed = Number(seedParam) || 1;
    stageShot(game.state, shot);
  }
  // Mode grid on the title screen (T026): each button starts that mode.
  for (const btn of document.querySelectorAll('#modeGrid .mode-btn')) {
    btn.addEventListener('click', () => game.startMode(btn.dataset.mode));
  }
  // Power-up rows in the right panel (T027): click a row to use it.
  // Delegation (not per-row listeners) survives the panel's innerHTML
  // rebuilds when depth views swap the panels in and out.
  document.getElementById('game').addEventListener('click', (e) => {
    const row = e.target?.closest?.('#rightPanel .row');
    if (!row || game.state?.stagedShot) return;
    const label = row.querySelector('span:first-child')?.textContent?.trim();
    if (label && ['HINT', 'SWAP', 'SHUFFLE', 'FREEZE'].includes(label)) {
      game.usePowerUp(label);
    }
  });
  // Test + automation API (also used by the smoke test — see its header).
  // `state` is a getter: restart() replaces game.state with a fresh object,
  // and readers must always see the current one.
  window.__wordroots = {
    get state() { return game.state; },
    game,
    findPath: (word) => findPath(game.state.board, word),
    traceableWords: () => traceableWords(game.state.board, game.lexicon, game.foundSet),
    // lookup returns the lexicon entry PLUS its family tier value, so a
    // caller can recompute the formula (430 x len x root x affix x streak).
    lookup: (word) => {
      const entry = game.lexicon.lookup(word);
      if (!entry) return null;
      return { ...entry, tierValue: game.lexicon.tierValueOf(entry.family) };
    },
    tileCenter: (row, col) => {
      const node = document.getElementById(`tile-r${row}c${col}`);
      if (node) {
        const r = node.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      }
      return tileCenterOf(row, col);
    },
    get maxFrameGapMs() { return game.maxFrameGapMs; },
    get titleAnimTick() { return game.titleAnimTick ?? 0; },
    startMode: (modeId) => game.startMode(modeId),
    usePowerUp: (type) => game.usePowerUp(type),
    version: 'us3',
  };
  requestAnimationFrame(frame);
}

boot().catch((err) => {
  console.error('WORDROOTS boot failed:', err);
  document.getElementById('game').innerHTML =
    `<div style="padding:40px;font:700 20px system-ui;color:#C0392B">WORDROOTS failed to start: ${err.message}</div>`;
});
