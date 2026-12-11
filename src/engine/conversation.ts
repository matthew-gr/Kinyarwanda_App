// Conversations (decision 215; learner feedback: rule-based conversation practice with no paid
// services). Pure functions: no React, no storage, no clock.
//
// Each level is a short exchange: the app speaks, the learner replies. Levels build on each
// other twice over: the topics grow from greetings to a whole conversation, reusing what came
// before, and the replies go from picking one (levels 1 and 2), to building it from word tiles
// (3 and 4), to typing it (5 on). A role card (name, home town, job, children, what to buy)
// is dealt each time, and the replies have to fit it, so a level plays out differently each
// time.
//
// AI DRAFT. Written by Claude from the course's phrases where it could, not yet checked by a
// native speaker.

import { pickOne, shuffle, type Rng } from './random';

export type ReplyMode = 'choose' | 'build' | 'type';

/** Facts of the learner's role, dealt for each play. */
export interface Role {
  name: string;
  otherName: string;
  place: string;
  otherPlace: string;
  children: { rw: string; en: string };
  job: { rw: string; en: string };
  item: { rw: string; en: string };
  /** Fruit or vegetables to buy at the market (level 8). */
  produce: { rw: string; en: string };
}

/** A turn as written, with {name}-style slots filled from the role. */
interface TurnSpec {
  them: string;
  themEn: string;
  /** Accepted replies; the first is the one shown and built from tiles. */
  replies: string[];
  replyEn: string;
  /** Wrong replies to pick from (choose), and whose words become extra tiles (build). */
  wrong: string[];
}

export interface Level {
  number: number;
  title: string;
  /** What it practises. */
  goal: string;
  mode: ReplyMode;
  turns: TurnSpec[];
}

export interface Turn {
  them: string;
  themEn: string;
  replies: string[];
  replyEn: string;
  wrong: string[];
}

const NAMES = ['Aline', 'Eric', 'Grace', 'Jean', 'Diane', 'Patrick', 'Claudine', 'Olivier'];
const PLACES = ['Kigali', 'Huye', 'Musanze', 'Rubavu', 'Rusizi', 'Nyagatare'];
const CHILDREN = [
  { rw: 'umwana umwe', en: 'one child' },
  { rw: 'abana babiri', en: 'two children' },
  { rw: 'abana batatu', en: 'three children' },
];
const JOBS = [
  { rw: 'umwarimu', en: 'a teacher' },
  { rw: 'umuganga', en: 'a doctor' },
  { rw: 'umuhinzi', en: 'a farmer' },
  { rw: 'umunyeshuri', en: 'a student' },
];
const ITEMS = [
  { rw: 'umugati', en: 'bread' },
  { rw: 'amazi', en: 'water' },
  { rw: 'icyayi', en: 'tea' },
  { rw: 'amata', en: 'milk' },
];

const PRODUCE = [
  { rw: 'inyanya', en: 'tomatoes' },
  { rw: 'ibirayi', en: 'potatoes' },
  { rw: 'imineke', en: 'bananas' },
  { rw: 'amacunga', en: 'oranges' },
  { rw: 'karoti', en: 'carrots' },
  { rw: 'ibitoki', en: 'cooking bananas' },
];

export function dealRole(rng: Rng): Role {
  const [name, otherName] = shuffle(NAMES, rng) as [string, string];
  const [place, otherPlace] = shuffle(PLACES, rng) as [string, string];
  return {
    name,
    otherName,
    place,
    otherPlace,
    children: pickOne(CHILDREN, rng),
    job: pickOne(JOBS, rng),
    item: pickOne(ITEMS, rng),
    produce: pickOne(PRODUCE, rng),
  };
}

/**
 * The role in English, for the card shown before a level: only the facts its lines use
 * (learner feedback of 1 December, decision 237: a card full of facts the talk never needed
 * read as having little to do with it). Empty when the level uses none.
 */
export function roleText(r: Role, level?: Level): string {
  const text = level
    ? level.turns.flatMap((t) => [t.them, t.themEn, t.replyEn, ...t.replies]).join(' ')
    : '{name} {place} {job} {children} {item}';
  const uses = (slot: string) => text.includes(`{${slot}}`) || text.includes(`{${slot}En}`);
  const out: string[] = [];
  const name = uses('name');
  const place = uses('place');
  if (name && place) out.push(`You are ${r.name}, from ${r.place}.`);
  else if (name) out.push(`You are ${r.name}.`);
  else if (place) out.push(`You are from ${r.place}.`);
  const job = uses('job');
  const children = uses('children');
  if (job && children) out.push(`You are ${r.job.en}, with ${r.children.en}.`);
  else if (job) out.push(`You are ${r.job.en}.`);
  else if (children) out.push(`You have ${r.children.en}.`);
  if (uses('item')) out.push(`You want to buy ${r.item.en}.`);
  if (uses('produce')) out.push(`You want a kilo of ${r.produce.en}.`);
  return out.join(' ');
}

