// boss.js — WORDROOTS boss word (T013, FR-014, data-model §10).
// One long word (>= 10 letters) per round, from the round's root family.
// Round 8's boss is AQUICULTURE (11 letters, AQUA — LEDGER §12). Other
// rounds take their family's longest >= 10-letter word (ties: alphabetical
// first). Phases: HUNT (0 revealed) / REVEAL (1-10) / STRIKE-BEATEN (11).
// Cover moment: PHASE 2/3, 7/11 revealed at positions 1,2,3,4,6,9,10.
// A boss position is revealed when the player traces a word from the
// boss's family containing that letter — AQUARIUM (the first word traced
// in round 8) covers exactly positions 1,2,3,4,6,9,10 of AQUICULTURE.
// The boss is beaten by REVEALING letters, never by tracing the boss word
// itself; the +50,000 bonus is flat, awarded immediately on beating, and
// never doubled by THE TRADE.
import { BOSS_WORD, BOSS_BONUS, BOSS_LETTERS, BOSS_REVEALED_POSITIONS } from './state.js';

/** Round -> root family (round 8 is AQUA, matching the staged cover). */
export const ROUND_FAMILIES = Object.freeze([
  'AQUA', 'ASTR', 'CHRON', 'TERRA', 'LUMEN',
  'MORT', 'SOL', 'AQUA', 'AMOR', 'VOC',
]);

export function roundFamilyFor(round) {
  return ROUND_FAMILIES[(round - 1) % ROUND_FAMILIES.length];
}

/** Longest >= 10-letter word of a family (ties: alphabetical first). */
export function longestBossWord(family, lexicon) {
  const cands = lexicon.wordsOfFamily(family).filter((w) => w.spelling.length >= 10);
  if (cands.length === 0) {
    const any = lexicon.wordsOfFamily(family).slice().sort((a, b) => b.spelling.length - a.spelling.length || (a.spelling < b.spelling ? -1 : 1));
    return any[0]?.spelling ?? BOSS_WORD;
  }
  cands.sort((a, b) => b.spelling.length - a.spelling.length || (a.spelling < b.spelling ? -1 : 1));
  return cands[0].spelling;
}

/** The boss word for a round: round 8 is ledger-fixed AQUICULTURE. */
export function bossWordForRound(round, family, lexicon) {
  if (round === 8) return BOSS_WORD;
  return longestBossWord(family, lexicon);
}

export function createBoss(round, family, lexicon) {
  const word = bossWordForRound(round, family, lexicon);
  return {
    word,
    revealed: new Array(word.length).fill(false),
    revealCount: 0,
    phase: 'HUNT',
    bonusAwarded: false,
    bonus: BOSS_BONUS,
  };
}

/** Phase from the reveal count: HUNT 0, REVEAL 1-10, STRIKE 11. */
export function phaseOf(revealCount, total) {
  if (revealCount <= 0) return 'HUNT';
  if (revealCount >= total) return 'STRIKE';
  return 'REVEAL';
}

/** Phase label as shown on screen: PHASE 1/3, 2/3, 3/3. */
export function phaseLabel(boss) {
  if (boss.phase === 'HUNT') return 'PHASE 1/3';
  if (boss.phase === 'STRIKE') return 'PHASE 3/3';
  return 'PHASE 2/3';
}

/**
 * Reveal boss positions from a traced family word: every position whose
 * letter appears in the word is revealed. Returns { newly, beaten, bonus }.
 * `beaten` is true only on the trace that reveals the 11th letter.
 */
export function revealFromWord(boss, word) {
  const letters = new Set(String(word).toUpperCase().split(''));
  const newly = [];
  for (let i = 0; i < boss.word.length; i++) {
    if (!boss.revealed[i] && letters.has(boss.word[i])) {
      boss.revealed[i] = true;
      newly.push(i + 1); // 1-based positions, as the ledger lists them
    }
  }
  boss.revealCount = boss.revealed.filter(Boolean).length;
  boss.phase = phaseOf(boss.revealCount, boss.word.length);
  let beaten = false;
  let bonus = 0;
  if (boss.revealCount >= boss.word.length && !boss.bonusAwarded) {
    boss.bonusAwarded = true;
    beaten = true;
    bonus = BOSS_BONUS;
  }
  return { newly, beaten, bonus };
}

/** The staged cover boss (LEDGER §12): 7/11 at positions 1,2,3,4,6,9,10. */
export function createCoverBoss() {
  const revealed = new Array(BOSS_LETTERS).fill(false);
  for (const p of BOSS_REVEALED_POSITIONS) revealed[p - 1] = true;
  return {
    word: BOSS_WORD,
    revealed,
    revealCount: BOSS_REVEALED_POSITIONS.length,
    phase: 'REVEAL',
    bonusAwarded: false,
    bonus: BOSS_BONUS,
  };
}
