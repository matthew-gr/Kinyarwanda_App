import { useRef, type ReactNode, type Ref } from 'react';
import { Badge } from './Badge';
import { cx } from './cx';
import { Icon } from './Icon';

export type DeckTone = 'green' | 'yellow' | 'blue' | 'orange';

export interface FlashcardProps {
  word: string;
  /** Syllables joined with underscores, long vowels doubled. */
  phonetic?: string;
  translation: ReactNode;
  /** A line under the translation, such as the dictionary form. */
  detail?: ReactNode;
  /** Small print at the foot of the back, such as an example sentence. */
  notes?: ReactNode;
  /** Word-type tag: WORD, VERB or PHRASE. */
  tag?: string;
  /**
   * A picture or emoji for the meaning, shown with the meaning: on an introduction and on the
   * back, never on the front, where it would give the answer away.
   */
  picture?: ReactNode;
  tone?: DeckTone;
  /** `both` shows front and back together, for an introduction. */
  side: 'front' | 'back' | 'both';
  hint?: string;
  /** Called when the front is tapped. The card only flips front to back. */
  onFlip?: () => void;
  /** The play button shows only when this is set. */
  onSpeak?: () => void;
  /**
   * What the learner said about the recording: right (green), wrong (red) or nothing yet
   * (gray); the play button keeps its usual colour when this isn't set.
   */
  speakChecked?: 'ok' | 'wrong' | 'unchecked';
  /** The word as the back shows it, such as in its coloured pieces; `word` when unset. */
  backWord?: ReactNode;
  /** A switch to another form of the word, such as its plural; shown when set. */
  toggle?: { label: string; onToggle: () => void };
  /**
   * The front hides the word: the learner types it from its recording, below the card
   * (decision 302).
   */
  typeHeard?: boolean;
  /**
   * The front asks for the word from its meaning (decision 322): the English shows under this
   * prompt, and the learner says the phrase before turning. The back is as always.
   */
  askEnglish?: string;
  /** The front's flip button, for moving focus to a new card. */
  flipRef?: Ref<HTMLButtonElement>;
  className?: string;
}

function SwitchButton({
  toggle,
  className,
  hidden,
}: {
  toggle?: FlashcardProps['toggle'];
  className?: string;
  hidden?: boolean;
}) {
  if (!toggle) return null;
  return (
    <button
      type="button"
      className={cx('kn-reset-btn kn-flash-switch body-small-bold', className)}
      onClick={toggle.onToggle}
      tabIndex={hidden ? -1 : undefined}
    >
      <span aria-hidden="true">⇄ </span>
      {toggle.label}
    </button>
  );
}

function SpeakButton({
  onSpeak,
  hidden,
  checked,
}: {
  onSpeak?: () => void;
  hidden?: boolean;
  checked?: 'ok' | 'wrong' | 'unchecked';
}) {
  if (!onSpeak) return null;
  return (
    <button
      type="button"
      className={cx(
        'kn-reset-btn kn-flash-speak',
        checked === 'ok' && 'kn-flash-speak-ok',
        checked === 'wrong' && 'kn-flash-speak-wrong',
        checked === 'unchecked' && 'kn-flash-speak-unchecked',
      )}
      onClick={onSpeak}
      aria-label="Play pronunciation"
      tabIndex={hidden ? -1 : undefined}
    >
      <Icon name="speaker" size={24} />
    </button>
  );
}

/**
 * A smaller size for text too long for the card at its usual size, such as a proverb and its
 * meaning (decision 214): three steps by length.
 */
function fit(text: unknown, steps: readonly [number, number, number]): string | false {
  if (typeof text !== 'string') return false;
  const n = text.length;
  return n > steps[2] ? 'kn-fit-3' : n > steps[1] ? 'kn-fit-2' : n > steps[0] ? 'kn-fit-1' : false;
}
/** Characters past which the word and the meaning step down. */
const WORD_FIT = [16, 28, 44] as const;
const MEANING_FIT = [18, 32, 50] as const;