const GREETINGS: TurnSpec[] = [
  {
    them: 'Mwaramutse!',
    themEn: 'Good morning!',
    replies: ['Mwaramutse!', 'Mwaramutse neza!'],
    replyEn: 'Good morning!',
    wrong: ['Murabeho!', 'Ijoro ryiza!'],
  },
  {
    them: 'Amakuru yawe?',
    themEn: 'How are you?',
    replies: ['Ni meza, murakoze.', 'Ni meza.', 'Ni byiza.'],
    replyEn: 'Fine, thank you.',
    wrong: ['Ni kure.', 'Sinzi.'],
  },
];

const FAREWELL: TurnSpec = {
  them: 'Tuzabonana!',
  themEn: 'See you later!',
  replies: ['Murabeho!', 'Tuzabonana!'],
  replyEn: 'Goodbye!',
  wrong: ['Mwaramutse!', 'Ndaje.'],
};

const INTRODUCTIONS: TurnSpec[] = [
  {
    them: 'Witwa nde?',
    themEn: 'What is your name?',
    replies: ['Nitwa {name}.'],
    replyEn: 'My name is {name}.',
    wrong: ['Nitwa {otherName}.', 'Ntuye i {place}.'],
  },
  {
    them: 'Uturuka he?',
    themEn: 'Where are you from?',
    replies: ['Nturuka i {place}.'],
    replyEn: 'I come from {place}.',
    wrong: ['Nturuka i {otherPlace}.', 'Nitwa {name}.'],
  },
];

const FAMILY: TurnSpec[] = [
  {
    them: 'Ufite abana?',
    themEn: 'Do you have children?',
    replies: ['Mfite {children}.', 'Yego, mfite {children}.'],
    replyEn: 'I have {childrenEn}.',
    wrong: ['Ndi {job}.', 'Ntuye i {place}.'],
  },
  {
    them: 'Ukora iki?',
    themEn: 'What do you do (for work)?',
    replies: ['Ndi {job}.'],
    replyEn: 'I am {jobEn}.',
    wrong: ['Mfite {children}.', 'Nitwa {name}.'],
  },
  {
    them: 'Utuye he?',
    themEn: 'Where do you live?',
    replies: ['Ntuye i {place}.'],
    replyEn: 'I live in {place}.',
    wrong: ['Ntuye i {otherPlace}.', 'Ndi {job}.'],
  },
];

const SHOPPING: TurnSpec[] = [
  {
    them: 'Murakaza neza! Mushaka iki?',
    themEn: 'Welcome! What would you like?',
    replies: ['Ndashaka {item}.'],
    replyEn: 'I want {itemEn}.',
    wrong: ['Ndashaka kujya i {place}.', 'Ndahaze.'],
  },
  {
    them: 'Ni amafaranga igihumbi.',
    themEn: 'It’s a thousand francs.',
    replies: ['Birahenze. Gabanyaho gato.', 'Birahenze.', 'Gabanyaho gato.'],
    replyEn: 'That’s expensive. Bring the price down a little.',
    wrong: ['Ni hafi.', 'Mfite inyota.'],
  },
  {
    them: 'Ni byiza. Ni magana atanu.',
    themEn: 'All right. It’s five hundred.',
    replies: ['Ndashaka kwishyura.', 'Ni byiza, ndashaka kwishyura.'],
    replyEn: 'I want to pay.',
    wrong: ['Nta kibazo mfite.', 'Ndarwaye.'],
  },
  {
    them: 'Murakoze cyane!',
    themEn: 'Thank you very much!',
    replies: ['Murakoze namwe!', 'Murakoze!'],
    replyEn: 'Thank you too!',
    wrong: ['Mbabarira!', 'Sinumva.'],
  },
];

