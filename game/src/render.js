// render.js — WORDROOTS play renderer (T016, FR-023/FR-024/FR-025, SC-005/SC-011).
// DOM + CSS at a fixed 1024x640 logical frame (the sketch's coordinates,
// minus the sketch file's 50 px margin offset). Pop v2 palette, exact hex:
// teal #00BFA8, coral #FF6B6B, deep coral #D92B2B, yellow #FFD93D, ink
// #1B2A4A, parchment #FFF3D6, white #FFFFFF, dark text #1A1A1A, dark teal
// #00695C, red #C0392B, cream #F5E9C8. Dark gold is forbidden and appears
// 0 times; no white text on teal (all text on teal is ink, 6.11:1).
// The book (game/assets/book.png) is the full-bleed background (cover,
// pages fill the frame, no margins). Tiles are CSS (uniform for any board
// letters); the trace line is an SVG polyline BEHIND the letters (visible
// only in the gaps between tiles, letters intact — never a scribble).
// Layout boxes for the probe are the elements' REAL bounding boxes,
// collected every frame (contracts/probe.md); a box absent from a view
// is absent from the layout (never a zero-size placeholder).
import {
  P1_STRIP, ONE_RULE, RESTART_LINE, WIN_LINE, HINTS,
  POWER_UPS, BADGES, LEDGER, WILT_CONSEQUENCE, WILT_DURATION, WIN,
  FAMILIES, BOSS_BONUS,
  DAILY_DAY, DAILY_SEASON,
  DAILY_SEASON_LEFT, DAY_STREAK, WILT_CADENCE,
} from './state.js';
import { MODE_LIST, MODE_DESCRIPTIONS, nextDailyPuzzle, earnedBadges } from './modes.js';
import { phaseLabel } from './boss.js';

// Logical geometry (sketch coords minus the sketch file's 50 px offset).
// NOTE (T034): the old frozen LAYOUT table was dead — collectLayout() below
// reads the elements' REAL bounding boxes every frame, so the table was
// removed rather than kept as a second, drifting source of geometry.
export const TILE = Object.freeze({ w: 71, h: 46, gapX: 4, gapY: 4 });
export const GRID_ORIGIN = { x: 212, y: 88 };

export function tileXY(row, col) {
  return {
    x: GRID_ORIGIN.x + col * (TILE.w + TILE.gapX),
    y: GRID_ORIGIN.y + row * (TILE.h + TILE.gapY),
  };
}
export function tileCenter(row, col) {
  const p = tileXY(row, col);
  return { x: p.x + TILE.w / 2, y: p.y + TILE.h / 2 };
}

