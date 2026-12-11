// Connections (decision 253; learner feedback of 2 December): five pairs a board, tap a word on
// the left and its partner on the right. Opposites, same meaning, plurals, actions and what they
// are done to, replies, parts, groups, pictures and word families take turns.

import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { AppBar } from '../components/AppBar';
import { cx } from '../components/cx';
import { SessionHeader } from '../components/SessionHeader';
import { loadLinks } from '../data/connections';
import {
  buildSession,
  KINDS,
  openKinds,
  repeatBoards,
  type Board,
  type Link,
} from '../engine/connections';
import { loadBook, noteRepeat } from '../data/repeats';
import { dueEntries } from '../engine/repeats';
import { createAppRng } from '../engine/random';
import { DrillStart, RepeatsDue } from './DrillParts';

type Phase =
  | { type: 'start' }
  | {
      type: 'board';
      boards: Board[];
      at: number;
      /** Missed in the first pass, for the results. */
      misses: Link[];
      /** Boards in the first pass; after them, boards of what was missed. */
      firstPass: number;
      passStart: number;
      passes: number;
      /** Missed in the pass under way. */
      passMisses: Link[];
    }
  | { type: 'done'; boards: Board[]; misses: Link[] };

export function Connections() {
  const navigate = useNavigate();
  const rng = useMemo(() => createAppRng(), []);
  const [links, setLinks] = useState<Link[] | null>(null);
  const [phase, setPhase] = useState<Phase>({ type: 'start' });

  useEffect(() => {
    let alive = true;
    void loadLinks().then((l) => alive && setLinks(l));
    return () => {
      alive = false;
    };
  }, []);

  const kinds = useMemo(() => (links ? openKinds(links, rng) : []), [links, rng]);
  const start = () => {
    if (!links) return;
    // Pairs missed before come first (learner feedback of 10 December).
    const due = new Set(dueEntries(loadBook('connections'), Date.now()).map(([id]) => id));
    const boards = buildSession(links, rng, undefined, due);
    setPhase({
      type: 'board',
      boards,
      at: 0,
      misses: [],
      firstPass: boards.length,
      passStart: 0,
      passes: 0,
      passMisses: [],
    });
  };

  return (
    <main className="screen screen-learn screen-drill">
      <AppBar title="Connections" onBack={() => navigate('/')} backLabel="Back to Home" />
      {links === null ? null : kinds.length === 0 ? (
        <section className="learn-done">
          <h2 className="h2-bold">Not open yet</h2>
          <p className="body">
            Connections matches words that belong together: opposites, a word and its plural, a
            question and its answer. It opens once you’ve learned enough words for a board of four
            pairs.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => navigate('/learn/words')}
          >
            Go to Learn
          </button>
        </section>
      ) : phase.type === 'start' ? (
        <DrillStart title="Make the connections" onStart={start}>
          <RepeatsDue drill="connections" />
          <p className="body">
            Each board has up to five pairs of one kind: opposites, same meaning, one and many, an
            action and what it’s done to, what to say back, a part and its whole, groups, pictures
            or word families. Tap a word on the left, then its partner on the right.
          </p>
          <p className="body-small">
            Open now, from the words you’ve learned: {kinds.map((k) => KINDS[k].title).join(', ')}.
          </p>
        </DrillStart>
      ) : phase.type === 'board' ? (
        <BoardView
          key={phase.at}
          board={phase.boards[phase.at]!}
          at={phase.at}
          total={phase.boards.length}
          again={phase.at >= phase.firstPass}
          onDone={(missed) => {
            const board = phase.boards[phase.at]!;
            const ids = new Set(missed.map((l) => l.id));
            for (const l of board.links)
              noteRepeat('connections', l.id, !ids.has(l.id), Date.now(), l.id);
            const first = phase.at < phase.firstPass;
            const misses = first ? [...phase.misses, ...missed] : phase.misses;
            const passMisses = [...phase.passMisses, ...missed];
            if (phase.at + 1 < phase.boards.length) {
              setPhase({ ...phase, at: phase.at + 1, misses, passMisses });
              return;
            }
            // The pass is over: its misses come again on boards of their own, up to twice.
            const extra =
              passMisses.length > 0 && phase.passes < 2 && links
                ? repeatBoards(links, passMisses, rng)
                : [];
            setPhase(
              extra.length > 0
                ? {
                    ...phase,
                    boards: [...phase.boards, ...extra],
                    at: phase.at + 1,
                    misses,
                    passStart: phase.boards.length,
                    passes: phase.passes + 1,
                    passMisses: [],
                  }
                : { type: 'done', boards: phase.boards.slice(0, phase.firstPass), misses },
            );
          }}
        />
      ) : (
        <section className="learn-done" aria-labelledby="conn-done">
          <h2 id="conn-done" className="h2-bold">
            Connections done
          </h2>
          <p className="body">
            {phase.boards.length} boards,{' '}
            {phase.misses.length === 0
              ? 'every pair right the first time.'
              : `${phase.misses.length} ${phase.misses.length === 1 ? 'pair' : 'pairs'} took more than one try:`}
          </p>
          {phase.misses.length > 0 ? (
            <ul className="conn-misses body-small">
              {phase.misses.map((l) => (
                <li key={l.id}>
                  <span lang="rw">{l.a}</span> –{' '}
                  <span lang={l.kind === 'group' || l.kind === 'emoji' ? undefined : 'rw'}>
                    {l.b}
                  </span>{' '}
                  ({KINDS[l.kind].title.toLowerCase()})
                </li>
              ))}
            </ul>
          ) : null}
          <div className="round-actions">
            <button type="button" className="btn btn-primary" onClick={start}>
              Another session
            </button>
            <button type="button" className="btn btn-missed" onClick={() => navigate('/')}>
              Done for now
            </button>
          </div>
        </section>
      )}
    </main>
  );
}

