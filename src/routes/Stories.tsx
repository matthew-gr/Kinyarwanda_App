import { RoundWall } from './RoundWall';
import { wallToday } from '../data/wall';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { AppBar } from '../components/AppBar';
import { Badge } from '../components/Badge';
import { cx } from '../components/cx';
import { Icon } from '../components/Icon';
import type { StoryRow } from '../data/db';
import { countWhilePlaying } from '../data/activity';
import { applyAudioSpeed, getAudioSpeed } from '../data/audioSpeed';
import { dollars, PINDO_REQUEST_USD } from '../data/costs';
import { getDebugMode } from '../data/debugMode';
import { isKinyarwanda, language, languageName } from '../data/language';
import {
  lineMeaning,
  meaningName,
  meaningTag,
  questionsTag,
  shownMeaning,
  titleMeaning,
  type StoryMeaning,
} from '../data/storyMeaning';
import { SpeedButton } from './SpeedButton';
import { addMyWord, findMyWord } from '../data/myWords';
import { STORY_MODELS, storyModelLabel } from '../../supabase/functions/_shared/story';
import {
  addToLearn,
  findInCourse,
  finishReading,
  getStoryModel,
  learnStoryWord,
  loadStories,
  loadStory,
  MAX_TRANSLATE_CHARS,
  newStory,
  newStoryCost,
  requestStoryAudio,
  saveFeedback,
  setStoryModel,
  storiesOpen,
  storiesStatus,
  storyNewWords,
  STORY_TAG,
  isTranslation,
  translateCost,
  translateText,
  type StoriesStatus,
  type StoryNewWord,
  type WordInCourse,
} from '../data/stories';
import { dueRepeats, readCounts, tokens, type StoryFeedback } from '../engine/stories';
import { ReportLink } from './CardExtras';
import { WordForm } from './MyWords';
import { sentenceAtShare, span, storySplits } from '../engine/storySplit';
import { waitInWords } from './cardText';
import { playThen } from './drillTime';
import { StorySplit } from './StorySplit';
import { useDebugMode } from './useDebugMode';
import { useProgressVersion } from './useProgressVersion';
import { useAdmin } from './admin/useAdmin';
import { DictationField, DictationResult } from './StoryDictation';
import { suggestedTopic, wordsMetInStories } from '../data/stories';
import { TOPICS } from '../engine/vocabulary';
import {
  dictationDone,
  finishTyping,
  startPractice,
  takeJustFinished,
  type JustFinished,
  type TypingSummary,
  freshDictation,
  startTypingClock,
  storyRecord,
  hasAudio,
  loadDictation,
  saveDictation,
} from '../data/storyDictation';
import {
  canPlay,
  played,
  englishAccepted,
  practiceLine,
  perfect,
  type DictationLine,
  type DictationPart,
} from '../engine/dictation';

/** Hold a word this long to add it to Learn without opening its meaning. */
const LONG_PRESS_MS = 550;

function readingLine(s: StoryRow, now: number): string {
  if (s.retired) return 'Finished: read 5 times';
  if (s.reads === 0) return 'New';
  const due = s.next_due_at ? Date.parse(s.next_due_at) : null;
  if (due !== null && due <= now) return 'Ready to read again';
  return `Read ${s.reads} ${s.reads === 1 ? 'time' : 'times'} · back in ${waitInWords((due ?? now) - now)}`;
}

/** The Stories screen: a new story, repeats that are due, and the learner's stories. */
export function Stories() {
  const navigate = useNavigate();
  const version = useProgressVersion();
  const [status, setStatus] = useState<StoriesStatus | null>(null);
  const [stories, setStories] = useState<StoryRow[]>([]);
  const [writing, setWriting] = useState(false);
  const [problem, setProblem] = useState<'signed-out' | string | null>(null);
  const [model, setModel] = useState(getStoryModel);
  /** A story whose every line just came right, shown here once (decision 270). */
  const [justFinished] = useState(takeJustFinished);
  /** Learned words met in a story so far (decision 271). */
  const [met, setMet] = useState<Awaited<ReturnType<typeof wordsMetInStories>> | null>(null);
  /** The topic picked for the next story, or null for the suggested one (decision 275). */
  const [topic, setTopic] = useState<string | null>(null);
  const now = Date.now();

  useEffect(() => {
    let alive = true;
    void Promise.all([storiesStatus(), loadStories(), wordsMetInStories()]).then(
      ([st, list, m]) => {
        if (!alive) return;
        setStatus(st);
        setStories(list);
        setMet(m);
      },
    );
    return () => {
      alive = false;
    };
  }, [version]);

  const write = async () => {
    // Debug mode asks first, with what it would cost (decision 204).
    if (getDebugMode()) {
      const cost = await newStoryCost(model);
      const name = storyModelLabel(`ai:${model}`) ?? model;
      if (
        cost &&
        !window.confirm(
          `Writing a story asks Claude (${name}). Estimated cost: about ${dollars(cost.once)}, or ${dollars(cost.twice)} if it has to write it twice. Write it?`,
        )
      )
        return;
    }
    setWriting(true);
    setProblem(null);
    const out = await newStory(model, topic);
    setWriting(false);
    if (out.type === 'story') navigate(`/stories/${out.story.id}`);
    else setProblem(out.type === 'signed-out' ? 'signed-out' : out.message);
  };

  const due = dueRepeats(stories, now);

  return (
    <main className="screen screen-learn screen-stories">
      <AppBar title="Stories" onBack={() => navigate('/')} backLabel="Back to Home" />
      {justFinished ? <StoryFinished done={justFinished} /> : null}
      {!status ? null : !storiesOpen(status) ? (
        <section className="learn-done">
          <h2 className="h2-bold">Stories open at {status.needed} words</h2>
          <p className="body">
            Short stories are written from the words you know, so they wait until you know enough of
            them. {status.wordsLearned} of {status.needed} words learned so far.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => navigate('/learn/words')}
          >
            Go to Learn
          </button>
        </section>
      ) : (
        <>
          <section className="panel story-new">
            <h2 className="h2-bold">A new story</h2>
            <p className="body">
              Written for you by AI, mostly from words you know. Tap any word for its meaning.
            </p>
            {met && met.learned > 0 ? (
              <p className="body-small story-met">
                You’ve met {met.met} of your {met.learned} learned words in a story. Each new story
                brings in some of the rest.
              </p>
            ) : null}
            {met && met.topics.size > 0 ? (
              <TopicPick topics={met.topics} value={topic} disabled={writing} onChange={setTopic} />
            ) : null}
            <label className="field">
              <span className="body-bold">Written by (while we compare them)</span>
              <select
                className="field-input field-select body"
                value={model}
                disabled={writing}
                onChange={(e) => {
                  setModel(e.target.value);
                  setStoryModel(e.target.value);
                }}
              >
                {STORY_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="btn btn-primary"
              disabled={writing}
              onClick={() => void write()}
            >
              {writing ? 'Writing your story…' : 'Read a new story'}
            </button>
            <p className="body-small story-note" role="status">
              {writing
                ? 'This takes about half a minute.'
                : problem === 'signed-out'
                  ? 'Sign in on Profile to get stories. They are written on the server and kept with your account.'
                  : (problem ?? ' ')}
            </p>
            {problem === 'signed-out' ? (
              <button type="button" className="btn btn-missed" onClick={() => navigate('/profile')}>
                Go to Profile
              </button>
            ) : null}
          </section>

          <TranslatePanel model={model} />

          {due.length > 0 ? (
            <section aria-labelledby="stories-due">
              <h2 id="stories-due" className="h3-bold story-list-title">
                Ready to read again
              </h2>
              <StoryList stories={due} now={now} />
            </section>
          ) : null}

          {stories.length > 0 ? (
            <section aria-labelledby="stories-all">
              <h2 id="stories-all" className="h3-bold story-list-title">
                Your stories
              </h2>
              <StoryList stories={stories} now={now} />
            </section>
          ) : null}
        </>
      )}
    </main>
  );
}

