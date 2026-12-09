// One side of a story line being typed (decisions 261 and 264): the words and letters right so
// far, coloured by the try they came on, a blank for each still to type, a field for the rest,
// and the tries left. And a side done, coloured letter by letter.

import { useEffect, useId, useState, type ReactNode } from 'react';
import { cx } from '../components/cx';
import { canListen, listen } from './speechInput';
import {
  letterTries,
  lineWords,
  MAX_TRIES,
  normWord,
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
}: {
  text: string;
  part: DictationPart;
  lang: 'rw' | 'en';
  className?: string;
  /** While the line's English is typed, words right at the first try are blurred (decision 278). */
  blurGreen?: boolean;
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
      {lineWords(text).map((w, i) => (
        <span
          key={i}
          className={
            blurGreen && (tries[i] ?? []).length > 0 && tries[i]!.every((t) => t === 1)
              ? 'dictation-word dictation-blur'
              : 'dictation-word'
          }
        >
          <Letters shown={w.shown} tries={tries[i] ?? []} hide={false} whole={lang === 'en'} />
        </span>
      ))}
    </p>
  );
}

export function DictationField({
  text,
  part,
  lang,
  label,
  line,
  onFocus,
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
  onChange: (next: DictationPart) => void;
}) {
  const [typed, setTyped] = useState('');
  /** English voice typing under way: its stop, and what went wrong last (decision 284). */
  const [stopListening, setStopListening] = useState<(() => void) | null>(null);
  const [heard, setHeard] = useState<string | null>(null);
  const voice = lang === 'en' && canListen();
  useEffect(() => () => stopListening?.(), [stopListening]);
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
        onChange(tryPart(part, text, typed, lang === 'rw'));
        setTyped('');
      }}
    >
      <p className="dictation-mask" lang={lang} aria-label={`${label}: the words so far`}>
        {words.map((w, i) =>
          part.locked.includes(i) || tries[i]?.some(Boolean) ? (
            <span
              key={i}
              className={
                // Every letter there, but the word typed isn't it: a letter too many
                // (decision 266), so it doesn't look done.
                !part.locked.includes(i) && tries[i]!.every(Boolean)
                  ? 'dictation-word dictation-extra'
                  : 'dictation-word'
              }
              title={
                !part.locked.includes(i) && tries[i]!.every(Boolean)
                  ? 'Every letter of this word is there, but the word you typed has more: a letter too many, or a word run into the next. Type it again.'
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
              …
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