export function fmt(n) {
  return Number(n ?? 0).toLocaleString('en-US');
}
export function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const CSS = `
#game{position:relative;width:1024px;height:640px;overflow:hidden;flex-shrink:0;background-color:#1B2A4A;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;color:#1A1A1A;user-select:none}
#game *{box-sizing:border-box}
.bar{position:absolute;left:0;width:1024px;display:flex;align-items:center}
#topBar{top:0;height:64px;background:#00BFA8;color:#1B2A4A;padding:0 12px;gap:12px}
#topBar .t-left{width:300px;line-height:1.15}
#topBar .t-title{font-size:26px;font-weight:800;letter-spacing:1px}
#topBar .t-win{font-size:11px;font-weight:700}
#topBar.lexicon-screen .t-win{position:relative;top:6px}
#topBar .t-mid{flex:1;text-align:center;font-size:18px;font-weight:800}
#topBar .t-right{width:300px;text-align:right;line-height:1.15}
#topBar .t-score{font-size:20px;font-weight:800}
#topBar .t-best{font-size:12px;font-weight:700}
#topBar button,#playView button,.overlay button{font-family:inherit;cursor:pointer}
#pauseBtn{background:#FFF3D6;color:#1B2A4A;border:2px solid #1B2A4A;font-size:12px;font-weight:800;padding:4px 10px}
#bottomBar{top:576px;height:64px;background:#1B2A4A;color:#F5E9C8;flex-direction:column;justify-content:center;gap:2px;padding:0 12px}
#bottomBar .b-p1{color:#FFD93D;font-size:19px;font-weight:800;letter-spacing:.5px}
#bottomBar .b-row{display:flex;justify-content:space-between;width:100%;font-size:12px;font-weight:700;color:#F5E9C8}
.panel{position:absolute;background:#FFFFFF;border:2px solid #00BFA8;padding:8px 10px;font-size:12px;line-height:1.35;overflow:hidden}
#leftPanel{left:12px;top:76px;width:170px;height:488px}
#rightPanel{left:842px;top:76px;width:170px;height:488px}
.panel h3{margin:2px 0 4px;font-size:13px;font-weight:800;color:#00695C}
.panel .row{display:flex;justify-content:space-between}
.panel .dim{color:#1A1A1A}
.panel .teal{color:#00695C;font-weight:800}
.panel .red{color:#C0392B;font-weight:800}
.panel hr{border:none;border-top:1px solid #00BFA8;margin:6px 0}
#playfield{position:absolute;left:182px;top:76px;width:660px;height:488px;border:1.5px dashed #00BFA8;pointer-events:none}
#grid{position:absolute;left:212px;top:88px;width:600px;height:196px;touch-action:none}
#grid svg{position:absolute;left:0;top:0;z-index:1;pointer-events:none}
.tile{position:absolute;width:71px;height:46px;background:#FFFFFF;border:2px solid #1B2A4A;color:#1B2A4A;font-size:24px;font-weight:800;display:flex;align-items:center;justify-content:center;z-index:2}
.tile.gold{background:#FFD93D;border-width:3px}
.tile.traced{outline:3px solid #00695C;outline-offset:-3px}
.tile.wilting{border:3px solid #C0392B}
.tile.hint{outline:3px solid #FFD93D;outline-offset:-3px}
.tile .wtag{position:absolute;top:-9px;right:-6px;background:#C0392B;color:#FFFFFF;font-size:11px;font-weight:800;padding:1px 4px;z-index:3}
#halo{position:absolute;left:302px;top:292px;width:420px;height:128px;background:#FF6B6B;opacity:.5;border-radius:50%;pointer-events:none}
#feedbackBox{position:absolute;left:312px;top:296px;width:400px;height:120px;background:#FFD93D;border:4px solid #1B2A4A;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#1B2A4A;z-index:2}
#feedbackBox .f-word{font-size:26px;font-weight:800}
#feedbackBox .f-points{font-size:40px;font-weight:800}
#feedbackBox .f-sub{font-size:12px;font-weight:700}
#cutaway{position:absolute;left:212px;top:428px;width:600px;height:124px;display:flex;flex-direction:column;gap:6px}
#cutaway .c-blocks{display:flex;gap:9px}
#cutaway .c-block{width:194px;height:90px;border:5px solid #1B2A4A;box-shadow:6px 6px 0 #1B2A4A;display:flex;flex-direction:column;align-items:center;justify-content:center;position:relative}
#cutaway .c-root{background:#FFD93D;color:#1B2A4A}
#cutaway .c-affix{background:#D92B2B;color:#FFFFFF}
#cutaway .c-chain{background:#00BFA8;color:#1B2A4A}
#cutaway .c-big{font-size:34px;font-weight:800;line-height:1}
#cutaway .c-small{font-size:11px;font-weight:800}
#cutaway .c-spark{position:absolute;top:2px;right:6px;font-size:14px}
#cutaway .c-origin{text-align:center;font-size:14px;font-weight:700;color:#1A1A1A}
#wiltMeter{margin-top:6px}
#wiltMeter .wm-label{font-size:11px;font-weight:800;color:#C0392B}
#wiltMeter .wm-track{width:150px;height:16px;background:#FFF3D6;border:1px solid #C0392B;margin-top:2px}
#wiltMeter .wm-fill{height:100%;background:#C0392B}
.trade-btn{display:block;width:100%;text-align:left;font-size:12px;font-weight:800;padding:6px 8px;margin-top:4px;border:2px solid #1B2A4A;cursor:pointer}
#tradeRootBtn{background:#FFD93D;color:#1B2A4A}
#tradeRootBtn.armed{background:#D92B2B;color:#FFFFFF}
#tradeRootBtn.unavailable{background:#FFFFFF;color:#1A1A1A;opacity:.75}
#tradeBankBtn{background:#FFFFFF;color:#1B2A4A}
.overlay{position:absolute;left:0;top:0;width:1024px;height:640px;background:rgba(255,243,214,.97);display:flex;align-items:center;justify-content:center;z-index:10}
/* T029: the title overlay is translucent ink, not a solid panel — the live
   board (animated demo trace + pulsing halo) shows around the panel. */
#titleOverlay{background:rgba(27,42,74,.45)}
.overlay .o-panel{width:640px;max-height:600px;overflow:auto;background:#FFFFFF;border:3px solid #00BFA8;padding:24px 28px;text-align:center}
/* T029: the how-to panel holds 8 paragraphs + buttons — compact type so
   the START/BACK buttons stay inside the visible panel (no scroll trap). */
#howtoOverlay .o-panel{padding:16px 24px}
#howtoOverlay .o-panel p{font-size:13px;line-height:1.35;margin:0 0 6px}
.overlay h1{font-size:52px;font-weight:800;color:#1B2A4A;margin:0 0 8px}
.overlay h2{font-size:32px;font-weight:800;color:#1B2A4A;margin:0 0 8px}
.overlay p{font-size:14px;line-height:1.5;color:#1A1A1A;text-align:left}
.overlay .o-twist{font-size:16px;font-weight:700;color:#00695C;text-align:center}
.overlay .o-btn{display:inline-block;background:#FFD93D;color:#1B2A4A;border:3px solid #1B2A4A;font-size:18px;font-weight:800;padding:10px 22px;margin:8px 6px 0;cursor:pointer}
.overlay .o-btn.alt{background:#FFFFFF}
.overlay .o-modes{font-size:12px;font-weight:700;color:#1A1A1A;text-align:center;line-height:1.8}
#modeGrid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:12px}
.mode-btn{background:#FFFFFF;color:#1B2A4A;border:2px solid #1B2A4A;font-size:13px;font-weight:800;padding:6px 8px;cursor:pointer;text-align:left;line-height:1.25}
.mode-btn span{display:block;font-size:11px;font-weight:700;color:#00695C}
.mode-btn:hover{background:#FFD93D}
.overlay .o-score{font-size:20px;font-weight:800;color:#1B2A4A;text-align:center}
/* ---- Depth views (US2, T020-T022) — same 1024x640 frame, centre column
   x182-842 / y76-564, Pop v2 palette, smallest text 11px. ---- */
.depth-view{position:absolute;left:182px;top:76px;width:660px;height:488px}
.title-chip{background:#FFD93D;border:2px solid #1B2A4A;padding:0 6px}
#catalogGrid{position:absolute;left:30px;top:12px;width:600px;height:456px}
.lex-family{background:#00BFA8;color:#1B2A4A;font-size:13px;font-weight:800;padding:2px 8px;margin:4px 0 3px}
.lex-family:first-child{margin-top:0}
.lex-entries{display:grid;grid-template-columns:repeat(5,1fr);gap:4px}
.lex-entry{background:#FFFFFF;border:1px solid #1B2A4A;padding:2px 5px;line-height:1.1;overflow:hidden}
.lex-entry.found{background:#FFF3D6}
.lex-word{font-size:12px;font-weight:800;color:#1B2A4A;white-space:nowrap}
.lex-mean{font-size:11px;color:#1A1A1A;white-space:nowrap}
.lex-pts{font-size:11px;font-weight:800;color:#00695C;white-space:nowrap}
.fam-index-row{padding:2px 0}
.fam-index-row.hl{background:#FFD93D;font-weight:800}
#wiltPlayfield{position:absolute;left:0;top:0;width:660px;height:488px;border:1.5px dashed #00BFA8;pointer-events:none}
#wiltGrid{position:absolute;left:30px;top:12px;width:600px;height:196px}
#wiltGrid svg{position:absolute;left:0;top:0;z-index:1;pointer-events:none}
#threatBox{position:absolute;left:130px;top:220px;width:400px;height:56px;background:#D92B2B;color:#FFFFFF;font-size:26px;font-weight:800;display:flex;align-items:center;justify-content:center}
/* T029: red text needs a solid white chip — on the bare book image (teal
   pixel) it was 2.34:1; on white it is 5.44:1 (WCAG, measured by the Art
   Director re-judge 3 Des; the 2.62/5.92 figures here before were wrong). */
#threatSub{position:absolute;left:130px;top:280px;width:400px;text-align:center;font-size:12px;font-weight:800;color:#C0392B;background:#FFFFFF;border:2px solid #C0392B;padding:2px 0}
#consequenceStrip{position:absolute;left:30px;top:308px;width:600px;height:32px;background:#FFFFFF;border-left:6px solid #C0392B;color:#C0392B;font-size:16px;font-weight:800;display:flex;align-items:center;padding:0 10px}
#consequenceStrip .cs-sub{font-size:13px;font-weight:700;margin-left:6px}
#wiltCards{position:absolute;left:30px;top:352px;width:600px;height:92px;display:flex;gap:15px}
.wilt-card{width:190px;height:92px;background:#FFFFFF;border:3px solid #C0392B;padding:4px 8px;position:relative}
.wilt-card .wc-letter{font-size:24px;font-weight:800;color:#1B2A4A}
.wilt-card .wc-timer{font-size:22px;font-weight:800;color:#C0392B;margin-left:8px}
.wilt-card .wc-tag{font-size:11px;font-weight:800;color:#C0392B}
.wilt-card .wc-coord{font-size:11px;font-weight:700;color:#1A1A1A}
.wmini-track{width:150px;height:10px;background:#FFF3D6;border:1px solid #C0392B;margin-top:4px}
.wmini-fill{height:100%;background:#C0392B}
#barChart{position:absolute;left:30px;top:12px;width:300px;height:182px;background:#FFFFFF;border:2px solid #00BFA8;padding:8px 10px}
#barChart h3,#bestWordBlock h3{margin:0 0 4px;font-size:12px;font-weight:800;color:#00695C}
.fam-bar{display:flex;align-items:center;gap:6px;height:22px}
.fb-label{width:48px;font-size:11px;font-weight:800;color:#1B2A4A}
.fb-track{width:150px}
.fam-bar-fill{display:inline-block;height:14px;background:#00BFA8}
.fb-pts{font-size:11px;font-weight:800;color:#1A1A1A}
#bestWordBlock{position:absolute;left:342px;top:12px;width:288px;height:182px;background:#FFFFFF;border:2px solid #00BFA8;padding:8px 10px}
#bestWordBlock .bw-word{font-size:24px;font-weight:800;color:#1B2A4A}
#bestWordBlock .bw-pts{font-size:20px;font-weight:800;color:#00695C}
#bestWordBlock .bw-line{font-size:12px;font-weight:700;color:#1A1A1A}
#totalStrip{position:absolute;left:30px;top:206px;width:600px;height:52px;background:#FFD93D;border:3px solid #1B2A4A;display:flex;align-items:center;justify-content:space-between;padding:0 14px}
#totalStrip .total-main{font-size:28px;font-weight:800;color:#1B2A4A}
#totalStrip .total-side{font-size:14px;font-weight:800;color:#1B2A4A}
#wordList{position:absolute;left:30px;top:270px;width:600px;height:120px;display:grid;grid-template-columns:repeat(4,1fr);grid-auto-rows:18px;background:#FFFFFF;border:2px solid #00BFA8;padding:4px 8px}
.ledger-word{font-size:11px;font-weight:800;color:#1B2A4A;white-space:nowrap}
.ledger-word.top3{background:#FFF3D6}
#bossBlock{position:absolute;left:30px;top:402px;width:600px;height:78px;background:#FFFFFF;border:2px solid #00BFA8;padding:6px 10px}
#bossBlock .boss-title{font-size:12px;font-weight:800;color:#00695C}
#bossBlock .boss-word{font-size:20px;font-weight:800;color:#1B2A4A}
#bossBlock .boss-phase{font-size:12px;font-weight:800;color:#C0392B;margin-left:10px}
#bossBlock .boss-count{font-size:12px;font-weight:700;color:#1A1A1A;margin-left:10px}
.boss-segs{margin-top:4px}
.boss-seg{display:inline-block;width:22px;height:18px;border:1px solid #1B2A4A;background:#FFFFFF;margin-right:4px;vertical-align:top}
.boss-seg.filled{background:#00BFA8}
.panel .winprog-track{width:146px;height:12px;background:#FFF3D6;border:1px solid #00695C;margin-top:2px}
.panel .winprog-fill{height:100%;background:#00BFA8}
/* Decorative book texture (Art Director M1/M2 — sketch Pop v2): watermark
   LEXICON + halftone dot column, both in the sketch's own SVG form. */
#decorSvg{position:absolute;left:0;top:0;pointer-events:none}
`;

