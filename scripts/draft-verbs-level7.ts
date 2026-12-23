// Drafts Verb Builder level 7 (decision 322; admin feedback of 23 December: "build the next
// level"): whom with other times, as in azagufasha (he or she will help you), yaramufashije
// (he or she helped him or her, a long time ago), mumfashe (you all, help me) and ndashaka
// kugufasha (I want to help you).
//
// AI DRAFT, built from the stored level 2, 3, 4 and 6 words, never from rules alone: the piece
// for whom is read off each level 3 word (aramufasha against arafasha gives mu, with any sound
// change it has before that root), then put before the root of the same person's word in the
// other time. Every form is low confidence until a native speaker checks it.
//
//   node scripts/draft-verbs-level7.ts   (forms already in the file are kept as they are)

import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

interface Form {
  id: string;
  verb_id: string;
  who: string;
  when: string;
  whom: string | null;
  family?: string | null;
  ending: string;
  word: string;
  en: string;
  level: number;
  status: string;
  source: string;
  confidence: string;
}
interface Verb {
  id: string;
  infinitive: string;
  root: string;
  past_stem: string | null;
}

const FILE = new URL('../src/data/seed/verbs.json', import.meta.url);
const table = JSON.parse(readFileSync(FILE, 'utf8')) as {
  _note: string;
  verbs: Verb[];
  verb_forms: Form[];
};
const forms = table.verb_forms;
const WHENS = ['future', 'past', 'wish', 'want'] as const;

const find = (verb: string, who: string, when: string, whom: string | null) =>
  forms.find(
    (f) =>
      f.verb_id === verb &&
      f.who === who &&
      f.when === when &&
      f.whom === whom &&
      !f.family &&
      f.level < 7,
  );

/** The shape the whom piece takes before a root, as level 3 has it (n becomes m, nd…). */
const CHUNK: Record<string, RegExp> = {
  '1sg': /^(n|m|nd|ny|mp|ng)$/,
  '2sg': /^(ku|gu)$/,
  '3sg': /^mu$/,
  '1pl': /^(tu|du)$/,
  '3pl': /^ba$/,
};

/**
 * Where two words differ: the common start and end around the whom piece. A repeated sound
 * makes it ambiguous (arabona and arababona, araseka and arabaseka), so every split is tried
 * and the one whose piece has the whom's shape is kept.
 */
function split(a: string, b: string, whom: string): { start: number; end: number } | null {
  for (let start = 0; start <= a.length && a.slice(0, start) === b.slice(0, start); start++) {
    for (let end = 0; start + end <= a.length && start + end <= b.length; end++) {
      if (end > 0 && a.at(-end) !== b.at(-end)) break;
      if (CHUNK[whom]!.test(b.slice(start, b.length - end)) && a.length - start - end <= 1)
        return { start, end };
    }
  }
  return null;
}

/** The object phrase of a level 3 meaning: "he or she helps me" against "he or she helps". */
const objectEn = (with3: string, plain: string) =>
  with3.startsWith(`${plain} `) ? with3.slice(plain.length + 1) : null;

/** The object phrase put into a meaning: before any "(a long time ago)" or question mark. */
function withObject(en: string, obj: string): string {
  // "watch" takes no "at": looks at me, let him look at me.
  const text = obj.startsWith('at ') ? en.replace(/\bwatch(es|ed|ing)?\b/, 'look$1') : en;
  const i = text.search(/ \(|\?$/);
  return i < 0 ? `${text} ${obj}` : `${text.slice(0, i)} ${obj}${text.slice(i)}`;
}

const voiceless = /^[kptfsch]/;
let added = 0;
for (const verb of table.verbs) {
  const level3 = forms.filter((f) => f.verb_id === verb.id && f.level === 3 && f.whom);
  for (const f3 of level3) {
    const plain = find(verb.id, f3.who, 'now', null);
    if (!plain) continue;
    // plain = P + X + S and f3 = P + C + S: the whom chunk C takes the place of X, the sound
    // the root starts with when nothing comes before it (arareba, arandeba: X r, C nd, S eba).
    const at = split(plain.word, f3.word, f3.whom!);
    if (!at) continue;
    const { start, end } = at;
    const chunk = f3.word.slice(start, f3.word.length - end);
    const x = plain.word.slice(start, plain.word.length - end);
    const s = plain.word.slice(plain.word.length - end);
    const rootPart = x + s; // such as fasha, from arafasha
    const obj = objectEn(f3.en, plain.en);
    if (!chunk || !obj || !s.endsWith('a')) continue;
    for (const when of WHENS) {
      if (
        forms.some(
          (f) => f.verb_id === verb.id && f.who === f3.who && f.when === when && f.whom === f3.whom,
        )
      )
        continue;
      const base = find(verb.id, f3.who, when, null);
      if (!base) continue;
      let word: string | null = null;
      if (when === 'want') {
        // ndashaka gufasha → ndashaka kumfasha: ku before the chunk, gu before a voiceless one.
        const [helper, inf] = base.word.split(' ');
        if (!helper || !inf || !inf.endsWith(rootPart)) continue;
        word = `${helper} ${voiceless.test(chunk) ? 'gu' : 'ku'}${chunk}${s}`;
      } else if (when === 'past') {
        const past = verb.past_stem;
        if (!past || !base.word.endsWith(past) || !past.startsWith(x)) continue;
        word = base.word.slice(0, -past.length) + chunk + past.slice(x.length);
      } else {
        const rest = when === 'wish' ? `${s.slice(0, -1)}e` : s;
        if (!base.word.endsWith(x + rest)) continue;
        word = base.word.slice(0, -(x + rest).length) + chunk + rest;
      }
      forms.push({
        id: randomUUID(),
        verb_id: verb.id,
        who: f3.who,
        when,
        whom: f3.whom,
        family: null,
        ending: base.ending,
        word,
        en: withObject(base.en, obj),
        level: 7,
        status: 'ai_draft',
        source: 'ai:claude',
        confidence: 'low',
      });
      added++;
    }
  }
}
writeFileSync(FILE, `${JSON.stringify(table, null, 2)}\n`);
console.log(`Added ${added} level 7 forms.`);