const GETTING_AROUND: TurnSpec[] = [
  {
    them: 'Ushaka kujya he?',
    themEn: 'Where do you want to go?',
    replies: ['Ndashaka kujya i {otherPlace}.', 'Unjyane i {otherPlace}.'],
    replyEn: 'I want to go to {otherPlace}.',
    wrong: ['Ntuye i {place}.', 'Ndashaka {item}.'],
  },
  {
    them: 'Ni kure.',
    themEn: 'It’s far.',
    replies: ['Ni angahe?', 'Ni amafaranga angahe?'],
    replyEn: 'How much is it?',
    wrong: ['Ni hafi.', 'Ndahaze.'],
  },
  {
    them: 'Ni amafaranga ibihumbi bitanu.',
    themEn: 'It’s five thousand francs.',
    replies: ['Ni byiza.', 'Yego.', 'Ni byo.'],
    replyEn: 'All right.',
    wrong: ['Ni meza.', 'Mfite abana.'],
  },
  {
    them: 'Twageze. Duhagarare he?',
    themEn: 'We’re here. Where shall we stop?',
    replies: ['Hagarara hano.'],
    replyEn: 'Stop here.',
    wrong: ['Kata ibumoso.', 'Jya imbere.'],
  },
];

const VISITING: TurnSpec[] = [
  {
    them: 'Murakaza neza! Murisanga.',
    themEn: 'Welcome! Make yourself at home.',
    replies: ['Murakoze cyane.', 'Murakoze.'],
    replyEn: 'Thank you very much.',
    wrong: ['Murabeho.', 'Ndarwaye.'],
  },
  {
    them: 'Ushaka icyayi?',
    themEn: 'Would you like tea?',
    replies: ['Yego, ndashaka icyayi.', 'Yego.', 'Ndashaka icyayi.', 'Yego, murakoze.'],
    replyEn: 'Yes, I’d like tea.',
    wrong: ['Ndashaka kwishyura.', 'Ni kure.'],
  },
  {
    them: 'Ibiryo biraryoshye?',
    themEn: 'Is the food good?',
    replies: ['Ibiryo biraryoshye.', 'Yego, biraryoshye.', 'Biraryoshye.'],
    replyEn: 'The food is delicious.',
    wrong: ['Birahenze.', 'Mfite inzara.'],
  },
  {
    them: 'Ushaka ibindi?',
    themEn: 'Would you like more?',
    replies: ['Oya, murakoze. Ndahaze.', 'Oya, murakoze.', 'Ndahaze.', 'Oya, ndahaze.'],
    replyEn: 'No, thank you. I’m full.',
    wrong: ['Mfite inzara.', 'Ndaje.'],
  },
];

// Three conversations from learner feedback of 10 December, in place of "Feeling unwell".

/** Getting to know someone: the learner asks the questions. */
const GETTING_TO_KNOW: TurnSpec[] = [
  {
    them: 'Muraho!',
    themEn: 'Hello!',
    replies: ['Muraho! Witwa nde?', 'Witwa nde?'],
    replyEn: 'Hello! What is your name?',
    wrong: ['Nitwa {name}.', 'Murabeho!'],
  },
  {
    them: 'Nitwa {otherName}. Nawe se?',
    themEn: 'My name is {otherName}. And you?',
    replies: ['Nitwa {name}.'],
    replyEn: 'My name is {name}.',
    wrong: ['Nitwa {otherName}.', 'Witwa nde?'],
  },
  {
    them: 'Nishimiye kukumenya.',
    themEn: 'Nice to meet you.',
    replies: ['Nanjye. Utuye he?', 'Utuye he?', 'Nanjye nishimiye kukumenya. Utuye he?'],
    replyEn: 'Me too. Where do you live?',
    wrong: ['Ntuye i {place}.', 'Witwa nde?'],
  },
  {
    them: 'Ntuye i {otherPlace}.',
    themEn: 'I live in {otherPlace}.',
    replies: ['Ukora iki?', 'Ukora akazi ki?'],
    replyEn: 'What do you do (for work)?',
    wrong: ['Ndi {job}.', 'Utuye he?'],
  },
  {
    them: 'Ndi umuhinzi.',
    themEn: 'I am a farmer.',
    replies: ['Urubatse?', 'Urashatse?', 'Warashatse?'],
    replyEn: 'Are you married?',
    wrong: ['Ukora iki?', 'Mfite {children}.'],
  },
  {
    them: 'Yego, ndubatse.',
    themEn: 'Yes, I am married.',
    replies: ['Ufite abana bangahe?', 'Ufite abana?'],
    replyEn: 'How many children do you have?',
    wrong: ['Mfite {children}.', 'Urubatse?'],
  },
  {
    them: 'Mfite abana batatu.',
    themEn: 'I have three children.',
    replies: ['Ni byiza.', 'Ni byiza cyane.'],
    replyEn: 'That’s good.',
    wrong: ['Birahenze.', 'Ndahaze.'],
  },
];