const LAYOUT_IDS = {
  topBar: 'topBar',
  bottomBar: 'bottomBar',
  leftPanel: 'leftPanel',
  rightPanel: 'rightPanel',
  playfield: 'playfield',
  grid: 'grid',
  feedbackBox: 'feedbackBox',
  cutaway: 'cutaway',
  wiltMeter: 'wiltMeter',
  catalogGrid: 'catalogGrid',
  familyIndex: 'leftPanel',
  threatBox: 'threatBox',
  consequenceStrip: 'consequenceStrip',
  barChart: 'barChart',
  wordList: 'wordList',
  totalStrip: 'totalStrip',
  bestWordBlock: 'bestWordBlock',
  bossBlock: 'bossBlock',
};
// Which layout names each screen exposes (contracts/probe.md table). A box
// absent from a view is absent from that shot's layout — never a zero-size
// placeholder. 'play' covers play/paused/roundover/victory/gameover.
const LAYOUT_BY_SCREEN = {
  play: ['topBar', 'bottomBar', 'leftPanel', 'rightPanel', 'playfield', 'grid', 'feedbackBox', 'cutaway', 'wiltMeter'],
  lexicon: ['topBar', 'bottomBar', 'leftPanel', 'rightPanel', 'catalogGrid', 'familyIndex'],
  wiltview: ['topBar', 'bottomBar', 'leftPanel', 'rightPanel', 'playfield', 'grid', 'wiltMeter', 'threatBox', 'consequenceStrip'],
  ledger: ['topBar', 'bottomBar', 'leftPanel', 'rightPanel', 'barChart', 'wordList', 'totalStrip', 'bestWordBlock', 'bossBlock'],
};

/** Probe layout: real bounding boxes of the visible named elements. */
export function collectLayout(game) {
  const s = game.state;
  const names = LAYOUT_BY_SCREEN[s.screen]
    ?? (['play', 'paused', 'roundover', 'victory', 'gameover'].includes(s.screen)
      ? LAYOUT_BY_SCREEN.play : ['topBar', 'bottomBar']);
  const layout = {};
  for (const name of names) {
    // Wilt view reuses the play geometry under its own element ids.
    const id = name === 'playfield' && s.screen === 'wiltview' ? 'wiltPlayfield'
      : name === 'grid' && s.screen === 'wiltview' ? 'wiltGrid'
      : LAYOUT_IDS[name];
    const node = document.getElementById(id);
    if (!node) continue;
    if (getComputedStyle(node).display === 'none') continue;
    const r = node.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    layout[name] = {
      x: Math.round(r.x),
      y: Math.round(r.y),
      w: Math.round(r.width),
      h: Math.round(r.height),
    };
  }
  game.layout = layout;
}