/**
 * Paste or open an English text (such as a Bible passage), have it translated, and read it
 * line by line in Kinyarwanda and English like a story (decision 217).
 */
function TranslatePanel({ model }: { model: string }) {
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const tooLong = text.length > MAX_TRANSLATE_CHARS;

  const open = async (file: File | undefined) => {
    if (!file) return;
    setProblem(null);
    if (file.size > 200_000) {
      setProblem('That file is too big. Paste a passage of up to about 250 words instead.');
      return;
    }
    setText((await file.text()).trim());
  };

  const go = async () => {
    const t = text.trim();
    if (!t || tooLong) return;
    // Debug mode asks first, with what it would cost (decision 204).
    if (
      getDebugMode() &&
      !window.confirm(
        `Translating this asks Claude (${storyModelLabel(`ai:${model}`) ?? model}). Estimated cost: about ${dollars(translateCost(model, t))}.${isKinyarwanda ? ` Its audio, made on the first Play, is one more request to Pindo (about ${dollars(PINDO_REQUEST_USD)}).` : ''} Translate it?`,
      )
    )
      return;
    setBusy(true);
    setProblem(null);
    const out = await translateText(t, model);
    setBusy(false);
    if (out.type === 'story') navigate(`/stories/${out.story.id}`);
    else
      setProblem(
        out.type === 'signed-out'
          ? 'Sign in on Profile to translate texts. They are translated on the server.'
          : out.message,
      );
  };

  return (
    <section className="panel story-new" aria-labelledby="translate-title">
      <h2 id="translate-title" className="h2-bold">
        Translate a text
      </h2>
      <p className="body">
        Paste an English text, such as a Bible passage, or open a .txt file. It is translated
        sentence by sentence, and you read it like a story: each line in {languageName} and English.
      </p>
      <label className="field">
        <span className="body-bold">Your English text</span>
        <textarea
          className="field-input body translate-text"
          rows={6}
          value={text}
          disabled={busy}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <p className={cx('body-small', tooLong && 'translate-too-long')}>
        {text.length} of {MAX_TRANSLATE_CHARS} characters
        {tooLong ? ': shorten it to translate it.' : '.'}
      </p>
      <label className="btn btn-missed translate-file">
        Open a .txt file
        <input
          type="file"
          accept=".txt,text/plain"
          disabled={busy}
          onChange={(e) => void open(e.target.files?.[0])}
        />
      </label>
      <button
        type="button"
        className="btn btn-primary"
        disabled={busy || !text.trim() || tooLong}
        onClick={() => void go()}
      >
        {busy ? 'Translating…' : 'Translate it'}
      </button>
      <p className="body-small story-note" role="status">
        {busy
          ? 'This takes about half a minute.'
          : (problem ?? 'Counts as one of your stories for today.')}
      </p>
    </section>
  );
}