/** Buying fruit and vegetables by the kilo, with a bit of bargaining. */
const PRODUCE_MARKET: TurnSpec[] = [
  {
    them: 'Mwiriwe! Murashaka iki?',
    themEn: 'Good afternoon! What would you like?',
    replies: ['Mwiriwe! Ndashaka {produce}.', 'Ndashaka {produce}.'],
    replyEn: 'Good afternoon! I want {produceEn}.',
    wrong: ['Ndashaka {item}.', 'Ndahaze.'],
  },
  {
    them: 'Murashaka ibiro bingahe?',
    themEn: 'How many kilos do you want?',
    replies: ['Ndashaka ikiro kimwe.', 'Ikiro kimwe.'],
    replyEn: 'One kilo.',
    wrong: ['Ni kure.', 'Ndashaka kwishyura.'],
  },
  {
    them: 'Ikiro ni amafaranga magana atanu.',
    themEn: 'A kilo is five hundred francs.',
    replies: ['Birahenze. Gabanyaho gato.', 'Birahenze.', 'Gabanyaho gato.'],
    replyEn: 'That’s expensive. Bring the price down a little.',
    wrong: ['Ni hafi.', 'Mfite inyota.'],
  },
  {
    them: 'Ni byiza, magana ane.',
    themEn: 'All right, four hundred.',
    replies: ['Mufite ibitunguru?'],
    replyEn: 'Do you have onions?',
    wrong: ['Ndarwaye.', 'Witwa nde?'],
  },
  {
    them: 'Yego, turabifite.',
    themEn: 'Yes, we have them.',
    replies: ['Mpa bibiri.', 'Ndashaka bibiri.'],
    replyEn: 'Give me two.',
    wrong: ['Mpa babiri.', 'Ndahaze.'],
  },
  {
    them: 'Byose ni amafaranga magana atanu.',
    themEn: 'All of it is five hundred francs.',
    replies: ['Ngaya amafaranga.', 'Murakoze, ngaya amafaranga.'],
    replyEn: 'Here’s the money.',
    wrong: ['Birahenze.', 'Ni kure.'],
  },
  {
    them: 'Murakoze! Muzagaruke.',
    themEn: 'Thank you! Come again.',
    replies: ['Murakoze namwe!', 'Murakoze!', 'Murabeho!'],
    replyEn: 'Thank you too!',
    wrong: ['Mwaramutse!', 'Sinumva.'],
  },
];

/**
 * Having documents printed: black and white at 100 francs a page, colour at 200, some on one
 * side and some on both.
 */
const PRINTING: TurnSpec[] = [
  {
    them: 'Muraho! Nabafasha iki?',
    themEn: 'Hello! How can I help you?',
    replies: ['Ndashaka gucapisha impapuro.', 'Muraho! Ndashaka gucapisha impapuro.'],
    replyEn: 'I’d like to have some pages printed.',
    wrong: ['Ndashaka {item}.', 'Ndarwaye.'],
  },
  {
    them: 'Ni impapuro zingahe?',
    themEn: 'How many pages?',
    replies: ['Impapuro icumi.', 'Icumi.'],
    replyEn: 'Ten pages.',
    wrong: ['Ikiro kimwe.', 'Ni kure.'],
  },
  {
    them: 'Umukara n’umweru cyangwa amabara?',
    themEn: 'Black and white or colour?',
    replies: ['Eshanu z’umukara n’umweru, eshanu z’amabara.'],
    replyEn: 'Five in black and white, five in colour.',
    wrong: ['Ni byiza.', 'Ni amabara.'],
  },
  {
    them: 'Ku ruhande rumwe cyangwa ku mpande zombi?',
    themEn: 'On one side or on both sides?',
    replies: [
      'Iz’amabara ku ruhande rumwe, izindi ku mpande zombi.',
      'Iz’amabara ku ruhande rumwe.',
    ],
    replyEn: 'The colour ones on one side, the others on both sides.',
    wrong: ['Ku mpande zombi.', 'Impapuro icumi.'],
  },
  {
    them: 'Umukara n’umweru ni ijana ku rupapuro, amabara ni magana abiri.',
    themEn: 'Black and white is a hundred a page, colour is two hundred.',
    replies: ['Byose ni angahe?', 'Byose ni amafaranga angahe?'],
    replyEn: 'How much is it all?',
    wrong: ['Ni kure.', 'Ndahaze.'],
  },
  {
    them: 'Ni igihumbi na magana atanu.',
    themEn: 'It’s one thousand five hundred.',
    replies: ['Ngaya amafaranga.', 'Ni byiza. Ngaya amafaranga.'],
    replyEn: 'Here’s the money.',
    wrong: ['Birahenze.', 'Mfite inzara.'],
  },
  {
    them: 'Murakoze cyane!',
    themEn: 'Thank you very much!',
    replies: ['Murakoze namwe!', 'Murakoze!'],
    replyEn: 'Thank you too!',
    wrong: ['Mbabarira!', 'Sinumva.'],
  },
];