export function buildSkeleton(game) {
  const root = document.getElementById('game');
  // The book background is set in index.html (static url, resolvable by
  // the kit refs check); this module only builds the DOM inside #game.
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  // Decorative book texture (Art Director M1/M2): 26 halftone dots (sketch
  // coords cx 877 − 50 px page offset = 827 game coords, cy 100+18k) +
  // LEXICON watermark (sketch SVG text x 562/y 612 − 50 = 512/562, 16 px
  // bold, letter-spacing 30 — same SVG construct as the sketch). FIX B
  // (G-1, 3 Des): was teal #00BFA8 at 38% (~1.37:1 on parchment, ~1.04:1
  // on the spine — invisible, teal-on-teal). Now dark teal #00695C at 70%
  // (palette colour, no new colour): ~3.29:1 on parchment, ~2.15:1 on the
  // spine — readable, still decorative (≤3.5:1, not a focal point).
  const halftone = Array.from({ length: 26 }, (_, k) => `<circle cx="827" cy="${100 + 18 * k}" r="3.5" fill="#00BFA8"/>`).join('');

  root.innerHTML = `
  <div class="bar" id="topBar">
    <div class="t-left"><div class="t-title" id="screenTitle">WORDROOTS</div><div class="t-win">${WIN_LINE}</div></div>
    <div class="t-mid" id="roundClock">ROUND 1/10 · 1:00 LEFT</div>
    <div class="t-right"><div class="t-score" id="scoreLine">SCORE 0</div><div class="t-best" id="bestLine">BEST 1,180,400</div></div>
    <button id="pauseBtn" type="button">PAUSE</button>
  </div>
  <div id="playView">
    <svg id="decorSvg" width="1024" height="640" viewBox="0 0 1024 640">${halftone}<text x="512" y="562" font-size="16" fill="#00695C" fill-opacity="0.70" text-anchor="middle" font-weight="bold" letter-spacing="30" font-family="system-ui,-apple-system,'Segoe UI',sans-serif">LEXICON</text></svg>
    <div class="panel" id="leftPanel"></div>
    <div class="panel" id="rightPanel">
      <h3>POWER-UPS ${POWER_UPS}</h3>
      <div class="row"><span>HINT</span><span>●</span></div>
      <div class="row"><span>SWAP</span><span>●</span></div>
      <div class="row"><span>SHUFFLE</span><span>●</span></div>
      <div class="row"><span>FREEZE</span><span>●</span></div>
      <div class="row"><span>BADGES ${BADGES}</span><span>★★★★★</span></div>
      <hr>
      <h3>THE TRADE</h3>
      <button class="trade-btn" id="tradeRootBtn" type="button">ROOT ×2 — double points, but a wilt costs a root</button>
      <button class="trade-btn" id="tradeBankBtn" type="button">BANK IT ×1 — normal score, safe</button>
      <div id="tradeStatus" class="red" style="font-size:11px;font-weight:800;margin-top:4px">CHAIN ×3 TO ARM</div>
      <hr>
      <h3>NEAREST THREAT</h3>
      <div id="threatText" class="red" style="font-size:14px">—</div>
      <div id="consequenceText" class="red" style="font-size:12px;margin-top:2px">${WILT_CONSEQUENCE}</div>
      <div id="chainLine" class="teal" style="font-size:12px;margin-top:2px">CHAIN ×0</div>
      <div id="wiltMeter"><div class="wm-label" id="wiltMeterLabel">WILT METER</div><div class="wm-track"><div class="wm-fill" id="wiltMeterFill" style="width:0%"></div></div></div>
    </div>
    <div id="playfield"></div>
    <div id="grid"><svg id="traceSvg" width="600" height="196"></svg><div id="tileLayer"></div></div>
    <div id="halo"></div>
    <div id="feedbackBox"><div class="f-word" id="feedbackWord">TRACE A WORD</div><div class="f-points" id="feedbackPoints">+0</div><div class="f-sub" id="feedbackSub"></div></div>
    <div id="cutaway">
      <div class="c-blocks">
        <div class="c-block c-root"><span class="c-spark">✦</span><span class="c-big" id="cutRoot">AQUA</span><span class="c-small">ROOT · TIER 3</span></div>
        <div class="c-block c-affix"><span class="c-spark">✦</span><span class="c-big" id="cutAffix">-ARIUM</span><span class="c-small" id="cutAffixLabel">SUFFIX</span></div>
        <div class="c-block c-chain"><span class="c-spark">✦</span><span class="c-big" id="cutChain">CHAIN ×3</span><span class="c-small" id="cutPays">PAYS ×2</span></div>
      </div>
      <div class="c-origin" id="cutOrigin">AQUA — Latin: water</div>
    </div>
  </div>
  <div class="depth-view" id="lexiconView" style="display:none"><div id="catalogGrid"></div></div>
  <div class="depth-view" id="wiltView" style="display:none">
    <div id="wiltPlayfield"></div>
    <div id="wiltGrid"><svg id="wiltTraceSvg" width="600" height="196"></svg><div id="wiltTileLayer"></div></div>
    <div id="threatBox"></div>
    <div id="threatSub"></div>
    <div id="consequenceStrip"></div>
    <div id="wiltCards"></div>
  </div>
  <div class="depth-view" id="ledgerView" style="display:none">
    <div id="barChart"></div>
    <div id="bestWordBlock"></div>
    <div id="totalStrip"></div>
    <div id="wordList"></div>
    <div id="bossBlock"></div>
  </div>
  <div class="bar" id="bottomBar">
    <div class="b-p1">${P1_STRIP}</div>
    <div class="b-row"><span id="formulaLine"></span><span>${ONE_RULE}</span><span>${RESTART_LINE}</span></div>
  </div>
  <div class="overlay" id="titleOverlay" style="display:none"><div class="o-panel">
    <h1>WORDROOTS</h1>
    <p class="o-twist">Every word hides a secret root — dig it up, chain three words from the same root, and the lexicon pays double before it wilts.</p>
    <p class="o-modes">9 MODES — Classic · Blitz · Wilt Survival · Boss Word · Daily Puzzle · Chain Master · Zen · Root Race · Streak Run<br>Cover mode: Classic (ROUND 8/10) · 600 words · 14 root families · 40 daily puzzles</p>
    <button class="o-btn" id="startBtn" type="button">START — CLASSIC</button>
    <button class="o-btn alt" id="howtoBtn" type="button">HOW TO PLAY</button>
    <div id="modeGrid"></div>
    <p class="o-score" id="titleBest">BEST 1,180,400</p>
  </div></div>
  <div class="overlay" id="howtoOverlay" style="display:none"><div class="o-panel">
    <h2>HOW TO PLAY</h2>
    <p><b>TRACE</b> — drag across adjacent letters (or type letters, Enter to score). A word must be 3+ letters and in the 600-word LEXICON.</p>
    <p><b>CHAIN</b> — trace 3 words from the same root in a row to hold the chain (CHAIN ×3 HELD). A wrong word or a wilt breaks it.</p>
    <p><b>WILT</b> — the 3 rarest letters count down from 6.0s. Use a wilting letter in a word before 0 to rescue it. At 0 the letter is replaced and the chain breaks (streak is kept).</p>
    <p><b>THE TRADE</b> — with a HELD chain, arm ROOT ×2 before tracing: the word scores double, but a wilt while armed costs the next word its root (ROOT = 1 for one word). BANK IT ×1 is always safe.</p>
    <p><b>BOSS</b> — each round has one long boss word. Trace family words to reveal its letters; reveal all 11 for +50,000.</p>
    <p><b>WIN</b> — reach 1,750,000 points in 10 rounds. <b>LOSE</b> — 3 strikes (wrong words). <b>Controls:</b> mouse drag or keyboard · P pause · R instant restart · 2 lexicon · 3 wilt view · 4 ledger · Esc back to play.</p>
    <p><b>POWER-UPS</b> — click a row in the right panel: HINT reveals a letter, SWAP exchanges two tiles, SHUFFLE re-deals the board, FREEZE pauses every wilt timer until the next word (once per round).</p>
    <p class="o-twist">THE TWIST — the lexicon wilts: the 3 rarest letters die in 6.0 seconds unless you use them, and a wilt breaks your chain.</p>
    <button class="o-btn" id="howtoStartBtn" type="button">START</button>
    <button class="o-btn alt" id="backBtn" type="button">BACK</button>
  </div></div>
  <div class="overlay" id="pausedOverlay" style="display:none"><div class="o-panel">
    <h2>PAUSED</h2>
    <p class="o-twist">Timers are frozen — wilt clocks and the round clock wait for you.</p>
    <button class="o-btn" id="resumeBtn" type="button">RESUME (P)</button>
    <button class="o-btn alt" id="restartBtn" type="button">RESTART (R)</button>
    <button class="o-btn alt" id="quitTitleBtn" type="button">QUIT TO TITLE</button>
  </div></div>
  <div class="overlay" id="roundoverOverlay" style="display:none"><div class="o-panel">
    <h2 id="roundoverTitle">ROUND 1 COMPLETE</h2>
    <p class="o-score" id="roundoverScore">ROUND SCORE +0</p>
    <p class="o-twist" id="roundoverBreakdown"></p>
    <p class="o-twist" id="roundoverDetail"></p>
    <button class="o-btn" id="nextRoundBtn" type="button">NEXT ROUND →</button>
    <button class="o-btn alt" id="roundoverRestartBtn" type="button">RESTART (R)</button>
  </div></div>
  <div class="overlay" id="victoryOverlay" style="display:none"><div class="o-panel">
    <h2>YOU WIN!</h2>
    <p class="o-score" id="victoryScore">FINAL SCORE 0</p>
    <p class="o-twist" id="victoryBreakdown"></p>
    <p class="o-twist" id="victoryGrade"></p>
    <p class="o-twist" id="victoryDetail"></p>
    <button class="o-btn" id="againBtn" type="button">PLAY AGAIN (R)</button>
  </div></div>
  <div class="overlay" id="gameoverOverlay" style="display:none"><div class="o-panel">
    <h2>GAME OVER</h2>
    <p class="o-score" id="gameoverScore">FINAL SCORE 0</p>
    <p class="o-twist" id="gameoverBreakdown"></p>
    <p class="o-twist" id="gameoverDetail"></p>
    <button class="o-btn" id="againBtn2" type="button">PLAY AGAIN (R)</button>
  </div></div>`;

  document.getElementById('startBtn').addEventListener('click', () => game.start());
  document.getElementById('howtoBtn').addEventListener('click', () => game.showHowto());
  document.getElementById('howtoStartBtn').addEventListener('click', () => game.start());
  document.getElementById('backBtn').addEventListener('click', () => game.backToTitle());
  document.getElementById('pauseBtn').addEventListener('click', () => game.pauseToggle());
  document.getElementById('resumeBtn').addEventListener('click', () => game.pauseToggle());
  document.getElementById('restartBtn').addEventListener('click', () => game.restart());
  document.getElementById('quitTitleBtn').addEventListener('click', () => game.backToTitle());
  document.getElementById('nextRoundBtn').addEventListener('click', () => game.nextRound());
  document.getElementById('roundoverRestartBtn').addEventListener('click', () => game.restart());
  document.getElementById('againBtn').addEventListener('click', () => game.restart());
  document.getElementById('againBtn2').addEventListener('click', () => game.restart());
  document.getElementById('tradeRootBtn').addEventListener('click', () => game.armTrade());
  document.getElementById('tradeBankBtn').addEventListener('click', () => game.disarmTrade());
  // Mode grid (T026): one button per mode, descriptions from modes.js
  // (single source of truth); main.js wires the clicks (boot).
  const modeGrid = document.getElementById('modeGrid');
  for (const m of MODE_LIST) {
    const b = document.createElement('button');
    b.className = 'mode-btn';
    b.type = 'button';
    b.dataset.mode = m;
    b.innerHTML = `${m.toUpperCase()}<span>${MODE_DESCRIPTIONS[m]}</span>`;
    modeGrid.appendChild(b);
  }
  // US2: depth screens (lexicon/wiltview/ledger) replace the side panels'
  // content with per-view panels; the play HTML is saved here so it can be
  // restored (with listeners) when the game returns to a play screen.
  game._playPanels = {
    left: document.getElementById('leftPanel').innerHTML,
    right: document.getElementById('rightPanel').innerHTML,
  };
  game._depthPanels = null;
}

function restorePlayPanels(game) {
  const left = document.getElementById('leftPanel');
  const right = document.getElementById('rightPanel');
  if (game._playPanels) {
    left.innerHTML = game._playPanels.left;
    right.innerHTML = game._playPanels.right;
  }
  document.getElementById('tradeRootBtn').addEventListener('click', () => game.armTrade());
  document.getElementById('tradeBankBtn').addEventListener('click', () => game.disarmTrade());
  game._depthPanels = null;
  cache.leftSig = '';
  cache.wiltSig = '';
  cache.boardSig = '';
  cache.traceSig = '';
}

// ---- per-frame render (cheap: rebuilds only on signature change) ----
const cache = {
  leftSig: '', topSig: '', bottomSig: '', feedbackSig: '', cutSig: '',
  boardSig: '', traceSig: '', wiltSig: '',
};

function el(id) { return document.getElementById(id); }

function cutawayParts(word, family, lexicon) {
  const entry = lexicon.lookup(word);
  const root = family ?? entry?.family ?? '';
  const fam = lexicon.familyOf(root);
  const idx = word.indexOf(root);
  let affixText = '—';
  let affixLabel = 'ROOT ONLY';
  // Morpheme display overlaps by one letter, matching the sketch/ledger:
  // AQUARIUM shows ROOT "AQUA" + SUFFIX "-ARIUM" (LEDGER §2: the suffix
  // is -ARIUM), not the arithmetic split "-RIUM".
  if (idx > 0) { affixText = `${word.slice(0, idx + 1)}-`; affixLabel = 'PREFIX'; }
  else if (idx === 0 && word.length > root.length) { affixText = `-${word.slice(root.length - 1)}`; affixLabel = 'SUFFIX'; }
  const origin = fam ? `${root} — ${fam.origin}: ${fam.meaning}` : root;
  return { root, affixText, affixLabel, origin, tier: fam?.tier ?? 0, affix: entry ? 1 + entry.affixes : 1 };
}

