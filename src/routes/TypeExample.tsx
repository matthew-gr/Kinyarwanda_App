// After a miss, the word's example sentence is typed out before going on (learner feedback of
// 2 December, decision 252). Pasting and dropping text are blocked: typing it is the practice.

import {
  useEffect,
  useId,
  useState,
  useSyncExternalStore,
  type ClipboardEvent,
  type DragEvent,
} from 'react';
import {
  getTypeExample,
  onTypeExample,
  sameSentence,
  setExamplePending,
  setTypeExample,
} from '../data/typeExample';
import type { Gloss } from '../engine/types';

export function TypeExample({ example, onDone }: { example: Gloss; onDone: () => void }) {
  const [text, setText] = useState('');
  const [skipped, setSkipped] = useState(false);
  const id = useId();
  const done = skipped || sameSentence(text, example.rw);
  useEffect(() => {
    setExamplePending(!done);
    if (done) onDone();
    return () => setExamplePending(false);
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps
  const block = (e: ClipboardEvent | DragEvent) => e.preventDefault();
  return (
    <div className={done ? 'type-example is-done' : 'type-example'}>
      <label className="body-small-bold" htmlFor={id}>
        Type the example: <span lang="rw">{example.rw}</span>
      </label>
      <input
        id={id}
        className="field-input body"
        lang="rw"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="sentences"
        spellCheck={false}
        value={text}
        autoFocus
        readOnly={done}
        onChange={(e) => setText(e.target.value)}
        onPaste={block}
        onDrop={block}
      />
      {done ? (
        <p className="body-small">{skipped ? 'Skipped.' : '✓ Typed.'}</p>
      ) : (
        <button type="button" className="report-link body-small" onClick={() => setSkipped(true)}>
          Skip this time
        </button>
      )}
    </div>
  );
}

/** The Profile switch for typing the example after a miss. */
export function TypeExampleSwitch() {
  const on = useSyncExternalStore(onTypeExample, getTypeExample, getTypeExample);
  return (
    <label className="story-english-toggle body">
      <input type="checkbox" checked={on} onChange={(e) => setTypeExample(e.target.checked)} />
      After a miss, type the example sentence
    </label>
  );
}
