// input.js — WORDROOTS input (T015, FR-004/FR-016, data-model §4).
// Pointer: press on a tile to start a trace, drag across adjacent tiles,
// release to judge. Pointer events cover mouse + touch + pen (M2, F-MOBILE:
// the old mousedown/mousemove/mouseup never fired a finger drag on mobile).
// pointermove resolves the tile with elementFromPoint — NOT e.target —
// because a touch pointer is implicitly captured to its pointerdown target
// and e.target would stay the start tile for the whole drag. Keyboard: type
// letters to trace (first matching tile, then an adjacent matching tile),
// Enter/Space to judge, Backspace to drop the last tile, Escape to cancel.
// R restarts instantly (except mid-trace, where R is a trace letter);
// P pauses/resumes (except mid-trace, where P is a trace letter). 2/3/4
// open the depth views (F-LVD: was L/V/D, which hijacked keyboard traces
// starting with L, V or D) and Escape exits them back to play. Buttons are
// wired in render.js; this module owns only grid pointer input + window keys.
// All judging lives in main.js (judgeTrace) — input never scores anything
// itself.
export function attachInput(game, gridEl) {
  let dragging = false;

  function tileFromEvent(e) {
    const t = e.target?.closest?.('.tile');
    if (!t) return null;
    const row = Number(t.dataset.row);
    const col = Number(t.dataset.col);
    if (!Number.isInteger(row) || !Number.isInteger(col)) return null;
    return { row, col };
  }

  // Tile under a point (M2): elementFromPoint, not e.target — a touch
  // pointer is capture-bound to its pointerdown target, so e.target stays
  // the start tile while the finger moves. The trace SVG has
  // pointer-events:none, so the topmost element here is always a tile.
  function tileFromPoint(x, y) {
    const t = document.elementFromPoint(x, y)?.closest?.('.tile');
    if (!t) return null;
    const row = Number(t.dataset.row);
    const col = Number(t.dataset.col);
    if (!Number.isInteger(row) || !Number.isInteger(col)) return null;
    return { row, col };
  }

  gridEl.addEventListener('pointerdown', (e) => {
    if (game.state.screen !== 'play' || game.state.stagedShot) return;
    const tile = tileFromEvent(e);
    if (!tile) return;
    e.preventDefault();
    dragging = true;
    game.beginTrace(tile);
  });

  gridEl.addEventListener('pointermove', (e) => {
    if (!dragging || game.state.screen !== 'play' || game.state.stagedShot) return;
    const tile = tileFromPoint(e.clientX, e.clientY);
    if (tile) game.extendTrace(tile);
  });

  function endDrag() {
    if (!dragging) return;
    dragging = false;
    if (game.state.screen === 'play' && !game.state.stagedShot) game.endTrace();
  }

  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);

  window.addEventListener('keydown', (e) => {
    // R restarts instantly (FR-016) — from any screen, EXCEPT mid-trace:
    // while a trace is in progress R is a trace letter (AQUARIUM, LUNAR
    // and most words contain R), so it must type, not restart. F-RP:
    // the old unconditional R made keyboard traces of R-words impossible.
    if ((e.key === 'r' || e.key === 'R') && !game.state.trace) {
      game.restart();
      return;
    }
    if (game.state.stagedShot) return; // staged shots take no input
    const screen = game.state.screen;
    // P pauses/resumes — except mid-trace, where P is a trace letter
    // (same F-RP reason as R: a mid-trace P must type, not pause).
    if ((e.key === 'p' || e.key === 'P') && !game.state.trace) {
      if (screen === 'play' || screen === 'paused') game.pauseToggle();
      return;
    }
    // Depth views (F-LVD, was T029 L/V/D): 2 lexicon, 3 wilt view, 4 ledger
    // — digit keys, never letters, so a keyboard trace starting with L, V
    // or D (LUCID, VOCALIST, ...) is never hijacked. From play or from
    // another depth view, only when no trace is in progress, so typing the
    // next letter of a word mid-trace is never hijacked.
    const depthKey = { 2: 'lexicon', 3: 'wiltview', 4: 'ledger' }[e.key];
    if (depthKey && ['play', 'lexicon', 'wiltview', 'ledger'].includes(screen) && !game.state.trace) {
      if (depthKey === 'lexicon') game.showLexicon();
      else if (depthKey === 'wiltview') game.showWiltView();
      else game.showLedger();
      return;
    }
    // Escape exits a depth view back to play (T029 — no dead ends).
    if (e.key === 'Escape' && ['lexicon', 'wiltview', 'ledger'].includes(screen)) {
      game.backToPlay();
      return;
    }
    if (screen !== 'play') return;
    if (e.key === 'Escape') {
      if (game.state.trace) game.cancelTrace();
      else game.pauseToggle();
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      game.completeTrace();
      return;
    }
    if (e.key === 'Backspace') {
      e.preventDefault();
      game.dropLastTraceTile();
      return;
    }
    if (/^[a-zA-Z]$/.test(e.key)) {
      game.keyTrace(e.key.toUpperCase());
    }
  });
}
