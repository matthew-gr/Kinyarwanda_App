import { LEARN_BATCH, recordLearnAnswer, undoLearnAnswer, wallToday } from '../data/wall';
import { RoundWall } from './RoundWall';
import { countDue } from '../data/reviewPace';
import { REVIEW_FIRST_ROUNDS, ROUND_SIZE } from '../engine/rounds';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { AppBar } from '../components/AppBar';
import { Flashcard, type DeckTone } from '../components/Flashcard';
import { FlashcardDeck } from '../components/FlashcardDeck';
import { SessionHeader } from '../components/SessionHeader';
import { LearnSession, type CardView } from '../data/learnSession';
import { isMyWord } from '../data/myWords';
import { loadDeckLearned } from '../data/repo';
import type { AnswerResult, Deck } from '../engine/learn';
import type { Item, ItemForm } from '../engine/types';
import { placeLabel } from '../engine/vocabulary';
import { AudioCheck, CardNotes, CardPicture, ReportMistake } from './CardExtras';
import { splitOf, formClass } from '../data/building';
import { HeardTyping } from './HeardTyping';
import { typesHeard } from './heardTyping';
import { playBridgeAudio } from '../data/bridgeAudio';
import { hasWordNotes } from '../data/stems';
import { WordNotesPanel, WordParts } from './WordParts';
import { TypeExample } from './TypeExample';
import { getTypeExample, isExamplePending, onTypeExample } from '../data/typeExample';
import { audioCheckOf, audioChecksVersion, isAudioWrong, onAudioChecks } from '../data/audioChecks';
import {
  dictionaryLine,
  hasNotes,
  hasPicture,
  playAudio,
  stopAudio,
  preloadAudio,
  pronunciationFor,
  shapeOf,
  tagFor,
  waitInWords,
} from './cardText';
import { isTyping } from './typing';
import { useProgressVersion } from './useProgressVersion';

const DECK_NAMES: Record<Deck, string> = { words: 'Words', phrases: 'Phrases', mine: 'My words' };
const DECKS: readonly Deck[] = ['words', 'phrases', 'mine'];
const GHOSTS: DeckTone[] = ['orange', 'blue', 'yellow'];

export function Learn() {
  const { deck } = useParams();
  if (!DECKS.includes(deck as Deck)) return <Navigate to="/" replace />;
  const d = deck as Deck;
  return <LearnDeck key={d} deck={d} />;
}

/**
 * With a big Review pile, a suggestion to do a review round before learning more, since every
 * new word adds reviews later (decision 201). Only a suggestion: Learn carries on below it.
 */
function ReviewFirst() {
  const navigate = useNavigate();
  const [due, setDue] = useState(0);
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    let alive = true;
    void countDue(Date.now()).then((n) => {
      if (alive) setDue(n);
    });
    return () => {
      alive = false;
    };
  }, []);
  if (dismissed || due <= ROUND_SIZE * REVIEW_FIRST_ROUNDS) return null;
  return (
    <section className="panel review-first" aria-labelledby="review-first-title">
      <h2 id="review-first-title" className="body-bold">
        {due} reviews are waiting
      </h2>
      <p className="body-small">
        Each new word adds reviews later. A round of {ROUND_SIZE} first keeps the pile down.
      </p>
      <div className="round-actions">
        <button type="button" className="btn btn-primary" onClick={() => navigate('/review')}>
          Do a review round
        </button>
        <button type="button" className="btn btn-missed" onClick={() => setDismissed(true)}>
          Learn anyway
        </button>
      </div>
    </section>
  );
}

function DeckSwitch({ deck }: { deck: Deck }) {
  return (
    <nav className="deck-switch" aria-label="Deck">
      {DECKS.map((d) => (
        <Link
          key={d}
          to={`/learn/${d}`}
          replace
          className="deck-switch-option body-bold"
          aria-current={d === deck ? 'page' : undefined}
        >
          {DECK_NAMES[d]}
        </Link>
      ))}
    </nav>
  );
}

