// The questions for Word Building (decision 255): learned words split by their class prefix or
// infinitive prefix, stem and ending; a few words of one piece; and Verb Builder forms, whose
// stored pieces are joined, or split where they join as they are.

import type { JoinQuestion, SplitQuestion, BuildPiece } from '../engine/building';
import { CLASS_MEANINGS, wordShape, type WordShape } from '../engine/morphology';
import type { Item, ItemForm } from '../engine/types';
import { formPieces } from '../engine/verbs';
import { verbFrontPieces } from '../engine/storyWords';

const MARKER_MEANINGS = {
  subject: 'the subject marker: who does it',
  tense: 'the tense marker: when it happens',
  object: 'the object marker: whom or what it is done to',
} as const;
import { db, type KinyaDb } from './db';
import { getProfile } from './repo';
import { bundledVerbForms, bundledVerbs } from './verbSeed';

/** Words of one piece: no prefix or ending to take off. A short, safe list. */
const ONE_PIECE = ['yego', 'oya', 'ariko', 'kandi', 'cyangwa', 'rero', 'mama', 'papa'];

function meaningOf(role: string, text: string, cls: string | null, en: string): string {
  if (role === 'prefix' && cls)
    return `the class ${cls} prefix: ${CLASS_MEANINGS[cls] ?? 'a noun class'}`;
  if (role === 'prefix')
    return 'the infinitive prefix, "to": ku-, or gu- before a voiceless consonant (Dahl’s law); kw- or gw- before a vowel';
  if (role === 'ending') return text === 'a' ? 'the plain final vowel of a verb' : 'the ending';
  return `the stem, which carries the meaning: ${en}`;
}

export async function loadBuilding(
  d: KinyaDb = db,
): Promise<{ splits: SplitQuestion[]; joins: JoinQuestion[] }> {
  const [items, reviews, profile] = await Promise.all([
    d.items.toArray(),
    d.review_items.toArray(),
    getProfile(d),
  ]);
  const learned = new Set(reviews.map((r) => r.item_id));
  const splits: SplitQuestion[] = [];
  for (const i of items) {
    if (i.retired || i.kind !== 'word' || !learned.has(i.id) || i.base.includes(' ')) continue;
    if (ONE_PIECE.includes(i.base)) {
      splits.push({
        kind: 'split',
        id: i.id,
        word: i.base,
        en: i.en,
        pieces: [{ text: i.base, meaning: 'one piece: no prefix or ending to take off' }],
      });
      continue;
    }
    const shape = wordShape({
      text: i.base,
      base: i.base,
      wordType: i.word_type,
      nounClass: i.noun_class,
      number: 'singular',
    });
    if (!shape || shape.parts.length < 2) continue;
    splits.push({
      kind: 'split',
      id: i.id,
      word: i.base,
      en: i.en,
      pieces: shape.parts.map((p): BuildPiece => ({
        text: p.text,
        meaning: meaningOf(p.role, p.text, shape.nounClass, i.en),
      })),
    });
  }

  const level = Math.max(2, profile.verb_level);
  const verbs = new Map(bundledVerbs.map((v) => [v.id, v]));
  const joins: JoinQuestion[] = [];
  for (const f of bundledVerbForms) {
    const verb = verbs.get(f.verb_id);
    if (!verb || f.level > level || f.word.includes(' ')) continue;
    const pieces = formPieces(f, verb)
      .filter((p) => p.piece !== '')
      .map((p): BuildPiece => ({ text: p.piece, meaning: p.label }));
    const q = { id: f.id, word: f.word, en: f.en, pieces };
    joins.push({ kind: 'join', ...q });
    // A form whose pieces join as they are can be split too.
    if (pieces.map((p) => p.text).join('') === f.word)
      splits.push({ kind: 'split', ...q, id: `v${f.id}`, fromVerbs: true });
  }
  return { splits, joins };
}

let verbPieces: Map<string, BuildPiece[]> | null = null;

/**
 * The pieces a card's word is typed split into (decision 305): a Verb Builder form's stored
 * pieces when they join into it as they are, else its class prefix or infinitive prefix, stem
 * and ending. Null for a word of one piece or one the course doesn't split.
 */
export function splitOf(item: Item, form: ItemForm, shape: WordShape | null): BuildPiece[] | null {
  if (item.source === 'learner' || form.text.includes(' ')) return null;
  if (!verbPieces) {
    verbPieces = new Map();
    const verbs = new Map(bundledVerbs.map((v) => [v.id, v]));
    for (const f of bundledVerbForms) {
      const verb = verbs.get(f.verb_id);
      if (!verb || f.word.includes(' ')) continue;
      const pieces = formPieces(f, verb)
        .filter((p) => p.piece !== '')
        .map((p): BuildPiece => ({ text: p.piece, meaning: p.label }));
      if (pieces.length > 1 && pieces.map((p) => p.text).join('') === f.word)
        verbPieces.set(f.word.toLowerCase(), pieces);
    }
  }
  const verb = verbPieces.get(form.text.toLowerCase());
  if (verb) return verb;
  if (!shape || shape.parts.length < 2) return null;
  if (
    shape.parts
      .map((p) => p.text)
      .join('')
      .toLowerCase() !== form.text.toLowerCase()
  )
    return null;
  return shape.parts.flatMap((p, i): BuildPiece[] => {
    // A verb form's front ("ara") is its markers, split one by one (decision 309).
    const front = i === 0 && p.role === 'other' && item.word_type === 'verb';
    const markers = front ? verbFrontPieces(p.text) : null;
    if (markers) return markers.map((m) => ({ text: m.text, meaning: MARKER_MEANINGS[m.slot] }));
    const last = i === shape.parts.length - 1 && p.role === 'other' && item.word_type === 'verb';
    return [
      {
        text: p.text,
        meaning: meaningOf(last ? 'ending' : p.role, p.text, shape.nounClass, item.en),
      },
    ];
  });
}

/**
 * The class of the form on a card, to choose after splitting it (decision 317): a noun's
 * singular class, or its plural's for a plural form (amasafuriya, of 9/6: 6). Null for words
 * that aren't nouns with a class.
 */
export function formClass(item: Item, form: ItemForm): string | null {
  if (item.word_type !== 'noun' || !item.noun_class) return null;
  const [one, many] = item.noun_class.split('/');
  return (form.number === 'plural' && many ? many : one) || null;
}

/** Four classes to choose from, the right one among them, in number order. */
export function classChoices(answer: string, rng: () => number = Math.random): string[] {
  const others = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14']
    .filter((c) => c !== answer && c !== answer.replace('a', ''))
    .map((c) => ({ c, k: rng() }))
    .sort((a, b) => a.k - b.k)
    .slice(0, 3)
    .map((x) => x.c);
  return [answer, ...others].sort((a, b) => parseFloat(a) - parseFloat(b));
}
