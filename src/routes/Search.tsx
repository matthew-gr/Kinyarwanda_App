// Search (decision 245; learner feedback of 1 December: "implement the search function, which
// already is in the bottom toolbar"). Finds course words and phrases by their Kinyarwanda, any
// form of them, or their English; a result opens with its meaning, recording, how it's built,
// its family and the memory bridges, as under a card.

import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { isAudioWrong } from '../data/audioChecks';
import { db } from '../data/db';
import { addMyWord, listMyWords } from '../data/myWords';
import type { MyWordRow } from '../data/db';
import { addToLearn } from '../data/stories';
import { WordForm } from './MyWords';
import { search, type Searchable } from '../engine/search';
import type { Item, ItemForm } from '../engine/types';
import { playAudio, shapeOf } from './cardText';
import { WordNotesPanel, WordParts } from './WordParts';
import { languageName } from '../data/language';
import { learnsFromKinyarwanda } from '../data/learnFrom';

interface Entry extends Searchable {
  item: Item | null;
  form: ItemForm | null;
  /** One of the learner's own words (decision 319), in place of a course item. */
  mine: MyWordRow | null;
  learned: boolean;
}

async function loadEntries(): Promise<Entry[]> {
  const [items, forms, reviews, mine] = await Promise.all([
    db.items.toArray(),
    db.item_forms.toArray(),
    db.review_items.toArray(),
    listMyWords(),
  ]);
  const learned = new Set(reviews.map((r) => r.item_id));
  const formsOf = new Map<string, ItemForm[]>();
  for (const f of forms)
    if (!f.retired) formsOf.set(f.item_id, [...(formsOf.get(f.item_id) ?? []), f]);
  // The learner's own words too (decision 319), after the course's when equally good.
  const own: Entry[] = mine.map((m) => ({
    id: `mine:${m.id}`,
    kind: 'mine',
    base: m.rw,
    en: m.en,
    rank: Number.MAX_SAFE_INTEGER,
    forms: [],
    item: null,
    form: null,
    mine: m,
    learned: learned.has(m.id),
  }));
  const course: Entry[] = items
    .filter((i) => !i.retired)
    .map((i) => {
      const fs = formsOf.get(i.id) ?? [];
      return {
        id: i.id,
        kind: i.kind,
        base: i.base,
        en: i.en,
        english: i.english,
        rank: i.rank,
        forms: fs.filter((f) => f.text !== i.base).map((f) => f.text),
        item: i,
        form: fs.find((f) => f.is_base) ?? fs[0] ?? null,
        mine: null,
        learned: learned.has(i.id),
      };
    });
  return [...course, ...own];
}

