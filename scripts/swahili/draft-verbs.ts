// Builds src/data/seed/sw/verbs.json: the Swahili Verb Builder's 19 verbs and every stored word,
// levels 1 to 6 (decision 293). Swahili builds a verb like Kinyarwanda, from the same slots:
// who + when + whom + action + family + ending (ni + na + ku + penda is ninakupenda, I love you).
//
// AI DRAFT, by Claude: not yet checked by a Swahili speaker. Every form carries a confidence so
// a reviewer can check the weakest first. The app grades against these stored words, never the
// rules below; the rules only draft them.
//
//   node scripts/swahili/draft-verbs.ts && npx prettier --write src/data/seed/sw/verbs.json

import { writeFileSync } from 'node:fs';
import { swahiliId } from './ids.ts';

type Confidence = 'high' | 'medium' | 'low';
type WhoKey = '1sg' | '2sg' | '3sg' | '1pl' | '2pl' | '3pl' | 'it7' | 'it8';
type WhenKey =
  | 'now'
  | 'future'
  | 'narrative'
  | 'recent'
  | 'past'
  | 'wish'
  | 'soon'
  | 'going'
  | 'done'
  | 'want'
  | 'can'
  | 'must';
type FamilyKey = 'ana' | 'ira' | 'isha';
type WhomKey = '1sg' | '2sg' | '3sg' | '1pl' | '3pl';

const OUT = new URL('../../src/data/seed/sw/verbs.json', import.meta.url);
const SOURCE = 'ai:claude';

interface English {
  /** After I, you, we, they: play. */
  plain: string;
  /** After he or she, it: plays. */
  third: string;
  /** played */
  past: string;
  /** have played */
  perfect: string;
  /** playing */
  ing: string;
}

interface Family {
  /** The stem before the final a: penda + an is pendan. */
  stem: string;
  /** English after I, and after he or she: "love each other", "loves each other". */
  plain: string;
  third: string;
  confidence: Confidence;
}

interface Draft {
  infinitive: string;
  /** The action tile; the stem is root + a. */
  root: string;
  en: string;
  english: English;
  /** For a verb that takes a person: the English before the object ("laugh at", "laughs at"). */
  object?: { plain: string; third: string };
  /** Also said of things (class 7 and 8): it cries, they (things) cry. */
  it?: boolean;
  families?: Partial<Record<FamilyKey, Family>>;
  /** Words that don't follow the rules, by when, then who. */
  irregular?: Partial<Record<WhenKey, Partial<Record<WhoKey, string>>>>;
  /** Times this verb leaves out (going to go, finished coming). */
  skip?: WhenKey[];
}

const en = (plain: string, third: string, past: string, perfect: string, ing: string) => ({
  plain,
  third,
  past,
  perfect,
  ing,
});

/** Monosyllabic kuja keeps its ku with na, ta, li and me (ninakuja), not with ka or a wish. */
const kuja: Draft['irregular'] = {
  now: {
    '1sg': 'ninakuja',
    '2sg': 'unakuja',
    '3sg': 'anakuja',
    '1pl': 'tunakuja',
    '2pl': 'mnakuja',
    '3pl': 'wanakuja',
    it7: 'kinakuja',
    it8: 'vinakuja',
  },
  future: {
    '1sg': 'nitakuja',
    '2sg': 'utakuja',
    '3sg': 'atakuja',
    '1pl': 'tutakuja',
    '2pl': 'mtakuja',
    '3pl': 'watakuja',
    it7: 'kitakuja',
    it8: 'vitakuja',
  },
  recent: {
    '1sg': 'nimekuja',
    '2sg': 'umekuja',
    '3sg': 'amekuja',
    '1pl': 'tumekuja',
    '2pl': 'mmekuja',
    '3pl': 'wamekuja',
    it7: 'kimekuja',
    it8: 'vimekuja',
  },
  past: {
    '1sg': 'nilikuja',
    '2sg': 'ulikuja',
    '3sg': 'alikuja',
    '1pl': 'tulikuja',
    '2pl': 'mlikuja',
    '3pl': 'walikuja',
    it7: 'kilikuja',
    it8: 'vilikuja',
  },
};