export const LEVELS: readonly Level[] = [
  {
    number: 1,
    title: 'Greetings',
    goal: 'Greet someone, say how you are, and say goodbye.',
    mode: 'choose',
    turns: [
      ...GREETINGS,
      {
        them: 'Murakaza neza.',
        themEn: 'Welcome.',
        replies: ['Murakoze.', 'Murakoze cyane.'],
        replyEn: 'Thank you.',
        wrong: ['Mbabarira.', 'Ni kure.'],
      },
      FAREWELL,
    ],
  },
  {
    number: 2,
    title: 'Meeting someone',
    goal: 'Greet, then give your name and where you are from.',
    mode: 'choose',
    turns: [
      ...GREETINGS,
      ...INTRODUCTIONS,
      {
        them: 'Nishimiye kukumenya.',
        themEn: 'Nice to meet you.',
        replies: ['Nanjye nishimiye kukumenya.', 'Nanjye.'],
        replyEn: 'Nice to meet you too.',
        wrong: ['Ni kure?', 'Ndahaze.'],
      },
    ],
  },
  {
    number: 3,
    title: 'Family, work and home',
    goal: 'Say your name, your children, your work and where you live.',
    mode: 'build',
    turns: [INTRODUCTIONS[0]!, ...FAMILY, FAREWELL],
  },
  {
    number: 4,
    title: 'At the market',
    goal: 'Greet the seller, ask for something, bargain and pay.',
    mode: 'build',
    turns: [GREETINGS[0]!, ...SHOPPING],
  },
  {
    number: 5,
    title: 'Taking a moto',
    goal: 'Say where you want to go, ask the price and say where to stop.',
    mode: 'type',
    turns: [GREETINGS[0]!, ...GETTING_AROUND],
  },
  {
    number: 6,
    title: 'Visiting a family',
    goal: 'Thank your hosts, accept tea, praise the food and say you are full.',
    mode: 'type',
    turns: [GREETINGS[1]!, ...VISITING, FAREWELL],
  },
  {
    number: 7,
    title: 'Getting to know someone',
    goal: 'Ask their name, where they live, their work, whether they are married and how many children they have.',
    mode: 'type',
    turns: GETTING_TO_KNOW,
  },
  {
    number: 8,
    title: 'Fruit and vegetables',
    goal: 'Ask for a kilo, bargain, ask for something more and pay.',
    mode: 'type',
    turns: PRODUCE_MARKET,
  },
  {
    number: 9,
    title: 'Printing documents',
    goal: 'Have pages printed: how many, black and white or colour, one side or both, and the price.',
    mode: 'type',
    turns: PRINTING,
  },
  {
    number: 10,
    title: 'A whole conversation',
    goal: 'Everything so far: greet, introduce yourself, talk about family and work, say goodbye.',
    mode: 'type',
    turns: [...GREETINGS, ...INTRODUCTIONS, ...FAMILY, FAREWELL],
  },
];

// ---------------------------------------------------------------------------------------------
// More tracks (decision 220; learner feedback of 30 November: a proverb mode and an evangelist
// mode). Each builds level by level the same way: pick, then build, then type.