export function Search() {
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<Entry | null>(null);

  useEffect(() => {
    let alive = true;
    void loadEntries().then((e) => alive && setEntries(e));
    return () => {
      alive = false;
    };
  }, []);

  const found = useMemo(
    () => (entries ? (search(entries, query) as Entry[]) : []),
    [entries, query],
  );

  return (
    <div className="stack search-screen">
      <h1 className="h2-bold">Search</h1>
      <input
        className="field-input body"
        type="search"
        aria-label="Search words and phrases"
        placeholder={
          learnsFromKinyarwanda
            ? `A word in ${languageName}, Kinyarwanda or English`
            : `A word in ${languageName} or English`
        }
        autoFocus
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(null);
        }}
      />
      {open?.mine ? (
        <MineResult word={open.mine} learned={open.learned} onBack={() => setOpen(null)} />
      ) : open ? (
        <Result entry={open} onBack={() => setOpen(null)} />
      ) : query.trim().length < 2 ? (
        <p className="body-small">
          Type two letters or more. Every form counts: abana finds umwana, arakina finds gukina.
          Your own words are found too.
        </p>
      ) : entries === null ? null : found.length === 0 ? (
        <NotFound key={query.trim()} query={query.trim()} />
      ) : (
        <ul className="search-results" aria-label="Results">
          {found.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                className="kn-reset-btn search-result"
                onClick={() => setOpen(e)}
              >
                <span lang="rw" className="body-bold">
                  {e.base}
                </span>
                <span className="body-small"> {e.en}</span>
                {e.mine ? <span className="body-small"> · my word</span> : null}
                {e.learned ? <span className="family-learned body-small"> ✓ learned</span> : null}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** One of the learner's own words, found (decision 319). */
function MineResult({
  word,
  learned,
  onBack,
}: {
  word: MyWordRow;
  learned: boolean;
  onBack: () => void;
}) {
  const navigate = useNavigate();
  return (
    <section className="panel search-detail" aria-label={`About ${word.rw}`}>
      <p className="h3-bold" lang="rw">
        {word.emoji ? `${word.emoji} ` : ''}
        {word.rw}
      </p>
      <p className="body">{word.en}</p>
      <p className="body-small">One of your own words{learned ? ', ✓ learned, in Review' : ''}.</p>
      <button type="button" className="btn btn-primary" onClick={() => navigate('/words')}>
        Open My words
      </button>
      <button type="button" className="btn btn-missed" onClick={onBack}>
        Back to the results
      </button>
    </section>
  );
}

function Result({ entry, onBack }: { entry: Entry; onBack: () => void }) {
  const { form } = entry;
  const item = entry.item!;
  const shape = form ? shapeOf(item, form) : null;
  const audio = form?.audio_path ?? null;
  return (
    <section className="panel search-detail" aria-label={`About ${item.base}`}>
      <p className="h3-bold" lang="rw">
        {shape ? <WordParts shape={shape} /> : item.base}{' '}
        {audio ? (
          <button
            type="button"
            className="kn-reset-btn verb-speak"
            aria-label={`Play ${item.base}`}
            onClick={() => playAudio(audio)}
          >
            🔊
          </button>
        ) : null}
      </p>
      <p className="body">{item.en}</p>
      {item.pronunciation ? <p className="body-small">{item.pronunciation}</p> : null}
      {audio && isAudioWrong(form!.id) ? (
        <p className="body-small">You marked this recording as wrong.</p>
      ) : null}
      <LearnNext entry={entry} />
      <WordNotesPanel item={item} shape={shape} />
      <button type="button" className="btn btn-missed" onClick={onBack}>
        Back to the results
      </button>
    </section>
  );
}

/** A result not learned yet can go next in Learn (decision 281), as a word from a story can. */
function LearnNext({ entry }: { entry: Entry }) {
  const item = entry.item!;
  const [state, setState] = useState<'idle' | 'next' | 'met'>('idle');
  if (entry.learned) return <p className="body-small">✓ Learned, in Review.</p>;
  const deck = item.kind === 'word' ? 'Words' : 'Phrases';
  return (
    <div className="stack-tight">
      <p className="body-small" role="status">
        {state === 'next'
          ? `It comes next in Learn (${deck}).`
          : state === 'met'
            ? `Already under way in Learn (${deck}).`
            : 'Not learned yet: it comes in Learn.'}
      </p>
      {state === 'idle' ? (
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => void addToLearn(item.id).then((ok) => setState(ok ? 'next' : 'met'))}
        >
          Learn it next
        </button>
      ) : null}
    </div>
  );
}

/** Nothing in the course: the word can go on the learner's own list (decision 281). */
function NotFound({ query }: { query: string }) {
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  if (added)
    return (
      <div className="stack-tight">
        <p className="body-small" role="status">
          Added to My words. Learn it there.
        </p>
        <button type="button" className="btn btn-missed" onClick={() => navigate('/learn/mine')}>
          Learn my words
        </button>
      </div>
    );
  return (
    <div className="stack-tight">
      <p className="body-small">Nothing in the course for “{query}”.</p>
      {adding ? (
        <WordForm
          initial={{ rw: query, en: '', tags: [] }}
          submitLabel="Add to my words"
          onCancel={() => setAdding(false)}
          onLearnCourseWord={async (item) => {
            await addToLearn(item.id);
            setAdding(false);
          }}
          onSubmit={async (input) => {
            await addMyWord(input);
            setAdded(true);
          }}
        />
      ) : (
        <button type="button" className="btn btn-missed" onClick={() => setAdding(true)}>
          Add “{query}” to My words
        </button>
      )}
    </div>
  );
}
