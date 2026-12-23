// Ready-made Swahili dialogs (decision 312; Matt, 23 December 2026: "let's build out the placement
// exam and the dialogues starting lines into the Swahili version as well"). Swahili has no
// conversation levels to start a dialog from, so these give a learner something whole to open,
// practise and change. Built mostly from the course's own phrases (Habari za asubuhi?, Bei gani?,
// Pinda kulia) and words. AI DRAFT, by Claude: a Swahili speaker should check every line, like the
// rest of the Swahili course. Prices are left without a currency, as they are said at a stall.
// Each ends on a line of the learner's, so practice ends with "Dialog done".

import type { StarterDialog } from '../engine/dialogs';

const line = (rw: string, en: string) => ({ rw, en });

export const SWAHILI_STARTERS: readonly StarterDialog[] = [
  {
    id: 'sw-greetings',
    title: 'Saying hello',
    goal: 'Greet someone, ask how they are, and say goodbye',
    groups: [
      {
        role: 'theyAsk',
        lines: [
          line('Habari za asubuhi?', 'Good morning, how are you?'),
          line('Habari yako?', 'How are you?'),
          line('Mambo?', 'How’s it going?'),
        ],
      },
      {
        role: 'iAnswer',
        lines: [
          line('Nzuri', 'Fine'),
          line('Nzuri sana', 'Very well'),
          line('Poa', 'Cool (the answer to Mambo?)'),
        ],
      },
      {
        role: 'iAsk',
        lines: [line('Na wewe je?', 'And you?'), line('Habari yako?', 'How are you?')],
      },
      {
        role: 'theyAnswer',
        lines: [line('Nzuri, asante', 'Fine, thank you'), line('Salama', 'Fine (peaceful)')],
      },
      {
        role: 'iSay',
        lines: [line('Tutaonana baadaye', 'See you later'), line('Kwaheri', 'Goodbye')],
      },
    ],
  },
  {
    id: 'sw-introductions',
    title: 'Introducing yourself',
    goal: 'Say your name and where you come from',
    groups: [
      {
        role: 'theyAsk',
        lines: [
          line('Jina lako nani?', 'What’s your name?'),
          line('Unaitwa nani?', 'What are you called?'),
        ],
      },
      {
        role: 'iAnswer',
        lines: [
          line('Jina langu ni {name}', 'My name is {name}'),
          line('Ninaitwa {name}', 'I’m called {name}'),
        ],
      },
      {
        role: 'iAsk',
        lines: [line('Na wewe, jina lako nani?', 'And you, what’s your name?')],
      },
      {
        role: 'theyAnswer',
        lines: [line('Jina langu ni {otherName}', 'My name is {otherName}')],
      },
      {
        role: 'iSay',
        lines: [line('Nimefurahi kukutana nawe', 'I’m glad to meet you')],
      },
      {
        role: 'theyAsk',
        lines: [line('Unatoka wapi?', 'Where are you from?')],
      },
      {
        role: 'iAnswer',
        lines: [
          line('Ninatoka Marekani', 'I’m from America'),
          line('Ninatoka Rwanda', 'I’m from Rwanda'),
        ],
      },
      {
        role: 'theySay',
        lines: [line('Unasema Kiswahili vizuri!', 'You speak Swahili well!')],
      },
      {
        role: 'iAnswer',
        lines: [
          line('Asante, ninajifunza Kiswahili', 'Thank you, I’m learning Swahili'),
          line('Kidogo tu', 'Just a little'),
        ],
      },
    ],
  },
  {
    id: 'sw-market',
    title: 'At the market',
    goal: 'Ask for something, ask the price, and bargain',
    groups: [
      {
        role: 'theyAsk',
        lines: [
          line('Karibu! Unataka nini?', 'Welcome! What would you like?'),
          line('Karibu, nikusaidie?', 'Welcome, can I help you?'),
        ],
      },
      {
        role: 'iAnswer',
        lines: [
          line('Nataka nyanya', 'I’d like tomatoes'),
          line('Nataka ndizi', 'I’d like bananas'),
          line('Nipe mkate', 'Give me bread'),
        ],
      },
      {
        role: 'iAsk',
        lines: [
          line('Bei gani?', 'How much is it?'),
          line('Ni pesa ngapi?', 'How much money is it?'),
        ],
      },
      {
        role: 'theyAnswer',
        lines: [line('Ni elfu moja', 'It’s a thousand'), line('Elfu moja tu', 'Just a thousand')],
      },
      {
        role: 'iSay',
        lines: [
          line('Ni ghali', 'It’s expensive'),
          line('Punguza bei kidogo', 'Lower the price a little'),
        ],
      },
      {
        role: 'theySay',
        lines: [
          line('Sawa, mia nane', 'All right, eight hundred'),
          line('Hapana, bei ni hiyo', 'No, that’s the price'),
        ],
      },
      {
        role: 'iSay',
        lines: [
          line('Sawa, nitanunua', 'All right, I’ll buy it'),
          line('Asante, labda kesho', 'Thank you, maybe tomorrow'),
        ],
      },
    ],
  },
  {
    id: 'sw-moto',
    title: 'A moto ride',
    goal: 'Say where you’re going, agree a price, and stop',
    groups: [
      {
        role: 'theyAsk',
        lines: [line('Unaenda wapi?', 'Where are you going?'), line('Twende wapi?', 'Where to?')],
      },
      {
        role: 'iAnswer',
        lines: [
          line('Nataka kwenda mjini', 'I want to go to town'),
          line('Nipeleke sokoni', 'Take me to the market'),
          line('Nipeleke hospitali', 'Take me to the hospital'),
        ],
      },
      {
        role: 'iAsk',
        lines: [line('Bei gani?', 'How much is it?')],
      },
      {
        role: 'theyAnswer',
        lines: [line('Elfu moja', 'A thousand'), line('Mia tano tu', 'Just five hundred')],
      },
      {
        role: 'iSay',
        lines: [line('Sawa, twende', 'All right, let’s go')],
      },
      {
        role: 'iSay',
        lines: [line('Polepole, tafadhali', 'Slowly, please')],
      },
      {
        role: 'theySay',
        lines: [line('Tumefika', 'We’re here')],
      },
      {
        role: 'iSay',
        lines: [line('Simama hapa', 'Stop here'), line('Asante sana', 'Thank you very much')],
      },
    ],
  },
  {
    id: 'sw-directions',
    title: 'Asking the way',
    goal: 'Ask where a place is and follow the answer',
    groups: [
      {
        role: 'theyAsk',
        lines: [line('Habari, nikusaidie?', 'Hello, can I help you?')],
      },
      {
        role: 'iAsk',
        lines: [
          line('Ndiyo, choo kiko wapi?', 'Yes, where is the toilet?'),
          line('Samahani, benki iko wapi?', 'Excuse me, where is the bank?'),
          line('Samahani, hospitali iko wapi?', 'Excuse me, where is the hospital?'),
        ],
      },
      {
        role: 'theyAnswer',
        lines: [
          line('Nenda moja kwa moja', 'Go straight on'),
          line('Pinda kulia', 'Turn right'),
          line('Pinda kushoto', 'Turn left'),
        ],
      },
      {
        role: 'iAsk',
        lines: [line('Ni mbali?', 'Is it far?')],
      },
      {
        role: 'theyAnswer',
        lines: [
          line('Hapana, ni karibu', 'No, it’s near'),
          line('Ndiyo, ni mbali kidogo', 'Yes, it’s a little far'),
        ],
      },
      {
        role: 'iSay',
        lines: [line('Asante sana', 'Thank you very much')],
      },
    ],
  },
  {
    id: 'sw-restaurant',
    title: 'At a restaurant',
    goal: 'Order food and a drink, and pay',
    groups: [
      {
        role: 'theyAsk',
        lines: [line('Karibu, utakula nini?', 'Welcome, what will you eat?')],
      },
      {
        role: 'iAnswer',
        lines: [
          line('Nataka wali na maharagwe', 'I’d like rice and beans'),
          line('Nataka chapati na kuku', 'I’d like chapati and chicken'),
          line('Nataka samaki na chipsi', 'I’d like fish and chips'),
        ],
      },
      {
        role: 'theyAsk',
        lines: [line('Utakunywa nini?', 'What will you drink?')],
      },
      {
        role: 'iAnswer',
        lines: [
          line('Chai, tafadhali', 'Tea, please'),
          line('Nataka maji', 'I’d like water'),
          line('Soda moja, tafadhali', 'One soda, please'),
        ],
      },
      {
        role: 'theySay',
        lines: [line('Sawa, ngoja kidogo', 'All right, wait a little')],
      },
      {
        role: 'iSay',
        lines: [
          line('Chakula ni kitamu sana', 'The food is very tasty'),
          line('Nataka kulipa', 'I’d like to pay'),
        ],
      },
      {
        role: 'iAsk',
        lines: [line('Ni pesa ngapi?', 'How much is it?')],
      },
      {
        role: 'theyAnswer',
        lines: [line('Ni elfu tatu', 'It’s three thousand')],
      },
      {
        role: 'iSay',
        lines: [line('Asante sana', 'Thank you very much')],
      },
    ],
  },
];
