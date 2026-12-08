// One side of a story line being typed (decision 261): the words locked so far, a blank for
// each still to type, a field for the rest, and the tries left.

import { useId, useState } from 'react';
import { lineWords, MAX_TRIES, tryPart, type DictationPart } from '../engine/dictation';

export function DictationField({
  text,
  part,
  lang,
  label,
  onChange,
}: {
  text: string;
  part: DictationPart;
  lang: 'rw' | 'en';
  label: string;
  onChange: (next: DictationPart) => void;
}) {
  const [typed, setTyped] = useState('');
  const id = useId();
  const words = lineWords(text);
  const left = MAX_TRIES - part.tries;
  return (
    <form
      className="dictation"
      onSubmit={(e) => {
        e.preventDefault();
        if (!typed.trim()) return;
        onChange(tryPart(part, text, typed));
        setTyped('');
      }}
    >
      <p className="dictation-mask" lang={lang} aria-label={`${label}: the words so far`}>
        {words.map((w, i) => (
          <span key={i} className={part.locked.includes(i) ? 'dictation-word' : 'dictation-gap'}>
            {part.locked.includes(i) ? w.shown : '…'}
          </span>
        ))}
      </p>
      <label className="sr-only" htmlFor={id}>
        {label}
      </label>
      <span className="dictation-row">
        <input
          id={id}
          className="field-input body"
          lang={lang}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder={part.locked.length > 0 ? 'Missing words' : label}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
        />
        <button type="submit" className="btn btn-primary dictation-check" disabled={!typed.trim()}>
          Check
        </button>
      </span>
      <span className="body-small dictation-left">
        {part.tries === 0
          ? `${MAX_TRIES} tries`
          : `${part.locked.length} of ${words.length} words right · ${left} ${left === 1 ? 'try' : 'tries'} left`}
      </span>
    </form>
  );
}
