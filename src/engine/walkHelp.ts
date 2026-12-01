// Help in the walk's conversations, from what the Conversations module already has (decision
// 239; learner feedback of 1 December: what of the faith track would help the walk). Pure.
//
// - Rules from the faith track: there, someone asks and the learner answers; on the walk, the
//   learner's answer becomes a rule whose reply is that someone's next line.
// - 💡 Ideas: two or three things to say to the line just heard, from both tracks and a short
//   list of the walk's own.

import { TRACKS } from './conversation';
import { normalise } from './walkRules';

const free = (text: string) => !text.includes('{');

/** The walk's own ideas, by words in what was just said; the first that fits is used. */
const OWN: readonly [string, readonly string[]][] = [
  ['urashaka iki', ['Ufite iki?', 'Ndashaka avoka eshatu.']],
  ['hari ikindi', ['Oya, ni ibyo gusa.', 'Ni angahe byose hamwe?']],
  ['nguhe umufuka', ['Urakoze, sinkeneye umufuka.', 'Byose ubishyire muri uyu mufuka.']],
  [
    'amafaranga',
    [
      'Ni angahe byose hamwe?',
      'Nimero yawe ya MoMo ni iyihe?',
      'Ufite ivunjisha ry’ibihumbi bitanu?',
    ],
  ],
  ['mfite avoka', ['Avoka ni angahe?', 'Ndashaka avoka eshatu.']],
  ['ubwiriza', ['Yego, ndabwiriza.', 'Yesu agukunda.']],
  ['usengera he', ['Nsengera mu rusengero.']],
  ['nkore iki ngo nkizwe', ['Izere Yesu.']],
  ['mbwira byinshi', ['Yesu yapfuye ku bw’ibyaha byacu.', 'Nshobora kugusengera?']],
  ['nsengera', ['Mana, mufashe.']],
  ['witwa nde', ['Nitwa …', 'Witwa nde?']],
  ['uturuka he', ['Nturuka …', 'Uturuka he?']],
  ['utuye he', ['Ntuye i …', 'Utuye he?']],
  ['ukora iki', ['Ndi …', 'Ukora iki?']],
  ['ugiye he', ['Ngiye ku isoko.', 'Ngiye mu rusengero.']],
  ['nawe se', ['Ni meza.', 'Witwa nde?']],
  ['amakuru', ['Ni meza.', 'Ni meza cyane.']],
  ['mwaramutse', ['Mwaramutse!', 'Amakuru?']],
  ['mwiriwe', ['Mwiriwe!', 'Amakuru?']],
  ['muraho', ['Muraho!', 'Amakuru?']],
];

/** What the tracks answer to each line someone says there. */
const FROM_TRACKS: ReadonlyMap<string, readonly string[]> = (() => {
  const m = new Map<string, string[]>();
  for (const track of TRACKS)
    for (const level of track.levels)
      for (const t of level.turns) {
        const key = normalise(t.them);
        const replies = t.replies.filter(free);
        if (!key || replies.length === 0) continue;
        m.set(key, [...new Set([...(m.get(key) ?? []), ...replies])]);
      }
  return m;
})();

/** Said when nothing else comes to mind. */
const ANY = ['Amakuru?', 'Murakoze.', 'Murabeho.'] as const;

/**
 * Two or three things to say to `heard` (decision 239): the walk's own ideas first, then what
 * the Conversations tracks answer to the same line, then something that always fits. "…"
 * marks where the learner goes on with their own words.
 */
export function ideasFor(heard: string): string[] {
  const n = normalise(heard);
  const own = OWN.find(([key]) => n.includes(key))?.[1] ?? [];
  const tracks = FROM_TRACKS.get(n) ?? [];
  return [...new Set([...own, ...tracks, ...ANY])].slice(0, 3);
}
