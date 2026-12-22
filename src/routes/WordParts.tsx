// A word on the back of its card in its pieces (decision 208; learner feedback of 27 November):
// a noun's class prefix in its class's colour, and the stem underlined, to tap for the words
// that share it and what the prefix says.

import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { getHintLanguages, onHintLanguages } from '../data/hintLanguages';
import {
  addConfusion,
  confusionOf,
  confusionsVersion,
  isConfused,
  onConfusions,
  setConfusionForm,
} from '../data/confusions';
import { db } from '../data/db';
import { cx } from '../components/cx';
import { bridgeQuality } from '../data/bridgeQuality';
import {
  bridgeAudioVersion,
  hasBridgeAudio,
  loadBridgeAudio,
  onBridgeAudio,
  saveBridgeAudio,
} from '../data/bridgeAudio';
import { getOwnBridge, MAX_OWN_BRIDGE, onOwnBridges, setOwnBridge } from '../data/ownBridges';
import { findByMeaning, loadWordNotes, type LookAlike, type WordNotes } from '../data/stems';
import { CLASS_MEANINGS, type WordShape } from '../engine/morphology';
import type { Item, ItemForm } from '../engine/types';
import { Recorder } from './Recorder';
import { useDebugMode } from './useDebugMode';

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
/**
 * The word marked as mixed up with this card's, this time it is shown (decision 241): one per
 * card, so once marked, the other words lose their button.
 */
const MixedUp = createContext<{ marked: string | null; mark: (id: string) => void }>({
  marked: null,
  mark: () => undefined,
});

export function WordNotesPanel({
  item,
  shape,
  formId,
}: {
  item: Item;
  shape: WordShape | null;
  /** The form on the card, kept with a mix-up (decision 250). */
  formId?: string;
}) {
  const [marked, setMarked] = useState<string | null>(null);
  return (
    <MixedUp.Provider
      value={{
        marked,
        mark: (id) => {
          addConfusion(item.id, id, Date.now(), formId);
          setMarked(id);
        },
      }}
    >
      <WordNotesBody item={item} shape={shape} />
    </MixedUp.Provider>
  );
}

function WordNotesBody({ item, shape }: { item: Item; shape: WordShape | null }) {
  const { marked } = useContext(MixedUp);
  const [notes, setNotes] = useState<WordNotes | null>(null);
  const langs = useSyncExternalStore(onHintLanguages, getHintLanguages);
  const own = useSyncExternalStore(onOwnBridges, () => getOwnBridge(item.id));
  useSyncExternalStore(onConfusions, confusionsVersion);
  useSyncExternalStore(onBridgeAudio, bridgeAudioVersion);
  const spoken = hasBridgeAudio(item.id);
  const debug = useDebugMode();
  useEffect(() => {
    let alive = true;
    void loadWordNotes(item).then((n) => alive && setNotes(n));
    return () => {
      alive = false;
    };
  }, [item]);
  const prefix = shape ? prefixOf(shape) : undefined;
  const hint = notes?.hint;
  // The learner's own bridge, when they wrote one, stands in for the app's (decision 224).
  const bridge = own || spoken ? null : notes?.bridge;
  const quality = debug && bridge ? bridgeQuality(item.base) : undefined;
  const rated = (text: string, score: number | undefined) =>
    score ? `${text} [quality ${score}/5]` : text;
  const hints = [
    ...(bridge?.en ? [rated(`${bridge.show}: ${bridge.en}`, quality?.en)] : []),
    ...(bridge?.de && langs.de ? [rated(`${bridge.show}: ${bridge.de}`, quality?.de)] : []),
    ...(hint
      ? [
          hint.en,
          langs.sw ? hint.sw : undefined,
          langs.de ? hint.de : undefined,
          langs.fr ? hint.fr : undefined,
        ].filter((h): h is string => Boolean(h))
      : []),
  ];
  // A learner's own word: only their own bridge, typed or spoken (decision 305).
  if (item.source === 'learner')
    return (
      <div className="stem-panel body-small" aria-live="polite">
        <p className="body-small-bold">To remember it</p>
        {own ? <p className="own-bridge">Your bridge: {own}</p> : null}
        <OwnBridge item={item} own={own} />
        <SpokenBridge item={item} />
      </div>
    );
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
      {notes?.origin ? (
        <>
          <p className="body-small-bold">How it’s built</p>
          <p>{notes.origin}</p>
        </>
      ) : null}
      {notes && notes.family.length > 0 ? (
        <>
          <p className="body-small-bold">Same family</p>
          <ul>
            {/* Family words can be mixed up too (decision 241). */}
            {notes.family.map((w) => (
              <LookAlikeLine
                key={w.base}
                item={item}
                word={{ itemId: w.itemId, text: w.base, en: w.en, learned: w.learned }}
              />
            ))}
          </ul>
          {notes.familyNote ? <p>{notes.familyNote}</p> : null}
        </>
      ) : null}
      {/* One line until opened (learner feedback of 30 November, decision 225). */}
      <details className="confused-details">
        <summary className="body-small-bold">
          {notes && notes.lookAlikes.length > 0
            ? `Don’t confuse with ${notes.lookAlikes.map((w) => w.text).join(', ')}`
            : 'Mixed it up with another word?'}
        </summary>
        {notes && notes.lookAlikes.length > 0 ? (
          <ul className="look-alikes">
            {chosen(marked, notes.lookAlikes).map((w) => (
              <LookAlikeLine key={w.itemId} item={item} word={w} />
            ))}
          </ul>
        ) : null}
        <ConfusedSearch item={item} />
      </details>
      <p className="body-small-bold">To remember it</p>
      {own ? <p className="own-bridge">Your bridge: {own}</p> : null}
      {hints.length > 0 ? (
        <ul>
          {hints.map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ul>
      ) : null}
      <OwnBridge item={item} own={own} />
      <SpokenBridge item={item} />
    </div>
  );
}

