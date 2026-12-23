import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { GreetingHeader } from '../components/GreetingHeader';
import { HeroBanner } from '../components/HeroBanner';
import { PracticeRow } from '../components/PracticeRow';
import { ProgressBar } from '../components/ProgressBar';
import { SectionHeader } from '../components/SectionHeader';
import { drillsOpen, recallOpen } from '../data/drills';
import {
  knownOpenDrills,
  lastPractised,
  markSeenOpen,
  openDrills,
  seenOpen,
} from '../data/practised';
import { newModules, wordGate } from '../engine/unlocks';
import { recommendNext } from '../engine/recommend';
import { loadStories, storiesStatus } from '../data/stories';
import { loadHomeStats, type HomeStats } from '../data/repo';
import { OPEN_AT_IN_REVIEW } from '../engine/quickRecall';
import { dueRepeats } from '../engine/stories';
import type { DueCounts } from '../engine/review';
import { repeatsText, type RepeatDrill } from '../data/repeats';
import { nextRoundSize, roundTime } from '../engine/rounds';
import { waitInWords } from './cardText';
import { ModuleCarousel, type ModuleCard } from './ModuleCarousel';
import { hasFeature, isKinyarwanda, languageName, moduleAvailable } from '../data/language';
import { useProgressVersion } from './useProgressVersion';
import { listDialogs } from '../data/dialogs';

/**
 * The next review round and its time, with the whole pile only in small print (decision 201),
 * or, with nothing due, when the next card is and how many were reviewed today.
 */
function reviewSubtitle(stats: HomeStats, now: number): string {
  const line = reviewSubtitleToday(stats, now);
  // A big overdue pile, spread over days (decision 291).
  const { held, days } = stats.backlog;
  return held > 0
    ? `${line} · ${held} more over the next ${days === 1 ? 'day' : `${days} days`}`
    : line;
}

function reviewSubtitleToday(stats: HomeStats, now: number): string {
  const c = stats.review;
  const due = c.overdue + c.dueNow;
  if (due > 0 && !stats.gate.open && stats.gate.opensAt !== null)
    return `${due} due · next round in ${waitInWords(stats.gate.opensAt - now)}`;
  if (due > 0) {
    const size = nextRoundSize(due);
    const round = `Round of ${size} · ${roundTime(size, stats.pace.secondsPerCard)}`;
    return due > size ? `${round} · ${due} waiting` : round;
  }
  if (c.total === 0) return 'Opens when you learn your first word';
  if (c.nextDueAt !== null) return `All caught up · next in ${waitInWords(c.nextDueAt - now)}`;
  return 'All caught up';
}

/** The banner's review line: the next round and its time, or when it opens. */
function reviewLine(stats: HomeStats, now: number): string {
  const due = stats.review.overdue + stats.review.dueNow;
  if (due > 0 && !stats.gate.open && stats.gate.opensAt !== null)
    return `Next review round in ${waitInWords(stats.gate.opensAt - now)}`;
  if (due > 0)
    return `Next review round: ${roundTime(nextRoundSize(due), stats.pace.secondsPerCard)}`;
  return 'No reviews due';
}