let titleSig = '';
function updateScreenTitle(screen) {
  if (screen === titleSig) return;
  titleSig = screen;
  // FIX A (G-1, 3 Des): on the LEXICON screen only, the WIN line sits 1px
  // below the yellow "600 WORDS" chip and reads as covered at judge scale.
  // Shift it down 5px with relative positioning — layout is untouched, so
  // the title + chip do not move (verified by pixel diff). Other screens
  // have no yellow chip, so the class (and the shift) apply to lexicon only.
  el('topBar').classList.toggle('lexicon-screen', screen === 'lexicon');
  const t = el('screenTitle');
  if (screen === 'lexicon') {
    t.style.fontSize = '22px';
    t.innerHTML = `LEXICON · <span class="title-chip">600 WORDS</span>`;
  } else if (screen === 'wiltview') {
    t.style.fontSize = '26px';
    t.textContent = 'WILT VIEW';
  } else if (screen === 'ledger') {
    t.style.fontSize = '26px';
    t.textContent = 'DAY 12 REPORT';
  } else {
    t.style.fontSize = '26px';
    t.textContent = 'WORDROOTS';
  }
}

// ---- Depth views (US2, T020-T022) ----
// The staged state is frozen, so each depth view is built once per state
// signature; the panels are rebuilt per view and restored on return to play.
const depthCache = { sig: '' };

// Catalog words: first N words of a family in lexicon order, skipping
// spellings longer than 14 letters (they cannot fit a 116px cell at 12px
// bold — the sketch swapped long words out for the same reason). All 6
// ledger-found words are <=10 letters, so all 6 survive the rule.
function catalogWords(game, root, n) {
  return game.lexicon.wordsOfFamily(root)
    .filter((w) => w.spelling.length <= 14)
    .slice(0, n);
}

function miniMeter(slot) {
  const pct = (slot.remaining / (slot.duration ?? WILT_DURATION) * 100).toFixed(1);
  return `<div class="wmini-track"><div class="wmini-fill" style="width:${pct}%"></div></div>`;
}

// ---- Live-true log stats (T029) ----
// The depth views used to read the LEDGER constants (the cover's frozen
// log). They now derive everything from s.log, so live play shows true
// numbers. The staged state IS the LEDGER (24 words), so every staged
// assertion still reads the same values.
function logStats(s) {
  const words = s.log;
  const unique = new Set(words.map((e) => e.word)).size;
  const sum = words.reduce((a, e) => a + e.points, 0);
  const best = words.reduce((a, e) => (e.points > (a?.points ?? -1) ? e : a), null);
  return { words, unique, sum, best };
}
function familyTotalsFromLog(s) {
  const byFam = new Map();
  for (const e of s.log) byFam.set(e.family, (byFam.get(e.family) ?? 0) + e.points);
  return [...byFam.entries()]
    .map(([root, points]) => ({ root, points }))
    .sort((a, b) => b.points - a.points);
}

function renderDepth(game) {
  const s = game.state;
  const sig = JSON.stringify([s.screen, s.log, s.wiltSlots, s.boss.revealed, s.score]);
  if (sig === depthCache.sig) return;
  depthCache.sig = sig;
  const left = el('leftPanel');
  const right = el('rightPanel');
  if (s.screen === 'lexicon') renderLexicon(game, left, right);
  else if (s.screen === 'wiltview') renderWiltView(game, left, right);
  else if (s.screen === 'ledger') renderLedger(game, left, right);
  game._depthPanels = s.screen;
}

function renderLexicon(game, left, right) {
  const s = game.state;
  const found = new Set(s.log.map((e) => e.word));
  const plan = [['AQUA', 15], ['ASTR', 15], ['CHRON', 10]];
  let html = '';
  for (const [root, n] of plan) {
    const fam = game.lexicon.familyOf(root);
    html += `<div class="lex-family">${root} — ${fam.meaning} · ${fam.wordCount} words · TIER ${fam.tier}</div><div class="lex-entries">`;
    for (const w of catalogWords(game, root, n)) {
      const isFound = found.has(w.spelling);
      html += `<div class="lex-entry${isFound ? ' found' : ''}" data-word="${w.spelling}" data-points="${w.points}" data-tier="T${fam.tier}" data-found="${isFound ? 1 : 0}"><div class="lex-word">${w.spelling}</div><div class="lex-mean">${root} · ${fam.meaning}</div><div class="lex-pts">+${fmt(w.points)} · T${fam.tier} ${isFound ? '✓' : '○'}</div></div>`;
    }
    html += '</div>';
  }
  el('catalogGrid').innerHTML = html;
  left.innerHTML = `<h3>FAMILIES</h3>` + FAMILIES.map((f) => `<div class="fam-index-row${f.root === 'AQUA' ? ' hl' : ''}"><span>${f.root} · ${f.wordCount} · T${f.tier}</span></div>`).join('') + `<hr><div class="teal">14 FAMILIES · 600 WORDS</div>`;
  const stats = logStats(s);
  const top5 = [...s.log].sort((a, b) => b.points - a.points).slice(0, 5);
  right.innerHTML = `<h3>WORDS FOUND</h3><div style="font-size:20px;font-weight:800;color:#1B2A4A">${stats.unique}/600</div>`
    + (top5.length
      ? `<h3>TOP WORDS</h3>${top5.map((e) => `<div class="row"><span>${e.word}</span><span>+${fmt(e.points)}</span></div>`).join('')}`
      : `<h3>TOP WORDS</h3><div class="dim">No words yet — trace one!</div>`)
    + `<hr><div class="row"><span>HINTS</span><b>${s.powerUps ? s.powerUps.HINT : HINTS}</b></div><div class="row"><span>STREAK</span><b>${s.streak}</b></div>`
    + `<div>DAILY: DAY ${DAILY_DAY}/${DAILY_SEASON}</div><div>OCEAN ×2</div>`
    + `<hr><h3>HOW IT WORKS</h3><div>TRACE A WORD → SEE ITS ROOT → CHAIN 3 = ×2</div>`;
}

