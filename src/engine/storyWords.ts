// Which course word a story's word is a form of (decision 303; learner feedback of 21 December:
// "Many of the words are just different forms of known words"). A story writes verbs with
// their subject, tense and object in front (akamuvura: a-ka-mu-vur-a, from kuvura) and in their
// perfective (isukuye, from gusukura; arishimye, from kwishima), and nouns without their first
// vowel (ruzi, from uruzi). Stored forms only cover a few of those. Pure: a guess, not proof.

export interface CourseEntry {
  id: string;
  base: string;
  wordType: string | null;
}

/** Subject markers (n-, u-, a-, tu-, mu-, ba-, and the noun classes'), or ku- of the infinitive. */
const SUBJECT = 'nd|n|u|a|tu|mu|ba|ri|ya|zi|ki|bi|ka|bu|ku|ha|i|ru|tw|w|y|by|cy|ry|rw|bw|kw|tw';
/** Tense markers: ra- (now), za- (will), ka- (and then), a- (past), and none. */
const TENSE = 'ra|r|za|ka|a|raka|zaka|aza|ara';
/** Object markers: -mu-, -ba-, -n-, -ku-, -tu- and the classes'. */
const OBJECT = 'mu|ba|n|ku|tu|ki|bi|ka|ri|ya|zi|bu|ru|ha|ga|wa|bw|by|cy';
const PREFIX = new RegExp(`^(?:${SUBJECT})(?:${TENSE})?(?:${OBJECT})?$`);
/** Verb endings: the plain one, the perfective, the applied, the causative and the habitual. */
/**
 * The markers in front of a verb's root, one by one (decision 309): "ara" is a + ra, subject
 * and tense; "ndamu" is nd + a + mu. Null when the front isn't made of them.
 */
export function verbFrontPieces(
  front: string,
): { text: string; slot: 'subject' | 'tense' | 'object' }[] | null {
  const m = new RegExp(`^(${SUBJECT})(${TENSE})?(${OBJECT})?$`).exec(front.toLowerCase());
  if (!m) return null;
  const out: { text: string; slot: 'subject' | 'tense' | 'object' }[] = [];
  let at = 0;
  // In the word's own letters and case, by length.
  for (const [i, slot] of [
    [1, 'subject'],
    [2, 'tense'],
    [3, 'object'],
  ] as const) {
    const g = m[i];
    if (!g) continue;
    out.push({ text: front.slice(at, at + g.length), slot });
    at += g.length;
  }
  return out;
}

const ENDING =
  /^(?:a|e|ye|nye|ze|she|we|ga|aga|ira|era|iye|eye|ishe|eshe|isha|esha|wa|ana|ire|ere)$/;
/** A noun's first vowel and class prefix (umukeka, ubutaka): not a verb's prefixes. */
const NOUN_PREFIX =
  /^(?:umu|aba|imi|iki|ibi|aka|utu|ubu|uku|aha|uru|ama|iri|aga|icy|iby|ubw|ukw|umw|imy|aky)$/;
/** The perfective endings: a lone vowel in front (isukuye) needs one, so nouns (ibara) don't match. */
const PERFECTIVE = /^(?:ye|nye|ze|she|we|iye|eye|ishe|eshe|ire|ere)$/;
/** Shorter roots match too much by chance. */
const MIN_ROOT = 3;

/** The parts of a verb's root a form keeps: kuvura → vur; gusukura → sukur and its perfective suku. */
function verbCores(base: string): string[] {
  const m = /^(?:ku|gu|kw|gw)([a-z]+)$/.exec(base);
  if (!m) return [];
  const core = m[1]!.replace(/a$/, '');
  const out = [core];
  // A root ending in r or z drops it before the perfective -ye (gusukura, isukuye).
  if (/[rz]$/.test(core) && core.length > MIN_ROOT) out.push(core.slice(0, -1));
  return out.filter((c) => c.length >= MIN_ROOT);
}

/** The course item `word` (lowercase) is a form of, by the rules above, or null. */
export function courseFormOf(word: string, entries: readonly CourseEntry[]): string | null {
  let best: { id: string; length: number } | null = null;
  for (const e of entries) {
    const base = e.base.toLowerCase();
    if (e.wordType === 'verb') {
      for (const core of verbCores(base)) {
        for (let at = 1; at + core.length < word.length; at++) {
          if (!word.startsWith(core, at)) continue;
          const prefix = word.slice(0, at);
          if (!PREFIX.test(prefix) || NOUN_PREFIX.test(prefix)) continue;
          const ending = word.slice(at + core.length);
          if (!ENDING.test(ending)) continue;
          if (at === 1 && !PERFECTIVE.test(ending)) continue;
          if (!best || core.length > best.length) best = { id: e.id, length: core.length };
        }
      }
    } else if (/^[aeiou]/.test(base) && base.length > 3 && word === base.slice(1)) {
      // A noun after mu, ku or ni, or in a phrase, without its first vowel (uruzi, ruzi).
      if (!best || base.length - 1 > best.length) best = { id: e.id, length: base.length - 1 };
    }
  }
  return best?.id ?? null;
}