/** The situation said, and the proverb that answers it (decision 209's proverbs). */
const PROVERB_SITUATIONS: [them: string, themEn: string, proverb: string, proverbEn: string][] = [
  [
    'Akazi ni kenshi, sinshobora kugakora jyenyine.',
    'There’s a lot of work; I can’t do it alone.',
    'Inkingi imwe ntigera inzu.',
    'One pillar can’t hold up a house.',
  ],
  [
    'Turi benshi, dufatanye!',
    'There are many of us, let’s work together!',
    'Abishyize hamwe nta kibananira.',
    'Those who join together, nothing defeats them.',
  ],
  [
    'Ndihuta cyane.',
    'I’m in a great hurry.',
    'Buhoro buhoro ni rwo rugendo.',
    'Slowly, slowly is how you travel far.',
  ],
  [
    'Umwana wanjye ni muto, ndamwigisha ubu.',
    'My child is small; I’m teaching him now.',
    'Igiti kigororwa kikiri gito.',
    'A tree is straightened while it is young.',
  ],
  [
    'Nahaye umuturanyi ibiryo.',
    'I gave my neighbour food.',
    'Gutanga ni ukubika.',
    'Giving is saving.',
  ],
  [
    'Ndashaka kumenya isi, nzagenda.',
    'I want to know the world; I will travel.',
    'Akanyoni katagurutse ntikamenya iyo bweze.',
    'A bird that doesn’t fly doesn’t know where the grain is ripe.',
  ],
  [
    'Sinzi ibizaba ejo.',
    'I don’t know what will happen tomorrow.',
    'Inzira ntibwira umugenzi.',
    'The road doesn’t tell the traveller what is ahead.',
  ],
  [
    'Ndashaka inka, nzakora cyane.',
    'I want cows; I will work hard.',
    'Ushaka inka aryama nkazo.',
    'One who wants cows sleeps like them.',
  ],
  [
    'Nagiye gusura inshuti yanjye.',
    'I went to visit my friend.',
    'Ifuni ibagara ubucuti ni akarenge.',
    'The hoe that weeds a friendship is the foot.',
  ],
  [
    'Ndazigama amafaranga y’ubusaza bwanjye.',
    'I’m saving money for my old age.',
    'Akabando k’iminsi gacibwa kare.',
    'The walking stick for old age is cut early.',
  ],
  [
    'Tubanye neza, ariko rimwe na rimwe turatongana.',
    'We get on well, but sometimes we quarrel.',
    'Nta zibana zidakomanya amahembe.',
    'Cows that live together will knock horns.',
  ],
  [
    'Nkeneye inama yawe.',
    'I need your advice.',
    'Umutwe umwe ntiwigira inama.',
    'One head can’t advise itself.',
  ],
];

/** Two different picks from `n` others, fixed for proverb `i`. */
function twoOthers(i: number, n: number): [number, number] {
  const a = (i * 5 + 1) % n;
  const b = (i * 7 + 3) % n;
  return [a, b === a ? (a + 1) % n : b];
}

/** A situation as a turn: the proverb is the reply, other proverbs the wrong ones. */
function proverbTurn(i: number): TurnSpec {
  const [them, themEn, proverb, proverbEn] = PROVERB_SITUATIONS[i]!;
  const others = PROVERB_SITUATIONS.filter((_, k) => k !== i);
  return {
    them,
    themEn,
    replies: [proverb],
    replyEn: proverbEn,
    wrong: twoOthers(i, others.length).map((k) => others[k]![2]),
  };
}

/** A proverb started, to finish: the reply is the rest of it. */
function proverbEnding(i: number): TurnSpec {
  const [, , proverb, proverbEn] = PROVERB_SITUATIONS[i]!;
  const words = proverb.split(' ');
  const cut = Math.max(1, Math.floor(words.length / 2));
  const others = PROVERB_SITUATIONS.filter((_, k) => k !== i).map((x) => x[2].split(' '));
  return {
    them: `${words.slice(0, cut).join(' ')} …`,
    themEn: `Finish the proverb: ${proverbEn}`,
    replies: [words.slice(cut).join(' ')],
    replyEn: proverbEn,
    wrong: twoOthers(i, others.length).map((k) => {
      const o = others[k]!;
      return o.slice(Math.max(1, Math.floor(o.length / 2))).join(' ');
    }),
  };
}

export const PROVERB_LEVELS: readonly Level[] = [
  {
    number: 1,
    title: 'Proverbs for working together',
    goal: 'Answer with the proverb that fits what your friend says.',
    mode: 'choose',
    turns: [0, 1, 11, 10].map(proverbTurn),
  },
  {
    number: 2,
    title: 'Proverbs for patience and the future',
    goal: 'Answer with the proverb that fits: patience, children, saving, the road ahead.',
    mode: 'choose',
    turns: [2, 3, 9, 6, 4].map(proverbTurn),
  },
  {
    number: 3,
    title: 'Build the proverb',
    goal: 'Build the fitting proverb from its words.',
    mode: 'build',
    turns: [7, 8, 5, 0, 2].map(proverbTurn),
  },
  {
    number: 4,
    title: 'Finish the proverb',
    goal: 'Your friend starts a proverb; type the rest of it.',
    mode: 'type',
    turns: [0, 1, 2, 3, 4, 8, 11].map(proverbEnding),
  },
];