/** Kwenda keeps its kw with na, ta, li and me (ninakwenda); twende for "let's go". */
const kwenda: Draft['irregular'] = {
  now: {
    '1sg': 'ninakwenda',
    '2sg': 'unakwenda',
    '3sg': 'anakwenda',
    '1pl': 'tunakwenda',
    '2pl': 'mnakwenda',
    '3pl': 'wanakwenda',
    it7: 'kinakwenda',
    it8: 'vinakwenda',
  },
  future: {
    '1sg': 'nitakwenda',
    '2sg': 'utakwenda',
    '3sg': 'atakwenda',
    '1pl': 'tutakwenda',
    '2pl': 'mtakwenda',
    '3pl': 'watakwenda',
    it7: 'kitakwenda',
    it8: 'vitakwenda',
  },
  recent: {
    '1sg': 'nimekwenda',
    '2sg': 'umekwenda',
    '3sg': 'amekwenda',
    '1pl': 'tumekwenda',
    '2pl': 'mmekwenda',
    '3pl': 'wamekwenda',
    it7: 'kimekwenda',
    it8: 'vimekwenda',
  },
  past: {
    '1sg': 'nilikwenda',
    '2sg': 'ulikwenda',
    '3sg': 'alikwenda',
    '1pl': 'tulikwenda',
    '2pl': 'mlikwenda',
    '3pl': 'walikwenda',
    it7: 'kilikwenda',
    it8: 'vilikwenda',
  },
  wish: { '1pl': 'twende', '2pl': 'mwende' },
};