function StoryList({ stories, now }: { stories: StoryRow[]; now: number }) {
  const navigate = useNavigate();
  return (
    <ul className="story-list">
      {stories.map((s) => (
        <li key={s.id}>
          <button type="button" className="story-row" onClick={() => navigate(`/stories/${s.id}`)}>
            <span className="story-row-title" lang={language.tag}>
              {s.title}
            </span>
            <span className="body-small story-row-meta">
              {titleMeaning(s, shownMeaning(s))} · {readingLine(s, now)}
              <span className="story-row-words"> · {wordsPerLine(s)} words a line</span>
            </span>
            <RecordLine story={s} />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** The average number of words in a line of the story, to one decimal (decision 268). */
const wordsPerLine = (s: StoryRow) => {
  const words = s.sentences.reduce((n, x) => n + x.rw.split(/\s+/).filter(Boolean).length, 0);
  return (Math.round((10 * words) / Math.max(1, s.sentences.length)) / 10).toLocaleString('en');
};

/**
 * A story typed to the end (decision 269): today's wall with its block, the share right the
 * first time, the time to all right, and the story's records.
 */
function TypingFinish({ summary, onClose }: { summary: TypingSummary; onClose: () => void }) {
  const pct = summary.done ? Math.round((100 * summary.known) / summary.done) : 0;
  return (
    <section className="panel story-finish" aria-labelledby="story-finish-title">
      <h3 id="story-finish-title" className="h3-bold">
        {summary.kind === 'first' ? 'Story typed' : 'Practice done'}
      </h3>
      <p className="body">
        {summary.kind === 'first'
          ? `${pct}% right the first time (${summary.known} of ${summary.done}, ${languageName} and English).`
          : `${summary.known} of ${summary.done} practised right at once.`}
        {summary.newShare ? ' 🏆 New record: most right the first time!' : ''}
      </p>
      <p className={summary.allRight ? 'body' : 'body-small'}>
        {summary.allRight
          ? 'Every line right. Go back to Stories to see it on today’s wall.'
          : 'Practise the lines not right, until every one is.'}
      </p>
      <button type="button" className="btn btn-missed" onClick={onClose}>
        Close
      </button>
    </section>
  );
}

/**
 * On the story overview, once a story's every line came right (decision 270): today's wall with
 * its block, the share right the first time, the runs and time it took, and its records.
 */
function StoryFinished({ done }: { done: JustFinished }) {
  const s = done.summary;
  return (
    <section className="panel story-finish" aria-labelledby="story-finished-title">
      <h2 id="story-finished-title" className="h3-bold">
        <span lang={language.tag}>{done.title}</span>: every line right
      </h2>
      <RoundWall blocks={wallToday(Date.now())} />
      <p className="body">
        {Math.round(s.firstShare * 100)}% right the first time
        {s.runs > 1 ? `; all right after ${s.runs} runs` : ''}
        {s.ms !== null ? `, in ${minutesText(s.ms)}` : ''}.
        {s.newShare && s.newTime
          ? ' 🏆 New records: most right the first time, and fastest to all right!'
          : s.newShare
            ? ' 🏆 New record: most right the first time!'
            : s.newTime
              ? ' 🏆 New record: fastest to all right!'
              : ''}
      </p>
      <p className="body-small">
        Your best: {Math.round(s.record.bestShare * 100)}% right the first time
        {s.record.bestMs !== null ? ` · all right in ${minutesText(s.record.bestMs)}` : ''}.
      </p>
    </section>
  );
}

/**
 * The learned words the story was asked to bring in (decision 271) that it used, in some form:
 * a word counts when a word of the story starts with its stem, a rough test.
 */
/** The Learn topic the next story is about (decision 275): suggested, or the learner's pick. */
function TopicPick({
  topics,
  value,
  disabled,
  onChange,
}: {
  topics: ReadonlyMap<string, { learned: number; unmet: readonly string[] }>;
  value: string | null;
  disabled: boolean;
  onChange: (key: string | null) => void;
}) {
  const suggested = suggestedTopic(topics);
  const name = (key: string) => TOPICS.find((t) => t.key === key)?.label ?? key;
  const count = (key: string) => {
    const n = topics.get(key)?.unmet.length ?? 0;
    return n ? ` (${n} new in a story)` : '';
  };
  return (
    <label className="field">
      <span className="body-bold">Topic</span>
      <select
        className="field-input field-select body"
        value={value ?? ''}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value || null)}
      >
        <option value="">
          {suggested ? `Suggested: ${name(suggested)}${count(suggested)}` : 'Any'}
        </option>
        {TOPICS.filter((t) => topics.has(t.key)).map((t) => (
          <option key={t.key} value={t.key}>
            {t.label}
            {count(t.key)}
          </option>
        ))}
      </select>
    </label>
  );
}

function focusUsed(story: StoryRow): string[] {
  const focus = Array.isArray(story.settings.focus) ? (story.settings.focus as string[]) : [];
  const words = story.sentences.flatMap((x) => x.rw.toLowerCase().split(/[^\p{L}]+/u));
  return focus.filter((f) => {
    const stem = f
      .toLowerCase()
      .replace(/^(ku|gu|kw|gw)/, '')
      .slice(0, 4);
    return words.some((w) => w === f.toLowerCase() || (stem.length >= 3 && w.includes(stem)));
  });
}

/** A story's personal records from typing it (decisions 267 and 269), once it has some. */
function RecordLine({ story }: { story: StoryRow }) {
  const r = storyRecord(story.id);
  if (!r) return null;
  return (
    <span className="body-small story-row-record">
      🏆 Best: {Math.round(r.bestShare * 100)}% right the first time
      {r.bestMs !== null ? ` · all right in ${minutesText(r.bestMs)}` : ''}
    </span>
  );
}

/**
 * "45 s", "3 min 12 s", "1 h 5 min": seconds under an hour, so a record a few seconds faster
 * doesn't read the same as the one it beat (learner feedback of 21 December).
 */
function minutesText(ms: number): string {
  const s = Math.max(1, Math.round(ms / 1000));
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return s % 60 ? `${m} min ${s % 60} s` : `${m} min`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
}

/** Where the line-by-line English choice is kept. */
const ENGLISH_KEY = 'kinyarwanda.story-english';

/**
 * The whole story in one take, which older Pindo stories have instead of a clip per sentence.
 * New stories get a clip per sentence (decision 195); when a story has those, they are used,
 * because a sentence's place in the whole take can only be guessed from its length.
 */
const wholeTake = (s: StoryRow) =>
  s.sentences.some((x) => x.audio_path) ? null : (s.audio_path ?? null);

/** Where sentence `i` starts and ends in the whole take, as shares of it (decision 233). */
const sentenceSpan = (s: StoryRow, i: number) =>
  span(
    storySplits(
      s.sentences.map((x) => x.rw),
      s.splits,
    ),
    i,
  );

/** Which sentence is being read, judged by how far through the take the voice is. */
const sentenceAt = (s: StoryRow, fraction: number) =>
  sentenceAtShare(
    storySplits(
      s.sentences.map((x) => x.rw),
      s.splits,
    ),
    fraction,
  );

/** One story: sentences to read and hear, words to tap, questions, and feedback. */
export function StoryReader() {
  const navigate = useNavigate();
  const { id = '' } = useParams();
  const admin = useAdmin();
  // In debug mode an admin chooses a free or a paid call to Pindo (decision 211).
  const [pindoChoice, setPindoChoice] = useState<((c: PindoCall | null) => void) | null>(null);
  const askPindo = () =>
    new Promise<PindoCall | null>((resolve) =>
      setPindoChoice(() => (c: PindoCall | null) => {
        setPindoChoice(null);
        resolve(c);
      }),
    );
  const [story, setStory] = useState<StoryRow | null | undefined>(undefined);
  const [english, setEnglish] = useState(false);
  /** Typing the story line by line before its text and English show (decision 261). */
  const [dict, setDict] = useState<DictationLine[] | null>(null);
  /** The typing run just finished, for its finish screen (decision 269). */
  const [finished, setFinished] = useState<TypingSummary | null>(null);
  const [playing, setPlaying] = useState<number | null>(null);
  const [word, setWord] = useState<{
    word: string;
    course: WordInCourse | null;
    /** On the learner's own list already. */
    mine: boolean;
  } | null>(null);
  /** The word being added to My words, in the panel's form. */
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState('');
  /** Bumped when a word is added, so the story's new-word list is read again. */
  const [added, setAdded] = useState(0);
  /** The share of its words known now (decision 320); the share when written until it loads. */
  const [share, setShare] = useState<number | null>(null);
  const stopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    let alive = true;
    void loadStory(id).then((s) => {
      if (!alive) return;
      setStory(s ?? null);
      setDict(s ? loadDictation(s) : null);
    });
    return () => {
      alive = false;
      stopRef.current?.();
    };
  }, [id]);

  /** Read each line's English after it when playing the story; remembered on this device. */
  const [withEnglish, setWithEnglish] = useState(() => {
    try {
      return localStorage.getItem(ENGLISH_KEY) === '1';
    } catch {
      return false;
    }
  });
  /** The story's audio is being made, after its first Play (decision 197). */
  const [voicing, setVoicing] = useState(false);
  /** Debug mode: the editor for where the sentences split (decision 233). */
  const debug = useDebugMode();
  const [splitting, setSplitting] = useState(false);
  /** Play the story once its audio arrives. */
  const playWhenReady = useRef(false);

  const play = useCallback(
    (from: number, onwards: boolean) => {
      if (!story) return;
      stopRef.current?.();
      const whole = wholeTake(story);
      const last = story.sentences.length - 1;
      const next = (i: number) => {
        if (onwards && i < last) go(i + 1);
        else setPlaying(null);
      };
      // Reading line by line in both languages: each line's English after it (learner
      // feedback, 27 November), in the phone's own English voice, which costs nothing.
      const after = (i: number) => {
        if (onwards && withEnglish) sayEnglish(i, () => next(i));
        else next(i);
      };
      const go = (i: number) => {
        const path = story.sentences[i]?.audio_path;
        if (!path) {
          // No clip of its own (an older Pindo story): play its part of the whole take, or
          // all of it from here when nothing comes between the lines.
          if (whole) playPart(whole, i, onwards && !withEnglish, () => after(i));
          else next(i);
          return;
        }
        setPlaying(i);
        stopRef.current = playThen(path, () => after(i));
      };
      const sayEnglish = (i: number, then: () => void) => {
        // A line's English is heard once it is translated (decision 261).
        const text = dict && !dict[i]?.en.done ? null : story.sentences[i]?.en;
        if (!text || typeof speechSynthesis === 'undefined') return then();
        let cancelled = false;
        const line = new SpeechSynthesisUtterance(text);
        line.lang = 'en-GB';
        line.rate = getAudioSpeed();
        line.onend = () => {
          if (!cancelled) then();
        };
        line.onerror = line.onend;
        stopRef.current = () => {
          cancelled = true;
          speechSynthesis.cancel();
        };
        setPlaying(i);
        speechSynthesis.speak(line);
      };
      /** The whole take from `i`'s share of it, to the end or just that sentence. */
      const playPart = (path: string, i: number, toEnd: boolean, onDone: () => void) => {
        const [startAt, endAt] = sentenceSpan(story, i);
        const audio = new Audio(path);
        countWhilePlaying(audio);
        applyAudioSpeed(audio);
        let stopped = false;
        let finished = false;
        const finish = () => {
          if (finished || stopped) return;
          finished = true;
          onDone();
        };
        stopRef.current = () => {
          stopped = true;
          audio.pause();
        };
        setPlaying(i);
        audio.addEventListener('loadedmetadata', () => {
          if (startAt > 0) audio.currentTime = startAt * audio.duration;
        });
        audio.addEventListener('timeupdate', () => {
          if (!(audio.duration > 0) || finished) return;
          const at = audio.currentTime / audio.duration;
          if (!toEnd && at >= endAt) {
            audio.pause();
            finish();
          } else setPlaying(sentenceAt(story, at));
        });
        audio.addEventListener('ended', () => {
          if (toEnd) setPlaying(null);
          else finish();
        });
        const fail = () => {
          if (!stopped) setPlaying(null);
        };
        audio.addEventListener('error', fail);
        audio.play().catch(fail);
      };
      go(from);
    },
    [story, withEnglish, dict],
  );

  // A recording that arrives while the story is open starts its typing at once, as opening it
  // with one would (decision 266).
  const audioArrived = !!story && hasAudio(story);
  useEffect(() => {
    if (!story || dict || !audioArrived) return;
    setDict(loadDictation(story));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audioArrived]);

  // The line playing stays in view as the story plays (learner feedback of 8 December,
  // decision 263).
  useEffect(() => {
    if (playing === null) return;
    const line = document.querySelectorAll('.story-text > li')[playing];
    line?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  }, [playing]);

  // Audio made on the first Play: start it as soon as the story has it.
  useEffect(() => {
    if (!playWhenReady.current || !story?.audio_path) return;
    playWhenReady.current = false;
    play(0, true);
  }, [story, play]);

  /** Plays the story, first asking for its audio if it has none yet. */
  const playStory = async () => {
    if (!story) return;
    if (story.audio_path || story.sentences.some((s) => s.audio_path)) {
      play(0, true);
      return;
    }
    let free = false;
    if (getDebugMode()) {
      if (admin) {
        const call = await askPindo();
        if (!call) return;
        free = call === 'free';
      } else if (
        !window.confirm(
          `Making this story's audio sends one request to Pindo. Cost: about ${dollars(PINDO_REQUEST_USD)}. Make it?`,
        )
      )
        return;
    }
    setVoicing(true);
    setNotice('');
    const got = await requestStoryAudio(story.id, { free });
    setVoicing(false);
    if ('message' in got) {
      setNotice(got.message);
      return;
    }
    playWhenReady.current = true;
    setStory(got.story);
  };

  const show = async (w: string) => {
    setNotice('');
    setAdding(false);
    const [course, mine] = await Promise.all([findInCourse(w), findMyWord(w)]);
    setWord({ word: w, course, mine: mine !== null });
  };

  const add = async (itemId: string, w: string) => {
    const ok = await addToLearn(itemId);
    setNotice(ok ? `Added ${w} to Learn, as the next new word.` : `${w} is already in Learn.`);
    setAdded((n) => n + 1);
  };

  /** The language the story's meanings are shown in (decision 314). */
  const shown: StoryMeaning = story ? shownMeaning(story) : 'en';
  const glossaryMeaning = (w: string) => {
    const g = story?.glossary.find((x) => x.word.toLowerCase() === w);
    return g ? lineMeaning(g, shown) : null;
  };
  /** A word's English, which My words keeps. */
  const meaningOf = (w: string) =>
    story?.glossary.find((g) => g.word.toLowerCase() === w)?.en ?? null;

  /** Holding a word: a course word goes next in Learn; any other onto My words. */
  const hold = async (w: string) => {
    const course = await findInCourse(w);
    if (course?.learned) return setNotice(`You already know ${w}.`);
    if (course) return add(course.item.id, w);
    const en = meaningOf(w);
    if (!en) return show(w);
    const out = await learnStoryWord({ word: w, en, itemId: null });
    setNotice(
      out === 'mine' ? `Added ${w} to My words, to learn next.` : `${w} is already on your list.`,
    );
    setAdded((n) => n + 1);
  };

  /** One side of a line typed, or shown after its last try. */
  const setPart = (i: number, side: 'rw' | 'en', part: DictationPart) => {
    if (!story || !dict) return;
    const next = dict.map((l, j) => (j === i ? { ...l, [side]: part } : l));
    setDict(next);
    saveDictation(story.id, next);
    // A side just finished: the cursor goes on to the next open field, its English after its
    // Kinyarwanda, or the next line's (learner feedback of 9 December, decision 274).
    if (part.done && !dict[i]![side].done)
      setTimeout(() => {
        const fields = [
          ...document.querySelectorAll<HTMLInputElement>('.story-text input[data-line]'),
        ];
        const after = (f: HTMLInputElement) => {
          const line = Number(f.dataset.line);
          return line > i || (line === i && side === 'rw' && f.dataset.side === 'en');
        };
        (fields.find(after) ?? fields[0])?.focus();
      }, 0);
    // The last line done: its English stays in view, as it was while typing; the run goes on
    // today's wall and counts for the story's records (decision 267).
    if (dictationDone(next) && !dictationDone(dict)) {
      setEnglish(true);
      setFinished(finishTyping(story, next, Date.now()));
    }
  };
  /**
   * Plays a line being typed, using this try's one play (decision 270): of its Kinyarwanda, or,
   * once that is done, of its English (decision 285).
   */
  const playOnce = (i: number, side: 'rw' | 'en' = 'rw') => {
    if (!dict) return;
    setPart(i, side, played(dict[i]![side]));
    play(i, false);
  };
  /** Voice typing started: the story's audio stops, so it isn't heard too (decision 285). */
  const stopAudio = () => {
    stopRef.current?.();
    stopRef.current = null;
    setPlaying(null);
  };
  const typing = !dictationDone(dict);
  /** Lines typed, but not every letter right the first time (decision 264). */
  const misses =
    dict && story
      ? dict.filter(
          (l, i) =>
            (l.rw.done && l.rw.tries > 0 && !perfect(l.rw, story.sentences[i]!.rw)) ||
            (l.en.done && l.en.tries > 0 && !englishAccepted(l.en)),
        ).length
      : 0;

  if (story === undefined) return null;
  if (story === null) {
    return (
      <main className="screen screen-learn">
        <AppBar title="Stories" onBack={() => navigate('/stories')} backLabel="Back to Stories" />
        <p className="body">This story isn’t on this device.</p>
      </main>
    );
  }

  const meaning = word
    ? (glossaryMeaning(word.word) ?? (word.course ? word.course.form.en : null))
    : null;
  /** The English kept with a word added to My words. */
  const meaningEn = word
    ? (meaningOf(word.word) ?? (word.course ? word.course.form.en : null))
    : null;
  /**
   * A Swahili story has no audio yet: the story voice reads Kinyarwanda (decision 314). A story
   * voiced already still plays.
   */
  const voiced = isKinyarwanda || !!story.audio_path || story.sentences.some((s) => s.audio_path);

  return (
    <main className="screen screen-learn screen-stories">
      {pindoChoice ? <PindoChoice onChoose={pindoChoice} /> : null}
      <AppBar title="Stories" onBack={() => navigate('/stories')} backLabel="Back to Stories" />
      <header className="story-head">
        <h2 className="h2-bold" lang={language.tag}>
          {story.title}
        </h2>
        <p className="body-small story-head-en" lang={meaningTag(shown)}>
          {titleMeaning(story, shown)}
        </p>
        <p className="story-tags">
          <Badge>
            {story.status === 'approved'
              ? '✓ Checked by a native speaker'
              : isTranslation(story)
                ? 'Your text, translated by AI'
                : 'AI story'}
          </Badge>
          <span className="body-small">About {share ?? story.coverage}% words you know</span>
          {typeof story.settings.topic === 'string' ? (
            <span className="body-small">Topic: {story.settings.topic}</span>
          ) : null}
          {focusUsed(story).length > 0 ? (
            <span className="body-small story-focus">
              New in a story: <span lang={language.tag}>{focusUsed(story).join(', ')}</span>
            </span>
          ) : null}
          {storyModelLabel(story.source) ? (
            <span className="body-small">
              {isTranslation(story) ? 'Translated' : 'Written'} by {storyModelLabel(story.source)}
            </span>
          ) : null}
        </p>
      </header>

      <div className="story-tools">
        {voiced ? (
          <button
            type="button"
            className="btn btn-missed story-tool"
            // Not while lines are being typed: each line plays once a try (decision 270).
            disabled={voicing || typing}
            onClick={() =>
              playing === null ? void playStory() : (stopRef.current?.(), setPlaying(null))
            }
          >
            {playing !== null ? 'Stop' : voicing ? 'Making audio…' : 'Play the story'}
          </button>
        ) : null}
        {typing ? null : (
          <button
            type="button"
            className="btn btn-missed story-tool"
            aria-pressed={english}
            onClick={() => setEnglish((e) => !e)}
          >
            {english ? `Hide ${meaningName(shown)}` : `Show ${meaningName(shown)}`}
          </button>
        )}
        {voiced ? (
          <SpeedButton className="btn btn-missed story-tool story-tool-speed" short />
        ) : null}
      </div>
      {voiced ? null : (
        <p className="body-small story-no-audio">
          {languageName} stories have no audio yet, so they are for reading for now.
        </p>
      )}
      {/* Hearing the English after each line opens once the story's translations are typed or
          shown (decision 268). The phone has an English voice, not a Kinyarwanda one. */}
      {typing || !voiced || shown !== 'en' ? null : (
        <label className="story-english-toggle body-small" htmlFor="story-english">
          <input
            id="story-english"
            type="checkbox"
            checked={withEnglish}
            onChange={(e) => {
              setWithEnglish(e.target.checked);
              try {
                if (e.target.checked) localStorage.setItem(ENGLISH_KEY, '1');
                else localStorage.removeItem(ENGLISH_KEY);
              } catch {
                // Storage can be blocked; the choice holds until the story is closed.
              }
            }}
          />
          Play the story with each line in English after it
        </label>
      )}
      {debug && wholeTake(story) ? (
        splitting ? (
          <StorySplit
            story={story}
            audioPath={wholeTake(story)!}
            onClose={(saved) => {
              setSplitting(false);
              if (saved) setStory(saved);
            }}
          />
        ) : (
          <button
            type="button"
            className="btn btn-missed"
            onClick={() => {
              stopRef.current?.();
              setPlaying(null);
              setSplitting(true);
            }}
          >
            Adjust where the sentences split
          </button>
        )
      ) : null}

      {typing && dict ? (
        <div className="story-typing body-small">
          <p>
            Listen to each line (🔊) and type what you hear; then type it in English. Right words
            stay; after three tries the line is shown. Any order.{' '}
            {dict.filter((l) => l.rw.done && l.en.done).length} of {dict.length} lines done.
          </p>
          <button
            type="button"
            className="btn btn-missed"
            onClick={() => {
              const shown = dict.map((l) => ({
                rw: l.rw.done ? l.rw : { ...l.rw, done: true, revealed: true },
                en: l.en.done ? l.en : { ...l.en, done: true, revealed: true },
              }));
              setDict(shown);
              saveDictation(story.id, shown);
            }}
          >
            Show it all without typing
          </button>
        </div>
      ) : null}
      {finished ? <TypingFinish summary={finished} onClose={() => setFinished(null)} /> : null}
      {dict || hasAudio(story) ? (
        <p className="story-typing-actions">
          {/* Not right after a run, beside its practice: a slip there started the story over
              (learner feedback of 21 December). It comes back once the lines are all right. */}
          {!typing && !finished && !(dict && misses > 0) ? (
            <button
              type="button"
              className="btn btn-missed"
              onClick={() => {
                const fresh = freshDictation(story);
                setDict(fresh);
                saveDictation(story.id, fresh);
                startTypingClock(story.id, Date.now());
                setFinished(null);
              }}
            >
              {dict ? '⌨️ Type it again' : '⌨️ Type it: what you hear, then in English'}
            </button>
          ) : null}
          {dict && misses > 0 ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                // The lines not right the first time, to type again until they are.
                // Only what wasn't right: a line mostly right keeps its green words (decision 274).
                const again = dict.map((l, i) =>
                  (l.rw.done && l.rw.tries > 0 && !perfect(l.rw, story.sentences[i]!.rw)) ||
                  (l.en.done && l.en.tries > 0 && !englishAccepted(l.en))
                    ? practiceLine(l, story.sentences[i]!.rw, story.sentences[i]!.en)
                    : l,
                );
                setDict(again);
                saveDictation(story.id, again);
                startPractice(
                  story.id,
                  again.flatMap((l, i) => (l !== dict[i] ? [i] : [])),
                );
                setFinished(null);
              }}
            >
              ↻ Practise the {misses} {misses === 1 ? 'line' : 'lines'} not right the first time
            </button>
          ) : null}
        </p>
      ) : null}

      <ol className="story-text panel">
        {story.sentences.map((s, i) => (
          <li key={i} className={cx('story-sentence', playing === i && 'story-sentence-playing')}>
            {dict && !dict[i]!.rw.done ? (
              <div className="story-rw story-typing-line">
                <button
                  type="button"
                  className={cx(
                    'kn-reset-btn story-replay story-replay-once',
                    // Used up for this try: dimmed and struck through (decision 272).
                    !canPlay(dict[i]!.rw) && 'is-used',
                  )}
                  // Once a try, three times before the line is shown (decision 270).
                  disabled={!canPlay(dict[i]!.rw)}
                  title={
                    canPlay(dict[i]!.rw)
                      ? 'Play the line: one play for each try'
                      : 'One play per try: type what you heard, then it plays again'
                  }
                  onClick={() => playOnce(i)}
                  aria-label={`Play sentence ${i + 1}`}
                >
                  <Icon name="speaker" size={20} />
                  <span className="story-replay-badge" aria-hidden="true">
                    {canPlay(dict[i]!.rw) ? '1×' : '0×'}
                  </span>
                </button>
                <DictationField
                  text={s.rw}
                  part={dict[i]!.rw}
                  lang="rw"
                  label={`Line ${i + 1}: what you hear`}
                  line={i}
                  // The cursor coming in plays the line, if this try's play is left (decision 277).
                  onFocus={() => {
                    if (canPlay(dict[i]!.rw)) playOnce(i);
                  }}
                  onChange={(p) => setPart(i, 'rw', p)}
                />
              </div>
            ) : dict && typing ? (
              <div className="story-rw story-typing-line">
                {dict[i]!.en.done ? (
                  <button
                    type="button"
                    className="kn-reset-btn story-replay"
                    onClick={() => play(i, false)}
                    aria-label={`Play sentence ${i + 1}`}
                  >
                    <Icon name="speaker" size={20} />
                  </button>
                ) : (
                  // While its English is typed: one play a try there too (decision 285).
                  <button
                    type="button"
                    className={cx(
                      'kn-reset-btn story-replay story-replay-once',
                      !canPlay(dict[i]!.en) && 'is-used',
                    )}
                    disabled={!canPlay(dict[i]!.en)}
                    title={
                      canPlay(dict[i]!.en)
                        ? 'Play the line: one play for each try'
                        : 'One play per try: type the English, then it plays again'
                    }
                    onClick={() => playOnce(i, 'en')}
                    aria-label={`Play sentence ${i + 1}`}
                  >
                    <Icon name="speaker" size={20} />
                    <span className="story-replay-badge" aria-hidden="true">
                      {canPlay(dict[i]!.en) ? '1×' : '0×'}
                    </span>
                  </button>
                )}
                <DictationResult
                  text={s.rw}
                  part={dict[i]!.rw}
                  lang="rw"
                  // Its English is typed from what was heard (decision 278).
                  blurGreen={!dict[i]!.en.done}
                  // Then its words open their meanings, as in reading (decision 285).
                  onWord={dict[i]!.en.done ? (w) => void show(w) : undefined}
                  meaning={meaningOf}
                />
              </div>
            ) : (
              <p className="story-rw" lang={language.tag}>
                {tokens(s.rw).map((t, j) =>
                  t.word ? (
                    <WordButton
                      key={j}
                      text={t.text}
                      onTap={() => void show(t.word!)}
                      onHold={() => void hold(t.word!)}
                    />
                  ) : (
                    <span key={j}>{t.text}</span>
                  ),
                )}
                {s.audio_path || story.audio_path ? (
                  <button
                    type="button"
                    className="kn-reset-btn story-replay"
                    onClick={() => play(i, false)}
                    aria-label={`Play sentence ${i + 1}`}
                  >
                    <Icon name="speaker" size={20} />
                  </button>
                ) : null}
              </p>
            )}
            {dict && dict[i]!.rw.done && !dict[i]!.en.done ? (
              <DictationField
                text={s.en}
                part={dict[i]!.en}
                lang="en"
                label={`Line ${i + 1} in English`}
                line={i}
                // Its English: the line plays as the cursor comes in, if this try's play is
                // left (decisions 277 and 285).
                onFocus={() => {
                  if (canPlay(dict[i]!.en)) playOnce(i, 'en');
                }}
                onListen={stopAudio}
                onChange={(p) => setPart(i, 'en', p)}
              />
            ) : dict && dict[i]!.en.done && (typing || english) ? (
              <DictationResult
                text={s.en}
                part={dict[i]!.en}
                lang="en"
                className="body-small story-en"
              />
            ) : english && !dict ? (
              // While a line is being typed, its English waits for it (decision 266).
              <p className="body-small story-en" lang={meaningTag(shown)}>
                {lineMeaning(s, shown)}
              </p>
            ) : null}
          </li>
        ))}
      </ol>

      <p className="body-small story-notice" role="status">
        {notice || ' '}
      </p>

      {word ? (
        <section className="panel story-word" aria-label={`Meaning of ${word.word}`}>
          <p className="story-word-text" lang={language.tag}>
            {word.word}
          </p>
          <p className="body">{meaning ?? 'No meaning given for this word.'}</p>
          {word.course && !word.course.learned ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void add(word.course!.item.id, word.word)}
            >
              Add to Learn
            </button>
          ) : word.course ? (
            <p className="body-small">You’ve learned this word.</p>
          ) : word.mine ? (
            <p className="body-small">It’s on your list in My words.</p>
          ) : adding ? (
            <WordForm
              initial={{ rw: word.word, en: meaningEn ?? '', tags: [STORY_TAG] }}
              submitLabel="Add to my words"
              onCancel={() => setAdding(false)}
              onLearnCourseWord={async (item) => {
                await add(item.id, item.base);
                setAdding(false);
              }}
              onSubmit={async (input) => {
                const row = await addMyWord(input);
                setAdding(false);
                setWord({ ...word, mine: true });
                setNotice(`Added ${row.rw} to My words, to learn next.`);
                setAdded((n) => n + 1);
              }}
            />
          ) : (
            <>
              <p className="body-small">
                Not in the course. Add it to your own words; you can change it to its root first.
              </p>
              <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
                Add to my words
              </button>
            </>
          )}
          {adding ? null : (
            <button type="button" className="btn btn-missed" onClick={() => setWord(null)}>
              Close
            </button>
          )}
        </section>
      ) : null}

      <NewWords
        key={story.id}
        story={story}
        version={added}
        shown={shown}
        onNotice={setNotice}
        onShare={setShare}
      />

      <Questions story={story} />
      <Finish story={story} onChange={setStory} />

      <ReportLink
        report={{
          item_id: null,
          form_id: null,
          story_id: story.id,
          module: 'stories',
          shown_text: `${story.title}: ${story.sentences.map((s) => s.rw).join(' ')}`.slice(0, 500),
        }}
        intro="This story was written by AI and is not yet checked by a native speaker. What looks wrong?"
        placeholder="For example: the second sentence has the wrong verb ending"
      />
    </main>
  );
}

