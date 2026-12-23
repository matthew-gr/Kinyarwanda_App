// Automated checks on the Verb Builder's stored forms. They catch missing combinations,
// duplicates and levels that do not match the slots; they cannot tell whether a word is
// right, which is what native review is for.

import {
  HELPER_WHENS,
  WHOM_ORDER,
  type Verb,
  type VerbForm,
  type WhenKey,
  type WhoKey,
  type WhomKey,
} from './verbs';

export interface VerbProblem {
  verbId: string;
  formId?: string;
  message: string;
}

const PERSONS: WhoKey[] = ['1sg', '2sg', '3sg', '1pl', '2pl', '3pl'];
const IT: WhoKey[] = ['it7', 'it8'];

/**
 * The level a form belongs to, from its slots: whom at another time at 7, a family at 5, the past at 4, objects at 3,
 * other times at 2, else 1.
 */
export function levelOf(form: Pick<VerbForm, 'when' | 'whom' | 'family'>): number {
  // Whom at another time than now: level 7 (decision 322).
  if (form.whom && form.when !== 'now') return 7;
  if (form.when === 'wish' || HELPER_WHENS.includes(form.when)) return 6;
  if (form.family) return 5;
  if (form.when === 'recent' || form.when === 'past') return 4;
  if (form.whom) return 3;
  return form.when === 'now' ? 1 : 2;
}

/** Subject and object pairs that include the same person (I and me, I and us, you all and you). */
const OVERLAPS = new Set(['1sg/1sg', '2sg/2sg', '1pl/1pl', '1sg/1pl', '1pl/1sg', '2pl/2sg']);

/**
 * True when the object includes the subject, which needs a reflexive form; those are not
 * drafted. "He laughs at him" (3sg and 3sg) is two people, so it counts as different.
 */
export function samePerson(who: WhoKey, whom: WhomKey): boolean {
  return OVERLAPS.has(`${who}/${whom}`);
}

const key = (who: string, when: string, whom: string | null, family?: string | null) =>
  `${who}/${when}/${whom ?? '-'}${family ? `/${family}` : ''}`;

/**
 * Checks a language's verbs. Kinyarwanda's past forms take each verb's own past ending;
 * Swahili's keep a (pastEnding false: nilicheza, nimecheza; decision 296).
 */
export function checkVerbs(
  verbs: readonly Verb[],
  forms: readonly VerbForm[],
  { pastEnding = true }: { pastEnding?: boolean } = {},
): VerbProblem[] {
  const out: VerbProblem[] = [];
  const ids = new Set(verbs.map((v) => v.id));
  for (const f of forms) {
    if (!ids.has(f.verb_id))
      out.push({ verbId: f.verb_id, formId: f.id, message: 'The form belongs to no verb.' });
  }

  for (const v of verbs) {
    const own = forms.filter((f) => f.verb_id === v.id);
    const seen = new Map<string, VerbForm>();
    for (const f of own) {
      const k = key(f.who, f.when, f.whom, f.family);
      if (seen.has(k)) out.push({ verbId: v.id, formId: f.id, message: `${k} is listed twice.` });
      seen.set(k, f);
      if (!f.word.trim()) out.push({ verbId: v.id, formId: f.id, message: `${k} has no word.` });
      if (!f.en.trim()) out.push({ verbId: v.id, formId: f.id, message: `${k} has no English.` });
      if (f.level !== levelOf(f)) {
        out.push({ verbId: v.id, formId: f.id, message: `${k} should be level ${levelOf(f)}.` });
      }
      const past = pastEnding && (f.when === 'recent' || f.when === 'past');
      const wish = f.when === 'wish';
      if (wish ? f.ending !== 'e' : past === (f.ending === 'a')) {
        out.push({
          verbId: v.id,
          formId: f.id,
          message: wish
            ? `${k} should end in e.`
            : past
              ? `${k} needs its past ending.`
              : `${k} should end in a.`,
        });
      }
      // With whom, the helper's infinitive takes the object inside it (ndashaka kumubona).
      if (HELPER_WHENS.includes(f.when) && !f.whom && !f.word.endsWith(` ${v.infinitive}`)) {
        out.push({ verbId: v.id, formId: f.id, message: `${k} should end with ${v.infinitive}.` });
      }
      if (f.whom && samePerson(f.who, f.whom)) {
        out.push({ verbId: v.id, formId: f.id, message: `${k} needs a reflexive form.` });
      }
    }

    const hasIt = own.some((f) => IT.includes(f.who));
    const subjects = hasIt ? [...PERSONS, ...IT] : PERSONS;
    const missing: string[] = [];
    // The past comes as a pair: a verb with recently has a long time ago too.
    const hasPast = own.some((f) => f.when === 'recent' || f.when === 'past');
    const whens: WhenKey[] = [
      'now',
      'future',
      'narrative',
      ...(hasPast ? (['recent', 'past'] as const) : []),
    ];
    for (const when of whens) {
      for (const who of subjects)
        if (!seen.has(key(who, when, null))) missing.push(key(who, when, null));
    }
    if (own.some((f) => f.whom)) {
      for (const who of PERSONS) {
        for (const whom of WHOM_ORDER) {
          if (!samePerson(who, whom) && !seen.has(key(who, 'now', whom))) {
            missing.push(key(who, 'now', whom));
          }
        }
      }
    }
    if (missing.length > 0) out.push({ verbId: v.id, message: `Missing: ${missing.join(', ')}.` });
  }
  return out;
}