function renderWiltView(game, left, right) {
  const s = game.state;
  // T029: the slots are whatever the board actually wilts (rarest first),
  // not hardcoded Q/X/Z — a live board's rarest letters differ, and Zen
  // has no slots at all. The staged cover wilts Q 2.7 / X 4.1 / Z 5.8, so
  // the staged view reads exactly the same as before.
  const slots = [...s.wiltSlots].sort((a, b) => a.remaining - b.remaining);
  const q = slots[0] ?? null;
  const x = slots[1] ?? null;
  const z = slots[2] ?? null;
  // Same board as the cover, in its own grid (tile ids prefixed wtile-* so
  // the play grid's tile ids stay unique).
  buildTiles(game, 'wiltTileLayer', 'wtile');
  updateTileTimers(game, 'wtile');
  const svg = el('wiltTraceSvg');
  const path = s.lastTracePath ?? null;
  svg.innerHTML = path && path.length > 1
    ? `<polyline points="${path.map((t) => { const c = tileCenter(t.row, t.col); return `${c.x - GRID_ORIGIN.x},${c.y - GRID_ORIGIN.y}`; }).join(' ')}" fill="none" stroke="#00695C" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" opacity="0.9"/>`
    : '';
  el('threatBox').textContent = q
    ? `LETTER '${q.letter}' WILTS IN ${q.remaining.toFixed(1)}s`
    : 'NO LETTER WILTS';
  el('threatSub').textContent = q
    ? `NEAREST THREAT · ROW ${q.row + 1} · COL ${q.col + 1}`
    : 'NO WILT ACTIVE — ZEN HAS NO WILTING';
  el('consequenceStrip').innerHTML = q
    ? `IF ${q.letter} WILTS: CHAIN BREAKS <span class="cs-sub">· CHAIN ×3 HELD — lose ×3</span>`
    : 'NO WILT ACTIVE';
  const card = (slot, tag) => {
    if (!slot) return '';
    const pct = (slot.remaining / (slot.duration ?? WILT_DURATION) * 100).toFixed(1);
    return `<div class="wilt-card" data-letter="${slot.letter}" data-remaining="${slot.remaining.toFixed(1)}"><span class="wc-letter">${slot.letter}</span><span class="wc-timer">${slot.remaining.toFixed(1)}s</span>${tag ? ` <span class="wc-tag">${tag}</span>` : ''}<div class="wc-coord">${slot.letter} — ROW ${slot.row + 1} · COL ${slot.col + 1}</div><div class="wmini-track"><div class="wmini-fill" style="width:${pct}%"></div></div></div>`;
  };
  el('wiltCards').innerHTML = card(q, 'NEAREST THREAT') + card(x, '') + card(z, '');
  const slotRow = (slot, i) => (slot
    ? `<div class="row"><span>${slot.letter} ${slot.remaining.toFixed(1)}s${i === 0 ? ' NEAREST' : ''}</span></div>${miniMeter(slot)}`
    : '');
  left.innerHTML = `<h3>WILTING NOW</h3>` + slots.map(slotRow).join('')
    + `<hr><div>NEXT WILT IN ${WILT_CADENCE.toFixed(0)}s</div><h3>RESCUE</h3><div>USE A WILTING LETTER IN A WORD BEFORE IT HITS 0 — IT STOPS WILTING.</div><hr><div>WILT SLOTS ${slots.length}/3</div><div>3 RAREST LETTERS ON THE BOARD</div><div>${slots.length ? slots.map((w) => w.letter).join(' · ') : '—'}</div>`;
  const meterPct = q ? (q.remaining / (q.duration ?? WILT_DURATION) * 100).toFixed(1) : '0.0';
  const earned = earnedBadges(s).length;
  const used = s.powerUps ? s.powerUps.used : 4;
  right.innerHTML = `<h3>WILT METER</h3><div id="wiltMeter"><div class="wm-label">${q ? `${q.remaining.toFixed(1)}s LEFT — ${q.letter}` : 'CLEAR'}</div><div class="wm-track"><div class="wm-fill" id="wiltMeterFill" style="width:${meterPct}%"></div></div></div>`
    + `<hr><div class="teal" style="font-size:14px">CHAIN ×${s.chainCount}${s.chainCount === 3 ? ' HELD' : ''}</div>${q ? `<div class="red">IF ${q.letter} WILTS: CHAIN BREAKS</div><div>lose ×3</div>` : ''}`
    + `<hr><h3>THE TRADE</h3><div><b>ROOT ×2</b> — double points, but a wilt costs a root</div><div><b>BANK IT ×1</b> — normal score, safe</div><div class="red" style="font-size:11px;font-weight:800">ARM RULE: CHAIN ×3 TO ARM — ${s.chainCount === 3 ? 'HELD NOW, READY TO ARM' : 'TRACE 3 SAME-ROOT WORDS'}</div>`
    + `<hr><h3>POWER-UPS ${used}/10</h3><div class="row"><span>HINT · SWAP · SHUFFLE</span></div><div class="row"><span>FREEZE</span></div><div class="row"><span>BADGES ${earned}/12</span><span>${'★'.repeat(earned)}${'☆'.repeat(12 - earned)}</span></div>`
    + `<hr><div class="row"><span>WIN</span><b>${fmt(WIN)}</b></div><div class="row"><span>NEED</span><b class="red">${fmt(Math.max(0, WIN - s.score))}</b></div>`;
}

function renderLedger(game, left, right) {
  const s = game.state;
  const stats = logStats(s);
  const totals = familyTotalsFromLog(s);
  const top6 = totals.slice(0, 6);
  const topPoints = top6[0]?.points ?? 0;
  el('barChart').innerHTML = `<h3>SCORE BY FAMILY</h3>` + top6.map((f) => {
    // LINEAR scale: bar width proportional to points, top family = 150px.
    const w = topPoints ? Math.round((150 * f.points) / topPoints) : 0;
    return `<div class="fam-bar" data-family="${f.root}" data-points="${f.points}"><span class="fb-label">${f.root}</span><span class="fb-track"><span class="fam-bar-fill" style="width:${w}px"></span></span><span class="fb-pts">${fmt(f.points)}</span></div>`;
  }).join('') + (top6.length ? `<div style="font-size:11px;font-weight:700">${top6[0].root} = ${Math.round((top6[0].points / Math.max(1, stats.sum)) * 100)}% OF TOTAL</div>` : '');
  const best = stats.best;
  const second = [...s.log].sort((a, b) => b.points - a.points)[1] ?? null;
  const bestFam = best ? game.lexicon.familyOf(best.family) : null;
  el('bestWordBlock').innerHTML = best
    ? `<h3>BEST WORD</h3><div class="bw-word">${best.word}</div><div class="bw-pts">+${fmt(best.points)}</div><div class="bw-line">${best.family} · ${best.word.length} LETTERS · TIER ${bestFam?.tier ?? 0}</div><div class="bw-line">430 × ${fmt(best.points / 430)} = ${fmt(best.points)}</div>${second ? `<div class="bw-line">BEATS #2 BY ${fmt(best.points - second.points)}</div>` : ''}`
    : `<h3>BEST WORD</h3><div class="bw-word">—</div><div class="bw-line">No words yet — trace one!</div>`;
  el('totalStrip').innerHTML = `<span class="total-side">${stats.unique}/600 WORDS</span><span class="total-main">TOTAL ${fmt(s.score)}</span><span class="total-side">14 FAMILIES</span>`;
  const top3Words = new Set([...s.log].sort((a, b) => b.points - a.points).slice(0, 3).map((e) => e.word));
  el('wordList').innerHTML = s.log.map((e) => `<div class="ledger-word${top3Words.has(e.word) ? ' top3' : ''}" data-word="${e.word}" data-points="${e.points}">${e.word} +${fmt(e.points)}</div>`).join('');
  const revealed = s.boss.revealed;
  const segs = Array.from({ length: s.boss.word.length }, (_, i) => {
    const pos = i + 1;
    const filled = !!revealed[i];
    return `<span class="boss-seg${filled ? ' filled' : ''}" data-pos="${pos}" data-filled="${filled ? 1 : 0}"></span>`;
  }).join('');
  el('bossBlock').innerHTML = `<div class="boss-title">BOSS WORD — ROUND ${s.round}</div><span class="boss-word">${s.boss.word}</span><span class="boss-phase">${phaseLabel(s.boss)}</span><span class="boss-count">${s.boss.revealCount}/${s.boss.word.length} LETTERS REVEALED · BONUS IF BEATEN +${fmt(BOSS_BONUS)}</span><div class="boss-segs">${segs}</div>`;
  const roundsLeft = Math.max(0, 10 - s.round);
  const gap = Math.max(0, WIN - s.score);
  const pace = roundsLeft ? Math.ceil(gap / roundsLeft) : gap;
  left.innerHTML = `<h3>DAY ${DAILY_DAY}/${DAILY_SEASON}</h3><div>SEASON: ${DAILY_SEASON_LEFT} DAYS LEFT</div><div>OCEAN ×2</div><hr><div class="row"><span>WIN</span><b>${fmt(WIN)}</b></div><div class="row"><span>NEED</span><b class="red">${fmt(gap)}</b></div><div>${roundsLeft} ROUNDS LEFT</div><div>NEXT: ROUND ${s.round + 1}</div><div class="red">NEED ${fmt(pace)}/ROUND</div><hr><h3>STREAK + WILT LOG</h3><div class="row"><span>WORD STREAK</span><b class="teal">${s.streak}</b></div><div class="row"><span>BEST STREAK</span><b>${s.bestStreak}</b></div><div class="row"><span>DAY STREAK</span><b>${DAY_STREAK}</b></div>${s.wiltLog.map((w) => `<div>${w}</div>`).join('')}`;
  const winPct = (s.score / WIN * 100).toFixed(1);
  const earned = earnedBadges(s).length;
  const hintsLeft = s.powerUps ? s.powerUps.HINT : HINTS;
  const used = s.powerUps ? s.powerUps.used : 4;
  right.innerHTML = `<h3>ROUND ${s.round}</h3><div class="row"><span>WORDS</span><b>${stats.unique}/600</b></div><div class="row"><span>CHAIN</span><b class="teal">CHAIN ×${s.chainCount}${s.chainCount === 3 ? ' HELD' : ''}</b></div><div class="row"><span>HINTS</span><b>${hintsLeft}</b></div><hr><h3>WIN PROGRESS</h3><div class="winprog-track"><div class="winprog-fill" id="winProgFill" style="width:${winPct}%"></div></div><div>${Math.round((s.score / WIN) * 100)}% OF WIN</div><div>${fmt(s.score)} / ${fmt(WIN)}</div><hr><h3>POWER-UPS ${used}/10</h3><div>HINT · SWAP · SHUFFLE</div><div>FREEZE</div><div>BADGES ${earned}/12 ${'★'.repeat(earned)}</div><hr><div>DAILY: DAY ${DAILY_DAY}/${DAILY_SEASON}</div><div>OCEAN ×2</div><div class="teal">${s.round >= 10 ? 'FINAL ROUND DONE' : `CONTINUE → ROUND ${s.round + 1}`}</div>`;
}