function LearnDeck({ deck }: { deck: Deck }) {
  const navigate = useNavigate();
  const [session, setSession] = useState<LearnSession | null>(null);
  const [view, setView] = useState<CardView | null>(null);
  const [flippedKey, setFlippedKey] = useState<string | null>(null);
  const [note, setNote] = useState<{ text: string; id: number } | null>(null);
  const [learned, setLearned] = useState<{ today: number; total: number } | null>(null);
  /** A batch of 20 answers has just finished: its screen shows until Another batch. */
  const [batchDone, setBatchDone] = useState(false);
  // A missed card with notes, held on screen until Next (decision 219).
  const [held, setHeld] = useState<CardView | null>(null);
  const flipRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const gotRef = useRef<HTMLButtonElement>(null);
  const version = useProgressVersion();
  // Bumped as each Next or answer starts and ends.
  const actions = useRef(0);
  const sessionRef = useRef<LearnSession | null>(null);
  /** Undo last answer, until the next answer or leaving Learn (decision 280). */
  const [undoable, setUndoable] = useState(false);
  useEffect(() => () => sessionRef.current?.release(), []);

  useEffect(() => {
    let alive = true;
    const open = () => {
      const at = actions.current;
      void LearnSession.open(deck).then((s) => {
        if (!alive) return;
        // A sync can land mid-card. A session read while a card was being answered would put
        // that card back, so it is read again from what the answer saved.
        if (actions.current !== at) return open();
        if (sessionRef.current) s.adoptUndo(sessionRef.current);
        sessionRef.current = s;
        setSession(s);
        setView(s.view());
      });
    };
    open();
    return () => {
      alive = false;
    };
  }, [deck, version]);

  // Recounted after a sync and whenever a card graduates (note is set then).
  useEffect(() => {
    let alive = true;
    void loadDeckLearned(deck, Date.now()).then((l) => {
      if (alive) setLearned(l);
    });
    return () => {
      alive = false;
    };
  }, [deck, version, note]);

  const step = view?.step;
  const flipped = view !== null && flippedKey === view.key;

  // Each new card takes focus, so keyboard and screen reader users stay on the card.
  useEffect(() => {
    if (step?.type === 'intro') nextRef.current?.focus();
    else if (step?.type === 'test') flipRef.current?.focus();
  }, [view?.key, step?.type]);

  useEffect(() => {
    if (flipped) gotRef.current?.focus();
  }, [flipped]);

  // Play the introduction's audio, when it has any, unless the learner marked it wrong. Not while
  // a missed card is held on screen or the batch's finish screen shows: the introduction is
  // behind them (learner feedback of 2 December, decision 251).
  const introAudio = step?.type === 'intro' && !held && !batchDone ? view?.form : undefined;
  useEffect(() => {
    // The last card's word stops as the next comes up (decision 305).
    stopAudio();
    if (introAudio?.audio_path && !isAudioWrong(introAudio.id)) playAudio(introAudio.audio_path);
  }, [view?.key, introAudio?.audio_path, introAudio?.id]);

  // The next cards' audio downloads in the background, so it plays at once.
  useEffect(() => {
    if (session) preloadAudio(session.upcomingAudio());
  }, [session, view?.key]);

  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 4000);
    return () => clearTimeout(t);
  }, [note]);

  const flip = useCallback(() => {
    if (view?.step.type === 'test') setFlippedKey(view.key);
  }, [view]);

  const next = useCallback(async () => {
    if (!session) return;
    actions.current++;
    await session.next();
    actions.current++;
    setView(session.view());
  }, [session]);

  const answer = useCallback(
    async (result: AnswerResult) => {
      if (!session || !view || view.step.type !== 'test' || flippedKey !== view.key) return;
      actions.current++;
      const shown = view.form ? { text: view.form.text, en: view.form.en } : null;
      // A missed word with notes stays on screen with them open, until Next (decision 219).
      const hold =
        result === 'missed' &&
        view.item !== null &&
        view.form !== null &&
        (shapeOf(view.item, view.form) !== null ||
          hasWordNotes(view.item) ||
          // or to type its example (decision 252)
          (getTypeExample() && !!view.item.example));
      const before = view;
      const out = await session.answer(view.step.cardViewId, result);
      actions.current++;
      if (!out.counted) return;
      if (out.graduated)
        setNote({
          text: `Learned. Back for review in ${waitInWords(out.graduated.reviewDueAt - Date.now())}.`,
          id: Date.now(),
        });
      // Every 20 answers make a batch, a block on today's wall (decisions 204 and 213).
      const batch = shown !== null && recordLearnAnswer(result, shown, Date.now()) !== null;
      // A missed last word of a batch is held too: its finish screen comes after Next.
      if (batch) setBatchDone(true);
      if (hold) setHeld(before);
      // The learner's spoken bridge plays by itself after a miss (decision 227).
      if (result === 'missed' && view.item) void playBridgeAudio(view.item.id);
      setUndoable(true);
      setView(session.view());
    },
    [session, view, flippedKey],
  );

  const undo = useCallback(async () => {
    if (!session) return;
    setUndoable(false);
    actions.current++;
    const result = await session.undo();
    actions.current++;
    if (result) {
      undoLearnAnswer(result, Date.now());
      setHeld(null);
      setBatchDone(false);
    }
    const back = session.view();
    setView(back);
    if (result) setFlippedKey(back.key);
    setNote({
      text: result
        ? 'Answer taken back. Choose again.'
        : 'That answer is already saved, so it can’t be taken back.',
      id: Date.now(),
    });
  }, [session]);

  // Space flips the card; Right Arrow is ✓ and Left Arrow is ✗ once it is flipped.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e)) return;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (held) {
        if (isExamplePending()) return;
        if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
          e.preventDefault();
          setHeld(null);
        }
        return;
      }
      if (step?.type !== 'test' || batchDone) return;
      if (e.key === ' ' && !flipped) {
        e.preventDefault();
        flip();
      } else if (flipped && e.key === 'ArrowRight') {
        e.preventDefault();
        void answer('got');
      } else if (flipped && e.key === 'ArrowLeft') {
        e.preventDefault();
        void answer('missed');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step?.type, flipped, flip, answer, batchDone, held]);

  const title = DECK_NAMES[deck];

  return (
    <main className="screen screen-learn">
      <AppBar title={title} onBack={() => navigate('/')} backLabel="Back to Home" />
      <DeckSwitch deck={deck} />
      <p className="learn-count body-small">
        {learned
          ? `${DECK_NAMES[deck]} learned: ${learned.today} today · ${learned.total} in all`
          : ' '}
      </p>
      <ReviewFirst />

      {view === null ? null : held?.item ? (
        <CardArea
          key={`held-${held.key}`}
          view={held}
          flipped
          flipRef={flipRef}
          nextRef={nextRef}
          gotRef={gotRef}
          onFlip={flip}
          onNext={next}
          onAnswer={answer}
          onContinue={() => setHeld(null)}
        />
      ) : batchDone ? (
        <section className="learn-done" aria-labelledby="batch-done">
          <h2 id="batch-done" className="h2-bold">
            Batch done
          </h2>
          <p className="body">
            {LEARN_BATCH} answers. Each batch adds a block to today&rsquo;s wall: blue when every
            answer was right, red when none was.
          </p>
          <RoundWall blocks={wallToday(Date.now())} />
          <div className="round-actions">
            <button type="button" className="btn btn-primary" onClick={() => setBatchDone(false)}>
              Another batch
            </button>
            <button type="button" className="btn btn-missed" onClick={() => navigate('/')}>
              Done for now
            </button>
          </div>
        </section>
      ) : view.step.type === 'done' && deck === 'mine' ? (
        <section className="learn-done" aria-labelledby="done-title">
          <h2 id="done-title" className="h2-bold">
            {learned?.total ? 'All done for now' : 'Your own words'}
          </h2>
          <p className="body">
            {learned?.total
              ? 'You have learned every word on your list. Each one comes back in Review.'
              : 'Add words you meet, in a story or anywhere else, and learn them here.'}
          </p>
          <button type="button" className="btn btn-primary" onClick={() => navigate('/words')}>
            {learned?.total ? 'Add more words' : 'Add a word'}
          </button>
        </section>
      ) : view.step.type === 'done' ? (
        <section className="learn-done" aria-labelledby="done-title">
          <h2 id="done-title" className="h2-bold">
            All done for now
          </h2>
          <p className="body">
            You have learned every {deck === 'words' ? 'word' : 'phrase'} available so far. Each one
            comes back in Review.
          </p>
          <button type="button" className="btn btn-primary" onClick={() => navigate('/')}>
            Back to Home
          </button>
        </section>
      ) : (
        <CardArea
          view={view}
          flipped={flipped}
          flipRef={flipRef}
          nextRef={nextRef}
          gotRef={gotRef}
          onFlip={flip}
          onNext={next}
          onAnswer={answer}
        />
      )}

      {undoable && session?.canUndo() ? (
        <div className="review-undo">
          <button type="button" className="btn btn-missed" onClick={() => void undo()}>
            <span aria-hidden="true">↶</span> Undo last answer
          </button>
        </div>
      ) : null}

      <p className="learn-note body-bold" role="status" aria-live="polite">
        {note ? (
          <span key={note.id} className="learn-note-text">
            <span aria-hidden="true">✓ </span>
            {note.text}
          </span>
        ) : null}
      </p>
    </main>
  );
}