/** Overdue, due now, later today, tomorrow and the total, as the spec lists them. */
function DueSummary({ counts }: { counts: DueCounts }) {
  const cells: Array<[string, number]> = [
    ['Overdue', counts.overdue],
    ['Due now', counts.dueNow],
    ['Later today', counts.laterToday],
    ['Tomorrow', counts.tomorrow],
    ['In Review', counts.total],
  ];
  // Folded away, as the Review button already says what is due (learner feedback, decision 290).
  return (
    <details className="due-details">
      <summary className="body-small">Details</summary>
      <dl className="due-summary" aria-label="Review">
        {cells.map(([label, n]) => (
          <div key={label} className="due-cell">
            <dt className="body-small">{label}</dt>
            <dd className="h3">{n}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

/**
 * A drill tile's meta, led by how many of its questions are due again (learner feedback of
 * 10 December): "3 to repeat · …".
 */
function withRepeats(meta: string, drill: RepeatDrill): string {
  const due = repeatsText(drill);
  return due ? (meta.trim() ? `${due} · ${meta}` : due) : meta;
}

/** The drills open once numbers 1 to 5 are learned. */
function drillMeta(stats: HomeStats | null): string {
  if (!stats) return ' ';
  const { learned, needed } = stats.numbers;
  return learned >= needed ? 'About 2 minutes' : `${learned} of ${needed} numbers learned`;
}

/** Quick Recall opens at 20 in Review, once a few of them are well known. */
function recallMeta(stats: HomeStats | null): string {
  if (!stats) return ' ';
  if (recallOpen(stats.recall)) return 'About 2 minutes';
  if (stats.recall.inReview < OPEN_AT_IN_REVIEW)
    return `${stats.recall.inReview} of ${OPEN_AT_IN_REVIEW} in Review`;
  return `${stats.recall.wellKnown} well known so far`;
}

interface StoriesInfo {
  wordsLearned: number;
  needed: number;
  due: number;
}

/** Stories open at 100 words; after that, repeats due show beside a new story. */
function storiesMeta(s: StoriesInfo | null): string {
  if (!s) return ' ';
  if (s.wordsLearned < s.needed) return `${s.wordsLearned} of ${s.needed} words learned`;
  return s.due > 0 ? `${s.due} to read again` : 'A new story';
}

/** The modules not built yet, from the product spec. */

/** "Sixteen ways to practise", or as many as the course language has (decision 296). */
function modulesSubtitle(n: number): string {
  const words = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
  if (n === 15) return 'Fifteen ways to practise';
  if (n === 16) return 'Sixteen ways to practise';
  return `${words[n] ?? n} ${n === 1 ? 'way' : 'ways'} to practise`;
}

/** Until the learner sets a name on Profile. */
const LEARNER_NAME = 'Learner';
/** Dialogs open once this many words are learned (decision 308): they are built from them. */
const DIALOG_WORDS = 20;
const dialogsMeta = (n: number) =>
  n === 0 ? 'Build your first dialog' : `${n} ${n === 1 ? 'dialog' : 'dialogs'}`;

export function Home() {
  const navigate = useNavigate();
  const [stats, setStats] = useState<HomeStats | null>(null);
  const [stories, setStories] = useState<StoriesInfo | null>(null);
  const [drills, setDrills] = useState<string[] | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const version = useProgressVersion();

  useEffect(() => {
    let alive = true;
    void loadHomeStats(now).then((s) => {
      if (alive) setStats(s);
    });
    void Promise.all([storiesStatus(), loadStories()]).then(([st, list]) => {
      if (alive) setStories({ ...st, due: dueRepeats(list, now).length });
    });
    return () => {
      alive = false;
    };
  }, [now, version]);

  // Recount when items come due, and when the learner returns to the tab.
  const nextDueAt = stats?.review.nextDueAt ?? null;
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    const t =
      nextDueAt === null
        ? undefined
        : setTimeout(refresh, Math.min(Math.max(0, nextDueAt - Date.now()) + 250, 60 * 60 * 1000));
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      clearTimeout(t);
    };
  }, [nextDueAt]);

  const goal = stats?.dailyGoal ?? 10;
  const today = stats?.learnedToday ?? 0;
  const due = stats ? stats.review.overdue + stats.review.dueNow : 0;
  const learned = stats ? stats.words.learned + stats.phrases.learned : 0;
  const total = stats ? stats.words.total + stats.phrases.total : 0;

  // What to do next (decision 227), once everything it depends on is known. Which drills are
  // open takes a while to work out, so it is only asked when Review, Learn and Stories have
  // nothing waiting.
  const input =
    stats && stories
      ? {
          due,
          roundOpen: stats.gate.open,
          learnedToday: today,
          dailyGoal: goal,
          storiesDue: stories.due,
          lastPractised: lastPractised(),
        }
      : null;
  const first = input ? recommendNext({ ...input, openDrills: [] }) : null;
  const needDrills = input !== null && first === null;
  const recall = stats?.recall;
  useEffect(() => {
    if (!needDrills || !recall) return;
    let alive = true;
    void openDrills(recall, learned).then(
      (d) => alive && setDrills(d.filter((t) => moduleAvailable(t))),
    );
    return () => {
      alive = false;
    };
  }, [needDrills, recall, learned]);
  // Drills worked out before stay known, to show which are still to open (decision 240).
  useEffect(() => {
    let alive = true;
    void knownOpenDrills()?.then((d) => alive && setDrills(d.filter((t) => moduleAvailable(t))));
    return () => {
      alive = false;
    };
  }, []);
  // Stories and Dialogs join the rotation too (decision 310): practised longest ago, Stories
  // is suggested for a new story, not only when one is due to be read again.
  const rotation = drills && [
    ...(stories && stories.wordsLearned >= stories.needed && moduleAvailable('Stories')
      ? ['Stories']
      : []),
    ...drills,
    ...(learned >= DIALOG_WORDS && moduleAvailable('Dialogs') ? ['Dialogs'] : []),
  ];
  const next =
    first ?? (input && rotation ? recommendNext({ ...input, openDrills: rotation }) : null);

  const allCards: ModuleCard[] = [
    {
      title: 'Learn',
      description: 'New words and phrases, until each one sticks.',
      meta: `${learned} of ${total} learned`,
      onClick: () => navigate('/learn/words'),
    },
    {
      title: 'Review',
      description: 'Recall what you know, spaced out up to a year.',
      meta: stats ? `${stats.review.total} in Review` : ' ',
      detail:
        stats && due > 0 ? roundTime(nextRoundSize(due), stats.pace.secondsPerCard) : undefined,
      onClick: () => navigate('/review'),
    },
    {
      title: 'Kinyarwanda Cousins',
      description: 'New Swahili words through the Kinyarwanda words they sound like.',
      meta: 'mwaka, umwaka',
      onClick: () => navigate('/cousins'),
    },
    {
      title: 'Conversations',
      description: 'Talk through everyday situations, level by level.',
      meta: '16 levels in 3 tracks',
      onClick: () => navigate('/conversations'),
    },
    {
      title: 'Dialogs',
      description: 'Join your phrases: what they may ask, and what you could answer.',
      meta: dialogsMeta(listDialogs().length),
      onClick: () => navigate('/dialogs'),
    },
    {
      title: 'Stories',
      description: 'Short stories made from words you already know.',
      meta: storiesMeta(stories),
      onClick: () => navigate('/stories'),
    },
    {
      title: 'Verb Builder',
      description: 'Build verbs from picture cues: who, when, what.',
      meta: stats ? `Level ${stats.verbLevel}` : ' ',
      onClick: () => navigate('/verbs'),
    },
    {
      title: 'Speed Speaking',
      description: 'Say a noun and a number aloud, fast.',
      meta: withRepeats(drillMeta(stats), 'speed_speaking'),
      onClick: () => navigate('/drills/speaking'),
    },
    {
      title: 'Number Listening',
      description: 'Hear a number and type it as fast as you can.',
      meta: withRepeats(drillMeta(stats), 'number_listening'),
      onClick: () => navigate('/drills/numbers'),
    },
    {
      title: 'Quick Recall',
      description: 'Pick a word’s meaning against the clock.',
      meta: withRepeats(recallMeta(stats), 'quick_recall'),
      onClick: () => navigate('/drills/recall'),
    },
    {
      title: 'Sound Pairs',
      description: 'Tell near-identical words apart, by reading and by ear.',
      meta: withRepeats('umwana or umwaka?', 'sound_pairs'),
      onClick: () => navigate('/drills/pairs'),
    },
    {
      title: 'Noun Classes',
      description: 'Which class a noun is in, and how its plural is made.',
      meta: withRepeats('igitabo, ibitabo', 'noun_classes'),
      onClick: () => navigate('/drills/classes'),
    },
    {
      title: 'Word Families',
      description: 'Words that grow from one stem, among look-alikes.',
      meta: withRepeats('gukina, umukino', 'word_families'),
      onClick: () => navigate('/drills/families'),
    },
    {
      title: 'Connections',
      description: 'Match words that belong together: opposites, plurals, replies and more.',
      meta: withRepeats('umugabo – umugore', 'connections'),
      onClick: () => navigate('/drills/connections'),
    },
    {
      title: 'Elision',
      description: 'How “of” and “and” shorten before a vowel.',
      meta: withRepeats('inzu y’umwana', 'elision'),
      onClick: () => navigate('/drills/elision'),
    },
    {
      title: 'Word Building',
      description: 'Split words into their pieces, and join pieces into words.',
      meta: withRepeats('umu + ntu, n + ra + kin + a', 'word_building'),
      onClick: () => navigate('/drills/building'),
    },
    {
      title: 'Nyamirambo Walk',
      description: 'Walk the streets, greet the people by the road and talk.',
      meta: '12 stops, your own rules',
      onClick: () => navigate('/walk'),
    },
  ];
  // A course without some modules yet (decision 296) shows only the ones it has.
  const cards = allCards.filter((c) => moduleAvailable(c.title));

  // Modules still to open say what they wait for; one opened since the first visit is new
  // (decision 240). The cheap rules are known at once; the drills with costly ones only once
  // worked out.
  const soonOf = (title: string): string | null => {
    if (!stats) return null;
    const words = wordGate(title, learned);
    if (words) return words;
    switch (title) {
      case 'Review':
        return stats.review.total === 0 ? 'Opens with your first word learned' : null;
      case 'Dialogs':
        // Built from learned phrases (decision 308), so it opens once there are a few.
        return learned < DIALOG_WORDS
          ? `Opens at ${DIALOG_WORDS} words learned (${learned} so far)`
          : null;
      case 'Speed Speaking':
      case 'Number Listening':
        return drillsOpen(stats.numbers) ? null : drillMeta(stats);
      case 'Quick Recall':
        return recallOpen(stats.recall) ? null : recallMeta(stats);
      case 'Stories':
        return stories && stories.wordsLearned < stories.needed ? storiesMeta(stories) : null;
      case 'Sound Pairs':
      case 'Noun Classes':
      case 'Word Families':
      case 'Elision':
        return drills && !drills.includes(title) ? 'Opens as you learn more words' : null;
      default:
        return null;
    }
  };
  const openTitles = stats ? cards.map((c) => c.title).filter((t) => !soonOf(t)) : [];
  const seen = seenOpen();
  const fresh = newModules(openTitles, seen);
  useEffect(() => {
    // The first visit sees what is open then; nothing is called new before it.
    if (stats && seen.length === 0 && openTitles.length > 0) markSeenOpen(openTitles);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stats]);
  const modules = cards.map((c) => ({
    ...c,
    ...(c.title === next?.title ? { next: next.why } : {}),
    ...(soonOf(c.title) ? { soon: soonOf(c.title)! } : {}),
    ...(fresh.includes(c.title) ? { isNew: true } : {}),
  }));

  return (
    <div className="stack">
      <GreetingHeader
        name={stats?.name || LEARNER_NAME}
        avatarSrc={stats?.avatar ?? undefined}
        onAvatar={() => navigate('/profile')}
      />
      <HeroBanner
        title="Start Learning today"
        subtitle={
          <>
            <span className="hero-line">{stats ? reviewLine(stats, now) : ' '}</span>
            {stats && stats.pace.reviewedToday > 0 ? (
              <span className="hero-line">{stats.pace.reviewedToday} reviewed today</span>
            ) : null}
            <span className="hero-line">
              {today >= goal
                ? `Goal reached: ${today} learned today`
                : `${today} of ${goal} new items learned today`}
            </span>
          </>
        }
      >
        <ProgressBar
          className="hero-goal"
          value={today / goal}
          size="session"
          label="Today's goal"
        />
      </HeroBanner>
      {stats && learned === 0 ? (
        <section className="panel welcome body-small" aria-label="Welcome">
          <p className="body-bold">Welcome! Start with Learn.</p>
          {isKinyarwanda ? (
            <p>
              Learn ten new words a day; Review brings them back just before you would forget them.
              The other exercises open one after another as you learn, no more than three in each
              hundred words: Conversations at 50 words, Stories at 100, the Verb Builder at 150, up
              to the Nyamirambo Walk at 600. Home marks what to do next.
            </p>
          ) : (
            <p>
              Learn ten new words a day; Review brings them back just before you would forget them.
              Quick Recall opens once 20 words are in Review. The {languageName} course is new: more
              exercises come as it grows.
            </p>
          )}
        </section>
      ) : null}
      <SectionHeader title="Modules" subtitle={modulesSubtitle(cards.length)} />
      <ModuleCarousel cards={modules} />
      <SectionHeader title="Practice" subtitle="Start where you left off" />
      <div className="rows">
        <PracticeRow
          title="Words"
          tone="green"
          subtitle={
            stats
              ? `${stats.wordBand.name} · ${stats.wordBand.learned} of ${stats.wordBand.total} learned`
              : ' '
          }
          progress={
            stats && stats.wordBand.total ? stats.wordBand.learned / stats.wordBand.total : 0
          }
          onClick={() => navigate('/learn/words')}
        />
        {stats && stats.words.learned === 0 && hasFeature('placement') ? (
          <PracticeRow
            title={`Already know some ${languageName}?`}
            tone="blue"
            subtitle="Take the placement check (about 5 minutes)"
            onClick={() => navigate('/placement')}
          />
        ) : null}
        <PracticeRow
          title="Topics"
          tone="green"
          subtitle={stats?.topic ? `Learning ${stats.topic} next` : 'Choose a topic to learn next'}
          onClick={() => navigate('/topics')}
        />
        <PracticeRow
          title="My words"
          tone="yellow"
          subtitle={
            !stats
              ? ' '
              : stats.myWords.total === 0
                ? 'Add your own words to learn'
                : `${stats.myWords.learned} of ${stats.myWords.total} learned`
          }
          progress={stats && stats.myWords.total ? stats.myWords.learned / stats.myWords.total : 0}
          onClick={() => navigate('/words')}
        />
        <PracticeRow
          title="Phrases"
          tone="blue"
          subtitle={stats ? `${stats.phrases.learned} of ${stats.phrases.total} learned` : ' '}
          progress={stats && stats.phrases.total ? stats.phrases.learned / stats.phrases.total : 0}
          onClick={() => navigate('/learn/phrases')}
        />
        <PracticeRow
          title="Review"
          tone="yellow"
          subtitle={stats ? reviewSubtitle(stats, now) : ' '}
          onClick={() => navigate('/review')}
        />
      </div>
      {stats && stats.review.total > 0 ? <DueSummary counts={stats.review} /> : null}
    </div>
  );
}