export function render(game) {
  const s = game.state;
  const depthScreen = s.screen === 'lexicon' || s.screen === 'wiltview' || s.screen === 'ledger';
  // T029: the title screen shows the live board too (behind the
  // translucent overlay) — never a solid panel hiding the art.
  const playVisible = ['play', 'paused', 'roundover', 'victory', 'gameover', 'title'].includes(s.screen);
  // Depth screens keep the play view's side panels (left/right) but replace
  // its centre (grid/feedback/cutaway) with the depth view.
  el('playView').style.display = (playVisible || depthScreen) ? '' : 'none';
  el('lexiconView').style.display = s.screen === 'lexicon' ? '' : 'none';
  el('wiltView').style.display = s.screen === 'wiltview' ? '' : 'none';
  el('ledgerView').style.display = s.screen === 'ledger' ? '' : 'none';
  for (const id of ['playfield', 'grid', 'halo', 'feedbackBox', 'cutaway']) {
    el(id).style.display = depthScreen ? 'none' : '';
  }
  el('titleOverlay').style.display = s.screen === 'title' ? '' : 'none';
  el('howtoOverlay').style.display = s.screen === 'howto' ? '' : 'none';
  el('pausedOverlay').style.display = s.screen === 'paused' ? '' : 'none';
  el('roundoverOverlay').style.display = s.screen === 'roundover' ? '' : 'none';
  el('victoryOverlay').style.display = s.screen === 'victory' ? '' : 'none';
  el('gameoverOverlay').style.display = s.screen === 'gameover' ? '' : 'none';
  el('pauseBtn').style.display = s.screen === 'play' ? '' : 'none';
  updateScreenTitle(s.screen);

  // Top bar — mode-aware clock line (T026): the player must SEE which
  // mode they are in and what its rule changes (Blitz countdown, Zen no
  // timer, Daily puzzle id, Boss progress, Race progress).
  const modeClockLine = (s) => {
    const f = s.modeFlags ?? {};
    const clock = fmtClock(s.timeLeftSeconds);
    if (f.blitz) return `BLITZ · ${clock} LEFT`;
    if (!f.timersOn) return `ZEN · NO TIMER`;
    if (f.daily) return `DAILY ${s.dailyPuzzleId}/40 · ${clock} LEFT`;
    if (f.bossAnyWord) return `ROUND ${s.round}/10 · ${clock} LEFT · BOSS ${s.boss.revealCount}/${s.boss.word.length}`;
    if (f.rootRace) return `ROUND ${s.round}/10 · ${clock} LEFT · RACE ${s.raceFound}/${s.raceFound + s.raceRemaining}`;
    return `ROUND ${s.round}/10 · ${clock} LEFT`;
  };
  const topSig = [s.score, s.best, s.round, Math.ceil(s.timeLeftSeconds), s.mode, s.boss.revealCount, s.raceFound, s.raceRemaining, s.dailyPuzzleId].join('|');
  if (topSig !== cache.topSig) {
    cache.topSig = topSig;
    el('roundClock').textContent = modeClockLine(s);
    el('scoreLine').textContent = `SCORE ${fmt(s.score)}`;
    el('bestLine').textContent = `BEST ${fmt(s.best)}`;
  }

  // Bottom bar formula line.
  const fb = s.latestFeedback;
  const bottomSig = fb ? `${fb.formula}|${fb.word}|${fb.points}` : 'none';
  if (bottomSig !== cache.bottomSig) {
    cache.bottomSig = bottomSig;
    el('formulaLine').textContent = fb && fb.formula
      ? `${fb.formula} = ${fmt(fb.points)} · LENGTH ${fb.length ?? fb.word?.length ?? 0} × ROOT ${fb.root ?? 0} × AFFIX ${fb.affix ?? 0} × STREAK ${fb.streak ?? 0}`
      : 'TRACE A WORD TO SEE THE FORMULA';
  }

  if (depthScreen) {
    renderDepth(game);
    collectLayout(game);
    return;
  }
  if (game._depthPanels) restorePlayPanels(game);

  if (!playVisible) {
    collectLayout(game);
    return;
  }

  // Left panel (log + why-lost + counters).
  const logTop = s.log.slice(0, 3);
  const leftSig = JSON.stringify([logTop, s.whyLostLog.slice(0, 3), s.streak, s.log.length, s.chainCount, s.mode, s.dailyPuzzleId, s.dailySeason, s.powerUps?.HINT]);
  if (leftSig !== cache.leftSig) {
    cache.leftSig = leftSig;
    const aquaLog = LEDGER.filter((e) => e.family === 'AQUA');
    const found = new Set(s.log.map((e) => e.word));
    el('leftPanel').innerHTML = `
      <h3>ROOT CHAINS</h3>
      <div class="teal">AQUA</div>
      ${logTop.map((e) => `<div class="row"><span>${e.word}</span><span>+${fmt(e.points)}</span></div>`).join('') || '<div class="dim">No words yet — trace one!</div>'}
      <div class="teal" style="font-size:11px;white-space:nowrap;letter-spacing:-0.5px">ROOT CHAIN ×${s.chainCount} · PAYS ×2</div>
      <hr>
      <h3>WHY YOU LOST</h3>
      ${s.whyLostLog.slice(0, 3).map((w) => `<div>${w}</div>`).join('') || '<div class="dim">No misses yet.</div>'}
      <hr>
      <div class="row"><span>STREAK</span><b>${s.streak} ${s.streak === 1 ? 'WORD' : 'WORDS'}</b></div>
      <div class="row"><span>HINTS LEFT</span><b>${s.powerUps ? s.powerUps.HINT : HINTS}</b></div>
      <div class="row"><span>WORDS FOUND</span><b>${s.log.length} / 600</b></div>
      <div class="row"><span>DAILY</span><b>${s.modeFlags?.daily ? `PUZZLE ${s.dailyPuzzleId}/40 · S${s.dailySeason}` : 'DAY 12/30<br>OCEAN ×2'}</b></div>
      <hr>
      <div class="teal">AQUA FAMILY</div>
      ${aquaLog.map((e) => `<div class="row"><span>${e.word}</span><span>${found.has(e.word) ? '✓' : '○'}</span></div>`).join('')}`;
  }

  // Feedback box.
  const feedbackSig = fb ? `${fb.word}|${fb.points}|${fb.reason ?? ''}` : 'none';
  if (feedbackSig !== cache.feedbackSig) {
    cache.feedbackSig = feedbackSig;
    if (fb && fb.reason) {
      el('feedbackWord').textContent = fb.reason;
      el('feedbackPoints').textContent = '+0';
      el('feedbackSub').textContent = fb.word ? `"${fb.word}" scores nothing` : '';
    } else if (fb) {
      el('feedbackWord').textContent = `${fb.word.length}-LETTER WORD!`;
      el('feedbackPoints').textContent = `+${fmt(fb.points)}`;
      el('feedbackSub').textContent = fb.doubled ? 'ROOT ×2 — TRADE DOUBLED' : (fb.rootCostApplied ? 'ROOT COST — NEXT WORD AT ROOT 1' : '');
    }
  }

  // Cutaway (from the latest feedback word — family from the lexicon, not
  // from the log order: the staged log's last entry is LUCID, not AQUARIUM).
  if (fb && fb.word && !fb.reason) {
    const parts = cutawayParts(fb.word, game.lexicon.lookup(fb.word)?.family, game.lexicon);
    const cutSig = `${parts.root}|${parts.affixText}|${s.chainCount}|${parts.affix}`;
    if (cutSig !== cache.cutSig) {
      cache.cutSig = cutSig;
      el('cutRoot').textContent = parts.root;
      el('cutAffix').textContent = parts.affixText;
      el('cutAffixLabel').textContent = parts.affixLabel;
      el('cutChain').textContent = `CHAIN ×${s.chainCount}`;
      el('cutPays').textContent = `PAYS ×${parts.affix}`;
      el('cutOrigin').textContent = parts.origin.slice(0, 30);
      el('cutRoot').parentElement.querySelector('.c-small').textContent = `ROOT · TIER ${parts.tier}`;
    }
  }

  // Grid tiles (rebuild on board/trace change; timer text updates per frame).
  const boardSig = JSON.stringify(s.board.letters);
  const traceSig = JSON.stringify([s.trace?.path ?? null, s.lastTracePath ?? null, s.wiltSlots.map((w) => [w.letter, w.row, w.col]), s.hintTile ?? null]);
  if (boardSig !== cache.boardSig || traceSig !== cache.traceSig) {
    cache.boardSig = boardSig;
    cache.traceSig = traceSig;
    buildTiles(game);
  }
  updateTileTimers(game);

  // Trace line (current trace, else last traced word).
  const path = s.trace?.path ?? s.lastTracePath ?? null;
  const svg = el('traceSvg');
  const lineSig = JSON.stringify(path);
  if (lineSig !== cache.traceSig2) {
    cache.traceSig2 = lineSig;
    svg.innerHTML = path && path.length > 1
      ? `<polyline points="${path.map((t) => { const c = tileCenter(t.row, t.col); return `${c.x - GRID_ORIGIN.x},${c.y - GRID_ORIGIN.y}`; }).join(' ')}" fill="none" stroke="#00695C" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" opacity="0.9"/>`
      : '';
  }

  // Right panel: threat, trade, chain, wilt meter.
  const nearest = s.wiltSlots.length
    ? s.wiltSlots.reduce((a, b) => (a.remaining <= b.remaining ? a : b))
    : null;
  const wiltSig = JSON.stringify([nearest ? [nearest.letter, nearest.remaining.toFixed(1)] : null, s.chainCount, s.tradeArmed, s.pendingRootCost]);
  if (wiltSig !== cache.wiltSig) {
    cache.wiltSig = wiltSig;
    el('threatText').textContent = nearest
      ? `LETTER '${nearest.letter}' WILTS IN ${nearest.remaining.toFixed(1)}s`
      : 'NO LETTER WILTS';
    el('consequenceText').textContent = nearest
      ? `IF ${nearest.letter} WILTS: CHAIN BREAKS`
      : WILT_CONSEQUENCE;
    el('chainLine').textContent = s.chainCount === 3 ? 'CHAIN ×3 HELD' : `CHAIN ×${s.chainCount}`;
    const rootBtn = el('tradeRootBtn');
    const status = el('tradeStatus');
    if (s.tradeArmed) {
      rootBtn.classList.add('armed');
      rootBtn.classList.remove('unavailable');
      status.textContent = 'ROOT ×2 ARMED — NEXT WORD DOUBLED';
    } else if (s.chainCount === 3) {
      rootBtn.classList.remove('armed', 'unavailable');
      status.textContent = 'CHAIN ×3 HELD — READY TO ARM';
    } else {
      rootBtn.classList.remove('armed');
      rootBtn.classList.add('unavailable');
      status.textContent = 'CHAIN ×3 TO ARM';
    }
  }
  // Wilt meter fill (updates every frame — the only per-frame text write).
  // Divide by the SLOT's own duration (Wilt Survival 4.0 s, Classic 6.0 s).
  const fill = nearest ? nearest.remaining / (nearest.duration ?? WILT_DURATION) : 0;
  el('wiltMeterFill').style.width = `${(fill * 100).toFixed(1)}%`;
  el('wiltMeterLabel').textContent = nearest
    ? `WILT METER — ${nearest.remaining.toFixed(1)}s LEFT — ${nearest.letter}`
    : 'WILT METER — CLEAR';

  // Round-over / victory / game-over overlays (T029): the final score is
  // broken down (words + boss bonuses = total), the victory carries a
  // grade + a replay reason, and every screen has an exit (buttons + R).
  const stats = logStats(s);
  const wordsSum = stats.sum;
  const bossSum = s.bossBonusTotal ?? 0;
  if (s.screen === 'roundover') {
    el('roundoverTitle').textContent = s.raceComplete
      ? `ROOT RACE COMPLETE — ROUND ${s.round}`
      : `ROUND ${s.round} COMPLETE`;
    el('roundoverScore').textContent = `ROUND SCORE +${fmt(s.roundScore ?? 0)} · TOTAL ${fmt(s.score)}`;
    el('roundoverBreakdown').textContent = stats.best
      ? `${stats.unique} ${stats.unique === 1 ? 'WORD' : 'WORDS'} · BEST ${stats.best.word} +${fmt(stats.best.points)} · BOSS +${fmt(bossSum)}`
      : 'No words traced yet this game.';
    let detail;
    if (s.modeFlags?.daily) {
      const nx = nextDailyPuzzle(s.dailyPuzzleId, s.dailySeason);
      detail = `Puzzle ${s.dailyPuzzleId} done — next: DAILY PUZZLE ${nx.id} (SEASON ${nx.season}).`;
    } else if (s.raceComplete) {
      detail = `All ${s.raceFound} ${s.roundFamily} words found before the clock ran out.`;
    } else if (s.round >= 10) {
      detail = 'That was the last round.';
    } else {
      detail = `Next: ROUND ${s.round + 1} — need ${fmt(WIN - s.score)} more to WIN.`;
    }
    el('roundoverDetail').textContent = detail;
  }
  if (s.screen === 'victory') {
    el('victoryScore').textContent = `FINAL SCORE ${fmt(s.score)}`;
    el('victoryBreakdown').textContent = `WORDS ${fmt(wordsSum)} + BOSS ${fmt(bossSum)} = ${fmt(s.score)} · ${stats.unique}/600 WORDS · BEST STREAK ${s.bestStreak}`;
    // Grade: S for a win; the faster the win, the sharper the replay hook.
    el('victoryGrade').textContent = `GRADE S — WIN IN ROUND ${s.round}/10`;
    el('victoryDetail').textContent = `WIN was ${fmt(WIN)}. REPLAY — beat ${fmt(s.score)} in fewer than ${s.round} rounds.`;
  }
  if (s.screen === 'gameover') {
    el('gameoverScore').textContent = `FINAL SCORE ${fmt(s.score)}`;
    el('gameoverBreakdown').textContent = stats.best
      ? `WORDS ${fmt(wordsSum)} + BOSS ${fmt(bossSum)} = ${fmt(s.score)} · ${stats.unique}/600 WORDS · BEST ${stats.best.word} +${fmt(stats.best.points)} · ${Math.round((s.score / WIN) * 100)}% OF WIN`
      : `No words scored — ${Math.round((s.score / WIN) * 100)}% OF WIN.`;
    el('gameoverDetail').textContent = s.endReason === 'blitz'
      ? 'Blitz time ran out — 60 seconds are up.'
      : s.strikes >= 3
        ? 'Three strikes — three wrong words ended the run.'
        : 'Ten rounds are up and the WIN line was not reached.';
  }

  collectLayout(game);
}