/**
 * The story's words the learner hasn't learned (decision 187), each with a way to learn it:
 * course words go next in Learn, others onto My words. Learn all does every one at once.
 */
function NewWords({
  story,
  version,
  shown,
  onNotice,
  onShare,
}: {
  story: StoryRow;
  version: number;
  /** The language the story's meanings are shown in (decision 314). */
  shown: StoryMeaning;
  onNotice: (text: string) => void;
  /** The share of the story's words known now (decision 320), for its heading. */
  onShare: (share: number | null) => void;
}) {
  // Read once per story: a reading or feedback change saves a new copy of it, but its words
  // stay the same, so the list need not reload then.
  const [glossary] = useState(story.glossary);
  const [sentences] = useState(() => story.sentences.map((t) => t.rw));
  const [words, setWords] = useState<StoryNewWord[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);

  useEffect(() => {
    let alive = true;
    void storyNewWords(glossary, undefined, sentences).then((w) => {
      if (!alive) return;
      setWords(w.words);
      onShare(w.share);
    });
    return () => {
      alive = false;
    };
  }, [glossary, sentences, version, done, onShare]);

  if (!words || words.length === 0) return null;
  // A word with no meaning given can't go on My words; tap it in the story instead.
  const open = words.filter((w) => !w.queued && !w.mine && (w.itemId || w.en));

  const learn = async (list: StoryNewWord[]) => {
    setBusy(true);
    try {
      let toLearn = 0;
      let toMine = 0;
      for (const w of list) {
        const out = await learnStoryWord(w);
        if (out === 'learn') toLearn++;
        else if (out === 'mine') toMine++;
      }
      const parts = [toLearn ? `${toLearn} to Learn` : '', toMine ? `${toMine} to My words` : ''];
      const said = parts.filter(Boolean).join(' and ');
      onNotice(said ? `Added ${said}.` : 'Those are already added.');
      setDone((n) => n + 1);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel" aria-labelledby="story-new-words">
      <h3 id="story-new-words" className="h3-bold">
        New words in this story
      </h3>
      <p className="body-small">
        Course words go next in Learn. Others go to My words with the story’s
        {shown === 'rw' ? ' English' : ' meaning'}, tagged “{STORY_TAG}”.
      </p>
      <ul className="story-new-words">
        {words.map((w) => (
          <li key={w.word} className="story-new-word">
            <span>
              <span className="body-bold" lang={language.tag}>
                {w.word}
              </span>
              <span className="body-small" lang={meaningTag(shown)}>
                {' '}
                · {lineMeaning(w, shown) || 'tap it in the story'}
              </span>
            </span>
            {w.queued ? (
              <span className="body-small">In Learn</span>
            ) : w.mine ? (
              <span className="body-small">In My words</span>
            ) : !w.itemId && !w.en ? null : (
              <button
                type="button"
                className="btn btn-missed"
                disabled={busy}
                aria-label={`Learn ${w.word}`}
                onClick={() => void learn([w])}
              >
                {w.itemId ? 'Learn' : 'Add'}
              </button>
            )}
          </li>
        ))}
      </ul>
      {open.length > 1 ? (
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy}
          onClick={() => void learn(open)}
        >
          Learn all {open.length}
        </button>
      ) : null}
    </section>
  );
}

