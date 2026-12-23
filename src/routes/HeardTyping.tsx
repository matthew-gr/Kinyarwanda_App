// Typing a card's word from its recording, as a story line is typed (decision 302; learner
// feedback of 21 December): on a Learn or Review card whose recording the learner marked right,
// the front hides the word and the learner types what they hear. Right words and letters stay;
// one play a try. The card never turns itself, typed right or not (decisions 304 and 309):
// hearing a word isn't knowing its meaning, so the learner turns it.

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { cx } from '../components/cx';
import { Icon } from '../components/Icon';
import { canPlay, freshPart, played, type DictationPart } from '../engine/dictation';
import { playAudio } from './cardText';
import { DictationField, DictationResult } from './StoryDictation';
import { getTypeHeard, onTypeHeard, setTypeHeard } from '../data/typeExample';
import { cutMarks, typedCuts, type BuildPiece } from '../engine/building';
import { CLASS_CHOICES, choiceOf } from '../data/building';
import { colourOfClass } from '../engine/morphology';
import { MAX_TRIES } from '../engine/dictation';

export function HeardTyping({
  text,
  audio,
  flipped,
  pieces,
  nounClass,
}: {
  text: string;
  audio: string;
  /** The word's pieces, to type split once the word is right (decision 305). */
  pieces?: BuildPiece[] | null;
  /** The class of the noun form on the card, to choose after splitting it (decision 317). */
  nounClass?: string | null;
  /** The card is turned: typing is over, and what was typed shows. */
  flipped: boolean;
}) {
  // The card's first play is the first try's (decision 270).
  const [part, setPart] = useState<DictationPart>(() => played(freshPart()));
  /** What was typed last, with any hyphens: a split typed with the word counts (decision 317). */
  const [typed, setTyped] = useState('');
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // After the screen's own focus on the card, so the cursor ends in the field; and after the
    // screen stops the last card's audio as this one comes up (decision 309), or it would stop
    // this word's first play too.
    const t = setTimeout(() => {
      playAudio(audio);
      box.current?.querySelector('input')?.focus();
    }, 0);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (flipped || part.done)
    return part.tries > 0 ? (
      <>
        <div className="heard-typing" aria-label="What you typed">
          <DictationResult text={text} part={part} lang="rw" />
        </div>
        {/* Typed right, the word is split next (decision 305). */}
        {/* The split, typed right or not (decision 317). */}
        {pieces && part.done ? (
          <SplitTyping
            word={text}
            pieces={pieces}
            flipped={flipped}
            first={part.revealed ? null : typed}
            nounClass={nounClass ?? null}
          />
        ) : null}
      </>
    ) : null;
  const left = canPlay(part);
  return (
    <div
      className="heard-typing story-typing-line"
      ref={box}
      // Going into the field plays the word, as in the stories, while the try has its play.
      onFocus={(e) => {
        if (!(e.target instanceof HTMLInputElement) || !canPlay(part)) return;
        playAudio(audio);
        setPart(played(part));
      }}
    >
      <button
        type="button"
        className={cx('kn-reset-btn story-replay story-replay-once', !left && 'is-used')}
        disabled={!left}
        title={
          left
            ? 'Play it: one play for each try'
            : 'One play per try: type what you heard, then it plays again'
        }
        aria-label="Play the word"
        onClick={() => {
          playAudio(audio);
          setPart(played(part));
        }}
      >
        <Icon name="speaker" size={20} />
        <span className="story-replay-badge" aria-hidden="true">
          {left ? '1×' : '0×'}
        </span>
      </button>
      <DictationField
        text={text}
        part={part}
        lang="rw"
        label={pieces ? 'Type what you hear, with hyphens if you like' : 'Type what you hear'}
        onTyped={setTyped}
        onChange={setPart}
      />
    </div>
  );
}

/** The Profile switch for typing cards from their recording (decision 304). */
export function TypeHeardSwitch() {
  const on = useSyncExternalStore(onTypeHeard, getTypeHeard, getTypeHeard);
  return (
    <label className="story-english-toggle body">
      <input type="checkbox" checked={on} onChange={(e) => setTypeHeard(e.target.checked)} />
      Type cards from their recording, when you marked it right
    </label>
  );
}

interface SplitTry {
  typed: string;
  cuts: number[];
}

/**
 * Typing the word split into its pieces (decision 305; learner feedback of 22 December), as
 * "a-ra-tek-er-a": three tries, each showing which hyphens are where pieces meet and how many
 * are missing. The pieces and what each means show only once the card is turned (decision 309):
 * the stem's meaning is the card's, to recall first. It never turns the card.
 */
