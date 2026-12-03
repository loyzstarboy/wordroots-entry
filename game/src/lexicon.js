// lexicon.js — WORDROOTS lexicon (T012, FR-003/FR-017, data-model §1).
// Loads game/data/lexicon.json once at boot and answers word lookups.
// Pure core (createLexicon) has no I/O, so it is testable from Node;
// loadLexicon() is the browser fetch path (relative to this module).
// The 600 words + 14 families are DATA (T005); this module never edits a
// point value — the 24 log words carry their ledger-fixed points (LEDGER §6,
// Option A) and lookup() returns them exactly as stored.
import { FAMILIES } from './state.js';

export function createLexicon(data) {
  if (!data || !Array.isArray(data.words) || !Array.isArray(data.families)) {
    throw new Error('lexicon: data must have {families[], words[]}');
  }
  if (data.words.length !== 600) {
    throw new Error(`lexicon: words.length=${data.words.length}, want 600`);
  }
  // Family counts in the data must sum to 600 and match the canon (state.js).
  const dataCountSum = data.families.reduce((s, f) => s + (f.wordCount ?? 0), 0);
  if (dataCountSum !== 600) {
    throw new Error(`lexicon: family wordCount sum=${dataCountSum}, want 600`);
  }
  for (const fam of FAMILIES) {
    const got = data.families.find((f) => f.root === fam.root);
    if (!got) throw new Error(`lexicon: family ${fam.root} missing from data`);
    if (got.wordCount !== fam.wordCount) {
      throw new Error(`lexicon: family ${fam.root} wordCount=${got.wordCount}, want ${fam.wordCount}`);
    }
    if (got.tierValue !== fam.tierValue) {
      throw new Error(`lexicon: family ${fam.root} tierValue=${got.tierValue}, want ${fam.tierValue}`);
    }
  }
  const bySpelling = new Map();
  const byFamily = new Map();
  for (const w of data.words) {
    const key = String(w.spelling ?? '').toUpperCase();
    if (!key || bySpelling.has(key)) {
      throw new Error(`lexicon: bad or duplicate spelling ${JSON.stringify(w.spelling)}`);
    }
    bySpelling.set(key, w);
    if (!byFamily.has(w.family)) byFamily.set(w.family, []);
    byFamily.get(w.family).push(w);
  }
  // Every family in the data must actually hold its stated word count.
  for (const fam of data.families) {
    const got = (byFamily.get(fam.root) ?? []).length;
    if (got !== fam.wordCount) {
      throw new Error(`lexicon: family ${fam.root} holds ${got} words, want ${fam.wordCount}`);
    }
  }

  return {
    data,
    words: data.words,
    families: data.families,
    /** Case-insensitive lookup; returns the word entry or null. */
    lookup(spelling) {
      if (typeof spelling !== 'string') return null;
      return bySpelling.get(spelling.trim().toUpperCase()) ?? null;
    },
    /** Family record for a root (e.g. 'AQUA'), or null. */
    familyOf(root) {
      return data.families.find((f) => f.root === root) ?? null;
    },
    /** All words of one family (file order). */
    wordsOfFamily(root) {
      return byFamily.get(root) ?? [];
    },
    /** Tier value (ROOT factor) for a family root: 6 / 4 / 2. */
    tierValueOf(root) {
      return this.familyOf(root)?.tierValue ?? null;
    },
  };
}

/** Browser loader: fetch data/lexicon.json relative to this module. */
export async function loadLexicon() {
  const url = new URL('../data/lexicon.json', import.meta.url);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`lexicon: fetch ${url} -> HTTP ${res.status}`);
  const data = await res.json();
  return createLexicon(data);
}