/** A word in a story: tap for its meaning, hold to add it to Learn or My words. */
function WordButton({
  text,
  onTap,
  onHold,
}: {
  text: string;
  onTap: () => void;
  onHold: () => void;
}) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  return (
    <button
      type="button"
      className="kn-reset-btn story-word-btn"
      onPointerDown={() => {
        held.current = false;
        cancel();
        timer.current = setTimeout(() => {
          held.current = true;
          onHold();
        }, LONG_PRESS_MS);
      }}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        if (held.current) {
          held.current = false;
          return;
        }
        onTap();
      }}
    >
      {text}
    </button>
  );
}

function Questions({ story }: { story: StoryRow }) {
  const [picked, setPicked] = useState<Record<number, number>>({});
  if (story.questions.length === 0) return null;
  return (
    <section
      className="panel story-questions"
      aria-labelledby="story-questions"
      // Asked in Kinyarwanda in a story written for a learner who learns from it (decision 314).
      lang={questionsTag(story)}
    >
      <h3 id="story-questions" className="h3-bold">
        Did you follow it?
      </h3>
      {story.questions.map((q, i) => {
        const choice = picked[i];
        return (
          <fieldset key={i} className="story-question">
            <legend className="body-bold">{q.question}</legend>
            <div className="story-options">
              {q.options.map((o, j) => (
                <button
                  key={j}
                  type="button"
                  className={cx(
                    'kn-reset-btn recall-option',
                    choice !== undefined && j === q.answer && 'recall-option-right',
                    choice === j && j !== q.answer && 'recall-option-wrong',
                  )}
                  disabled={choice !== undefined}
                  onClick={() => setPicked((p) => ({ ...p, [i]: j }))}
                >
                  {o}
                </button>
              ))}
            </div>
            {choice !== undefined ? (
              <p className="body-small" role="status">
                {choice === q.answer ? '✓ Right' : `✗ It was “${q.options[q.answer]}”`}
              </p>
            ) : null}
          </fieldset>
        );
      })}
    </section>
  );
}