/**
 * The learner's bridge, recorded with the microphone (decision 227): like a typed one it shows
 * instead of the app's bridges, and it plays by itself after a miss.
 */
function SpokenBridge({ item }: { item: Item }) {
  // The version changes with every new recording, so Play always plays the latest one.
  const version = useSyncExternalStore(onBridgeAudio, bridgeAudioVersion);
  const has = hasBridgeAudio(item.id);
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    let made: string | null = null;
    if (has)
      void loadBridgeAudio(item.id).then((blob) => {
        if (!alive || !blob) return;
        made = URL.createObjectURL(blob);
        setUrl(made);
      });
    else setUrl(null);
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [item.id, has, version]);
  return (
    <div className="confused-search">
      <p className="body-small-bold">{has ? 'Your bridge, spoken' : 'Or say your bridge'}</p>
      <Recorder url={url} onChange={(blob) => void saveBridgeAudio(item.id, blob)} />
    </div>
  );
}

/**
 * A box for the learner's own memory bridge (decision 224; learner feedback of 30 November).
 * Once saved it shows instead of the app's bridges; emptying it brings them back.
 */
function OwnBridge({ item, own }: { item: Item; own: string | undefined }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(own ?? '');
  if (own && !editing)
    return (
      <p>
        <button
          type="button"
          className="report-link body-small"
          onClick={() => {
            setText(own);
            setEditing(true);
          }}
        >
          Change your bridge
        </button>{' '}
        <button
          type="button"
          className="report-link body-small"
          onClick={() => setOwnBridge(item.id, '')}
        >
          Remove it
        </button>
      </p>
    );
  return (
    <form
      className="confused-search"
      onSubmit={(e) => {
        e.preventDefault();
        setOwnBridge(item.id, text);
        setEditing(false);
      }}
    >
      <label className="body-small-bold" htmlFor={`own-bridge-${item.id}`}>
        Your own bridge
      </label>
      <textarea
        id={`own-bridge-${item.id}`}
        className="field-input body-small"
        rows={2}
        maxLength={MAX_OWN_BRIDGE}
        placeholder="A sentence that ties the sound to the meaning"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <p>
        <button type="submit" className="btn btn-missed own-bridge-save" disabled={!text.trim()}>
          Save bridge
        </button>
        {editing ? (
          <>
            {' '}
            <button
              type="button"
              className="report-link body-small"
              onClick={() => setEditing(false)}
            >
              Cancel
            </button>
          </>
        ) : null}
      </p>
    </form>
  );
}

/**
 * Once the learner has said which word they mixed this one up with, only that word stays in the
 * list (learner feedback of 30 November, decision 226): the others disappear.
 */
function chosen(marked: string | null, words: LookAlike[]): LookAlike[] {
  return marked ? words.filter((w) => w.itemId === marked) : words;
}

/** A look-alike or a search result, with a button to say it was confused with the card's word. */
function LookAlikeLine({ item, word }: { item: Item; word: LookAlike }) {
  const { marked, mark } = useContext(MixedUp);
  const before = useSyncExternalStore(onConfusions, () => isConfused(item.id, word.itemId));
  return (
    <li>
      <span lang="rw">{word.text}</span>: {word.en}
      {word.learned ? <span className="family-learned"> ✓ learned</span> : null}{' '}
      {marked === word.itemId ? (
        <>
          <span className="body-small look-alike-marked">· mixed up, in Sound Pairs</span>
          <FormChoice item={item} withId={word.itemId} />
        </>
      ) : marked ? null : (
        <>
          {before ? <span className="body-small look-alike-marked">· mixed up before </span> : null}
          <button
            type="button"
            className="report-link body-small"
            aria-label={`I mixed up ${item.base} and ${word.text}`}
            onClick={() => mark(word.itemId)}
          >
            I mixed them up
          </button>
        </>
      )}
    </li>
  );
}