const VERBS: Draft[] = [
  {
    infinitive: 'kulia',
    root: 'li',
    en: 'to cry',
    it: true,
    english: en('cry', 'cries', 'cried', 'cried', 'crying'),
    families: {
      ira: {
        stem: 'lili',
        plain: 'cry for (someone)',
        third: 'cries for (someone)',
        confidence: 'medium',
      },
    },
  },
  {
    infinitive: 'kucheka',
    root: 'chek',
    en: 'to laugh',
    english: en('laugh', 'laughs', 'laughed', 'laughed', 'laughing'),
    object: { plain: 'laugh at', third: 'laughs at' },
    families: {
      ira: {
        stem: 'cheke',
        plain: 'smile at (someone)',
        third: 'smiles at (someone)',
        confidence: 'medium',
      },
      isha: {
        stem: 'chekesh',
        plain: 'make (someone) laugh',
        third: 'makes (someone) laugh',
        confidence: 'high',
      },
    },
  },
  {
    infinitive: 'kulala',
    root: 'lal',
    en: 'to sleep',
    it: true,
    english: en('sleep', 'sleeps', 'slept', 'slept', 'sleeping'),
  },
  {
    infinitive: 'kwenda',
    root: 'end',
    en: 'to go',
    it: true,
    english: en('go', 'goes', 'went', 'gone', 'going'),
    irregular: kwenda,
    skip: ['going', 'done'],
  },
  {
    infinitive: 'kuja',
    root: 'j',
    en: 'to come',
    it: true,
    english: en('come', 'comes', 'came', 'come', 'coming'),
    irregular: kuja,
    skip: ['done'],
  },
  {
    infinitive: 'kuogelea',
    root: 'ogele',
    en: 'to swim',
    english: en('swim', 'swims', 'swam', 'swum', 'swimming'),
  },
  {
    infinitive: 'kuimba',
    root: 'imb',
    en: 'to sing',
    english: en('sing', 'sings', 'sang', 'sung', 'singing'),
    families: {
      ira: {
        stem: 'imbi',
        plain: 'sing for (someone)',
        third: 'sings for (someone)',
        confidence: 'high',
      },
    },
  },
  {
    infinitive: 'kucheza',
    root: 'chez',
    en: 'to play',
    english: en('play', 'plays', 'played', 'played', 'playing'),
    families: {
      ira: {
        stem: 'cheze',
        plain: 'play with (something)',
        third: 'plays with (something)',
        confidence: 'medium',
      },
      isha: {
        stem: 'chezesh',
        plain: 'make (someone) play',
        third: 'makes (someone) play',
        confidence: 'medium',
      },
    },
  },
  {
    infinitive: 'kupika',
    root: 'pik',
    en: 'to cook',
    english: en('cook', 'cooks', 'cooked', 'cooked', 'cooking'),
    families: {
      ira: {
        stem: 'piki',
        plain: 'cook for (someone)',
        third: 'cooks for (someone)',
        confidence: 'high',
      },
    },
  },
  {
    infinitive: 'kusoma',
    root: 'som',
    en: 'to read, to study',
    english: en('read', 'reads', 'read', 'read', 'reading'),
    families: {
      ira: {
        stem: 'some',
        plain: 'read for (someone)',
        third: 'reads for (someone)',
        confidence: 'medium',
      },
      isha: {
        stem: 'somesh',
        plain: 'teach (someone)',
        third: 'teaches (someone)',
        confidence: 'high',
      },
    },
  },
  {
    infinitive: 'kukimbia',
    root: 'kimbi',
    en: 'to run',
    it: true,
    english: en('run', 'runs', 'ran', 'run', 'running'),
  },
  {
    infinitive: 'kusimama',
    root: 'simam',
    en: 'to stand, to stop',
    it: true,
    english: en('stand', 'stands', 'stood', 'stood', 'standing'),
  },
  {
    infinitive: 'kukaa',
    root: 'ka',
    en: 'to sit, to stay',
    it: true,
    english: en('sit', 'sits', 'sat', 'sat', 'sitting'),
  },
  {
    infinitive: 'kupenda',
    root: 'pend',
    en: 'to love, to like',
    english: en('love', 'loves', 'loved', 'loved', 'loving'),
    object: { plain: 'love', third: 'loves' },
    families: {
      ana: {
        stem: 'pendan',
        plain: 'love each other',
        third: 'love each other',
        confidence: 'high',
      },
    },
  },
  {
    infinitive: 'kuona',
    root: 'on',
    en: 'to see',
    english: en('see', 'sees', 'saw', 'seen', 'seeing'),
    object: { plain: 'see', third: 'sees' },
    families: {
      ana: { stem: 'onan', plain: 'see each other', third: 'see each other', confidence: 'high' },
    },
  },
  {
    infinitive: 'kusaidia',
    root: 'saidi',
    en: 'to help',
    english: en('help', 'helps', 'helped', 'helped', 'helping'),
    object: { plain: 'help', third: 'helps' },
    families: {
      ana: {
        stem: 'saidian',
        plain: 'help each other',
        third: 'help each other',
        confidence: 'high',
      },
    },
  },
  {
    infinitive: 'kutazama',
    root: 'tazam',
    en: 'to look at, to watch',
    english: en('watch', 'watches', 'watched', 'watched', 'watching'),
    object: { plain: 'look at', third: 'looks at' },
    families: {
      ana: {
        stem: 'tazaman',
        plain: 'look at each other',
        third: 'look at each other',
        confidence: 'medium',
      },
    },
  },
  {
    infinitive: 'kuita',
    root: 'it',
    en: 'to call',
    english: en('call', 'calls', 'called', 'called', 'calling'),
    object: { plain: 'call', third: 'calls' },
  },
  {
    infinitive: 'kufanya',
    root: 'fany',
    en: 'to do, to make',
    english: en('do', 'does', 'did', 'done', 'doing'),
    families: {
      ira: {
        stem: 'fanyi',
        plain: 'do (something) for (someone)',
        third: 'does (something) for (someone)',
        confidence: 'high',
      },
    },
  },
];

const PERSONS: WhoKey[] = ['1sg', '2sg', '3sg', '1pl', '2pl', '3pl'];
const IT: WhoKey[] = ['it7', 'it8'];
const WHOMS: WhomKey[] = ['1sg', '2sg', '3sg', '1pl', '3pl'];
const OVERLAPS = new Set(['1sg/1sg', '2sg/2sg', '1pl/1pl', '1sg/1pl', '1pl/1sg', '2pl/2sg']);