export const EVANGELIST_LEVELS: readonly Level[] = [
  {
    number: 1,
    title: 'An invitation',
    goal: 'Greet someone, say who you are, and invite them to church.',
    mode: 'choose',
    turns: [
      {
        them: 'Mwaramutse!',
        themEn: 'Good morning!',
        replies: ['Mwaramutse! Amakuru yawe?', 'Mwaramutse!'],
        replyEn: 'Good morning! How are you?',
        wrong: ['Murabeho!', 'Ndarwaye.'],
      },
      {
        them: 'Ni meza. Uri nde?',
        themEn: 'Fine. Who are you?',
        replies: ['Nitwa {name}. Ndi umukristo.', 'Nitwa {name}.'],
        replyEn: 'My name is {name}. I am a Christian.',
        wrong: ['Nitwa {otherName}.', 'Ndashaka {item}.'],
      },
      {
        them: 'Ugiye he?',
        themEn: 'Where are you going?',
        replies: ['Ngiye mu rusengero.'],
        replyEn: 'I’m going to church.',
        wrong: ['Ngiye ku isoko.', 'Ngiye ku bitaro.'],
      },
      {
        them: 'Urusengero rwawe ruri he?',
        themEn: 'Where is your church?',
        replies: ['Ruri hafi. Uze tujyane!', 'Ruri hafi.'],
        replyEn: 'It’s near. Come, let’s go together!',
        wrong: ['Ni kure cyane, sinzajyayo.', 'Ndahaze.'],
      },
    ],
  },
  {
    number: 2,
    title: 'A verse to share',
    goal: 'Talk about reading the Bible and share a verse.',
    mode: 'choose',
    turns: [
      {
        them: 'Usoma Bibiliya?',
        themEn: 'Do you read the Bible?',
        replies: ['Yego, nsoma Bibiliya buri munsi.', 'Yego.'],
        replyEn: 'Yes, I read the Bible every day.',
        wrong: ['Oya, ndarwaye.', 'Ndashaka icyayi.'],
      },
      {
        them: 'Ni uwuhe murongo ukunda?',
        themEn: 'Which verse do you like?',
        replies: ['Imana ni urukundo.'],
        replyEn: 'God is love.',
        wrong: ['Imana ni kure.', 'Ndi umwarimu.'],
      },
      {
        them: 'Bivuga iki?',
        themEn: 'What does it mean?',
        replies: ['Imana idukunda twese.'],
        replyEn: 'God loves us all.',
        wrong: ['Ndashaka kwishyura.', 'Ntuye i {place}.'],
      },
      {
        them: 'Ni byiza cyane.',
        themEn: 'That’s very good.',
        replies: ['Imana iguhe umugisha!'],
        replyEn: 'God bless you!',
        wrong: ['Birahenze!', 'Ndahaze!'],
      },
    ],
  },
  {
    number: 3,
    title: 'Praying for someone',
    goal: 'Comfort someone who is sick and offer to pray for them.',
    mode: 'build',
    turns: [
      {
        them: 'Ndarwaye.',
        themEn: 'I’m sick.',
        replies: ['Ihangane. Reka nkusengere.'],
        replyEn: 'I’m sorry. Let me pray for you.',
        wrong: ['Ndashaka umugati.', 'Ni amafaranga igihumbi.'],
      },
      {
        them: 'Yego, urakoze.',
        themEn: 'Yes, thank you.',
        replies: ['Mana, mufashe.'],
        replyEn: 'God, help him (or her).',
        wrong: ['Mfite inzara.', 'Ntuye i {place}.'],
      },
      {
        them: 'Amina.',
        themEn: 'Amen.',
        replies: ['Imana ishimwe.'],
        replyEn: 'Praise God.',
        wrong: ['Ni kure cyane.', 'Ndashaka kujya i {otherPlace}.'],
      },
      {
        them: 'Murakoze cyane.',
        themEn: 'Thank you very much.',
        replies: ['Komera! Imana iguhe umugisha.', 'Komera!'],
        replyEn: 'Be strong! God bless you.',
        wrong: ['Murabeho, ndahaze.', 'Ndi {job}.'],
      },
    ],
  },
  {
    number: 4,
    title: 'Who is Jesus?',
    goal: 'Answer questions about Jesus and invite someone to come on Sunday.',
    mode: 'type',
    turns: [
      {
        them: 'Yesu ni nde?',
        themEn: 'Who is Jesus?',
        replies: ['Yesu ni Umwana w’Imana.'],
        replyEn: 'Jesus is the Son of God.',
        wrong: ['Yesu ni umwarimu.', 'Ni kure.'],
      },
      {
        them: 'Yaje gukora iki?',
        themEn: 'What did he come to do?',
        replies: ['Yaje kudukiza.'],
        replyEn: 'He came to save us.',
        wrong: ['Yaje kurya.', 'Yaje i Kigali.'],
      },
      {
        them: 'Nakora iki?',
        themEn: 'What should I do?',
        replies: ['Mwizere.', 'Wizere Yesu.'],
        replyEn: 'Believe in him.',
        wrong: ['Ndahaze.', 'Ndarwaye.'],
      },
      {
        them: 'Ndashaka kumenya byinshi.',
        themEn: 'I want to know more.',
        replies: ['Uze mu rusengero ku cyumweru.', 'Uze ku cyumweru.'],
        replyEn: 'Come to church on Sunday.',
        wrong: ['Ndashaka kwishyura.', 'Mfite abana babiri.'],
      },
    ],
  },
];