export function Flashcard({
  word,
  phonetic,
  translation,
  detail,
  notes,
  tag,
  picture,
  tone = 'green',
  side,
  hint = 'Tap to reveal meaning',
  onFlip,
  onSpeak,
  speakChecked,
  backWord,
  toggle,
  typeHeard = false,
  askEnglish,
  flipRef,
  className,
}: FlashcardProps) {
  const sawFront = useRef(side === 'front');
  if (side === 'both') {
    return (
      <div
        className={cx(
          'kn-flash',
          `kn-flash-${tone}`,
          'kn-flash-intro',
          notes ? 'kn-flash-has-notes' : false,
          className,
        )}
      >
        <div className="kn-flash-face kn-flash-front">
          {tag ? (
            <Badge tone="phrase" className="kn-flash-tag kn-flash-tag-left">
              {tag}
            </Badge>
          ) : null}
          <SpeakButton onSpeak={onSpeak} checked={speakChecked} />
          <div className="kn-flash-center">
            <p className={cx('kn-flash-word flash-word', fit(word, WORD_FIT))}>
              {backWord ?? word}
            </p>
            {phonetic ? <p className="kn-flash-phonetic phonetic">{phonetic}</p> : null}
            <SwitchButton toggle={toggle} />
            {picture ? <div className="kn-flash-picture">{picture}</div> : null}
            <span className="kn-flash-rule" />
            <p
              className={cx(
                'kn-flash-translation flash-translation',
                fit(translation, MEANING_FIT),
              )}
            >
              {translation}
            </p>
            {detail ? <p className="kn-flash-detail body">{detail}</p> : null}
          </div>
          {notes ? <div className="kn-flash-notes body-small">{notes}</div> : null}
        </div>
      </div>
    );
  }

  const isBack = side === 'back';
  // The back turns in only when flipped here, not when a card is shown already turned, such as
  // a missed card kept on screen with its notes (learner feedback of 2 December, decision 251).
  if (!isBack) sawFront.current = true;
  return (
    <div
      className={cx(
        'kn-flash',
        `kn-flash-${tone}`,
        isBack && 'is-back',
        isBack && sawFront.current && 'is-turning',
        notes ? 'kn-flash-has-notes' : false,
        className,
      )}
    >
      <div className="kn-flash-inner">
        <div className="kn-flash-face kn-flash-front" aria-hidden={isBack || undefined}>
          <button
            ref={flipRef}
            type="button"
            className="kn-reset-btn kn-flash-flip"
            onClick={onFlip}
            tabIndex={isBack ? -1 : undefined}
          >
            {typeHeard ? (
              // Typed from its recording below the card; the word shows once turned (decision 302).
              <span className="kn-flash-center">
                <span className="kn-flash-heard">
                  <Icon name="speaker" size={32} />
                  <span>Type what you hear</span>
                </span>
              </span>
            ) : askEnglish ? (
              <span className="kn-flash-center">
                <span className="kn-flash-ask body-small">{askEnglish}</span>
                <span
                  className={cx('kn-flash-word flash-word', fit(translation, MEANING_FIT))}
                  lang="en"
                >
                  {translation}
                </span>
              </span>
            ) : (
              <span className="kn-flash-center">
                <span className={cx('kn-flash-word flash-word', fit(word, WORD_FIT))}>{word}</span>
                {phonetic ? <span className="kn-flash-phonetic phonetic">{phonetic}</span> : null}
              </span>
            )}
            <span className="kn-flash-hint">
              <Icon name="bulb" size={24} />
              <span>{hint}</span>
            </span>
          </button>
          {/* Asked from the English, the front doesn't give the answer away. */}
          {askEnglish ? null : (
            <SpeakButton onSpeak={onSpeak} hidden={isBack} checked={speakChecked} />
          )}
          <SwitchButton toggle={toggle} className="kn-flash-switch-corner" hidden={isBack} />
        </div>
        <div className="kn-flash-face kn-flash-back" aria-hidden={!isBack || undefined}>
          {/* The back plays the word too (decision 241), now that it is shown on its own. */}
          <SpeakButton onSpeak={onSpeak} hidden={!isBack} checked={speakChecked} />
          {/* On the left, clear of the play button in the right corner (decision 249). */}
          {tag ? (
            <Badge tone="phrase" className="kn-flash-tag kn-flash-tag-left">
              {tag}
            </Badge>
          ) : null}
          <div className="kn-flash-center">
            <p className={cx('kn-flash-backword flash-word', fit(word, WORD_FIT))}>
              {backWord ?? word}
            </p>
            <SwitchButton toggle={toggle} hidden={!isBack} />
            {picture ? <div className="kn-flash-picture">{picture}</div> : null}
            <span className="kn-flash-rule" />
            <p
              className={cx(
                'kn-flash-translation flash-translation',
                fit(translation, MEANING_FIT),
              )}
            >
              {translation}
            </p>
            {detail ? <p className="kn-flash-detail body">{detail}</p> : null}
          </div>
          {notes ? <div className="kn-flash-notes body-small">{notes}</div> : null}
        </div>
      </div>
    </div>
  );
}