const SUBJECT: Record<WhoKey, string> = {
  '1sg': 'ni',
  '2sg': 'u',
  '3sg': 'a',
  '1pl': 'tu',
  '2pl': 'm',
  '3pl': 'wa',
  it7: 'ki',
  it8: 'vi',
};
const OBJECT: Record<WhomKey, string> = {
  '1sg': 'ni',
  '2sg': 'ku',
  '3sg': 'm',
  '1pl': 'tu',
  '3pl': 'wa',
};
const TENSE: Partial<Record<WhenKey, string>> = {
  now: 'na',
  future: 'ta',
  narrative: 'ka',
  recent: 'me',
  past: 'li',
};
const HELPER: Partial<Record<WhenKey, string>> = {
  soon: 'nakaribia',
  going: 'nakwenda',
  done: 'memaliza',
  want: 'nataka',
  can: 'naweza',
  must: 'napaswa',
};

const PRONOUN: Record<WhoKey, string> = {
  '1sg': 'I',
  '2sg': 'you',
  '3sg': 'he or she',
  '1pl': 'we',
  '2pl': 'you all',
  '3pl': 'they',
  it7: 'it',
  it8: 'they (things)',
};
const OBJECT_EN: Record<WhomKey, string> = {
  '1sg': 'me',
  '2sg': 'you',
  '3sg': 'him or her',
  '1pl': 'us',
  '3pl': 'them',
};
const isThird = (who: WhoKey) => who === '3sg' || who === 'it7';
const BE: Record<WhoKey, string> = {
  '1sg': 'I’m',
  '2sg': 'you’re',
  '3sg': 'he or she is',
  '1pl': 'we’re',
  '2pl': 'you all are',
  '3pl': 'they’re',
  it7: 'it’s',
  it8: 'they (things) are',
};
const HAVE: Record<WhoKey, string> = {
  '1sg': 'I’ve',
  '2sg': 'you’ve',
  '3sg': 'he or she has',
  '1pl': 'we’ve',
  '2pl': 'you all have',
  '3pl': 'they’ve',
  it7: 'it has',
  it8: 'they (things) have',
};

/** m before a vowel is mw: mwona, mwimbe (you all, or him or her as an object). */
const join = (prefix: string, rest: string) =>
  /m$/.test(prefix) && /^[aeiou]/.test(rest) ? `${prefix}w${rest}` : prefix + rest;

function tenseEnglish(d: Draft, who: WhoKey, when: WhenKey): string {
  const p = PRONOUN[who];
  const e = d.english;
  const verb = isThird(who) ? e.third : e.plain;
  switch (when) {
    case 'now':
      return `${p} ${verb}`;
    case 'future':
      return `${p} will ${e.plain}`;
    case 'narrative':
      return `and then ${p} ${e.past}`;
    case 'recent':
      return `${HAVE[who]} ${e.perfect}`;
    case 'past':
      return `${p} ${e.past}`;
    case 'wish':
      return {
        '1sg': `may I ${e.plain}?`,
        '2sg': `you should ${e.plain}`,
        '3sg': `let him or her ${e.plain}`,
        '1pl': `let’s ${e.plain}`,
        '2pl': `you all should ${e.plain}`,
        '3pl': `let them ${e.plain}`,
        it7: `let it ${e.plain}`,
        it8: `let them ${e.plain}`,
      }[who];
    case 'soon':
      return `${BE[who]} about to ${e.plain}`;
    case 'going':
      return `${BE[who]} going to ${e.plain}`;
    case 'done':
      return `${HAVE[who]} finished ${e.ing}`;
    case 'want':
      return `${p} ${isThird(who) ? 'wants' : 'want'} to ${e.plain}`;
    case 'can':
      return `${p} can ${e.plain}`;
    case 'must':
      return `${p} must ${e.plain}`;
  }
}

interface Form {
  id: string;
  verb_id: string;
  who: WhoKey;
  when: WhenKey;
  whom: WhomKey | null;
  family: FamilyKey | null;
  ending: string;
  word: string;
  en: string;
  level: number;
  status: string;
  source: string;
  confidence: Confidence;
}

const verbs = VERBS.map((d) => ({
  id: swahiliId(`verb:${d.infinitive}`),
  infinitive: d.infinitive,
  root: d.root,
  en: d.en,
  past_stem: null,
  past_stem_confidence: null,
  picture: null,
  status: 'ai_draft',
  source: SOURCE,
}));

