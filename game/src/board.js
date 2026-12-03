// board.js — WORDROOTS board (T012, FR-003/FR-004, data-model §3/§4).
// A board is a 4x8 grid of letters: board.letters[row][col] (0-indexed).
// The COVER board is the ledger board (LEDGER §5): SUNLIGHT / AQUARIUM /
// STARFISH / ENQUIZEX. Live rounds generate boards from the lexicon:
// two 8-letter words of the round family first (file order — for AQUA
// that is AQUARIUM then AQUEDUCT), then two seeded 8-letter words from
// other families. All generated rows are lexicon words, so every row word
// is traceable; subwords depend on the lexicon.
// Trace validation: 8-direction adjacency, no tile reuse (data-model §4).
import { BOARD_ROWS } from './state.js';

/** Small deterministic RNG (mulberry32) — seeded boards re-render identically. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** English letter rarity, rarest first (wilt picks the 3 rarest on the board). */
export const RARITY = Object.freeze([
  'Q', 'Z', 'X', 'J', 'K', 'V', 'B', 'P', 'Y', 'G',
  'F', 'W', 'M', 'U', 'C', 'L', 'D', 'R', 'H', 'S',
  'N', 'I', 'O', 'A', 'T', 'E',
]);

export function rarityRank(letter) {
  const i = RARITY.indexOf(letter);
  return i === -1 ? RARITY.length : i;
}

/** The ledger cover board (LEDGER §5), as a letters grid. */
export function createCoverBoard() {
  return { letters: BOARD_ROWS.map((row) => row.split('')) };
}

/** Seeded shuffle (Fisher-Yates on a copy). */
export function seededShuffle(items, rng) {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Generate a round board. Deterministic for (seed, round, roundFamily).
 * Rows: the round family's first two 8-letter words (lexicon file order),
 * then two seeded 8-letter words from other families.
 */
export function generateBoard(seed, round, roundFamily, lexicon) {
  const len8 = lexicon.words.filter((w) => w.spelling.length === 8);
  const fam8 = len8.filter((w) => w.family === roundFamily);
  const other8 = seededShuffle(
    len8.filter((w) => w.family !== roundFamily),
    mulberry32(seed * 1000 + round),
  );
  const rows = [];
  for (const w of fam8.slice(0, 2)) rows.push(w.spelling);
  for (const w of other8) {
    if (rows.length >= 4) break;
    if (!rows.includes(w.spelling)) rows.push(w.spelling);
  }
  // Fallback (a family with < 2 eight-letter words): fill from the pool.
  for (const w of other8) {
    if (rows.length >= 4) break;
    if (!rows.includes(w.spelling)) rows.push(w.spelling);
  }
  if (rows.length !== 4) throw new Error(`board: generated ${rows.length} rows, want 4`);
  return { letters: rows.map((r) => r.split('')) };
}

/** 8-direction adjacency (Chebyshev distance 1, not the same tile). */
export function adjacent(a, b) {
  const dr = Math.abs(a.row - b.row);
  const dc = Math.abs(a.col - b.col);
  return dr <= 1 && dc <= 1 && !(dr === 0 && dc === 0);
}

/**
 * Validate a trace path: in bounds, adjacent steps, no tile reused.
 * Returns { ok, word, reason? } — word is the letters along the path.
 */
export function validateTrace(board, path) {
  if (!Array.isArray(path) || path.length === 0) {
    return { ok: false, word: '', reason: 'empty trace' };
  }
  const seen = new Set();
  let word = '';
  for (let i = 0; i < path.length; i++) {
    const t = path[i];
    if (!t || typeof t.row !== 'number' || typeof t.col !== 'number'
      || t.row < 0 || t.row > 3 || t.col < 0 || t.col > 7) {
      return { ok: false, word, reason: 'tile out of bounds' };
    }
    const key = `${t.row},${t.col}`;
    if (seen.has(key)) return { ok: false, word, reason: 'tile reused' };
    seen.add(key);
    if (i > 0 && !adjacent(path[i - 1], t)) {
      return { ok: false, word, reason: 'tiles not adjacent' };
    }
    word += board.letters[t.row][t.col];
  }
  return { ok: true, word };
}

/**
 * Find a trace path for a word on the board (8-direction, no tile reuse).
 * Returns [{row, col}, ...] in order, or null when no path exists.
 */
export function findPath(board, word) {
  const target = String(word ?? '').toUpperCase();
  if (target.length === 0) return null;
  const rows = 4;
  const cols = 8;
  const used = Array.from({ length: rows }, () => new Array(cols).fill(false));
  const path = [];
  const dirs = [-1, 0, 1];
  function dfs(r, c, i) {
    if (board.letters[r][c] !== target[i]) return false;
    used[r][c] = true;
    path.push({ row: r, col: c });
    if (i === target.length - 1) return true;
    for (const dr of dirs) {
      for (const dc of dirs) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || used[nr][nc]) continue;
        if (dfs(nr, nc, i + 1)) return true;
      }
    }
    used[r][c] = false;
    path.pop();
    return false;
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (board.letters[r][c] !== target[0]) continue;
      for (const row of used) row.fill(false);
      path.length = 0;
      if (dfs(r, c, 0)) return path.slice();
    }
  }
  return null;
}

/**
 * Every lexicon word (>= 3 letters) traceable on this board right now.
 * Returns [{ word, family, path }]. Words already in `foundSet` are skipped.
 */
export function traceableWords(board, lexicon, foundSet = new Set()) {
  const out = [];
  for (const w of lexicon.words) {
    if (w.spelling.length < 3) continue;
    if (foundSet.has(w.spelling)) continue;
    const path = findPath(board, w.spelling);
    if (path) out.push({ word: w.spelling, family: w.family, path });
  }
  return out;
}

/**
 * The `count` rarest distinct letters currently on the board (LEDGER §8:
 * the wilt slots start on the 3 rarest). Each entry is the letter's FIRST
 * board occurrence in row-major order: { letter, row, col, rank }.
 */
export function rarestSlots(board, count = 3) {
  const first = new Map();
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 8; c++) {
      const letter = board.letters[r][c];
      if (!first.has(letter)) first.set(letter, { letter, row: r, col: c, rank: rarityRank(letter) });
    }
  }
  return [...first.values()]
    .sort((a, b) => a.rank - b.rank || a.row - b.row || a.col - b.col)
    .slice(0, count);
}

// English-frequency-weighted replacement letters (a wilted tile is replaced
// by a new random letter — seeded, so re-renders stay deterministic).
const REPLACEMENT_POOL = 'EEEEEEEEEEEEAAAAAAAAAIIIIIIIIOOOOOOOONNNNNNRRRRRRTTTTTTLLLLSSSSUUUUDDDDGGGBBCCMMPPFFHHVVWWYYKJXQZ';

export function replacementLetter(rng) {
  return REPLACEMENT_POOL[Math.floor(rng() * REPLACEMENT_POOL.length)];
}