const PERSONS: Record<string, string> = {
  '1sg': 'I',
  '2sg': 'you',
  '3sg': 'he or she',
  '1pl': 'we',
  '2pl': 'you all',
  '3pl': 'they',
};

/** What sets a form apart: singular or plural, or the person and time of a verb. */
function formLabel(f: Pick<ItemForm, 'is_base' | 'number' | 'person' | 'tense'>): string {
  if (f.number) return f.number;
  if (f.person) return [PERSONS[f.person] ?? f.person, f.tense].filter(Boolean).join(', ');
  return f.is_base ? 'dictionary form' : '';
}

const NUMBER_ORDER = ['singular', 'plural'];
const TENSE_ORDER = ['present', 'future', 'narrative', 'recent', 'past'];
const PERSON_ORDER = ['1sg', '2sg', '3sg', '1pl', '2pl', '3pl'];
const rank = (order: string[], v: string | null) => (v === null ? -1 : order.indexOf(v) + 1 || 99);

/**
 * Singular before plural, then each time in Verb Builder order with its persons as conjugated:
 * I, you, he or she, we, you all, they (decision 254); for one person and time, the plain form
 * before -ana and -ira (shorter first), then by spelling. A dictionary form with no person
 * comes first; a verb's own dictionary form is a person's form and takes its place among them
 * (learner feedback of 9 December, decision 269).
 */
function byFormOrder(a: ItemForm, b: ItemForm): number {
  const baseFirst = (f: ItemForm) => (f.is_base && !f.person ? 0 : 1);
  return (
    baseFirst(a) - baseFirst(b) ||
    rank(NUMBER_ORDER, a.number) - rank(NUMBER_ORDER, b.number) ||
    rank(TENSE_ORDER, a.tense) - rank(TENSE_ORDER, b.tense) ||
    rank(PERSON_ORDER, a.person) - rank(PERSON_ORDER, b.person) ||
    a.text.length - b.text.length ||
    a.text.localeCompare(b.text)
  );
}

/**
 * Which form of the other word was it: singular or plural, which person (learner feedback of
 * 2 December, decision 250). Sound Pairs then asks about that form. Only for words with more
 * than one form.
 */
function FormChoice({ item, withId }: { item: Item; withId: string }) {
  const [forms, setForms] = useState<ItemForm[]>([]);
  const chosen = useSyncExternalStore(
    onConfusions,
    () => confusionOf(item.id, withId)?.withFormId ?? null,
  );
  useEffect(() => {
    let alive = true;
    void db.item_forms
      .where('item_id')
      .equals(withId)
      .toArray()
      .then((all) => {
        if (!alive) return;
        const seen = new Set<string>();
        setForms(
          all
            .filter((f) => !f.retired)
            .sort(byFormOrder)
            // Every form: none left out (decision 269).
            .filter((f) => !seen.has(f.text) && !!seen.add(f.text)),
        );
      });
    return () => {
      alive = false;
    };
  }, [withId]);
  if (forms.length < 2) return null;
  return (
    <span className="form-choice" role="group" aria-label="Which form did you mix it up with?">
      <span className="body-small">Which form?</span>
      {forms.map((f) => {
        const label = formLabel(f);
        return (
          <button
            key={f.id}
            type="button"
            className={cx('mywords-tag body-small', chosen === f.id && 'mywords-tag-on')}
            aria-pressed={chosen === f.id}
            onClick={() => setConfusionForm(item.id, withId, chosen === f.id ? null : f.id)}
          >
            <span lang="rw">{f.text}</span>
            {label ? ` (${label})` : ''}
          </button>
        );
      })}
    </span>
  );
}

/**
 * Mixed it up with another word? Find that word by its English and mark the two, so Sound
 * Pairs asks about them (decision 223; learner feedback of 30 November).
 */
function ConfusedSearch({ item }: { item: Item }) {
  const { marked } = useContext(MixedUp);
  const [query, setQuery] = useState('');
  useSyncExternalStore(onConfusions, confusionsVersion);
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
        placeholder="Type its English or the word"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {query.trim().length >= 2 ? (
        found.length > 0 ? (
          <ul className="look-alikes">
            {chosen(marked, found).map((w) => (
              <LookAlikeLine key={w.itemId} item={item} word={w} />
            ))}
          </ul>
        ) : (
          <p>No course word means or says that.</p>
        )
      ) : null}
    </div>
  );
}