export interface Track {
  id: 'everyday' | 'proverbs' | 'evangelist';
  title: string;
  levels: readonly Level[];
}

export const TRACKS: readonly Track[] = [
  { id: 'everyday', title: 'Everyday', levels: LEVELS },
  { id: 'proverbs', title: 'Proverbs', levels: PROVERB_LEVELS },
  { id: 'evangelist', title: 'Sharing your faith', levels: EVANGELIST_LEVELS },
];

/** Where a level's best score is kept: everyday levels by their number, as before 0.23.0. */
export const levelKey = (track: Track['id'], number: number) =>
  track === 'everyday' ? String(number) : `${track}:${number}`;

/** Fills a line's slots from the role. */
export function fill(text: string, r: Role): string {
  return text
    .replaceAll('{name}', r.name)
    .replaceAll('{otherName}', r.otherName)
    .replaceAll('{place}', r.place)
    .replaceAll('{otherPlace}', r.otherPlace)
    .replaceAll('{childrenEn}', r.children.en)
    .replaceAll('{children}', r.children.rw)
    .replaceAll('{jobEn}', r.job.en)
    .replaceAll('{job}', r.job.rw)
    .replaceAll('{itemEn}', r.item.en)
    .replaceAll('{item}', r.item.rw)
    .replaceAll('{produceEn}', r.produce.en)
    .replaceAll('{produce}', r.produce.rw);
}

/** A level's turns with the role filled in. */
export const levelTurns = (level: Level, r: Role): Turn[] =>
  level.turns.map((t) => ({
    them: fill(t.them, r),
    themEn: fill(t.themEn, r),
    replies: t.replies.map((x) => fill(x, r)),
    replyEn: fill(t.replyEn, r),
    wrong: t.wrong.map((x) => fill(x, r)),
  }));

/** A reply as compared: lower case, one kind of apostrophe, no punctuation, single spaces. */
export const normalize = (s: string) =>
  s
    .toLowerCase()
    .replaceAll('’', "'")
    .replace(/[.,!?;:…]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Whether a typed or built reply is one of the accepted ones. */
export const accepts = (turn: Turn, reply: string) =>
  turn.replies.some((r) => normalize(r) === normalize(reply));

/** The replies to pick from: the first accepted one and the wrong ones. */
export const choices = (turn: Turn, rng: Rng) => shuffle([turn.replies[0]!, ...turn.wrong], rng);

/** Word tiles for building the reply: its words, and two from the wrong replies. */
export function tiles(turn: Turn, rng: Rng): string[] {
  const words = turn.replies[0]!.split(' ');
  const own = new Set(words.map(normalize));
  const extra = shuffle(
    [...new Set(turn.wrong.flatMap((w) => w.split(' ')))].filter((w) => !own.has(normalize(w))),
    rng,
  ).slice(0, 2);
  return shuffle([...words, ...extra], rng);
}

/** A level is passed with this share of replies right first time. */
export const PASS_SHARE = 0.8;
