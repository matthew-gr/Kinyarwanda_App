// What changed in each version of the app, newest first, shown on the What's new screen.
// Bump `version` in package.json with each release and add its entry here, in words a learner
// understands. The build adds the commit (0.2.0+abc1234) to the version the app shows.

export interface Release {
  version: string;
  /** ISO date, or null when it isn't known. */
  date: string | null;
  changes: string[];
}

export const CHANGELOG: readonly Release[] = [
  {
    version: '0.100.0',
    date: '2026-12-23',
    changes: [
      'Stories in Swahili: once you know 100 words, a story is written for you in Swahili from the words you know, just as in Kinyarwanda. They have no audio yet.',
      'If you learn Swahili from Kinyarwanda, a story’s lines, words and questions come in Kinyarwanda too.',
    ],
  },
  {
    version: '0.99.0',
    date: '2026-12-23',
    changes: [
      "Review asks phrases, the course's and your own of several words, the other way too: about every other time, from the English, so you practise saying them. Turn the card to hear and check it.",
      "Verb Builder level 7: whom at other times. Nzagufasha, I will help you; naramufashije, I helped him or her; mumfashe, you all, help me; ndashaka kumubona, I want to see him or her. A native speaker hasn't checked these words yet.",
      "Admin: batches of your own words recorded by Pindo can be reviewed and cut like the course's, from Recordings. They stay on this device; only words recorded from now on have one.",
    ],
  },
  {
    version: '0.98.0',
    date: '2026-12-23',
    changes: [
      'Real conversations asks only for the words and phrases you were missing, nothing about the people you talked with: each one noted today proves a minute. Notes written before stay readable and can be deleted.',
      'Dialogs: groups are just “I say” and “They say”, and either can follow either, so they can go on talking.',
      'Dialogs: find whether a phrase is already in one of your dialogs, by its Kinyarwanda or English.',
    ],
  },
  {
    version: '0.97.0',
    date: '2026-12-23',
    changes: [
      "Your own words and phrases: say whether their recording sounds right or wrong, as with the course's. One marked wrong stops playing by itself, and a link takes you to My words to record it again.",
      'Quick Recall: the meanings no longer move down when the word you heard shows.',
      "Stories: the share of words you know is worked out now, from the same words the New words list shows, and the list holds every word you don't know yet, not only those the story explained.",
      'A finished session of Elision, Sound Pairs, Noun Classes, Word Families, Word Building, Connections or a scored drill counts as practised, however short, so Home suggests something else next.',
      "Admin: a batch shows words to review only while a word still from it has no mark; words queued for re-recording or recorded again since don't count.",
    ],
  },
  {
    version: '0.96.0',
    date: '2026-12-23',
    changes: [
      'The noun class choice after a split offers every class, 1 to 16, each with its colour.',
      'Matching boards: tap a word on either side first.',
      'Search finds your own words too.',
      'Admin: batches not yet all marked right are highlighted, with how many words are left to review.',
      "Admin: one list of recordings marked wrong, in Recordings, newest first, with the learners' re-record requests and their Re-record and It's fine buttons; Admin links to it.",
    ],
  },
  {
    version: '0.95.0',
    date: '2026-12-23',
    changes: [
      'Real conversations: add the minutes you talked with people today. They count toward today’s goal, not as time in the app, as far as your notes prove them: each line you write today, or word or phrase you were missing, proves a minute.',
      'One note per person you talk with, kept on this device only, to read and edit another day. A missing word with its meaning goes to My words in one tap.',
      'Open it from History, under Study streak.',
    ],
  },
  {
    version: '0.94.0',
    date: '2026-12-23',
    changes: [
      'Batch cuts: a word you marked right keeps its cut when you edit a neighbour, and the next word’s edge moves with the cut you edit while it isn’t marked right.',
      'Batch and story splits: the waveform sits right above the word or sentence you’re editing.',
      'Typing a card: type the split straight away while you hear the word (ama-zi); a word you didn’t get right can still be split.',
      'After splitting a noun, choose its class: you see whether you were right, and which class it is once you turn the card.',
    ],
  },
  {
    version: '0.93.0',
    date: '2026-12-23',
    changes: [
      'Sound Pairs, Noun Classes, Word Families and Elision: the last button says “See how it went” only when no question comes again, not while a miss is still to repeat.',
      'Speed Speaking: on a computer, Enter shows the answer, then marks Got it.',
      'Nyamirambo Walk counts as practised as soon as you say something, so Home stops suggesting it right after a walk.',
      'New stories know a verb you met in another form (iramubabarira is kubabarira), so they stop listing it as new.',
    ],
  },
  {
    version: '0.92.0',
    date: '2026-12-23',
    changes: [
      'Swahili has Kinyarwanda Cousins: meet new Swahili words through the Kinyarwanda words they sound like, such as mwaka and umwaka (year). Each card shows how the sound changes; answer one quick check and the word goes into Review. Families of words come together.',
      'Shared loanwords have a round of their own, and a false friends quiz opens at 50 cousins: Swahili mgeni is a guest, Kinyarwanda umugeni a bride.',
    ],
  },
  {
    version: '0.90.0',
    date: '2026-12-23',
    changes: [
      'You can learn Swahili from Kinyarwanda: on Profile, set Learn from to Kinyarwanda, and cards, drills and the Verb Builder show each word’s meaning in Kinyarwanda instead of English. The Kinyarwanda meanings are a first draft; the few words without one stay in English.',
    ],
  },
  {
    version: '0.89.0',
    date: '2026-12-23',
    changes: [
      'Swahili has the placement check: about five minutes of Swahili words, with made-up ones mixed in, puts the words you know straight into Review and places Verb Builder. It’s on Profile, and on Home before your first word.',
      'Swahili Dialogs come with six ready-made dialogs to open and practise: saying hello, introducing yourself, the market, a moto ride, asking the way and a restaurant. Change them as you like; opening one again goes back to your copy.',
    ],
  },
  {
    version: '0.88.0',
    date: '2026-12-22',
    changes: [
      'Noun Classes has a harder level: type the missing word (inyana ___ → yanjye) or prefix, without choices. It opens after a session with 80% right, and the start screen switches it on or off.',
      'Your own words can now get recordings from Pindo: the server side is live.',
    ],
  },
  {
    version: '0.87.0',
    date: '2026-12-22',
    changes: [
      'Number Listening gives long numbers more time: 3 minutes for Hundreds and Thousands, 4 for Phone numbers and the Mix, so the 10 answers that open the next level fit.',
      'Home suggests Stories to write a new story when it’s gone longest without practice, not only when one is due; Dialogs is suggested in turn too.',
      'Dialogs: “I say” and “They say” groups, for several lines in a row. In practice, you go on after your answer, or let them talk.',
      'Dialogs show English only when you ask: tap a line, or Show English.',
      'The hour that’s running turns yellow as soon as you practise in it, and green at 10 minutes.',
      'Speed Speaking starts with 1 to 3 and adds higher numbers as you go, up to 10; missed ones still come back.',
    ],
  },
  {
    version: '0.86.0',
    date: '2026-12-22',
    changes: [
      'A card typed from its recording plays its word again as it comes up: a change in 0.84.0 stopped it at once. Going into the typing box plays it too, while the try still has its play.',
      'A spoken bridge stops when the next card comes up.',
      'A card never turns itself, even after three tries: turn it once you’ve thought about its meaning.',
      'Typing the split: no example in the box, and the pieces and what they mean show only once you turn the card.',
      'Verb forms split marker by marker, such as a-ra-manuk-a (subject, tense, root, ending).',
    ],
  },
  {
    version: '0.85.0',
    date: '2026-12-22',
    changes: [
      'New: Dialogs (opens at 20 words learned). Put the phrases you know in groups, such as “They ask”, “I answer”, “I ask” and “They might answer”, and join them with arrows. The app says what’s still missing and suggests answers from the conversations. Practise a dialog: the app plays the other person and follows your arrows. A new phrase you add becomes one of your own words.',
      'Start a dialog from any conversation level, then change it as you like.',
      'Admins: My words can get recordings for your words and phrases from the course’s voice, in batches, with the cost shown first.',
      'Admins: Fix recordings can open a whole batch: move the cut between two words once to fix both, mark each word right or to re-record, and save them all at once.',
    ],
  },
  {
    version: '0.84.0',
    date: '2026-12-22',
    changes: [
      'Study times: set a cut-off for each day of the week. Learning after it doesn’t count toward that day’s goal or win freezes, so finishing late wins nothing.',
      'Once a day has begun, its study times and cut-off stay as they are: changes apply from the next day.',
      'History’s daily timeline runs from your first planned hour to the day’s cut-off.',
      'When typing cards from their recording, a word typed right can then be typed split into its pieces, such as ama-zi or a-ra-kin-a, with three tries, and then shows what each piece means.',
      'Your own words get “About this word” too, to write or say a memory bridge.',
      'A card’s word stops playing when the next card comes up, and when you press Record again.',
    ],
  },
  {
    version: '0.83.0',
    date: '2026-12-21',
    changes: [
      'Typing cards from their recording is now a setting in Profile, off unless you turn it on.',
      'A card typed right no longer turns itself: turn it when you know the meaning too. It still turns after three tries.',
      'Fix recordings: the start and end move with buttons, 0.05 s earlier or later, in place of the two sliders.',
    ],
  },
  {
    version: '0.82.0',
    date: '2026-12-21',
    changes: [
      'Recordings made from now on keep their first and last vowels (the fix of 0.80.0 is now on the server).',
      'Adjusting a story’s splits: “Find pauses” no longer puts two splits on pauses a breath apart.',
      'Home’s suggestion moves on once you’ve practised a minute in that exercise, not when you just open it and go back.',
      'Stories: the underlined actions are proper buttons.',
      'A story’s new words leave out forms of words you know (akamuvura for kuvura, isukuye for gusukura, cya when you know ya), and a form of a course word you haven’t learned goes to Learn as that word.',
    ],
  },
  {
    version: '0.81.0',
    date: '2026-12-21',
    changes: [
      'Learn and Review: a card whose recording you confirmed as right is typed from it, as in stories. The word is hidden; type what you hear, with one play for each try. Right words and letters stay, and after three tries, or once it’s all right, the card turns itself. This replaces the blurred text.',
    ],
  },
  {
    version: '0.80.0',
    date: '2026-12-21',
    changes: [
      'Recordings: words made from now on keep a fading last vowel or a soft first one; the cutter stopped where the sound got quiet instead of where it ended.',
      'When a vowel disappears: a new rule, ni keeps its i in writing (Ni iki? Ni amafaranga.), though fast speech says n’amafaranga.',
      'When a vowel disappears: class 9 nouns with an ama- plural, like isakoshi, are left out of the mu and ku questions until a Kinyarwanda speaker checks them.',
      '“Mixed it up with another word?” finds kurwara by “to get sick”, and treats sick and ill as the same word.',
    ],
  },
  {
    version: '0.79.0',
    date: '2026-12-21',
    changes: [
      'Study times: no more days off. The day streak’s weekly freeze already covers a missed day, and it now freezes that day’s planned hours too.',
      'The hour now and today’s goal moved from Home to History, next to the study streak and the dice.',
      'History’s day line zooms to your study times, and widens by whole hours on a day you learned outside them.',
      'Reviews held back by a big overdue pile: see how many on History and after a round, and take them all today with “review them now”.',
      'A card whose recording you confirmed as right shows its text blurred until you flip it: listen first.',
    ],
  },
  {
    version: '0.78.0',
    date: '2026-12-21',
    changes: [
      'Fix recordings: admins can save a cut again; it always failed with “permission denied”.',
      'Story typing: right letters inside a word count too, not only at its start or end (“Sanz” for “Nsanzwe”).',
      'Story typing: “Type it again” waits until the lines are all right, so a slip can’t start the story over, and “Practise the lines not right” is a proper button.',
      'Stories: a new record says which one, most right the first time or fastest, and times show seconds.',
    ],
  },
  {
    version: '0.77.0',
    date: '2026-12-21',
    changes: [
      'Study times: hour freezes are won on days you reach your goal, as much learning time as you planned, anywhere in the day. Each green hour then rolls a die: a freeze 1 time in 3, or 1 in 2 if you started it on time. You keep up to half the hours of your longest study day.',
      'The study streak is on History now, with today’s goal, your dice and the hours you started on time this week.',
    ],
  },
  {
    version: '0.76.0',
    date: '2026-12-18',
    changes: [
      'Swahili for everyone: Profile has a Language choice to learn Swahili instead of Kinyarwanda, and the sign-in screen offers it too. The Swahili course is still a first draft that a Swahili speaker hasn’t checked yet. Each language keeps its own words, reviews and streak.',
    ],
  },
  {
    version: '0.75.0',
    date: '2026-12-17',
    changes: [
      'Swahili, for testing: with debug mode on, Profile has a Language choice to learn Swahili instead of Kinyarwanda. The Swahili course has the 2,000 most common words and 63 phrases, a first draft that a Swahili speaker hasn’t checked yet, with Learn, Review, Quick Recall, the Verb Builder, Topics, My words and Search. Each language keeps its own progress, and switching back finds yours where you left it.',
    ],
  },
  {
    version: '0.74.0',
    date: '2026-12-17',
    changes: [
      'Study times: plan the days and hours you study, and add them to your calendar. Each planned hour turns yellow when you practise and green after 10 minutes of learning, red if you miss it; History’s timeline shows them.',
      'A study streak counts the hours you keep. Hour freezes save it from a missed hour: one to start, one for every three green hours, two at most. Take a day off a week, chosen in advance.',
    ],
  },
  {
    version: '0.73.0',
    date: '2026-12-17',
    changes: [
      'Elision explains when a vowel disappears and when it doesn’t (n’igitondo, mu gitondo, but mu ishuri, mu iki and Ndashaka amazi), and asks about each rule: nka, mu and ku, and verbs, as well as “of” and na.',
      'Debug mode: the dot turns yellow 10 seconds before time stops being counted.',
    ],
  },
  {
    version: '0.72.0',
    date: '2026-12-11',
    changes: [
      'Review: a pile of more than 100 overdue reviews is spread over the next days, 100 a day, oldest first; Home says how many wait for later.',
      'Fix recordings: a piece can be cut out of the middle of a recording, as well as off its ends.',
    ],
  },
  {
    version: '0.71.0',
    date: '2026-12-11',
    changes: [
      'Nine exercises repeat what you get wrong: Speed Speaking, Number Listening, Quick Recall, Sound Pairs, Noun Classes, Word Families, Connections, Elision and Word Building. A miss comes again later in the session, then the next day and three days on, until it’s right; their tiles and start screens say how many are due.',
      'Conversations: three new ones, getting to know someone, fruit and vegetables, and printing documents; “Feeling unwell” is gone. With every reply right, your time is kept as a record.',
      'Home: the Overdue, Due now and Later table folds away under Details.',
    ],
  },
  {
    version: '0.70.0',
    date: '2026-12-11',
    changes: [
      'The break reminder is gone.',
      'Without internet, a note at the top says so, and what fails for want of it says so too.',
      'Speed Speaking: the answer shows its noun class prefixes in colour, the noun’s and the number’s (abantu babiri).',
    ],
  },
  {
    version: '0.69.0',
    date: '2026-12-10',
    changes: [
      '“Mixed it up with another word?” finds a word by its Kinyarwanda too, and kuremera by “weigh”.',
      'Verb Builder: long tiles like “rashobora ku” fit; level 6’s wishes and helpers have to be mastered, instead of counting as done from the earlier levels.',
      'Story typing: words still to type sit on the same line as the rest.',
    ],
  },
  {
    version: '0.68.0',
    date: '2026-12-10',
    changes: [
      'Admins: a recording marked wrong waits in Re-recording instead of being re-recorded right away. “Cut it first” opens it in the editor; saving a cut withdraws the request, and “Re-record instead” queues it after all.',
    ],
  },
  {
    version: '0.67.0',
    date: '2026-12-10',
    changes: [
      'Story typing: a word typed with a letter too many stays underlined, yellow once right; it isn’t blurred and comes again in practice.',
      'Story typing: one play per try on a line’s English too, and a play you don’t use in a try is gone.',
      'Story typing: voice typing stops the story’s audio and shows the end of what you said.',
      'Story typing: once a line’s English is done, tap its Kinyarwanda words for their meanings.',
      'The bean words have their 🫘 back.',
    ],
  },
  {
    version: '0.66.0',
    date: '2026-12-09',
    changes: [
      'Story typing: 🎤 next to a line’s English types what you say, to check as usual. In Chrome, Edge and Safari; browsers can’t hear Kinyarwanda yet.',
      'Profile: “Restore from a file” loads a downloaded progress file back onto this device.',
    ],
  },
  {
    version: '0.65.0',
    date: '2026-12-09',
    changes: [
      'Story typing: a line typed again asks for its whole English again too, even when it was right.',
      'Story typing: while you type a line’s English, its Kinyarwanda words right at the first try are blurred, so you translate from what you hear.',
      'Learn: “Undo last answer” takes back a slip of the finger, until your next answer.',
      'Search: “Learn it next” puts a word next in Learn; a word not in the course can go straight on My words.',
      'Emoji: 26 course emoji that misled, could offend or showed as a box on older phones were replaced or removed.',
    ],
  },
  {
    version: '0.64.0',
    date: '2026-12-09',
    changes: [
      'Story typing: a line plays as the cursor comes into its field, when its play for the try is left, and again as you come to its English.',
      'Story typing: practising only a line’s missed words asks for its whole English again.',
    ],
  },
  {
    version: '0.63.0',
    date: '2026-12-09',
    changes: [
      'Stories: pick a Learn topic for a new story, or take the suggested one, with the most learned words you haven’t met in a story yet. The story favours that topic’s words.',
      'History: a timeline of each day, with a green bar for every stretch of learning without a pause, next to the time learning. Step back up to two weeks.',
    ],
  },
  {
    version: '0.62.0',
    date: '2026-12-09',
    changes: [
      'Story typing: a line plays only once per try, now on every try.',
      'Story typing: when a line is done, the cursor goes on to the next field to type.',
      'Story typing: practising a line with fewer than half its words missed keeps the green words and asks only for the rest.',
      'Time learning keeps counting after a click on the browser’s own back button.',
    ],
  },
  {
    version: '0.61.0',
    date: '2026-12-09',
    changes: [
      'Verb Builder level 6: want, can and must, before the dictionary form like the other helpers: ndashaka gukina (I want to play), ndashobora gukina (I can play), ngomba gukina (I must play).',
    ],
  },
  {
    version: '0.60.0',
    date: '2026-12-09',
    changes: [
      'Story typing: English that came right within three tries, with no red word, counts as right, and its line isn’t practised again, as long as the Kinyarwanda was right at once: there are several right translations to find the one asked for among.',
      'Story typing: a line’s 🔊 shows 1× while it can play for this try, and is struck through with 0× once it has.',
    ],
  },
  {
    version: '0.59.0',
    date: '2026-12-09',
    changes: [
      'Stories bring in your learned words: each new story is asked to use 10 learned words you haven’t met in a story yet, the ones learned longest ago first. A story shows which it used, and Stories how many of your learned words you’ve met in a story so far.',
    ],
  },
  {
    version: '0.58.0',
    date: '2026-12-09',
    changes: [
      'Story typing: a story adds one block to today’s wall, once every line is right, coloured by your first run and saying how many runs it took; going back to Stories shows it, with how it went and your records.',
      'Story typing: English words are coloured whole; in Kinyarwanda, only letters right from a word’s start and from its end count, up to the first difference, so letters with others typed between them no longer turn green.',
      'Story typing: each line plays once a try, three times before it is shown; Play the story waits until the lines are typed.',
    ],
  },
  {
    version: '0.57.0',
    date: '2026-12-09',
    changes: [
      'Story typing: “right the first time” counts only a story’s first run, not the practice runs after it, so a story practised to the end no longer shows 100%. Records kept before are cleared once; your next first run sets them again.',
      'Story typing: finishing a story or a practice run shows today’s wall, the share right the first time, the time to get every line right, and your records.',
      'Review: today’s wall, story blocks included, shows when you’re caught up or waiting for the next round too.',
      'I mixed them up: every form of the other word is offered, in order (I, you, he or she, we, you all, they; the plain form first).',
      'Hope (ibyiringiro) shows 🌅 and to promise (gusezeranya) 🤝, instead of crossed fingers.',
    ],
  },
  {
    version: '0.56.0',
    date: '2026-12-08',
    changes: [
      'Stories: hearing each line in English after it opens once the translations are typed or shown.',
      'The story list shows each story’s words per line, and the records of stories typed to the end before records were kept.',
      'Story typing: hovering a blank, a word partly right or one underlined in red says what it means.',
      'Home: the New badge on a module sits on its card again.',
    ],
  },
  {
    version: '0.55.0',
    date: '2026-12-08',
    changes: [
      'Each story you type to the end adds a block to today’s wall, coloured like a Review round by the share of lines (Kinyarwanda and English) right the first time.',
      'Stories show your records for each story you have typed: the best share right the first time, and the fastest time to get every line right at once.',
    ],
  },
  {
    version: '0.54.0',
    date: '2026-12-08',
    changes: [
      'Story typing: starts as soon as a story’s recording arrives, without opening it again.',
      'Story typing: an apostrophe needn’t be typed (nabarwayi for n’abarwayi), and a word with a letter too many is underlined, so it doesn’t look finished.',
      'Story typing: English is checked word by word, Kinyarwanda letter by letter.',
      'Story typing: while a line is typed again, its English stays hidden.',
      'Stories: split marks move by 0.1 s; the 0.65× speed is now 0.6×.',
    ],
  },
  {
    version: '0.53.0',
    date: '2026-12-08',
    changes: [
      'Streak freezes: perfect rounds of 20 on the same day count towards the next one, a round with a miss between or not; a new day starts the count again.',
      'Round done: how many perfect rounds the next freeze takes shows under a round with a star, when you tap or hover over it. A freeze just earned still shows at once.',
      'Today’s wall: no gray block for “due now” until a full round of 20 is due.',
    ],
  },
  {
    version: '0.52.0',
    date: '2026-12-08',
    changes: [
      'Stories: “Type it” for a story you have read too. Right letters stay as well as right words, so a typo shows where it is. Each letter is coloured by the try it came on: green at once, yellow on the third, between on the second, red if not within three. “Practise the lines not right the first time” sets those lines to type again.',
      'Stories: the line playing stays in view; speed 0.65×; in debug mode, a split moves by 0.01 s with a button.',
      'A recording’s right or wrong mark is cleared when the recording is made again.',
      'Marking a recording right takes your re-record request for it out of the queue.',
    ],
  },
  {
    version: '0.51.0',
    date: '2026-12-08',
    changes: [
      'Fix recordings (for admins): cutting a word from the clips beside it, or from the whole batch, suggests where its sound really starts and ends, so what was cut off comes back; play it, then save. “Suggest a cut” does the same from any cut.',
    ],
  },
  {
    version: '0.50.0',
    date: '2026-12-08',
    changes: [
      'Stories: a new story with its recording is typed first. Listen to each line and type what you hear; then type it in English. Right words stay, so a retry asks only for the rest; after three tries the line is shown. Lines can be done in any order, and a line can be translated as soon as it’s typed. Its text, English and English reading open as you go; “Show it all without typing” skips it.',
    ],
  },
  {
    version: '0.49.0',
    date: '2026-12-03',
    changes: [
      'Nyamirambo Walk, for admins in debug mode: the photo shows at full width in every direction; where no one sat, it had shrunk to a dot.',
    ],
  },
  {
    version: '0.48.0',
    date: '2026-12-03',
    changes: [
      'Nyamirambo Walk, for admins: the photos show only in debug mode again, in every direction, and the photo’s frame says why when one is missing.',
    ],
  },
  {
    version: '0.47.0',
    date: '2026-12-03',
    changes: [
      'Nyamirambo Walk: walking on reaches the next stop at once; the clock still moves on three minutes.',
      'Nyamirambo Walk, for admins: the photos show all the time, not only in debug mode.',
    ],
  },
  {
    version: '0.46.0',
    date: '2026-12-03',
    changes: [
      'Nyamirambo Walk, for admins in debug mode: the sound of the street, recorded along each side of the square, plays quietly behind the walk.',
    ],
  },
  {
    version: '0.45.0',
    date: '2026-12-03',
    changes: [
      'Nyamirambo Walk: the stop E1 is gone, and N3 is new, between N2 and NE; Nsengiyumva now sits there.',
      'Nyamirambo Walk, for admins in debug mode: the real photos of each stop, one for each direction.',
    ],
  },
  {
    version: '0.44.0',
    date: '2026-12-02',
    changes: [
      'New exercise, Word Building (opens at 450 words learned): split a word into its pieces, or say it’s one piece, and see what each piece means (umu-, the class 1 prefix, for people; -ntu, the stem). Or join pieces into a word, such as n + ra + kin + a, and see the sound change that applied (n before r becomes nd: ndakina).',
    ],
  },
  {
    version: '0.43.0',
    date: '2026-12-02',
    changes: [
      'I mixed them up: the forms are in order (I, you, he or she, we, you all, they; singular before plural).',
      'Today’s wall: no gray block for what’s due now while the next round waits for 20 cards.',
      'Debug mode: the dot sits at the top right of the app, also in a wide window.',
      'Fixed: a card answered in Review could, rarely, come back as due straight away.',
    ],
  },
  {
    version: '0.42.0',
    date: '2026-12-02',
    changes: [
      'New exercise, Connections (opens at 330 words learned): match words that belong together, five pairs a board. Opposites, same meaning, a word and its plural, an action and what it’s done to (kunywa – amazi), what to say back (Amakuru yawe? – Ni meza), a part and its whole (urutoki – ikiganza), groups, pictures and word families take turns, all from words you’ve learned.',
    ],
  },
  {
    version: '0.41.0',
    date: '2026-12-02',
    changes: [
      'After “I didn’t”, type the word’s example sentence before going on (pasting is blocked). Turn it off in Profile.',
      'A shorter Learn and Review screen: the recording check is one line, and “About this word” and “Report a mistake” share one; a card with an example keeps its picture smaller, so it fits without scrolling.',
      'A perfect round or batch of 20 gets a star on today’s wall.',
      'Debug mode: the dot in the corner is drawn above everything else.',
    ],
  },
  {
    version: '0.40.0',
    date: '2026-12-02',
    changes: [
      'In the dark theme, the back of a card is a dark shade of its colour instead of black.',
      'A missed card no longer turns over a second time.',
      'Learn: after “I didn’t”, the next word’s recording waits until that word is on screen, also at the end of a batch.',
      'Learn: a missed last word of a batch stays on screen with its notes; the finish screen comes after Next.',
      '“About this word” stays open when you switch the form.',
    ],
  },
  {
    version: '0.39.0',
    date: '2026-12-02',
    changes: [
      'I mixed them up: choose which form of the other word it was (singular or plural, I, you, he or she …). Sound Pairs then asks about those forms, as they were on the card.',
      'Signed in, your marks on recordings (right or wrong) are saved with your account, so the wrong ones can be cut again. Only you and the course admins can see them.',
    ],
  },
  {
    version: '0.38.0',
    date: '2026-12-02',
    changes: [
      'Cards no longer turn black when flipped on iPhone.',
      'The play button on the back of a card no longer covers the PHRASE tag or the word.',
      '“Undo last answer” stays until you answer the next card, and for 3 seconds after the last card of a round.',
    ],
  },
  {
    version: '0.37.0',
    date: '2026-12-01',
    changes: [
      'Verb Builder level 6: wishes and “let’s” (dukine, let’s play) and the helper verbs ndaza, ngiye and namaze (ndaza gukina, I’m about to play; ngiye gukina, I’m going to play; namaze gukina, I’ve finished playing).',
      'Fix recordings (for reviewers): a recording cut off at the start or end can be cut again from the clips beside it, or, for new recordings, from the whole batch it was spoken in.',
    ],
  },
  {
    version: '0.36.0',
    date: '2026-12-01',
    changes: [
      'Search works: find any word or phrase by its Kinyarwanda, any form of it, or its English, and open it with its meaning, recording, how it’s built, family and memory bridges.',
      'Noun Classes asks what the class decides: “my” (igitabo cyanjye), counting (ibitabo bitatu), and the prefix that makes a word from its English. Nouns whose prefix misleads come up more often.',
      'Speed Speaking has fruit: oranges, carrots, avocados, mangoes, apples and ripe bananas.',
    ],
  },
  {
    version: '0.35.0',
    date: '2026-12-01',
    changes: [
      'Type your daily goal as any number.',
      'The back of a card no longer shows anything mirrored, and has its own play button; a big picture no longer pushes a card’s text over its example.',
      'Speed Speaking stops the last answer’s recording when the next prompt comes.',
      'Quick Recall by ear plays only recordings you marked as right.',
      'Word Families uses only words you know.',
      'I mixed them up: also for words of the same family, and once per card.',
      'The exercises open by words learned, no more than three in each hundred: Conversations at 50, Stories at 100, Number Listening at 130, the Verb Builder at 150, Noun Classes at 200, Quick Recall at 250, Sound Pairs at 280, Speed Speaking at 300, Word Families at 350, Elision at 400 and the Nyamirambo Walk at 600.',
      'Three new proverbs: Uwiteze imvura ntiyicwa n’inyota, Iby’ejo bibara ab’ejo, and Ubumwe bugira imbaraga.',
    ],
  },
  {
    version: '0.34.0',
    date: '2026-12-01',
    changes: [
      'Nyamirambo Walk: a woman sells fruit and vegetables across the street from your house. Ask what she has and what it costs, buy, say you don’t need a sack, ask the total, her MoMo number, and change for 5,000 francs.',
      'Walk: 💡 gives two or three ideas of what to say; the faith track’s exchanges are now rules too; and the finish screen scores each conversation.',
      'Modules open one after another as you learn: Conversations at 10 words, the Verb Builder at 25, the Nyamirambo Walk at 50. Home shows what each waits for, marks newly opened ones, and welcomes new learners.',
    ],
  },
  {
    version: '0.33.0',
    date: '2026-12-01',
    changes: [
      'Speed Speaking starts at 10 seconds and loses a second with every right answer until your first miss.',
      'Fix recordings always starts from the original, with the cut you made marked, so a part cut off can come back; Restore the original puts it back whole.',
      'Nyamirambo Walk: you step out of the house at S1 facing south, walking to the next stop takes 10 seconds with the clock running fast, and the walk ends when you face the house at S1 again.',
      'Conversations: the role card shows only what a level asks of you, and none when it asks nothing.',
    ],
  },
  {
    version: '0.32.0',
    date: '2026-12-01',
    changes: [
      'Nyamirambo Walk: each person has a name, a home, work and a family to find out, speaks word by word at their own pace, waits a few seconds for you and then goes on with the next question, and is more or less open to talk about faith.',
      'Walk: say it again (Subiramo) or slower (buhoro); type as you would speak, without going back.',
      'Walk: take notes 📓 (they go to My words), read the Bible with someone 📖 from your own Bible, and give a tract 📄.',
      'Walk: rules can be common or spiritual, and count prayers, witness, the gospel shared and accepted, and what you buy. The finish screen shows it all, with your time out and time speaking Kinyarwanda.',
      'Debug mode: adjust where a story’s recording splits into sentences, by hand or onto its pauses.',
    ],
  },
  {
    version: '0.31.0',
    date: '2026-12-01',
    changes: [
      'Nyamirambo Walk: walk round a square of streets on a clock from the time you go out. People by the road greet you; turn to them and talk. They answer by your own rules, and when none fits, the clock stops and you write their reply. Photos come later; for now, placeholders and a prompt to make them.',
    ],
  },
  {
    version: '0.30.2',
    date: '2026-12-01',
    changes: [
      'Fixed: a Review round sometimes skipped its finish screen, when a course update arrived just as it ended, for example while you wrote a bridge for its last word.',
    ],
  },
  {
    version: '0.30.1',
    date: '2026-11-30',
    changes: [
      'Play under your spoken bridge now plays the latest recording, also after Record again.',
      'Debug mode: Fix recordings also cuts the number drills’ recordings.',
    ],
  },
  {
    version: '0.30.0',
    date: '2026-11-30',
    changes: [
      'Debug mode: Fix recordings lists the recordings you marked wrong or right, and cuts one where it should start and end. Admins can save the cut for everyone.',
    ],
  },
  {
    version: '0.29.0',
    date: '2026-11-30',
    changes: [
      'Home marks what to do next: Review when cards are due, then Learn until today’s goal, then a story to read again, then the exercise you haven’t done for longest.',
      'Say your memory bridge: record it under About this word. It shows instead of the app’s bridges and plays by itself when you miss the word.',
      'The break reminder waits until you finish an exercise.',
    ],
  },
  {
    version: '0.28.1',
    date: '2026-11-30',
    changes: ['Once you pick the word you mixed up, the other words leave the list.'],
  },
  {
    version: '0.28.0',
    date: '2026-11-30',
    changes: [
      'How it’s built: every word now says what it is made of and where it comes from, such as byoroshye from koroha, to be easy, or urubyiruko, the young, from kwiruka, to run. Related words join its family.',
      'Better memory bridges: 865 weak ones rewritten. Average quality, out of 5: English 3.12 before, 3.49 now; German 3.01 before, 3.38 now.',
      'The two pasts are now “recently” (nakinnye) and “a long time ago” (narakinnye).',
      'Don’t confuse with is folded into one line; tap it to see the words and the search.',
      'Sounds right and Sounds wrong sit side by side; the separate Re-record button is gone, as Sounds wrong already asks for a new recording.',
    ],
  },
  {
    version: '0.27.0',
    date: '2026-11-30',
    changes: [
      'Write your own memory bridge for any word, under About this word. It shows instead of the app’s.',
      'About 300 more Swahili links, such as icyumba and chumba (room).',
      'Typing a space in a box under a missed card no longer skips to the next card.',
    ],
  },
  {
    version: '0.26.0',
    date: '2026-11-30',
    changes: [
      'Mixed up two words? Tap “I mixed them up” under Don’t confuse with, or find the other word by its English. Sound Pairs then asks you about those two first.',
      'Look-alike words now include plurals.',
      'What’s new opens at the top.',
    ],
  },
  {
    version: '0.25.0',
    date: '2026-11-30',
    changes: [
      'Every word and phrase now has a memory bridge, in English and German: a silly sentence linking its sound to its meaning. Find it under About this word, or after a miss.',
    ],
  },
  {
    version: '0.24.0',
    date: '2026-11-30',
    changes: [
      'Elision: practise how “of” and “and” shorten before a vowel, like inzu y’umwana (the child’s house) and amazi n’amata, with your own nouns.',
    ],
  },
  {
    version: '0.23.0',
    date: '2026-11-30',
    changes: [
      'Conversations: two new tracks. Proverbs: answer a friend with the proverb that fits, then finish proverbs yourself. Sharing your faith: invite someone to church, share a verse, pray for someone, and say who Jesus is.',
    ],
  },
  {
    version: '0.22.0',
    date: '2026-11-30',
    changes: [
      'Memory bridges: a silly sentence linking a word’s stem to its meaning, in English, and in German if you choose it. The first hundred or so are in.',
      'About this word also lists words that look alike but mean something else, so you learn to tell them apart.',
      'Missed a word? Its notes now open by themselves before the next card.',
    ],
  },
  {
    version: '0.21.0',
    date: '2026-11-27',
    changes: [
      'Every block on the wall is now equally bright, whatever its colour.',
      'History: choose whether weeks start on Monday or Sunday for your weekly time.',
      'Many more word families, like kwiga, kwigisha and inyigisho, or kwandika and umwanditsi.',
    ],
  },
  {
    version: '0.20.0',
    date: '2026-11-27',
    changes: [
      'Translate a text, on Stories: paste an English text, like a Bible passage, or open a .txt file. It is translated sentence by sentence, and you read and hear it like a story, each line in Kinyarwanda and English.',
    ],
  },
  {
    version: '0.19.0',
    date: '2026-11-27',
    changes: [
      'Dark theme: the Home banner is darker still.',
      'Debug mode: a list of every memory hint and word family, from Profile.',
    ],
  },
  {
    version: '0.18.0',
    date: '2026-11-27',
    changes: [
      'Conversations: talk through everyday situations in eight levels, from greetings to a whole conversation. Pick your reply at first, then build it from words, then type it, as the person on your role card.',
    ],
  },
  {
    version: '0.17.0',
    date: '2026-11-27',
    changes: [
      'Long text, like a proverb, now gets smaller so it fits on its card.',
      'Dark theme: darker cards, and the Home banner now matches.',
      'A perfect Learn batch is as bright a blue as a perfect Review round is green.',
      'Memory hints can now include French, in Profile, Settings.',
      'Two proverbs were removed from the course.',
    ],
  },
  {
    version: '0.16.0',
    date: '2026-11-27',
    changes: [
      'Learn blocks on the wall show how a batch went: blue when every answer was right, red when none was, purple in between.',
      'Word Families: pick the word that grows from the same stem as one you know, like gukina and umukino, among words that only look alike.',
    ],
  },
  {
    version: '0.15.0',
    date: '2026-11-27',
    changes: [
      'Noun Classes: pick which class a noun you’ve learned is in, or make its plural or singular, then see its prefix in its class’s colour.',
    ],
  },
  {
    version: '0.14.0',
    date: '2026-11-27',
    changes: [
      'Fixed: a word’s stem listed unrelated words that only looked alike. It now shows its real family, like gukina, umukino and umukinnyi.',
      'About this word, under a card: its family, and memory hints in English, and in Swahili or German if you choose them in Profile.',
      'Sounds wrong now asks for the recording to be made again, in the same tap.',
    ],
  },
  {
    version: '0.13.0',
    date: '2026-11-27',
    changes: [
      'Sound Pairs: tell apart words that look and sound almost the same, like umwana (child) and umwaka (year). Read a meaning and pick the word, or hear a word and pick the one that was said.',
    ],
  },
  {
    version: '0.12.0',
    date: '2026-11-27',
    changes: [
      '75 more phrases: 50 for everyday life, from asking the time to wishing a happy birthday, then 25 Kinyarwanda proverbs with what they mean.',
      'The new phrases have no audio yet; it comes once they’ve been checked.',
    ],
  },
  {
    version: '0.11.0',
    date: '2026-11-27',
    changes: [
      'The back of a card shows a noun’s class prefix in its class’s colour (1/2 blue, 3/4 green, 7/8 orange, 9/10 red, and so on) and underlines the stem.',
      'Tap the stem to see what the prefix means and which words you’ve learned share the stem.',
      'Streak freezes: earn more with perfect rounds of 20, and keep as many as you earn. The next freeze takes one more perfect round in a row than the freezes you have. You still get one free each week when you have none.',
    ],
  },
  {
    version: '0.10.0',
    date: '2026-11-27',
    changes: [
      'A cleaner finish screen: tap a block on the wall to see how that round went, or a gray one to see the rounds still to come. The gray blocks now fade out softly, in dark mode too.',
      'Recording sounds wrong? Say so under the card, front or back. Its play button turns red and it only plays when you tap it.',
      'A re-record request stays shown the next time you meet the card.',
    ],
  },
  {
    version: '0.9.0',
    date: '2026-11-27',
    changes: [
      'Review timing: try FSRS, the scheduler Anki uses, in Profile, Settings. It fits each card’s wait to how well you know it. Switch back any time: your cards are rescheduled from your answers.',
      'With FSRS, Review shows how often each card comes back (“every 3.4 days”) and when it comes back after each answer.',
      'Verb Builder asks about the verbs you haven’t mastered yet, instead of the ones you already know.',
    ],
  },
  {
    version: '0.8.0',
    date: '2026-11-27',
    changes: [
      'Review: tapped the wrong button? “Undo last answer” takes it back for a few seconds after you answer.',
      'Cards with audio ask whether the recording sounds right. Once you confirm it, the play button turns green.',
      'Today’s wall shows the rounds still to come as gray blocks: dark gray for what is due now, light gray for later today.',
      'Fewer reviews: a card you still know after a long gap moves up further, to match how long you remembered it.',
      'Dark mode. It follows your phone, or choose Light or Dark in Profile, Settings.',
    ],
  },
  {
    version: '0.7.0',
    date: '2026-11-27',
    changes: [
      'Learn comes in batches of 20 answers. Each batch adds a blue block to today’s wall, which starts empty every day.',
      'Stories: you can play a story with each line in English after it, in your phone’s own voice.',
      'Card audio plays on its own more reliably, especially on iPhone.',
      'New installs since 0.5.0 had no card audio. Fixed: it downloads the next time the app checks for course changes.',
      'Debug mode asks before anything that costs money, with an estimate: writing a story, or making its audio.',
    ],
  },
  {
    version: '0.6.0',
    date: '2026-11-27',
    changes: [
      'Review: a round starts when 20 cards are due. With fewer due, Review says when the round starts, unless fewer than 20 are due by the end of the day.',
      'Review: the wall is centred, and it shows missed words in the form you saw them.',
      'After 25 minutes of practice without a break, the app suggests a short break.',
      'Home: how many you’ve reviewed today has its own line.',
    ],
  },
  {
    version: '0.5.0',
    date: '2026-11-27',
    changes: [
      'Emoji on the back of about half the course’s cards, where one shows the meaning.',
      'Review: the finish screen shows today’s rounds as a wall of blocks, coloured from red to green by how many you knew. Tap a block to see its missed words.',
      'Debug mode in Profile, Settings: a dot in the corner shows whether your time is being counted, and Verb Builder shows what is left to master at your level.',
      'Review: answering quickly while the app updated in the background could repeat a card and stop the round. Fixed.',
    ],
  },
  {
    version: '0.4.0',
    date: '2026-11-27',
    changes: [
      'Review comes in rounds of 20. The count only goes up: cards that come due during a round wait for the next one.',
      'After each round you see what you did, and you can start another round or stop there.',
      'Home shows how long the next round takes, and how many you’ve reviewed today. The full number waiting is in small print.',
      'With a big pile, the first round starts with words you’re likely to know, and words you just missed.',
      'With more than 100 reviews waiting, Learn suggests a review round first. You can still learn.',
    ],
  },
  {
    version: '0.3.0',
    date: '2026-11-26',
    changes: [
      'Review: a word you miss comes back in the same form you missed, not an easier one.',
      'Review: due cards come in a random order, so you can’t answer by remembering the order.',
      'Review: the back of the card shows when the card comes back if you knew it and if you didn’t, and the header shows how often it comes now.',
      'Review: a singular noun shows its plural on the back of the card.',
      'Quick Recall: the wrong answers are meanings of words you’ve learned, so the right one doesn’t stand out.',
      'Stories: a rating you give when reading an older story again now counts for the next story.',
      'Profile: Download my progress saves your words, reviews, stories and settings as one file.',
    ],
  },
  {
    version: '0.2.0',
    date: '2026-11-26',
    changes: [
      'Audio speed: slow down words, phrases and stories to 0.85×, 0.7× or 0.5× in Profile, Settings, or with the speed button in a story. The voice keeps its pitch.',
      'Stories: the audio is made the first time you press Play the story, so wait a few seconds the first time.',
      'Stories are now at most 200 words long.',
      'Stories: you can ask for 10 new stories a day, and one at a time. A story that fails to be written counts towards the 10.',
      'Profile shows the app’s version, with this list of changes.',
    ],
  },
  {
    version: '0.1.0',
    date: null,
    changes: ['The first test version.'],
  },
];