function BoardView({
  board,
  at,
  total,
  again = false,
  onDone,
}: {
  board: Board;
  at: number;
  total: number;
  /** A board of pairs missed earlier in the session (learner feedback of 10 December). */
  again?: boolean;
  onDone: (missed: Link[]) => void;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const [matched, setMatched] = useState<string[]>([]);
  const [missed, setMissed] = useState<Link[]>([]);
  const [wrong, setWrong] = useState<string | null>(null);
  const done = matched.length === board.links.length;
  const kind = KINDS[board.kind];
  const rwRight = board.kind !== 'group' && board.kind !== 'emoji';

  const tapRight = (link: Link) => {
    if (!picked || matched.includes(link.id)) return;
    if (picked === link.id) {
      setMatched([...matched, link.id]);
      setPicked(null);
      setWrong(null);
    } else {
      const left = board.links.find((l) => l.id === picked)!;
      if (!missed.includes(left)) setMissed([...missed, left]);
      setWrong(link.id);
    }
  };

  return (
    <>
      <SessionHeader
        level={`${again ? 'Again · ' : ''}Board ${at + 1} of ${total}`}
        meta={kind.title}
        progress={(at + (done ? 1 : 0)) / total}
      />
      <p className="body-bold conn-prompt">{kind.prompt}</p>
      <div className="conn-board">
        <div className="conn-col" role="group" aria-label="Left">
          {board.links.map((l) => (
            <button
              key={l.id}
              type="button"
              lang="rw"
              className={cx(
                'conn-tile',
                picked === l.id && 'is-picked',
                matched.includes(l.id) && 'is-matched',
              )}
              aria-pressed={picked === l.id}
              disabled={matched.includes(l.id)}
              onClick={() => {
                setPicked(picked === l.id ? null : l.id);
                setWrong(null);
              }}
            >
              {l.a}
            </button>
          ))}
        </div>
        <div className="conn-col" role="group" aria-label="Right">
          {board.right.map((l) => (
            <button
              key={l.id}
              type="button"
              lang={rwRight ? 'rw' : undefined}
              className={cx(
                'conn-tile',
                board.kind === 'emoji' && 'conn-emoji',
                matched.includes(l.id) && 'is-matched',
                wrong === l.id && 'is-wrong',
              )}
              disabled={matched.includes(l.id)}
              onClick={() => tapRight(l)}
            >
              {l.b}
            </button>
          ))}
        </div>
      </div>
      <p className="body-small conn-note" role="status" aria-live="polite">
        {done
          ? 'All matched.'
          : wrong
            ? 'Not that one. Try again.'
            : picked
              ? 'Now tap its partner on the right.'
              : 'Tap a word on the left.'}
      </p>
      {done ? (
        <ul className="conn-meanings body-small">
          {board.links.map((l) => (
            <li key={l.id}>
              <span lang="rw">{l.a}</span> ({l.aEn}) –{' '}
              {rwRight ? <span lang="rw">{l.b}</span> : l.b}
              {rwRight ? ` (${l.bEn})` : ''}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="learn-actions">
        {done ? (
          <button
            type="button"
            className="btn btn-primary"
            autoFocus
            onClick={() => onDone(missed)}
          >
            {at + 1 < total ? 'Next board' : 'Finish'}
          </button>
        ) : null}
      </div>
    </>
  );
}