const forms: Form[] = [];
VERBS.forEach((d, i) => {
  const verbId = verbs[i]!.id;
  const add = (
    who: WhoKey,
    when: WhenKey,
    level: number,
    word: string,
    english: string,
    confidence: Confidence,
    extra: { whom?: WhomKey; family?: FamilyKey } = {},
  ) => {
    const irregular = !extra.whom && !extra.family ? d.irregular?.[when]?.[who] : undefined;
    forms.push({
      id: swahiliId(
        `verb-form:${d.infinitive}:${who}:${when}:${extra.whom ?? '-'}:${extra.family ?? '-'}`,
      ),
      verb_id: verbId,
      who,
      when,
      whom: extra.whom ?? null,
      family: extra.family ?? null,
      ending: when === 'wish' ? 'e' : 'a',
      word: irregular ?? word,
      en: english,
      level,
      status: 'ai_draft',
      source: SOURCE,
      confidence: irregular ? 'medium' : confidence,
    });
  };
  const subjects = d.it ? [...PERSONS, ...IT] : PERSONS;
  const levelOf: Partial<Record<WhenKey, number>> = {
    now: 1,
    future: 2,
    narrative: 2,
    recent: 4,
    past: 4,
  };
  for (const when of ['now', 'future', 'narrative', 'recent', 'past'] as const) {
    for (const who of subjects) {
      // A monosyllabic or ku- verb drops its ku after ka (nikaja, nikaenda).
      add(
        who,
        when,
        levelOf[when]!,
        `${SUBJECT[who]}${TENSE[when]}${d.root}a`,
        tenseEnglish(d, who, when),
        'high',
      );
    }
  }
  if (d.object) {
    for (const who of PERSONS) {
      for (const whom of WHOMS) {
        if (OVERLAPS.has(`${who}/${whom}`)) continue;
        const verb = isThird(who) ? d.object.third : d.object.plain;
        add(
          who,
          'now',
          3,
          `${SUBJECT[who]}na${join(OBJECT[whom], d.root)}a`,
          `${PRONOUN[who]} ${verb} ${OBJECT_EN[whom]}`,
          'high',
          { whom },
        );
      }
    }
  }
  for (const [family, f] of Object.entries(d.families ?? {}) as [FamilyKey, Family][]) {
    const who = family === 'ana' ? (['1pl', '2pl', '3pl'] as WhoKey[]) : PERSONS;
    for (const w of who) {
      add(
        w,
        'now',
        5,
        `${SUBJECT[w]}na${f.stem}a`,
        `${PRONOUN[w]} ${isThird(w) ? f.third : f.plain}`,
        f.confidence,
        { family },
      );
    }
  }
  for (const who of PERSONS) {
    if (!d.skip?.includes('wish')) {
      const stem = `${d.root}e`;
      add(who, 'wish', 6, join(SUBJECT[who], stem), tenseEnglish(d, who, 'wish'), 'high');
    }
    for (const when of ['soon', 'going', 'done', 'want', 'can', 'must'] as const) {
      if (d.skip?.includes(when)) continue;
      add(
        who,
        when,
        6,
        `${SUBJECT[who]}${HELPER[when]} ${d.infinitive}`,
        tenseEnglish(d, who, when),
        when === 'soon' || when === 'must' ? 'medium' : 'high',
      );
    }
  }
});

// The narrative drops kuja's and kwenda's ku: nikaja, nikaenda.
for (const f of forms) {
  if (f.when !== 'narrative') continue;
  if (f.word.endsWith('kaja') || f.word.endsWith('kaenda')) f.confidence = 'medium';
}

const ids = new Set(forms.map((f) => f.id));
if (ids.size !== forms.length) throw new Error('Two forms share an ID');

writeFileSync(
  OUT,
  JSON.stringify(
    {
      _note:
        'Swahili Verb Builder (decision 293). AI DRAFT, not yet checked by a Swahili speaker. Built by scripts/swahili/draft-verbs.ts; edit it there, not here.',
      verbs,
      verb_forms: forms,
    },
    null,
    2,
  ) + '\n',
);
console.log(`Wrote ${verbs.length} verbs and ${forms.length} forms`);
