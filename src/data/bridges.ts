// Memory bridges (decision 219; learner feedback of 30 November): a silly sentence that ties the
// sound of a word's stem to its meaning, in English and in German, such as "in-zogera: In Gera
// ist ein Zoo, in dem eine Glocke hängt." The stem is what the sentence hangs on, so for a
// regular word the same bridge works for every form of it.
//
// AI DRAFT, by Claude, starting with the most common words (decision 219); the three marked
// "learner" are the learner's own examples. Shown under About this word, and after a miss.

import { PART_1 } from './bridges/part-1';
import { PART_2 } from './bridges/part-2';
import { PART_3 } from './bridges/part-3';
import { PART_4 } from './bridges/part-4';
import { PART_5 } from './bridges/part-5';

export interface Bridge {
  /** The word split where its stem starts, as the sentence uses it: "in-zu". */
  show: string;
  en?: string;
  de?: string;
}

/** The first hundred, by the word's dictionary form; the rest are in bridges/ (decision 222). */
const FIRST: Readonly<Record<string, Bridge>> = {
  muraho: {
    show: 'muraho',
    en: 'Moor a hoe and say hello.',
    de: 'Am Fluss Mur (mura) rufen die Wanderer: „Ho, hallo!“',
  },
  murakoze: { show: 'murakoze', en: 'More a coat, sir? Thank you!', de: 'Mehr Rakete? Danke!' },
  yego: { show: 'yego', en: 'Yay, go! Yes!', de: 'Ja, geh, Go! Ja!' },
  oya: { show: 'oya', en: 'Oh ya? No!', de: 'Oje, ja? Nein!' },
  umuntu: {
    show: 'umu-ntu',
    en: 'Ubuntu says a person (umu-ntu) is a person through other people.',
    de: 'Ubuntu heißt: Ein Mensch (umu-ntu) ist Mensch durch andere Menschen.',
  },
  umwana: { show: 'umw-ana', en: 'The child wants a banana.', de: 'Das Kind will eine Banane.' },
  amazi: {
    show: 'ama-zi',
    en: 'The Amazon (ama-zi) carries more fresh water than any other river.',
    de: 'Im Amazonas fließt Wasser.',
  },
  kugenda: { show: 'ku-gend-a', en: 'Go through the agenda.', de: 'Er geht gen Ende.' },
  kuza: { show: 'ku-za', en: 'Come, cousin!', de: 'Komm, Kusine!' },
  iki: { show: 'iki', en: 'Icky! What is that?', de: 'Igitt, was ist das?' },
  nde: { show: 'nde', en: "Knock, knock! Who's there? It's Andy (nde)!", de: 'Wer ist am Ende?' },
  he: { show: 'he', en: 'Hey, where?', de: 'He, wo?' },
  gushaka: { show: 'gu-shak-a', en: 'I want a milkshake.', de: 'Ich will einen Shake.' },
  ibiryo: {
    show: 'ibi-ryo',
    en: 'In Rio (ryo), a street stall hands you a hot plate of food.',
    de: 'In Rio (ryo) reicht dir ein Straßenstand einen Teller heißes Essen.',
  },
  kurya: { show: 'ku-ry-a', en: 'Curry is to eat.', de: 'Curry essen.' },
  kunywa: {
    show: 'ku-nyw-a',
    en: 'A thirsty gnu (nyw-a) kneels at the river to drink.',
    de: 'Ein durstiges Gnu (nyw-a) kniet am Fluss und trinkt.',
  },
  inzu: {
    show: 'in-zu',
    en: 'A house in the zoo.',
    de: 'Ich bin zu (zu) Hause, in meinem kleinen Haus.',
  },
  neza: { show: 'neza', en: 'Nice and well.', de: 'Nett, also gut.' },
  umugabo: {
    show: 'umu-gabo',
    en: 'A man with the gift of the gab.',
    de: 'Ein Mann mit großer Gabe.',
  },
  umugore: {
    show: 'umu-gore',
    en: 'The woman wears a gorgeous dress.',
    de: 'Die Frau trägt eine Gore-Tex-Jacke.',
  },
  rimwe: { show: 'rimwe', en: 'A unicycle has just one rim (rimwe): one wheel, once around.' },
  kabiri: {
    show: 'ka-biri',
    en: 'Two cabbies.',
    de: 'Der Kellner bringt zwei Biere (biri): eins, zwei!',
  },
  gatatu: { show: 'ga-tatu', en: 'Three tattoos.', de: 'Drei Tattoos.' },
  kuvuga: { show: 'ku-vug-a', en: 'Speak in vogue.', de: 'Sie spricht über die Vogue.' },
  kumva: {
    show: 'ku-mv-a',
    en: 'Hear the campfire song "Kumbaya" (kumva)? Now you understand the words.',
    de: 'Kumpel (kumva), hörst du mich? Verstehst du mich?',
  },
  kubona: { show: 'ku-bon-a', en: 'See a bone.', de: 'Ich sehe eine Bohne.' },
  akazi: { show: 'aka-zi', en: 'A cozy job.' },
  gukora: { show: 'gu-kor-a', en: 'Work hard, to the core.', de: 'Arbeit im Chor.' },
  kandi: { show: 'kandi', en: 'Candy, and also cake.', de: 'Kandis und auch Zucker.' },
  ariko: { show: 'ariko', en: 'Ariko? But I am Rico!', de: 'Aber Rico!' },
  hano: { show: 'hano', en: 'Here is my hand, oh.', de: 'Hier ist Hannover.' },
  hariya: { show: 'hariya', en: 'Over there is Harry, ya.', de: 'Da drüben ist Harry.' },
  kane: { show: 'kane', en: 'Four canes.', de: 'Vier Kannen.' },
  izina: {
    show: 'i-zina',
    en: '"My name is Xena (zina)!" says the warrior princess on her name tag.',
    de: '„Mein Name ist Xena (zina)!“, ruft die Kriegerprinzessin.',
  },
  gukunda: {
    show: 'gu-kund-a',
    en: 'I love my shiny Honda (kunda): I wash it with love every day.',
    de: 'Ich liebe meine Kunden.',
  },
  umukobwa: {
    show: 'umu-kobwa',
    en: 'A little girl plays her flute and a cobra (kobwa) sways to the tune.',
    de: 'Ein Mädchen spielt Flöte, und eine Kobra (kobwa) tanzt dazu.',
  },
  umuhungu: { show: 'umu-hungu', en: 'The boy is hungry.', de: 'Der Junge hat Hunger.' },
  kuki: { show: 'kuki', en: 'Why a cookie?', de: 'Warum ein Cookie?' },
  kwiga: {
    show: 'kw-ig-a',
    en: 'Put on your thinking wig (wig-a) and learn your lesson.',
    de: 'Lernen mit dem Igel.',
  },
  ijambo: { show: 'i-jambo', en: 'A jumbo word.', de: 'Ein Jumbo-Wort.' },
  gusoma: { show: 'gu-som-a', en: 'Read some pages.', de: 'Im Sommer lese ich.' },
  kwandika: { show: 'kw-andik-a', en: 'Write with a wand.', de: 'Ich schreibe an die Wand.' },
  igitabo: { show: 'igi-tabo', en: 'A taboo book.', de: 'Ein Tabu-Buch.' },
  umunyeshuri: {
    show: 'umu-nye-shuri',
    en: 'A student at a new school (nye-shuri).',
    de: 'Ein Schüler in der neuen Schule (nye-shuri).',
  },
  isoko: {
    show: 'i-soko',
    en: 'At the market I buy socks.',
    de: 'Auf dem Markt kaufe ich Socken.',
  },
  kugura: { show: 'ku-gur-a', en: 'Buy from a guru.', de: 'Kauf eine Gurke.' },
  inyama: { show: 'in-yama', en: 'Nyam-nyam (nyama)! The dog gobbles up its meat.' },
  guteka: { show: 'gu-tek-a', en: 'Cook with a tech gadget.', de: 'Kochen in der Teeküche.' },
  igihugu: { show: 'igi-hugu', en: 'A huge country.', de: 'Ein Land mit vielen Hügeln.' },
  umuhanda: {
    show: 'umu-handa',
    en: 'Hand in hand down the road.',
    de: 'Hand in Hand die Straße entlang.',
  },
  gufasha: { show: 'gu-fash-a', en: 'Help with the fashion.', de: 'Hilf mir beim Fasching.' },
  inka: { show: 'in-ka', en: 'A cow drinking ink.', de: 'Die Kuh heißt Inka.' },
  urusengero: {
    show: 'uru-sengero',
    en: 'In church they sing (seng-).',
    de: 'In der Kirche singen sie (seng-).',
  },
  Imana: {
    show: 'Imana',
    en: 'God, as in Immanuel: God with us.',
    de: 'Gott, wie in Immanuel: Gott mit uns.',
  },
  gukina: { show: 'gu-kin-a', en: 'Kids play like kings.', de: 'Kinder spielen.' },
  guseka: {
    show: 'gu-sek-a',
    en: 'The seeker (sek-a) in hide-and-seek laughs out loud when she finds you.',
    de: 'Sekt bringt alle zum Lachen.',
  },
  umutwe: { show: 'umu-twe', en: 'Two eyes in your head.', de: 'Zwei Augen im Kopf.' },
  ukuboko: { show: 'uku-boko', en: 'A bouquet in your hand.', de: 'Ein Bukett in der Hand.' },
  ijisho: { show: 'i-jisho', en: 'Gee, show me with your eye.' },
  ugutwi: {
    show: 'ugu-twi',
    en: 'A little bird tweets (twi) right into your ear.',
    de: 'Ein Vogel zwitschert (twi) dir direkt ins Ohr.',
  },
  kureba: { show: 'ku-reb-a', en: 'Look at the rebel.', de: 'Schau auf die Rebe.' },
  kubabara: { show: 'ku-babar-a', en: 'Barbara is hurting.', de: 'Barbara tut es weh.' },
  umusore: { show: 'umu-sore', en: 'A young man with sore muscles.' },
  icyumba: { show: 'icy-umba', en: 'A room for the rumba.', de: 'Ein Zimmer für Rumba.' },
  intebe: { show: 'in-tebe', en: 'A chair in the tepee.' },
  igitanda: { show: 'igi-tanda', en: 'A tandem bed.', de: 'Ein Tandem-Bett.' },
  itara: { show: 'i-tara', en: 'A lamp on the terrace.', de: 'Eine Lampe auf der Terrasse.' },
  umuriro: {
    show: 'umu-riro',
    en: 'Fireworks light up Rio (riro): fire flashes over the bay.',
    de: 'Über Rio (riro) leuchtet ein Feuerwerk aus Feuer und Licht.',
  },
  gufunga: {
    show: 'gu-fung-a',
    en: 'Shut the gate fast: a dog with big fangs (fung-a) is outside!',
    de: 'Fang ein und schließ ab.',
  },
  umuceri: {
    show: 'umu-ceri',
    en: 'Rice with cherries.',
    de: 'Ein Teller Reis mit roten Cherrytomaten (ceri).',
  },
  imboga: { show: 'im-boga', en: 'Vegetables from the bog.' },
  igi: { show: 'igi', en: 'An eggy (igi) breakfast: a fried egg on toast.' },
  igitoki: { show: 'igi-toki', en: 'A banana in Tokyo.', de: 'Eine Banane aus Tokio.' },
  ibitaro: {
    show: 'ibi-taro',
    en: 'In hospital they play tarot.',
    de: 'Im Krankenhaus spielt man Tarot.',
  },
  iduka: { show: 'i-duka', en: 'A duke’s shop.', de: 'Ein Laden voller Dukaten.' },
  hafi: { show: 'hafi', en: 'Near, halfway.', de: 'Nah am Hafen.' },
  none: { show: 'none', en: 'Today at noon.' },
  urupapuro: {
    show: 'uru-papuro',
    en: 'Papyrus (papuro) was the first paper: write on the sheet!',
    de: 'Papyrus (papuro) war das erste Papier: ein Blatt zum Schreiben.',
  },
  ikibazo: { show: 'iki-bazo', en: 'A question at the bazaar.', de: 'Eine Frage auf dem Basar.' },
  kubaza: { show: 'ku-baz-a', en: 'Ask at the bazaar.', de: 'Frag auf dem Basar.' },
  umupasiteri: {
    show: 'umu-pasiteri',
    en: 'The pastor (pasiteri) greets everyone at the church door.',
    de: 'Der Pastor (pasiteri) begrüßt alle an der Kirchentür.',
  },
  gusenga: { show: 'gu-seng-a', en: 'Pray and sing.', de: 'Beten und singen.' },
  urukundo: {
    show: 'uru-kundo',
    en: 'We love our cosy condo (kundo): a little home full of love.',
    de: 'Liebe zu den Kunden.',
  },
  ubwoba: { show: 'ubw-oba', en: 'Fear of the Oba, the king.' },
  hamwe: { show: 'hamwe', en: 'Together at home, we.', de: 'Gemeinsam im Heim.' },
  kwambara: { show: 'kw-ambar-a', en: 'Wear amber.', de: 'Trag Bernstein, Amber.' },
  gukaraba: { show: 'gu-karab-a', en: 'Wash the carafe.', de: 'Wasch die Karaffe.' },
  kumesa: { show: 'ku-mes-a', en: 'Wash the mess out of your clothes.' },
  ihene: { show: 'i-hene', en: 'A goat chasing a hen.', de: 'Eine Ziege jagt die Henne.' },
  inyoni: { show: 'in-yoni', en: 'A bird eating an onion.' },
  intama: { show: 'in-tama', en: 'The sheep is tame.', de: 'Das Schaf ist zahm (tama).' },
  inzoka: {
    show: 'in-zoka',
    en: 'A snake curls up inside the soccer (zoka) goal net.',
    de: 'Eine Schlange in der Socke.',
  },
  inkoko: {
    show: 'in-koko',
    en: '"Ko-ko-ko (koko)!" clucks the chicken as she lays an egg.',
    de: '„Ko-ko-ko (koko)!“, gackert das Huhn und legt ein Ei.',
  },
  // The learner's own examples.
  inzogera: {
    show: 'in-zogera',
    en: 'In the zoo at Gera, a bell hangs.',
    de: 'In Gera ist ein Zoo, in dem eine Glocke hängt.',
  },
  urukuta: {
    show: 'uru-kuta',
    en: 'A cutter runs into a wall.',
    de: 'Ein Kutter fährt gegen eine Mauer.',
  },
  inyana: {
    show: 'in-yana',
    en: 'In Jana, my cow, is a calf.',
    de: 'In Jana, meiner Kuh, ist ein Kalb.',
  },
};

/** Every bridge, by the word's or phrase's dictionary form. */
export const BRIDGES: Readonly<Record<string, Bridge>> = {
  ...PART_1,
  ...PART_2,
  ...PART_3,
  ...PART_4,
  ...PART_5,
  ...FIRST,
};