interface CardAreaProps {
  view: CardView;
  flipped: boolean;
  flipRef: RefObject<HTMLButtonElement | null>;
  nextRef: RefObject<HTMLButtonElement | null>;
  gotRef: RefObject<HTMLButtonElement | null>;
  onFlip: () => void;
  onNext: () => Promise<void>;
  onAnswer: (r: AnswerResult) => Promise<void>;
  /** Set for a missed card held on screen with its notes open: Next goes on (decision 219). */
  onContinue?: () => void;
}

/**
 * The card's switch to the next of its forms, so a learner sees how the word changes: a
 * noun's singular and plural, or a verb's forms. None when the word has only one form.
 */
function switchFor(
  item: Item,
  form: ItemForm,
  choices: readonly ItemForm[],
  go: (next: ItemForm) => void,
): { label: string; onToggle: () => void } | undefined {
  if (choices.length < 2) return undefined;
  const at = choices.findIndex((f) => f.id === form.id);
  const k = (at + 1) % choices.length;
  const next = choices[k]!;
  const label =
    item.word_type === 'noun'
      ? next.number === 'plural'
        ? 'Plural'
        : 'Singular'
      : `Next form · ${k + 1} of ${choices.length}`;
  return { label, onToggle: () => go(next) };
}

function CardArea({
  view,
  flipped,
  flipRef,
  nextRef,
  gotRef,
  onFlip,
  onNext,
  onAnswer,
  onContinue,
}: CardAreaProps) {
  // The form switched to on this card, if any; a new card starts on the one it was dealt.
  const [switched, setSwitched] = useState<{ key: string; formId: string } | null>(null);
  // Re-renders when a recording is confirmed (decision 205).
  useSyncExternalStore(onAudioChecks, audioChecksVersion);
  // The form whose stem was tapped, for its panel under the card (decision 208).
  const [stemOf, setStemOf] = useState<string | null>(onContinue && view.form ? view.key : null);
  // After a miss, the example is typed before Next (decision 252).
  const typeOn = useSyncExternalStore(onTypeExample, getTypeExample);
  const [typedFor, setTypedFor] = useState<string | null>(null);
  const heardFor = useRef<{ key: string; on: boolean } | null>(null);
  const typed = typedFor === view.key;
  const { item, step, choices } = view;
  const typing = !!onContinue && typeOn && !!item?.example;
  const dealt = view.form;
  if (!item || !dealt || step.type === 'done') return null;
  // A class 9/10 noun is spelled the same in the plural, so the content has one form; the
  // card still switches, to a plural that says so, since knowing that is part of the class.
  const samePlural =
    item.word_type === 'noun' && item.noun_class === '9/10' && choices.length < 2
      ? { ...dealt, id: `${dealt.id}:plural`, number: 'plural' as const, is_base: false }
      : null;
  const cardChoices = samePlural ? [dealt, samePlural] : choices;
  const form =
    (switched?.key === view.key && cardChoices.find((f) => f.id === switched.formId)) || dealt;
  const isSamePlural = form === samePlural;
  const isIntro = step.type === 'intro';
  const audio = form.audio_path;
  const audioCheck = audioCheckOf(form.id);
  // Typed from its recording when the card comes up with one marked right (decision 302).
  if (heardFor.current?.key !== view.key)
    heardFor.current = {
      key: view.key,
      on: step.type === 'test' && !onContinue && typesHeard(form, isMyWord(item)),
    };
  const heard = heardFor.current.on && !!audio;
  const toggle = switchFor(item, form, cardChoices, (next) => {
    setSwitched({ key: view.key, formId: next.id });
    if (next.audio_path) playAudio(next.audio_path);
  });
  const ghosts = Math.min(GHOSTS.length, Math.max(0, view.inPlay - 1));
  const shape = shapeOf(item, form);
  // Kept open when the form is switched (learner feedback of 2 December, decision 251).
  const stemKey = view.key;
  const stemOpen = stemOf === stemKey && (isIntro || flipped);

  return (
    <>
      <SessionHeader
        level={`${view.inPlay} of ${view.maxPool} in play`}
        meta={
          isIntro
            ? isMyWord(item)
              ? 'New card · My words'
              : item.kind === 'word'
                ? `New card · ${placeLabel(item)}`
                : 'New card'
            : `Streak ${view.streak} of ${view.graduateStreak}`
        }
        progress={isIntro ? 0 : view.streak / view.graduateStreak}
        progressLabel="Streak"
      />

      <div className="learn-deck" data-card={view.key}>
        <FlashcardDeck behind={GHOSTS.slice(GHOSTS.length - ghosts)}>
          <Flashcard
            key={view.key}
            side={isIntro ? 'both' : flipped ? 'back' : 'front'}
            word={form.text}
            phonetic={
              isSamePlural
                ? `${pronunciationFor(item, form)} · plural, same word`
                : pronunciationFor(item, form)
            }
            translation={form.en}
            detail={
              isSamePlural
                ? `Plural: the same word (class 9 singular, class 10 plural)`
                : dictionaryLine(item, form)
            }
            notes={hasNotes(item) ? <CardNotes item={item} /> : undefined}
            tag={tagFor(item)}
            picture={hasPicture(item) ? <CardPicture item={item} /> : undefined}
            hint="Tap to reveal meaning"
            onFlip={onFlip}
            onSpeak={audio && !(heard && !flipped) ? () => playAudio(audio) : undefined}
            speakChecked={audio && !isMyWord(item) ? (audioCheck ?? 'unchecked') : undefined}
            typeHeard={heard && !flipped}
            backWord={
              shape ? (
                <WordParts
                  shape={shape}
                  open={stemOpen}
                  onStem={() => setStemOf(stemOpen ? null : stemKey)}
                />
              ) : undefined
            }
            toggle={toggle}
            flipRef={flipRef}
          />
        </FlashcardDeck>
      </div>
      {heard && audio ? (
        <HeardTyping
          key={view.key}
          text={form.text}
          audio={audio}
          flipped={flipped}
          pieces={splitOf(item, form, shape)}
          nounClass={formClass(item, form)}
        />
      ) : null}
      {stemOpen ? <WordNotesPanel item={item} shape={shape} formId={form.id} /> : null}

      <p className="sr-only" aria-live="polite">
        {flipped ? `Meaning: ${form.en}` : ''}
      </p>

      <div className="learn-actions">
        {isIntro ? (
          <button
            ref={nextRef}
            type="button"
            className="btn btn-primary"
            onClick={() => void onNext()}
          >
            Next
          </button>
        ) : onContinue ? (
          <div className="grade">
            <p className="learn-tip body-small">Missed. Have a look, then go on.</p>
            {typing && item.example ? (
              <TypeExample
                key={view.key}
                example={item.example}
                onDone={() => setTypedFor(view.key)}
              />
            ) : null}
            <button
              ref={gotRef}
              type="button"
              className="btn btn-primary"
              disabled={typing && !typed}
              onClick={onContinue}
            >
              Next
            </button>
          </div>
        ) : flipped ? (
          <div className="grade" role="group" aria-label="Did you know it?">
            <button
              type="button"
              className="btn btn-missed"
              onClick={() => void onAnswer('missed')}
            >
              <span aria-hidden="true">✗</span> I didn&apos;t
            </button>
            <button
              ref={gotRef}
              type="button"
              className="btn btn-got"
              onClick={() => void onAnswer('got')}
            >
              <span aria-hidden="true">✓</span> I knew it
            </button>
          </div>
        ) : (
          // Turn sits where "I knew it" appears, so two taps in one place turn and mark it.
          <div className="grade">
            <p className="learn-tip body-small">Tap the card or Turn, or press Space.</p>
            <button type="button" className="btn btn-primary" onClick={onFlip}>
              Turn
            </button>
          </div>
        )}
        {!isMyWord(item) ? <AudioCheck form={form} /> : null}
        {/* About and Report on one line (learner feedback of 2 December, decision 252). */}
        <div className="card-links">
          {(isIntro || flipped) && (shape || hasWordNotes(item) || isMyWord(item)) ? (
            <button
              type="button"
              className="report-link body-small"
              aria-expanded={stemOpen}
              onClick={() => setStemOf(stemOpen ? null : stemKey)}
            >
              💡 About this {item.kind === 'phrase' ? 'phrase' : 'word'}
            </button>
          ) : null}
          {(isIntro || flipped) && !isMyWord(item) ? (
            <ReportMistake item={item} form={form} module="learn" />
          ) : null}
        </div>
      </div>
    </>
  );
}