function SplitTyping({
  word,
  pieces,
  flipped,
  first,
  nounClass,
}: {
  word: string;
  pieces: BuildPiece[];
  flipped: boolean;
  /** The word as typed right while hearing it: with hyphens, it is the first try. */
  first: string | null;
  nounClass: string | null;
}) {
  const [tries, setTries] = useState<SplitTry[]>(() => {
    const cuts = first?.includes('-') ? typedCuts(word, first) : null;
    return cuts ? [{ typed: first!, cuts }] : [];
  });
  const [value, setValue] = useState('');
  const [problem, setProblem] = useState('');
  const last = tries.at(-1);
  const right =
    !!last &&
    cutMarks(pieces, last.cuts).every((m) => m.right) &&
    cutMarks(pieces, last.cuts).missing === 0;
  const done = right || tries.length >= MAX_TRIES;
  return (
    <div className="split-typing body-small">
      {last && !right ? <SplitMarks word={word} pieces={pieces} cuts={last.cuts} /> : null}
      {done && !flipped ? (
        <p className="body-small-bold" role="status">
          {right
            ? `${tries.length === 1 ? 'Split right at once' : 'Split right'}: ${last.typed.trim()}. What each piece means shows when you turn the card.`
            : 'Three tries: the pieces show when you turn the card.'}
        </p>
      ) : flipped ? (
        <>
          <p className="body-small-bold">
            {right
              ? tries.length === 1
                ? 'Split right at once: '
                : 'Split right: '
              : 'Its pieces: '}
            <span lang="rw">{pieces.map((p) => p.text).join('-')}</span>
          </p>
          <ul className="split-pieces">
            {pieces.map((p, i) => (
              <li key={i}>
                <span lang="rw" className="body-small-bold">
                  {p.text}
                </span>{' '}
                {p.meaning}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const cuts = typedCuts(word, value);
            if (!cuts) {
              setProblem('Type the same letters, with a hyphen where two pieces meet.');
              return;
            }
            setProblem('');
            setTries([...tries, { typed: value, cuts }]);
          }}
        >
          <label className="field">
            <span className="body-small-bold">
              Now split it, with hyphens
              {tries.length ? ` (try ${tries.length + 1} of ${MAX_TRIES})` : ''}
            </span>
            <input
              className="field-input body"
              lang="rw"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          </label>
          {problem ? (
            <p className="form-error" role="alert">
              {problem}
            </p>
          ) : null}
          <button type="submit" className="btn btn-missed btn-small" disabled={!value.trim()}>
            Check split
          </button>
        </form>
      )}
      {done && nounClass ? <ClassChoice answer={nounClass} flipped={flipped} /> : null}
    </div>
  );
}

/** A try's hyphens: green where pieces meet, red where they don't, and how many are missing. */
function SplitMarks({
  word,
  pieces,
  cuts,
}: {
  word: string;
  pieces: BuildPiece[];
  cuts: number[];
}) {
  const marks = cutMarks(pieces, cuts);
  const out: React.ReactNode[] = [];
  let from = 0;
  for (const m of marks) {
    out.push(word.slice(from, m.at));
    out.push(
      <span key={m.at} className={m.right ? 'split-cut-right' : 'split-cut-wrong'}>
        -
      </span>,
    );
    from = m.at;
  }
  out.push(word.slice(from));
  const wrong = marks.filter((m) => !m.right).length;
  const missing = marks.missing ?? 0;
  return (
    <p role="status">
      <span lang="rw" className="split-try">
        {out}
      </span>{' '}
      {[
        wrong
          ? `${wrong} ${wrong === 1 ? 'hyphen isn’t' : 'hyphens aren’t'} where pieces meet`
          : '',
        missing ? `${missing} ${missing === 1 ? 'cut' : 'cuts'} missing` : '',
      ]
        .filter(Boolean)
        .join('; ')}
      .
    </p>
  );
}

/**
 * After the split, the noun's class, from four (decision 317). Before the card turns it says
 * only whether the choice was right; turned, it names the class.
 */
function ClassChoice({ answer: given, flipped }: { answer: string; flipped: boolean }) {
  // Every class, each with its colour (decision 319).
  const answer = choiceOf(given);
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <div className="split-class">
      <p className="body-small-bold">Which class is it in?</p>
      <div className="split-class-grid" role="group" aria-label="Its class">
        {CLASS_CHOICES.map((c) => (
          <button
            key={c}
            type="button"
            className={cx(
              'mywords-tag split-class-btn',
              picked === c && 'mywords-tag-on',
              flipped && c === answer && 'split-class-right',
            )}
            aria-pressed={picked === c}
            aria-label={`Class ${c}`}
            disabled={picked !== null || flipped}
            onClick={() => setPicked(c)}
          >
            <span
              className={`split-class-dot nc-${colourOfClass(c) ?? 'c16'}`}
              aria-hidden="true"
            />
            {c}
          </button>
        ))}
      </div>
      {picked ? (
        <p className="body-small" role="status">
          {picked === answer
            ? 'Right class.'
            : flipped
              ? `Not class ${picked}: it’s class ${answer}.`
              : `Not class ${picked}: turn the card to see which.`}
        </p>
      ) : flipped ? (
        <p className="body-small">It’s class {answer}.</p>
      ) : null}
    </div>
  );
}
