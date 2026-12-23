// Builds src/data/seed/sw/kinyarwanda.json: a Kinyarwanda meaning for each Swahili word, phrase,
// form and Verb Builder word that has one, for learners who learn Swahili from Kinyarwanda
// (decision 313). A Swahili item takes the Kinyarwanda course's word whose English matches its own
// (word with word, verb with verb), and its forms take that word's forms of the same number;
// kinyarwanda-overrides.ts corrects matches and fills some gaps. Verb Builder words match the
// Kinyarwanda verb's word of the same person, tense and family. The rest keep their English.
// Also writes scripts/swahili/kinyarwanda-links.csv, every link for a speaker to check.
//
//   node scripts/swahili/link-kinyarwanda.ts && npx prettier --write src/data/seed/sw/kinyarwanda.json

import { readFileSync, writeFileSync } from 'node:fs';
import { OVERRIDES, VERB_MATCHES } from './kinyarwanda-overrides.ts';

interface Item {
  id: string;
  kind: string;
  base: string;
  en: string;
  word_type: string;
  rank: number;
  retired: boolean;
}
interface Form {
  id: string;
  item_id: string;
  text: string;
  number: string | null;
  is_base: boolean;
  retired: boolean;
}
interface Verb {
  id: string;
  infinitive: string;
  en: string;
}
interface VerbForm {
  id: string;
  verb_id: string;
  who: string;
  when: string;
  whom: string | null;
  family: string | null;
  word: string;
}

const read = <T>(path: string): T =>
  JSON.parse(readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')) as T;

const sw = read<{ items: Item[]; item_forms: Form[] }>('src/data/seed/sw/content.json');
const rw = read<{ items: Item[]; item_forms: Form[] }>('src/data/seed/content.json');
const swVerbs = read<{ verbs: Verb[]; verb_forms: VerbForm[] }>('src/data/seed/sw/verbs.json');
const rwVerbs = read<{ verbs: Verb[]; verb_forms: VerbForm[] }>('src/data/seed/verbs.json');

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.!?]$/, '');
/** "rice (uncooked); paddy" → ["rice", "paddy"]. */
const senses = (s: string) =>
  norm(s)
    .replace(/\([^)]*\)/g, '')
    .split(/[;,/]/)
    .map((x) => x.trim())
    .filter(Boolean);

const live = rw.items.filter((i) => !i.retired);
const rwForms = new Map<string, Form[]>();
for (const f of rw.item_forms) {
  if (f.retired) continue;
  rwForms.set(f.item_id, [...(rwForms.get(f.item_id) ?? []), f]);
}

/** The best Kinyarwanda word for a Swahili one: whole meaning, then first sense, then any. */
function match(i: Item): { item: Item; how: string } | null {
  const n = norm(i.en);
  const ss = senses(i.en);
  let best: Item | null = null;
  let score = 0;
  for (const r of live) {
    if (r.kind !== i.kind || r.word_type !== i.word_type) continue;
    const rs = senses(r.en);
    const s =
      norm(r.en) === n ? 3 : rs[0] && rs[0] === ss[0] ? 2 : ss.some((x) => rs.includes(x)) ? 1 : 0;
    if (s > score || (s === score && s > 0 && best && r.rank < best.rank)) {
      best = r;
      score = s;
    }
  }
  if (!best) return null;
  return { item: best, how: ['', 'one sense', 'first sense', 'same English'][score]! };
}

const items: Record<string, string> = {};
const forms: Record<string, string> = {};
const csv: string[] = ['swahili,english,kinyarwanda,how'];
const quote = (s: string) => (/[",]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s);

const swForms = new Map<string, Form[]>();
for (const f of sw.item_forms) swForms.set(f.item_id, [...(swForms.get(f.item_id) ?? []), f]);

for (const i of sw.items) {
  if (i.retired) continue;
  const own = swForms.get(i.id) ?? [];
  let text: string | null = null;
  let how = 'English kept';
  if (i.base in OVERRIDES) {
    text = OVERRIDES[i.base] ?? null;
    if (text) {
      how = 'by hand';
      items[i.id] = text;
      // A drafted meaning is the dictionary form: it fits the base form only.
      for (const f of own) if (f.is_base) forms[f.id] = text;
    }
  } else {
    const m = match(i);
    if (m) {
      text = m.item.base;
      how = m.how;
      items[i.id] = text;
      const theirs = rwForms.get(m.item.id) ?? [];
      for (const f of own) {
        if (f.number === 'plural') {
          const p = theirs.find((t) => t.number === 'plural');
          if (p) forms[f.id] = p.text;
        } else if (f.number === 'singular') {
          forms[f.id] = theirs.find((t) => t.number === 'singular')?.text ?? text;
        } else {
          forms[f.id] = text;
        }
      }
    }
  }
  csv.push([i.base, i.en, text ?? '', how].map(quote).join(','));
}

// The Verb Builder: the same verb by English (or VERB_MATCHES), then the same slot.
const rwVerbByEn = new Map(rwVerbs.verbs.map((v) => [v.en, v]));
const rwVerbByInf = new Map(rwVerbs.verbs.map((v) => [v.infinitive, v]));
const slot = (f: VerbForm) => [f.who, f.when, f.whom ?? '', f.family ?? ''].join('|');
const rwSlots = new Map<string, string>();
for (const f of rwVerbs.verb_forms) rwSlots.set(`${f.verb_id}|${slot(f)}`, f.word);
const verbs: Record<string, string> = {};
const verbIds = new Map<string, string>();
for (const v of swVerbs.verbs) {
  const r = VERB_MATCHES[v.infinitive]
    ? rwVerbByInf.get(VERB_MATCHES[v.infinitive]!)
    : rwVerbByEn.get(v.en);
  if (!r) continue;
  verbs[v.id] = r.infinitive;
  verbIds.set(v.id, r.id);
}
const verbForms: Record<string, string> = {};
for (const f of swVerbs.verb_forms) {
  const rid = verbIds.get(f.verb_id);
  const word = rid && rwSlots.get(`${rid}|${slot(f)}`);
  if (word) verbForms[f.id] = word;
}

const out = {
  _note:
    'Kinyarwanda meanings for the Swahili course (decision 313), built by scripts/swahili/link-kinyarwanda.ts from the two courses. AI DRAFT: a Kinyarwanda speaker should check them. Words without one keep their English.',
  items,
  forms,
  verbs,
  verb_forms: verbForms,
};
writeFileSync(
  new URL('../../src/data/seed/sw/kinyarwanda.json', import.meta.url),
  `${JSON.stringify(out, null, 2)}\n`,
);
writeFileSync(new URL('./kinyarwanda-links.csv', import.meta.url), `${csv.join('\n')}\n`);

const live_sw = sw.items.filter((i) => !i.retired);
const pct = (a: number, b: number) => `${a} of ${b} (${Math.round((100 * a) / b)}%)`;
console.log('words and phrases', pct(Object.keys(items).length, live_sw.length));
console.log(
  'forms',
  pct(Object.keys(forms).length, sw.item_forms.filter((f) => !f.retired).length),
);
console.log('verbs', pct(Object.keys(verbs).length, swVerbs.verbs.length));
console.log('verb words', pct(Object.keys(verbForms).length, swVerbs.verb_forms.length));