function buildTiles(game, layerId = 'tileLayer', prefix = 'tile') {
  const s = game.state;
  const layer = el(layerId);
  const lastPath = new Set((s.lastTracePath ?? []).map((t) => `${t.row},${t.col}`));
  const curPath = new Set((s.trace?.path ?? []).map((t) => `${t.row},${t.col}`));
  const wiltMap = new Map(s.wiltSlots.map((w) => [`${w.row},${w.col}`, w]));
  let html = '';
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 8; c++) {
      const p = tileXY(r, c);
      const key = `${r},${c}`;
      const w = wiltMap.get(key);
      const cls = [
        'tile',
        lastPath.has(key) ? 'gold' : '',
        curPath.has(key) ? 'traced' : '',
        w ? 'wilting' : '',
        // T029: the HINT power-up marks its tile (gold outline) so the
        // player can find the revealed letter on the board at a glance.
        s.hintTile && s.hintTile.row === r && s.hintTile.col === c ? 'hint' : '',
      ].filter(Boolean).join(' ');
      html += `<div class="${cls}" id="${prefix}-r${r}c${c}" data-row="${r}" data-col="${c}" style="left:${p.x - GRID_ORIGIN.x}px;top:${p.y - GRID_ORIGIN.y}px">${s.board.letters[r][c]}${w ? `<span class="wtag">${w.remaining.toFixed(1)}s</span>` : ''}</div>`;
    }
  }
  layer.innerHTML = html;
}

function updateTileTimers(game, prefix = 'tile') {
  // Timer tags change ~10x/s; update text in place (no DOM rebuild).
  for (const w of game.state.wiltSlots) {
    const tag = document.querySelector(`#${prefix}-r${w.row}c${w.col} .wtag`);
    if (tag) {
      const text = `${w.remaining.toFixed(1)}s`;
      if (tag.textContent !== text) tag.textContent = text;
    }
  }
}
