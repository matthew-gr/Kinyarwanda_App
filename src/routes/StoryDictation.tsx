// One side of a story line being typed (decisions 261 and 264): the words and letters right so
// far, coloured by the try they came on, a blank for each still to type, a field for the rest,
// and the tries left. And a side done, coloured letter by letter.

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { cx } from '../components/cx';
import { canListen, listen } from './speechInput';
import {
  letterTries,
  lineWords,
  MAX_TRIES,
  normWord,
  rightAtOnce,
  tryPart,
  type DictationPart,
} from '../engine/dictation';

/**
 * A word's letters, each coloured by the try it was right on (1 green, 2 between, 3 yellow, 0
 * red), or a blank for one not right yet while `hide` is set. Punctuation shows with the word.
 */
function Letters({
  shown,
  tries,
  hide,
  whole = false,
}: {
  shown: string;
  tries: number[];
  hide: boolean;
  /** English: the word in one colour, as it is checked word by word (decision 270). */
  whole?: boolean;
}) {
  if (whole) return <span className={`dictation-t${tries[0] ?? 0}`}>{shown}</span>;
  const out: ReactNode[] = [];
  let at = 0;
  [...shown].forEach((ch, i) => {
    if (!normWord(ch)) {
      if (!hide) out.push(<span key={i}>{ch}</span>);
      return;
    }
    const t = tries[at++] ?? 0;
    out.push(
      hide && !t ? (
        <span key={i} className="dictation-blank" title="A letter still to type">
          _
        </span>
      ) : (
        <span key={i} className={`dictation-t${t}`}>
          {ch}
        </span>
      ),
    );
  });
  return <>{out}</>;
}

/** A side done: its words with each letter coloured by the try it was right on. */
export function DictationResult({
  text,
  part,
  lang,
  className,
  blurGreen = false,
  onWord,
  meaning,
}: {
  text: string;
  part: DictationPart;
  lang: 'rw' | 'en';
  className?: string;
  /** While the line's English is typed, words right at the first try are blurred (decision 278). */
  blurGreen?: boolean;
  /** Once the line's English is done, a word opens its meaning, as in reading (decision 285). */
  onWord?: (word: string) => void;
  /** A word's meaning in the story, for its tooltip. */
  meaning?: (word: string) => string | null;
}) {
  const tries = letterTries(part, text);
  // Shown without typing ("Show it all"): no colours.
  if (part.tries === 0)
    return (
      <p className={className} lang={lang}>
        {text}
      </p>
    );
  return (
    <p className={className ? `dictation-result ${className}` : 'dictation-result'} lang={lang}>
      {lineWords(text).map((w, i) => {
        const cls = cx(
          'dictation-word',
          blurGreen && rightAtOnce(part, tries[i] ?? [], i) && 'dictation-blur',
          extraClass(part, i),
        );
        const letters = (
          <Letters shown={w.shown} tries={tries[i] ?? []} hide={false} whole={lang === 'en'} />
        );
        if (!onWord)
          return (
            <span key={i} className={cls}>
              {letters}
            </span>
          );
        const word = storyWord(w.shown);
        return (
          <button
            key={i}
            type="button"
            className={cx('kn-reset-btn story-word-btn', cls)}
            title={meaning?.(word) ?? undefined}
            onClick={() => onWord(word)}
          >
            {letters}
          </button>
        );
      })}
    </p>
  );
}

