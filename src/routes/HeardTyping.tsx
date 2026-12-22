// Typing a card's word from its recording, as a story line is typed (decision 302; learner
// feedback of 21 December): on a Learn or Review card whose recording the learner marked right,
// the front hides the word and the learner types what they hear. Right words and letters stay;
// one play a try; after three tries the card turns itself. Typed right, it waits for the learner
// to turn it: hearing a word isn't knowing its meaning (decision 304).

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { cx } from '../components/cx';
import { Icon } from '../components/Icon';
import { canPlay, freshPart, played, type DictationPart } from '../engine/dictation';
import { playAudio } from './cardText';
import { DictationField, DictationResult } from './StoryDictation';
import { getTypeHeard, onTypeHeard, setTypeHeard } from '../data/typeExample';
import { cutMarks, typedCuts, type BuildPiece } from '../engine/building';
import { MAX_TRIES } from '../engine/dictation';

export function HeardTyping({
  text,
  audio,
  flipped,
  onDone,
  pieces,
}: {
  text: string;
  audio: string;
  /** The word's pieces, to type split once the word is right (decision 305). */
  pieces?: BuildPiece[] | null;
  /** The card is turned: typing is over, and what was typed shows. */
  flipped: boolean;
  /** Three tries used without it all right: the card turns. */
  onDone: () => void;
}) {
  // The card's first play is the first try's (decision 270).
  const [part, setPart] = useState<DictationPart>(() => played(freshPart()));
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    playAudio(audio);
    // After the screen's own focus on the card, so the cursor ends in the field.
    const t = setTimeout(() => box.current?.querySelector('input')?.focus(), 0);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (flipped || part.done)
    return part.tries > 0 ? (
      <>
        <div className="heard-typing" aria-label="What you typed">
          <DictationResult text={text} part={part} lang="rw" />
        </div>
        {/* Typed right, the word is split next (decision 305). */}
        {pieces && part.done && !part.revealed ? (
          <SplitTyping word={text} pieces={pieces} flipped={flipped} />
        ) : null}
      </>
    ) : null;
  const left = canPlay(part);
  return (
    <div className="heard-typing story-typing-line" ref={box}>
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
        label="Type what you hear"
        onChange={(next) => {
          setPart(next);
          if (next.done && next.revealed) onDone();
        }}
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
 * are missing; then the pieces, with what each means. It never turns the card.
 */
function SplitTyping({
  word,
  pieces,
  flipped,
}: {
  word: string;
  pieces: BuildPiece[];
  flipped: boolean;
}) {
  const [tries, setTries] = useState<SplitTry[]>([]);
  const [value, setValue] = useState('');
  const [problem, setProblem] = useState('');
  const last = tries.at(-1);
  const right =
    !!last &&
    cutMarks(pieces, last.cuts).every((m) => m.right) &&
    cutMarks(pieces, last.cuts).missing === 0;
  const done = right || tries.length >= MAX_TRIES;
  const showPieces = done || flipped;
  return (
    <div className="split-typing body-small">
      {last && !right ? <SplitMarks word={word} pieces={pieces} cuts={last.cuts} /> : null}
      {showPieces ? (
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
              placeholder={
                word.length > 2 ? `${word.slice(0, 1)}-${word.slice(1, 3)}-…` : undefined
              }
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
