// repo/game/src/probe.js — WORDROOTS probe hook (T007)
// Adapted from game-verification-kit/probe.js (aturan tetap v60, aturan 2).
// The game sets `window.__probe = buildProbe(game, extraCanon)` on EVERY
// frame (live and staged). The checker (rev/checks/probe-check.mjs, vendored
// byte-identical from the kit) reads window.__probe and asserts the ledger
// closes, required panels are visible in-frame above minimum size, and
// forbidden panel pairs never overlap. Verification is from DATA, never
// from pixels or OCR.
//
// Rules (contracts/probe.md):
// - All canon numbers are recomputed from the ledger/state every frame —
//   never hardcoded here or in the renderer.
// - Extra canon numbers (base, length, root, affix, streak, multiplier,
//   feedback, wilt timers, boss, ...) are passed by the caller (main.js)
//   as the second argument — the probe NEVER imports other game files.
//   The probe's only import is the ledger from ./state.js.
// - Layout boxes are the elements' real bounding boxes in logical
//   (1024x640) coordinates; names are STABLE across versions and shots
//   (contracts/probe.md table). A box absent from a view is absent from
//   that shot's layout (never a zero-size placeholder).
// - netOk mirrors the kit's tally-gate semantics, adapted to this game's
//   state shape (data-model.md §5 score, §14 screen): the ledger sum is
//   only required to equal the live score on the ROUND LEDGER screen
//   (the tally view, Shot 4, staged at the cover moment); on every other
//   screen the check is vacuous, exactly as the kit's `phase !== 'tally'`
//   gate. A missing score (partial state) never fails the probe.
import { LEDGER, LEDGER_FINAL, ledgerSum } from './state.js';

export function buildProbe(game, extraCanon = {}) {
  const s = game.state;
  const sum = ledgerSum();
  return {
    camera: game.camera,
    // layout: { panelName: { x, y, w, h }, ... } — box per panel/HUD element.
    // Names must stay STABLE across versions (checker uses them in --expect).
    layout: game.layout,
    canon: {
      ledger: {
        // Per-row: value of each ledger row, keyed by log word
        // (contracts/probe.md: rows { <logWord>: <points>, ... }, 24 rows).
        // NOTE: state.js shapes rows as { word, family, points } — NOT the
        // kit template's { key, value } — so the key here is r.word.
        rows: Object.fromEntries(LEDGER.map((r) => [r.word, r.points])),
        sum,
        finalOk: sum === LEDGER_FINAL,
        // In the ledger (tally) view the final gold MUST equal the ledger.
        netOk:
          s.screen !== 'ledger' ||
          s.score === undefined ||
          sum === s.score,
      },
      finalGold: LEDGER_FINAL,
      // Game-specific canon numbers (e.g. base, multiplier, feedback,
      // wiltQ/wiltX/wiltZ, chain, bossReveal, wordsFound, ...), passed by
      // the caller — never computed or imported here.
      ...extraCanon,
    },
  };
}