/** A word as the story's glossary has it: lower case, letters and apostrophes. */
const storyWord = (shown: string) =>
  shown
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/[^\p{L}']/gu, '');

/**
 * A word typed with a letter too many (decision 285): underlined red until it is right, then
 * yellow, so it doesn't pass as right at once.
 */
function extraClass(part: DictationPart, i: number): string | false {
  if (!(part.extra ?? []).includes(i)) return false;
  return part.locked.includes(i) ? 'dictation-extra-fixed' : 'dictation-extra';
}

export function DictationField({
  text,
  part,
  lang,
  label,
  line,
  onFocus,
  onListen,
  onTyped,
  onChange,
}: {
  text: string;
  part: DictationPart;
  lang: 'rw' | 'en';
  label: string;
  /** The line's place in the story, so the cursor can go on to the next field (decision 274). */
  line?: number;
  /** The cursor came into the field: the line plays, if it may (decision 277). */
  onFocus?: () => void;
  /** Voice typing starts: the story's audio stops, so it isn't heard too (decision 285). */
  onListen?: () => void;
  /** What was typed, as typed, when it is checked (a card's split, decision 317). */
  onTyped?: (typed: string) => void;
  onChange: (next: DictationPart) => void;
}) {
  const [typed, setTyped] = useState('');
  /** English voice typing under way: its stop, and what went wrong last (decision 284). */
  const [stopListening, setStopListening] = useState<(() => void) | null>(null);
  const [heard, setHeard] = useState<string | null>(null);
  const voice = lang === 'en' && canListen();
  useEffect(() => () => stopListening?.(), [stopListening]);
  // While words come in by voice, the field shows its end, where they are added (decision 285).
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const el = inputRef.current;
    if (stopListening && el) el.scrollLeft = el.scrollWidth;
  }, [typed, stopListening]);
  const id = useId();
  const words = lineWords(text);
  const tries = letterTries(part, text);
  const left = MAX_TRIES - part.tries;
  return (
    <form
      className="dictation"
      onSubmit={(e) => {
        e.preventDefault();
        if (!typed.trim()) return;
        onTyped?.(typed);
        onChange(tryPart(part, text, typed, lang === 'rw'));
        setTyped('');
      }}
    >
      <p className="dictation-mask" lang={lang} aria-label={`${label}: the words so far`}>
        {words.map((w, i) =>
          part.locked.includes(i) || tries[i]?.some(Boolean) ? (
            <span
              key={i}
              className={cx(
                'dictation-word',
                // Every letter there, but the word typed isn't it: a letter too many
                // (decision 266), so it doesn't look done; yellow once right (decision 285).
                extraClass(part, i) ||
                  (!part.locked.includes(i) && tries[i]!.every(Boolean) && 'dictation-extra'),
              )}
              title={
                !part.locked.includes(i) && tries[i]!.every(Boolean)
                  ? 'Every letter of this word is there, but the word you typed has more: a letter too many, or a word run into the next. Type it again.'
                  : (part.extra ?? []).includes(i)
                    ? 'Right now, after a try with a letter too many: it comes again in practice.'
                    : part.locked.includes(i)
                      ? 'Right'
                      : 'Part of this word is right; type the whole word again.'
              }
            >
              <Letters
                shown={w.shown}
                tries={tries[i] ?? []}
                hide={!part.locked.includes(i)}
                whole={lang === 'en'}
              />
            </span>
          ) : (
            <span key={i} className="dictation-gap" title="A word still to type">
              _____
            </span>
          ),
        )}
      </p>
      <label className="sr-only" htmlFor={id}>
        {label}
      </label>
      <span className="dictation-row">
        <input
          id={id}
          data-line={line}
          data-side={lang}
          className="field-input body"
          lang={lang}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder={part.locked.length > 0 ? 'Missing words' : label}
          ref={inputRef}
          value={typed}
          onFocus={onFocus}
          onChange={(e) => setTyped(e.target.value)}
        />
        {voice ? (
          <button
            type="button"
            className={cx('btn btn-missed dictation-mic', stopListening && 'is-listening')}
            aria-label={stopListening ? 'Stop voice typing' : `${label}: type by voice`}
            title="Say the English: it's typed for you to check"
            aria-pressed={!!stopListening}
            onClick={() => {
              if (stopListening) {
                stopListening();
                return;
              }
              setHeard(null);
              onListen?.();
              const stop = listen(
                (t) => setTyped(t),
                (problem) => {
                  setStopListening(null);
                  // The focus stays off the field: coming back to it would play the line again.
                  setHeard(problem);
                },
              );
              setStopListening(() => stop);
            }}
          >
            <span aria-hidden="true">{stopListening ? '⏹' : '🎤'}</span>
          </button>
        ) : null}
        <button type="submit" className="btn btn-primary dictation-check" disabled={!typed.trim()}>
          Check
        </button>
      </span>
      {heard ? (
        <span className="body-small dictation-left" role="status">
          {heard}
        </span>
      ) : null}
      <span className="body-small dictation-left">
        {part.tries === 0
          ? `${MAX_TRIES} tries`
          : `${part.locked.length} of ${words.length} words right · ${left} ${left === 1 ? 'try' : 'tries'} left`}
      </span>
    </form>
  );
}
