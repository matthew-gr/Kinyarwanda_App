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

export function HeardTyping({
  text,
  audio,
  flipped,
  onDone,
}: {
  text: string;
  audio: string;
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
      <div className="heard-typing" aria-label="What you typed">
        <DictationResult text={text} part={part} lang="rw" />
      </div>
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
