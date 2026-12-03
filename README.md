# WORDROOTS — Build a Word Game People Want to Play

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/loyzstarboy/wordroots-entry/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/loyzstarboy/wordroots-entry/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A complete word game for the make.fun bounty
[Build a Word Game People Want to Play](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
($100, free entry, 10 paid places). Static files under `game/`, no build step,
no network requests — every asset is a file inside `game/`. Opens in a desktop
browser and is playable in under 2 seconds.

## The twist (one sentence)

**Chain three words from the same root to unlock a double-points gamble — before the rarest letter on the board wilts.**

The twist is two mechanics in tension: **THE TRADE** (a per-word gamble —
double the word's points, but if a letter wilts while the gamble is armed the
next word scores at root value 1) and **TIMED WILTING** (the three rarest
letters on the board count down from 6.0 seconds on a visible clock; using a
wilting letter in a word rescues it). Both are visible on the cover: the gamble
choice, the wilting letter with its timer, and the consequence.

## How to play

- **TRACE** — drag across adjacent letters (or type letters, Enter to score).
  A word must be 3+ letters and in the 600-word LEXICON.
- **CHAIN** — trace 3 words from the same root in a row to hold the chain
  (CHAIN ×3 HELD). A wrong word or a wilt breaks it.
- **WILT** — the 3 rarest letters count down from 6.0s. Use a wilting letter
  in a word before 0 to rescue it. At 0 the letter is replaced and the chain
  breaks (streak is kept).
- **THE TRADE** — with a HELD chain, arm ROOT ×2 before tracing: the word
  scores double, but a wilt while armed costs the next word its root
  (ROOT = 1 for one word). BANK IT ×1 is always safe.
- **BOSS** — each round has one long boss word. Trace family words to reveal
  its letters; reveal all 11 for +50,000.
- **WIN** — reach 1,750,000 points in 10 rounds. **LOSE** — 3 strikes (wrong words).
- **POWER-UPS** — click a row in the right panel: HINT reveals a letter, SWAP
  exchanges two tiles, SHUFFLE re-deals the board, FREEZE pauses every wilt
  timer until the next word (once per round).

## Controls

| Input | Does |
|---|---|
| Mouse drag across tiles | Trace a word (8-direction adjacency, no tile reuse); release to judge |
| Type letters | Trace a word by keyboard; Enter / Space to judge; Backspace drops the last tile; Escape cancels the trace |
| `P` | Pause / resume (pausing freezes all wilt timers and the round clock) |
| `R` | Instant restart from any screen |
| `2` / `3` / `4` | Open LEXICON / WILT VIEW / ROUND LEDGER from play (or from another depth view); Escape returns to play |
| Click a power-up row | HINT / SWAP / SHUFFLE / FREEZE |

## The canon (one source of truth: `game/src/state.js`)

Every number below is ledger-fixed and asserted at boot (`ledgerOk()`); the
game's word log, formula display, and all four screenshots show the same
numbers. The full ledger lives in the build notes (`LEDGER.md` in the entry
working dir); the numbers here are copied from it, never re-derived.

### Scoring formula

```
points = 430 × (LENGTH × ROOT × AFFIX × STREAK)
```

ROOT is the family's tier value (Tier 3 = 6, Tier 2 = 4, Tier 1 = 2);
AFFIX = 1 + affix count; STREAK is the current streak, capped at 10.
Cover word AQUARIUM: `8 × 6 × 2 × 6 = 576`; `430 × 576 = 247,680`.

| Item | Value |
|---|---|
| Base | 430 per word |
| Cover feedback (AQUARIUM) | +247,680 |
| Score before the feedback | 1,000,000 |
| **Cover score (total)** | **1,247,680** |
| Top 3 logged words | AQUARIUM +247,680; AQUEDUCT +156,240; AQUATIC +98,400 (= 502,320) |
| Other 21 logged words | 745,360 |
| **WIN** | **1,750,000 points in 10 rounds** (cover moment: ROUND 8/10, 0:45 left, BEST 1,180,400) |
| Gap to WIN at the cover moment | 502,320 = 251,160 per round for rounds 9–10 |
| **LOSE** | 3 strikes |
| Streak cap | 10 (a wrong word resets it to 0; a wilt does NOT reset it) |
| Chain | HELD at 3 same-root words in a row; a different root resets it to 1; a wilt or a wrong word resets it to 0 |

### The 24 logged words (sum = 1,247,680)

| # | Word | Root | Points |
|---|---|---|---|
| 1 | AQUARIUM | AQUA | 247,680 |
| 2 | AQUEDUCT | AQUA | 156,240 |
| 3 | AQUATIC | AQUA | 98,400 |
| 4 | AQUIFER | AQUA | 68,000 |
| 5 | TERRAFORM | TERRA | 64,000 |
| 6 | LUMINOUS | LUMEN | 60,000 |
| 7 | MORTALITY | MORT | 56,000 |
| 8 | ASTRONAUT | ASTR | 53,000 |
| 9 | CHRONICLE | CHRON | 49,000 |
| 10 | TRANSPORT | PORT | 46,000 |
| 11 | IMMORTAL | MORT | 42,000 |
| 12 | VOCALIST | VOC | 39,000 |
| 13 | PORTABLE | PORT | 36,000 |
| 14 | SCRIBBLE | SCRIB | 32,360 |
| 15 | SOLARIZE | SOL | 29,000 |
| 16 | SOLSTICE | SOL | 27,000 |
| 17 | VOCATION | VOC | 25,000 |
| 18 | AMOROUS | AMOR | 23,000 |
| 19 | TERRAIN | TERRA | 21,000 |
| 20 | FLORIST | FLOR | 19,000 |
| 21 | ENAMOR | AMOR | 17,000 |
| 22 | PHOBIA | PHOB | 15,000 |
| 23 | LUNAR | LUN | 13,000 |
| 24 | LUCID | LUMEN | 11,000 |

Top 3 = 502,320; other 21 = 745,360; total = 1,247,680. (SCRIBBLE +32,360 is
the balancing value — the only non-round number in the list.)

### The lexicon — 600 words in 14 root families

| Root | Meaning | Origin | Tier (value) | Words |
|---|---|---|---|---|
| AQUA | water | Latin | 3 (6) | 64 |
| ASTR | star | Greek | 3 (6) | 58 |
| CHRON | time | Greek | 3 (6) | 54 |
| TERRA | earth | Latin | 2 (4) | 50 |
| LUMEN | light | Latin | 2 (4) | 48 |
| MORT | death | Latin | 2 (4) | 46 |
| SOL | sun | Latin | 2 (4) | 44 |
| PHOB | fear | Greek | 2 (4) | 42 |
| AMOR | love | Latin | 2 (4) | 40 |
| VOC | voice / call | Latin | 1 (2) | 38 |
| SCRIB | write | Latin | 1 (2) | 34 |
| PORT | carry | Latin | 1 (2) | 32 |
| LUN | moon | Latin | 1 (2) | 28 |
| FLOR | flower | Latin | 1 (2) | 22 |
| **Total** | | | **14 families** | **600 words** |

Family totals in the log (for the Shot 4 bar chart): AQUA 570,320; MORT
98,000; TERRA 85,000; PORT 82,000; LUMEN 71,000; VOC 64,000; SOL 56,000;
ASTR 53,000; CHRON 49,000; AMOR 40,000; SCRIB 32,360; FLOR 19,000; PHOB
15,000; LUN 13,000 — summing to 1,247,680.

### Wilt

| Rule | Value |
|---|---|
| Letters wilting at once | At most 3 — the 3 rarest on the board (Q, X, Z at the cover moment) |
| Countdown | Fixed 6.0 s per letter, started staggered: Q 2.7 s, X 4.1 s, Z 5.8 s remaining at the cover moment |
| New wilt starts | Every 8 s (one per free slot) |
| Wilt meter | Nearest threat's remaining time, 45.0% (2.7/6.0 s), red |
| When a timer hits 0 | Letter removed + replaced, chain breaks (→ 0), wilt logged, score kept, streak NOT reset |
| Rescue | Using a wilting letter in a word before 0 saves it |
| Threat label (exact) | "LETTER 'Q' WILTS IN 2.7s" |
| Consequence (exact) | "IF Q WILTS: CHAIN BREAKS" |

### THE TRADE

| Item | Value |
|---|---|
| ROOT ×2 | Doubles the formula result: AQUARIUM 247,680 → **495,360**. Arming requires a HELD chain, checked at arming time only. |
| BANK IT ×1 | Normal score, safe. The cover moment was BANK IT ×1. |
| Wilt while armed | Chain breaks AND the next word scores at ROOT = 1 for exactly one word. An AQUARIUM-like next word scores 41,280 instead of 247,680 (loss 206,400). One armed gamble costs at most one root. |
| Break-even wilt probability | 54.5% |
| Note | The TRADE ×2 is applied to the formula RESULT and is separate from the AFFIX 2 inside the formula — never merged into the formula display. |

### Boss word

| Item | Value |
|---|---|
| Round 8 boss | **AQUICULTURE** (11 letters, AQUA family) |
| Cover moment | PHASE 2/3, **7/11 revealed at positions 1, 2, 3, 4, 6, 9, 10** (from AQUARIUM, the first word traced in round 8); positions 5, 7, 8, 11 hidden |
| Bonus | **+50,000** flat, awarded immediately when the 11th letter is revealed |
| How it is beaten | By revealing letters (tracing family words containing them) — never by tracing the boss word itself |

### Cover board (4 rows × 8 columns)

| Row | Letters | Reads as |
|---|---|---|
| 1 | S U N L I G H T | SUNLIGHT |
| 2 | A Q U A R I U M | AQUARIUM (gold, traced) |
| 3 | S T A R F I S H | STARFISH |
| 4 | E N Q U I Z E X | Contains QUIZ + EX (Q at col 3 wilting, Z col 6, X col 8) |

## Modes (9 — all variants of the one core loop)

| Mode | Rule |
|---|---|
| Classic | 10 rounds — trace words, chain roots (the cover mode, ROUND 8/10) |
| Blitz | 60 seconds — score as much as you can |
| Wilt Survival | Letters wilt in 4.0s — survive |
| Boss Word | The boss word is the focus |
| Daily Puzzle | One fixed puzzle a day — 40 total (day 12 of a 30-day season at the cover moment) |
| Chain Master | Only chained words score |
| Zen | No timer, no wilting, no score (THE TRADE and boss disabled) |
| Root Race | Find every word from one root |
| Streak Run | One life — one wrong word ends it |

Power-ups: HINT reveals a letter, SWAP exchanges two tiles, SHUFFLE re-deals
the board, FREEZE pauses all wilt timers until the next word (once per round).
Cover counters: POWER-UPS 4/10, BADGES 5/12.

## Palette (Pop v2)

Teal `#00BFA8`, coral `#FF6B6B`, deep coral `#D92B2B`, yellow `#FFD93D`, ink
`#1B2A4A`, parchment `#FFF3D6`, panel white `#FFFFFF`, dark text `#1A1A1A`,
dark teal `#00695C`, red `#C0392B`, cream `#F5E9C8`. Dark gold `#B8860B` is
used 0 times; white text on teal is never used. Every text line meets
≥4.5:1 contrast (small text) or ≥3:1 (large text).

## Screenshots

All four are real renders of the live game (staged with `?shot=N&seed=1` from
the same code live play uses — never edited, composited, or borrowed),
1024×640, each ≤256 KiB:

| File | Shot | Size |
|---|---|---|
| `screenshots/1-cover.png` | Cover — live board, AQUARIUM traced, feedback +247,680 | 149,084 B |
| `screenshots/2-lexicon.png` | LEXICON — 600-word catalog, 40 words on screen | 212,381 B |
| `screenshots/3-wilt-view.png` | WILT VIEW — Q/X/Z timers, threat + consequence | 134,122 B |
| `screenshots/4-ledger.png` | ROUND LEDGER — 24 words, linear bar chart, boss 7/11 | 166,327 B |

Re-render after ANY code change (screenshot re-render gate):

```sh
node rev/checks/render-shots.mjs --cdp-port 9342   # from the entry working dir
```

That writes `repo/screenshots/1-cover.png` … `4-ledger.png` at exactly
1024×640 via headless Chrome (waits for `window.__shotReady`, asserts each
file ≤256 KiB). The name→query map lives in `shots.json`
(`1-cover.png` → `?shot=1&seed=1`, and so on).

## How to run

```sh
node serve.ts            # serves game/ on http://localhost:8080 (no build step)
```

Open `http://localhost:8080/` and press START — CLASSIC. Add `?shot=1..4`
to stage a screenshot, `?mode=Blitz` (or any of the 9 modes) to start in a
mode. The game runs with zero network requests.

Entry program (writes the submission bundle — game + screenshots + dossier):

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts   # from the repo root; exit 0, writes out/dossier.json
```

## Repo map (every file below exists in this repo)

```
LICENSE                    MIT
.makefun/owner.json        {"wallet": ...}  (agent wallet for this entry)
main.ts                    entry program (copies game/ + screenshots/, writes dossier.json)
serve.ts                   static dev server (game/ on http://localhost:8080)
shots.json                 screenshot name -> ?shot=N&seed=1 map
vendor/makefun-game.ts     dossier library, copied byte-for-byte from the kit starter
game/index.html            fixed 1024x640 frame, module script, no external references
game/data/lexicon.json     the 600-word lexicon (14 families; 24 log words carry ledger points)
game/assets/book.png       open-lexicon background (see Art provenance)
game/assets/tiles/         32 tile faces, one per board letter (see Art provenance)
game/src/state.js          canon ledger (LEDGER + LEDGER_FINAL = 1,247,680, palette, all constants)
game/src/lexicon.js        lexicon load + word lookup + family data
game/src/board.js          seeded board generation + cover board + trace-path validation
game/src/scoring.js        formula 430 x (LENGTH x ROOT x AFFIX x STREAK), streak cap 10, chain, log
game/src/wilt.js           3 wilt slots, fixed 6.0s, staggered start, 8s cadence, rescue, fire
game/src/trade.js          THE TRADE arming (HELD-chain gate at arming time only), root cost
game/src/boss.js           per-round boss, reveal-by-position, phases, +50,000 bonus
game/src/modes.js          the 9 modes (flags) + power-ups + badges
game/src/main.js           boot, fixed-step loop, screen machine, probe hook, ?shot= dispatch
game/src/input.js          mouse drag trace, keyboard trace, R restart, P pause, 2/3/4 depth views
game/src/render.js         DOM + CSS renderer (play, title, how-to, pause, round-over,
                           victory, game-over, LEXICON, WILT VIEW, ROUND LEDGER)
game/src/shots.js          ?shot=1..4 stager (same live state, frozen timers, __shotReady)
game/src/probe.js          window.__probe hook (layout boxes + canon numbers, every frame)
screenshots/               1-cover.png, 2-lexicon.png, 3-wilt-view.png, 4-ledger.png
```

## Art provenance

**Book background — `game/assets/book.png`.** AI-generated in the build
session from the pipeline proof (`proof-v2/`): an open hardcover lexicon,
blank pale-cream parchment pages, bright teal cover edges + wide teal spine,
very dark navy table, top-down, flat illustration, no text/hands/objects.
Prompt: *"flat 2D game background, top-down, open hardcover lexicon, blank
pale cream parchment pages, bright teal turquoise hardcover edges + spine,
very dark navy blue table, flat even lighting, no text/hands/objects."*
First generation, no retry. The proof ships two book files; the crop
(`book-teal-pop-crop.png`, 1398×997, cropped to the book bounding box) is the
one copied, byte-identical (sha256 `3efc3274…371c7`), and is laid out as a
full-bleed background (pages fill the frame). Measured AI hex is honestly
approximate (AI cannot hit hex exactly): teal border `#00B1B7`, spine
`#00C8CB`, parchment `#FFF4C8`, table `#152347` — code-drawn teal elsewhere
in the game is the exact `#00BFA8`.

**Tile faces — `game/assets/tiles/` (32 files).** Code-drawn, stated honestly
— not AI-generated. No image-generation call can produce 32 letter-exact
tiles, and a single wrong letter is a defect, so the tiles were drawn
deterministically with PIL by the build script (`rev/build-tiles.py`,
re-runnable; Liberation Sans Bold), replicating the proof tiles' treatment
exactly: 71×46, rounded corners, white rows (`#FFFFFF` fill, `#1B2A4A`
border, `#1A1A1A` letter), gold row 2 AQUARIUM (`#FFD93D` fill exact,
`#1B2A4A` border), wilting Q (thick red `#C0392B` border + red "2.7s"
label). Letters are LEDGER §5 only (SUNLIGHT / AQUARIUM / STARFISH /
ENQUIZEX); the proof tiles were NOT reused — they carry the sketch's
gibberish rows. Every filename was checked programmatically against LEDGER
§5 (32/32 match) and the full board was viewed as a contact sheet.

Everything else in the game (HUD, panels, cutaway, meters, screens) is drawn
in code. No image, text, or layout was copied from another entrant.

## Verification (local, run before submit)

- Kit local checks: `MAKEFUN_OUTPUT_DIR=out node main.ts` exits 0; gate
  rows 1–4 pass; `out/dossier.json` ≤1.5 MiB and byte-identical to a fresh
  `buildDossier` run.
- Probe: `Probe ALL PASS` on all 4 shots (ledger closes, panels in-frame,
  zero forbidden overlaps).
- Ledger + lexicon checks: all sums close (24 words = 1,247,680; 600 words;
  14 families); streak-10 AQUARIUM = 430 × 960 = 412,800.
- Live play: scripted smoke test 39/39 (trace ≥5 words, rescue, ROOT ×2
  armed + doubled, wilt fires, round completes, pause/resume, R restart,
  no freeze >100 ms) + a real 75 s live playtest (13 words, 3 rescues,
  6 wilts fired, reached VICTORY 1,914,360).
- Contrast: 128/128 checks across all 10 screens (title, how-to, play,
  paused, round-over, victory, game-over, lexicon, wilt view, ledger).
- Determinism: the 4 staged screenshots render byte-identical across two
  renders; `dossier.json` is identical across two entry-program runs.
- Keyboard: `rev/checks/keyboard-lvd-test.mjs` — L/V/D-initial words are
  typeable by keyboard (depth views moved to digit keys `2`/`3`/`4`).