const FEEDBACK: { value: StoryFeedback; label: string }[] = [
  { value: 'too_hard', label: 'Too hard' },
  { value: 'just_right', label: 'Just right' },
  { value: 'too_easy', label: 'Too easy' },
];

/** Finishing a read, then how hard it was, which the next story takes into account. */
function Finish({ story, onChange }: { story: StoryRow; onChange: (s: StoryRow) => void }) {
  const [finished, setFinished] = useState(false);
  const [feedback, setFeedback] = useState<StoryFeedback | null>(null);
  const [note, setNote] = useState('');
  const [saved, setSaved] = useState(false);
  const counts = readCounts(story, Date.now());

  const finish = async () => {
    onChange(await finishReading(story.id, Date.now()));
    setFinished(true);
  };

  const send = async () => {
    if (!feedback) return;
    onChange(await saveFeedback(story.id, feedback, note));
    setSaved(true);
  };

  if (!finished && counts) {
    return (
      <div className="learn-actions">
        <button type="button" className="btn btn-primary" onClick={() => void finish()}>
          I’ve read it
        </button>
      </div>
    );
  }

  return (
    <section className="panel story-finish" role="status">
      <p className="body-bold">
        {story.retired
          ? 'That was its last time. This story is finished.'
          : story.next_due_at
            ? `It comes back in ${waitInWords(Date.parse(story.next_due_at) - Date.now())}.`
            : ''}
      </p>
      {isTranslation(story) ? null : saved ? (
        <p className="body">Thanks. The next story will take that into account.</p>
      ) : (
        <>
          <p className="body">How was it?</p>
          <div className="story-feedback" role="group" aria-label="How was it?">
            {FEEDBACK.map((f) => (
              <button
                key={f.value}
                type="button"
                className={cx('btn btn-missed', feedback === f.value && 'story-feedback-on')}
                aria-pressed={feedback === f.value}
                onClick={() => setFeedback(f.value)}
              >
                {f.label}
              </button>
            ))}
          </div>
          <label className="field">
            <span className="body-small-bold">Anything to add? (optional)</span>
            <input
              className="field-input"
              maxLength={140}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="For example: too many new verbs"
            />
          </label>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!feedback}
            onClick={() => void send()}
          >
            Send
          </button>
        </>
      )}
    </section>
  );
}

type PindoCall = 'free' | 'paid';

/**
 * Debug mode, for an admin: the cost of a Pindo request, and whether to make it as a free call
 * to Pindo's public endpoint (capped per day, meant for trying things out) or a paid one
 * (decision 211; learner feedback of 27 November).
 */
function PindoChoice({ onChoose }: { onChoose: (c: PindoCall | null) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="freeze-dialog"
      aria-labelledby="pindo-choice"
      onCancel={() => onChoose(null)}
    >
      <div className="form">
        <h2 id="pindo-choice" className="h3-bold">
          Make the story’s audio?
        </h2>
        <p className="body">
          This sends one request to Pindo. A paid call costs about {dollars(PINDO_REQUEST_USD)}. A
          free call uses Pindo’s public endpoint instead: it costs nothing, but it is limited each
          day and meant for trying things out.
        </p>
        <button type="button" className="btn btn-primary" onClick={() => onChoose('free')}>
          Free call
        </button>
        <button type="button" className="btn btn-missed" onClick={() => onChoose('paid')}>
          Paid call ({dollars(PINDO_REQUEST_USD)})
        </button>
        <button type="button" className="btn btn-missed" onClick={() => onChoose(null)}>
          Cancel
        </button>
      </div>
    </dialog>
  );
}
