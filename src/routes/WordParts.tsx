// A word on the back of its card in its pieces (decision 208; learner feedback of 27 November):
// a noun's class prefix in its class's colour, and the stem underlined, to tap for the words
// that share it and what the prefix says.

import { useEffect, useState, useSyncExternalStore } from 'react';
import { getHintLanguages, onHintLanguages } from '../data/hintLanguages';
import { addConfusion, isConfused, onConfusions } from '../data/confusions';
import { findByMeaning, loadWordNotes, type LookAlike, type WordNotes } from '../data/stems';
import { CLASS_MEANINGS, type WordShape } from '../engine/morphology';
import type { Item } from '../engine/types';

export function WordParts({
  shape,
  open,
  onStem,
}: {
  shape: WordShape;
  open?: boolean;
  /** Makes the stem a button; without it the stem is only underlined. */
  onStem?: () => void;
}) {
  return (
    <span className="word-parts">
      {shape.parts.map((p, i) =>
        p.role === 'stem' && !onStem ? (
          <span key={i} className="word-stem">
            {p.text}
          </span>
        ) : p.role === 'stem' ? (
          <button
            key={i}
            type="button"
            className="kn-reset-btn word-stem"
            aria-expanded={open}
            aria-label={`Stem ${p.text}: words that share it`}
            onClick={(e) => {
              // The back of the card doesn't flip, but the tap shouldn't reach it either.
              e.stopPropagation();
              onStem?.();
            }}
          >
            {p.text}
          </button>
        ) : (
          <span
            key={i}
            className={
              p.role === 'prefix' && shape.colour ? `word-prefix nc-${shape.colour}` : undefined
            }
          >
            {p.text}
          </span>
        ),
      )}
    </span>
  );
}

const prefixOf = (shape: WordShape) => shape.parts.find((p) => p.role === 'prefix')?.text;

/**
 * Under the card once its stem or Hints is tapped (decisions 208 and 211): what the prefix is,
 * the other words of its family, and memory hints, in Swahili, German and French too when chosen.
 */
export function WordNotesPanel({ item, shape }: { item: Item; shape: WordShape | null }) {
  const [notes, setNotes] = useState<WordNotes | null>(null);
  const langs = useSyncExternalStore(onHintLanguages, getHintLanguages);
  useEffect(() => {
    let alive = true;
    void loadWordNotes(item).then((n) => alive && setNotes(n));
    return () => {
      alive = false;
    };
  }, [item]);
  const prefix = shape ? prefixOf(shape) : undefined;
  const hint = notes?.hint;
  const bridge = notes?.bridge;
  const hints = [
    ...(bridge?.en ? [`${bridge.show}: ${bridge.en}`] : []),
    ...(bridge?.de && langs.de ? [`${bridge.show}: ${bridge.de}`] : []),
    ...(hint
      ? [
          hint.en,
          langs.sw ? hint.sw : undefined,
          langs.de ? hint.de : undefined,
          langs.fr ? hint.fr : undefined,
        ].filter((h): h is string => Boolean(h))
      : []),
  ];
  return (
    <div className="stem-panel body-small" aria-live="polite">
      {shape ? (
        <p className="body-small-bold">
          Stem <span lang="rw">-{shape.stem}-</span>
        </p>
      ) : null}
      {shape?.nounClass && prefix ? (
        <p>
          <span lang="rw" className={`word-prefix nc-${shape.colour}`}>
            {prefix.toLowerCase()}-
          </span>{' '}
          is the prefix of noun class {shape.nounClass}: {CLASS_MEANINGS[shape.nounClass]}.
        </p>
      ) : shape && item.word_type === 'verb' ? (
        <p>The stem of the verb {item.base}, which its other forms are built on.</p>
      ) : null}
      {notes && notes.family.length > 0 ? (
        <>
          <p className="body-small-bold">Same family</p>
          <ul>
            {notes.family.map((w) => (
              <li key={w.base}>
                <span lang="rw">{w.base}</span>: {w.en}
                {w.learned ? <span className="family-learned"> ✓ learned</span> : null}
              </li>
            ))}
          </ul>
          {notes.familyNote ? <p>{notes.familyNote}</p> : null}
        </>
      ) : null}
      {notes && notes.lookAlikes.length > 0 ? (
        <>
          <p className="body-small-bold">Don’t confuse with</p>
          <ul className="look-alikes">
            {notes.lookAlikes.map((w) => (
              <LookAlikeLine key={w.itemId} item={item} word={w} />
            ))}
          </ul>
        </>
      ) : null}
      <ConfusedSearch item={item} />
      {hints.length > 0 ? (
        <>
          <p className="body-small-bold">To remember it</p>
          <ul>
            {hints.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}

/** A look-alike or a search result, with a button to say it was confused with the card's word. */
function LookAlikeLine({ item, word }: { item: Item; word: LookAlike }) {
  const marked = useSyncExternalStore(onConfusions, () => isConfused(item.id, word.itemId));
  return (
    <li>
      <span lang="rw">{word.text}</span>: {word.en}
      {word.learned ? <span className="family-learned"> ✓ learned</span> : null}{' '}
      {marked ? (
        <span className="body-small look-alike-marked">· mixed up, in Sound Pairs</span>
      ) : (
        <button
          type="button"
          className="report-link body-small"
          aria-label={`I mixed up ${item.base} and ${word.text}`}
          onClick={() => addConfusion(item.id, word.itemId)}
        >
          I mixed them up
        </button>
      )}
    </li>
  );
}

/**
 * Mixed it up with another word? Find that word by its English and mark the two, so Sound
 * Pairs asks about them (decision 223; learner feedback of 30 November).
 */
function ConfusedSearch({ item }: { item: Item }) {
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<LookAlike[]>([]);
  useEffect(() => {
    let alive = true;
    void findByMeaning(query, item.id).then((f) => alive && setFound(f));
    return () => {
      alive = false;
    };
  }, [query, item.id]);
  return (
    <div className="confused-search">
      <label className="body-small-bold" htmlFor={`confused-${item.id}`}>
        Mixed it up with another word?
      </label>
      <input
        id={`confused-${item.id}`}
        className="field-input body-small"
        type="search"
        placeholder="Type its English, such as patient"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {query.trim().length >= 2 ? (
        found.length > 0 ? (
          <ul className="look-alikes">
            {found.map((w) => (
              <LookAlikeLine key={w.itemId} item={item} word={w} />
            ))}
          </ul>
        ) : (
          <p>No course word means that.</p>
        )
      ) : null}
    </div>
  );
}
