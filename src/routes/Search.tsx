// Search (decision 245; learner feedback of 1 December: "implement the search function, which
// already is in the bottom toolbar"). Finds course words and phrases by their Kinyarwanda, any
// form of them, or their English; a result opens with its meaning, recording, how it's built,
// its family and the memory bridges, as under a card.

import { useEffect, useMemo, useState } from 'react';
import { isAudioWrong } from '../data/audioChecks';
import { db } from '../data/db';
import { search, type Searchable } from '../engine/search';
import type { Item, ItemForm } from '../engine/types';
import { playAudio, shapeOf } from './cardText';
import { WordNotesPanel, WordParts } from './WordParts';

interface Entry extends Searchable {
  item: Item;
  form: ItemForm | null;
  learned: boolean;
}

async function loadEntries(): Promise<Entry[]> {
  const [items, forms, reviews] = await Promise.all([
    db.items.toArray(),
    db.item_forms.toArray(),
    db.review_items.toArray(),
  ]);
  const learned = new Set(reviews.map((r) => r.item_id));
  const formsOf = new Map<string, ItemForm[]>();
  for (const f of forms)
    if (!f.retired) formsOf.set(f.item_id, [...(formsOf.get(f.item_id) ?? []), f]);
  return items
    .filter((i) => !i.retired)
    .map((i) => {
      const fs = formsOf.get(i.id) ?? [];
      return {
        id: i.id,
        kind: i.kind,
        base: i.base,
        en: i.en,
        rank: i.rank,
        forms: fs.filter((f) => f.text !== i.base).map((f) => f.text),
        item: i,
        form: fs.find((f) => f.is_base) ?? fs[0] ?? null,
        learned: learned.has(i.id),
      };
    });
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
        placeholder="A word in Kinyarwanda or English"
        autoFocus
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(null);
        }}
      />
      {open ? (
        <Result entry={open} onBack={() => setOpen(null)} />
      ) : query.trim().length < 2 ? (
        <p className="body-small">
          Type two letters or more. Every form counts: abana finds umwana, arakina finds gukina.
        </p>
      ) : entries === null ? null : found.length === 0 ? (
        <p className="body-small">Nothing in the course for “{query.trim()}”.</p>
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
                {e.learned ? <span className="family-learned body-small"> ✓ learned</span> : null}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Result({ entry, onBack }: { entry: Entry; onBack: () => void }) {
  const { item, form } = entry;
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
      <p className="body-small">
        {entry.learned ? '✓ Learned, in Review.' : 'Not learned yet: it comes in Learn.'}
      </p>
      <WordNotesPanel item={item} shape={shape} />
      <button type="button" className="btn btn-missed" onClick={onBack}>
        Back to the results
      </button>
    </section>
  );
}
