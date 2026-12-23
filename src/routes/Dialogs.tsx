// Dialogs (decision 308; learner feedback of 21 December): build conversation maps from the
// phrases you learned and your own words, and practise them. A dialog is a column of groups
// ("They say", "I say"; decision 321), each with a few lines that do the
// same job, and arrows to the groups that can follow. Practice plays the other person and
// follows your arrows. Kept on this device and in Backup; nothing is paid for.

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useNavigate, useParams } from 'react-router';
import { AppBar } from '../components/AppBar';
import { cx } from '../components/cx';
import {
  addGroupBelow,
  createDialog,
  createFromLevel,
  dialogsVersion,
  getDialog,
  listDialogs,
  loadPhrases,
  newLineId,
  onDialogs,
  openStarter,
  removeDialog,
  removeGroup,
  searchPhrases,
  starterDialogs,
  suggestionPairs,
  toggleLink,
  updateDialog,
  withGroup,
  type Phrase,
} from '../data/dialogs';
import {
  DRAFT_LANGUAGES,
  courseLanguage,
  hasFeature,
  language,
  languageName,
} from '../data/language';
import { addMyWord, InCourseError } from '../data/myWords';
import { LEVELS } from '../engine/conversation';
import {
  answersTo,
  firstTurn,
  gaps,
  isTheirs,
  matchAnswer,
  findInDialogs,
  NEXT_ROLES,
  nextTurn,
  ROLE_NAMES,
  suggestedReplies,
  type Dialog,
  type DialogGroup,
  type DialogLine,
  type PracticeTurn,
} from '../engine/dialogs';
import { createAppRng } from '../engine/random';
import { playAudioList } from './cardText';

const useDialogs = () => {
  useSyncExternalStore(onDialogs, dialogsVersion);
  return listDialogs();
};

export function Dialogs() {
  const navigate = useNavigate();
  const { id } = useParams();
  const list = useDialogs();
  if (id) {
    const d = list.find((x) => x.id === id) ?? getDialog(id);
    return d ? (
      <DialogEditor dialog={d} onBack={() => navigate('/dialogs')} />
    ) : (
      <main className="screen screen-learn">
        <AppBar title="Dialogs" onBack={() => navigate('/dialogs')} backLabel="Back to Dialogs" />
        <p className="body">This dialog is gone.</p>
      </main>
    );
  }
  return <DialogList list={list} />;
}

function DialogList({ list }: { list: readonly Dialog[] }) {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [level, setLevel] = useState(LEVELS[0]?.number ?? 1);
  const [query, setQuery] = useState('');
  const found = findInDialogs(list, query);
  return (
    <main className="screen screen-learn">
      <AppBar title="Dialogs" onBack={() => navigate('/')} backLabel="Back to Home" />
      <div className="stack">
        <p className="body-small">
          Put the phrases you know in order and join them with arrows: if someone asks you this, you
          could answer that; if you ask them this, they might answer that. Then practise: the app
          plays the other person and follows your arrows.
        </p>
        {list.length ? (
          <div className="stack-tight">
            {/* Is a phrase in a dialog already? (decision 321) */}
            <input
              className="field-input body"
              type="search"
              aria-label="Find a phrase in your dialogs"
              placeholder="Find a phrase in your dialogs"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query.trim().length >= 2 ? (
              found.length ? (
                <ul className="audio-rows" aria-label="Dialogs with it">
                  {found.map(({ dialog, lines }) => (
                    <li key={dialog.id} className="audio-row">
                      <span className="audio-row-text body-small">
                        <span className="body-bold">{dialog.title}</span>
                        {lines.map(({ group, line }) => (
                          <span key={line.id} className="dialog-found">
                            {' '}
                            {group}. <span lang="rw">{line.rw}</span> ({line.en})
                          </span>
                        ))}
                      </span>
                      <button
                        type="button"
                        className="btn btn-missed btn-small"
                        onClick={() => navigate(`/dialogs/${dialog.id}`)}
                      >
                        Open
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="body-small" role="status">
                  In none of your dialogs.
                </p>
              )
            ) : null}
          </div>
        ) : null}
        {list.length ? (
          <ul className="audio-rows" aria-label="Your dialogs">
            {list.map((d) => (
              <li key={d.id} className="audio-row">
                <span className="audio-row-text">
                  <span className="body-bold">{d.title}</span>{' '}
                  <span className="body-small">
                    {d.groups.length} {d.groups.length === 1 ? 'group' : 'groups'}
                  </span>
                </span>
                <button
                  type="button"
                  className="btn btn-missed btn-small"
                  onClick={() => navigate(`/dialogs/${d.id}`)}
                >
                  Open
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="body-small">No dialogs yet.</p>
        )}
        <form
          className="panel stack-tight"
          onSubmit={(e) => {
            e.preventDefault();
            const d = createDialog(title);
            setTitle('');
            navigate(`/dialogs/${d.id}`);
          }}
        >
          <label className="field">
            <span className="body-small-bold">New dialog</span>
            <input
              className="field-input body"
              placeholder="Such as: At the market"
              value={title}
              maxLength={60}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <button type="submit" className="btn btn-primary">
            Start a dialog
          </button>
        </form>
        {hasFeature('conversations') ? (
          <div className="panel stack-tight">
            <label className="field">
              <span className="body-small-bold">Or start from a conversation</span>
              <select
                className="field-input body"
                value={level}
                onChange={(e) => setLevel(Number(e.target.value))}
              >
                {LEVELS.map((l) => (
                  <option key={l.number} value={l.number}>
                    {l.number}. {l.title}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="btn btn-missed"
              onClick={() => {
                const d = createFromLevel(level);
                if (d) navigate(`/dialogs/${d.id}`);
              }}
            >
              Make a dialog from it
            </button>
          </div>
        ) : null}
        <ReadyMade list={list} />
      </div>
    </main>
  );
}

/**
 * Ready-made dialogs (decision 312), for a course without conversations to start from: open one
 * to practise it as it is, or change it. Opening it again goes back to the learner's copy.
 */
function ReadyMade({ list }: { list: readonly Dialog[] }) {
  const navigate = useNavigate();
  const starters = starterDialogs();
  if (!starters.length) return null;
  return (
    <section className="panel stack-tight" aria-labelledby="ready-made-title">
      <h2 id="ready-made-title" className="body-small-bold">
        Ready-made dialogs
      </h2>
      <p className="body-small">
        Open one to practise it, then change it as you like.
        {DRAFT_LANGUAGES.has(courseLanguage)
          ? ` A ${languageName} speaker hasn’t checked these lines yet.`
          : ''}
      </p>
      <ul className="audio-rows" aria-label="Ready-made dialogs">
        {starters.map((s) => {
          const have = list.some((d) => d.starter === s.id);
          return (
            <li key={s.id} className="audio-row">
              <span className="audio-row-text">
                <span className="body-bold">{s.title}</span>{' '}
                <span className="body-small">{s.goal}</span>
              </span>
              <button
                type="button"
                className="btn btn-missed btn-small"
                aria-label={`${have ? 'Open' : 'Add'} ${s.title}`}
                onClick={() => {
                  const d = openStarter(s.id);
                  if (d) navigate(`/dialogs/${d.id}`);
                }}
              >
                {have ? 'Open' : 'Add'}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function DialogEditor({ dialog, onBack }: { dialog: Dialog; onBack: () => void }) {
  const [phrases, setPhrases] = useState<Phrase[]>([]);
  const [practising, setPractising] = useState(false);
  const [renaming, setRenaming] = useState(false);
  // English only on demand (decision 310): the lines are to recall, as on a card's front.
  const [english, setEnglish] = useState(false);
  useEffect(() => {
    let alive = true;
    void loadPhrases().then((p) => alive && setPhrases(p));
    return () => {
      alive = false;
    };
  }, []);
  const missing = gaps(dialog);
  const audioOf = useMemo(() => new Map(phrases.map((p) => [p.itemId, p.audio])), [phrases]);
  const canPractise = firstTurn(dialog, createAppRng()) !== null;

  if (practising)
    return <Practice dialog={dialog} audioOf={audioOf} onClose={() => setPractising(false)} />;

  return (
    <main className="screen screen-learn">
      <AppBar title={dialog.title} onBack={onBack} backLabel="Back to Dialogs" />
      <div className="stack">
        {renaming ? (
          <form
            className="dialog-rename"
            onSubmit={(e) => {
              e.preventDefault();
              const t = String(new FormData(e.currentTarget).get('title') ?? '').trim();
              if (t) updateDialog({ ...dialog, title: t });
              setRenaming(false);
            }}
          >
            <input
              name="title"
              className="field-input body"
              aria-label="Dialog title"
              defaultValue={dialog.title}
              maxLength={60}
            />
            <button type="submit" className="btn btn-missed btn-small">
              Rename
            </button>
          </form>
        ) : null}
        <div className="admin-actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={!canPractise}
            onClick={() => setPractising(true)}
          >
            Practise this dialog
          </button>
          <button
            type="button"
            className="btn btn-missed btn-small"
            onClick={() => setRenaming(!renaming)}
          >
            Rename
          </button>
          <button
            type="button"
            className="btn btn-missed btn-small"
            aria-pressed={english}
            onClick={() => setEnglish(!english)}
          >
            {english ? 'Hide English' : 'Show English'}
          </button>
        </div>
        {missing.length ? (
          <div className="panel body-small dialog-gaps" role="status" aria-label="Still missing">
            <p className="body-small-bold">Still missing</p>
            <ul>
              {missing.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>
        ) : null}
        <ol className="dialog-groups" aria-label="Groups">
          {dialog.groups.map((g, i) => (
            <GroupCard
              key={g.id}
              dialog={dialog}
              group={g}
              index={i}
              phrases={phrases}
              english={english}
              onPhrasesChanged={() => void loadPhrases().then(setPhrases)}
            />
          ))}
        </ol>
        <button
          type="button"
          className="btn btn-missed"
          onClick={() => {
            if (confirm(`Delete the dialog “${dialog.title}”?`)) {
              removeDialog(dialog.id);
              onBack();
            }
          }}
        >
          Delete this dialog
        </button>
      </div>
    </main>
  );
}

const groupLabel = (d: Dialog, g: DialogGroup) =>
  `${d.groups.indexOf(g) + 1}. ${ROLE_NAMES[g.role]}${g.lines[0] ? `: ${g.lines[0].rw}` : ''}`;

function GroupCard({
  dialog,
  group,
  index,
  phrases,
  english,
  onPhrasesChanged,
}: {
  dialog: Dialog;
  group: DialogGroup;
  index: number;
  phrases: Phrase[];
  /** Every line's English shows; else a line shows its own when tapped. */
  english: boolean;
  onPhrasesChanged: () => void;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [en, setEn] = useState('');
  const [problem, setProblem] = useState('');
  const found = searchPhrases(phrases, query);
  const save = (g: DialogGroup) => updateDialog(withGroup(dialog, g));
  const addLine = (line: Omit<DialogLine, 'id'>) => {
    if (group.lines.some((l) => l.rw.toLowerCase() === line.rw.toLowerCase())) return;
    save({ ...group, lines: [...group.lines, { ...line, id: newLineId() }] });
    setQuery('');
    setEn('');
    setProblem('');
  };
  // For their questions, the conversations' replies (decision 308).
  const suggested = group.lines
    .flatMap((l) => suggestedReplies(suggestionPairs(), l.rw))
    .filter((r, i, all) => all.findIndex((x) => x.rw === r.rw) === i);
  const name = `${ROLE_NAMES[group.role]} (group ${index + 1})`;
  const others = dialog.groups.filter((g) => g.id !== group.id);
  const nextRole = NEXT_ROLES[group.role][0]!;

  return (
    <li className={cx('panel dialog-group', `dialog-${group.role}`)} aria-label={name}>
      <p className="body-small-bold">
        {index + 1}. {ROLE_NAMES[group.role]}
      </p>
      {group.lines.length ? (
        <ul className="dialog-lines">
          {group.lines.map((l) => (
            <li key={l.id}>
              <button
                type="button"
                className="kn-reset-btn dialog-line-btn"
                aria-expanded={english || open.has(l.id)}
                title="Show or hide its English"
                onClick={() => {
                  const next = new Set(open);
                  if (!next.delete(l.id)) next.add(l.id);
                  setOpen(next);
                }}
              >
                <span lang={language.tag} className="body-bold">
                  {l.rw}
                </span>
              </button>{' '}
              {english || open.has(l.id) ? <span className="body-small">{l.en}</span> : null}
              <button
                type="button"
                className="kn-reset-btn dialog-remove"
                aria-label={`Remove ${l.rw}`}
                onClick={() => save({ ...group, lines: group.lines.filter((x) => x.id !== l.id) })}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="body-small">
          No lines yet: add {isTheirs(group.role) ? 'what they might say' : 'what you could say'}.
        </p>
      )}
      <form
        className="dialog-add"
        onSubmit={(e) => {
          e.preventDefault();
          const rw = query.trim();
          if (!rw) return;
          const known = found.find((p) => p.rw.toLowerCase() === rw.toLowerCase());
          if (known) return addLine({ rw: known.rw, en: known.en, itemId: known.itemId });
          if (!en.trim()) {
            setProblem('A new phrase needs its meaning too.');
            return;
          }
          // A new phrase becomes one of the learner's own words, so it is learned too.
          void addMyWord({ rw, en: en.trim(), tags: ['dialog'] })
            .then((w) => {
              addLine({ rw: w.rw, en: w.en, itemId: w.id });
              onPhrasesChanged();
            })
            .catch((err: unknown) => {
              if (err instanceof InCourseError)
                addLine({ rw: err.item.base, en: err.item.en, itemId: err.item.id });
              else setProblem(err instanceof Error ? err.message : String(err));
            });
        }}
      >
        <input
          className="field-input body"
          aria-label={`Add a line to ${name}`}
          placeholder="Search your phrases, or type a new one"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {found.length ? (
          <ul className="dialog-found" aria-label="Matching phrases">
            {found.map((p) => (
              <li key={p.itemId}>
                <button
                  type="button"
                  className="kn-reset-btn dialog-found-btn"
                  onClick={() => addLine({ rw: p.rw, en: p.en, itemId: p.itemId })}
                >
                  <span lang={language.tag} className="body-bold">
                    {p.rw}
                  </span>{' '}
                  <span className="body-small">
                    {p.en}
                    {p.own ? ' · my word' : ''}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {query.trim() && !found.some((p) => p.rw.toLowerCase() === query.trim().toLowerCase()) ? (
          <>
            <input
              className="field-input body"
              aria-label="Its meaning in English"
              placeholder="Its meaning in English"
              value={en}
              onChange={(e) => setEn(e.target.value)}
            />
            <button type="submit" className="btn btn-missed btn-small">
              Add as a new phrase
            </button>
          </>
        ) : null}
        {problem ? (
          <p className="form-error" role="alert">
            {problem}
          </p>
        ) : null}
      </form>
      {suggested.length ? (
        <div className="dialog-suggest body-small">
          <p className="body-small-bold">
            {hasFeature('conversations')
              ? 'Answers from the conversations'
              : 'Answers from the ready-made dialogs'}
          </p>
          <div className="mywords-tags">
            {suggested.slice(0, 6).map((r) => (
              <button
                key={r.rw}
                type="button"
                className="mywords-tag"
                onClick={() => {
                  // Into the answer group below, or a new one.
                  const target = group.next
                    .map((n) => dialog.groups.find((g) => g.id === n))
                    .find((g) => g && !isTheirs(g.role));
                  const line = { id: newLineId(), rw: r.rw, en: r.en };
                  if (target) {
                    if (!target.lines.some((l) => l.rw === r.rw))
                      updateDialog(
                        withGroup(dialog, { ...target, lines: [...target.lines, line] }),
                      );
                  } else {
                    const d = addGroupBelow(dialog, group.id, 'iSay');
                    const g = d.groups[index + 1]!;
                    updateDialog(withGroup(d, { ...g, lines: [line] }));
                  }
                }}
              >
                + {r.rw}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <div className="dialog-arrows body-small">
        <p className="body-small-bold">Arrows to</p>
        {group.next.length ? (
          <ul className="mywords-tags" aria-label={`Arrows from group ${index + 1}`}>
            {group.next.map((n) => {
              const g = dialog.groups.find((x) => x.id === n);
              return g ? (
                <li key={n}>
                  <button
                    type="button"
                    className="mywords-tag mywords-tag-on"
                    aria-label={`Remove the arrow to ${groupLabel(dialog, g)}`}
                    onClick={() => updateDialog(toggleLink(dialog, group.id, n))}
                  >
                    → {groupLabel(dialog, g)} ×
                  </button>
                </li>
              ) : null;
            })}
          </ul>
        ) : (
          <p className="body-small">None: the dialog ends here.</p>
        )}
        {others.length ? (
          <select
            className="field-input body-small"
            aria-label={`Add an arrow from group ${index + 1}`}
            value=""
            onChange={(e) => {
              if (e.target.value) updateDialog(toggleLink(dialog, group.id, e.target.value));
            }}
          >
            <option value="">Add an arrow to…</option>
            {others
              .filter((g) => !group.next.includes(g.id))
              .map((g) => (
                <option key={g.id} value={g.id}>
                  {groupLabel(dialog, g)}
                </option>
              ))}
          </select>
        ) : null}
      </div>
      <div className="admin-actions">
        {NEXT_ROLES[group.role].map((role) => (
          <button
            key={role}
            type="button"
            className={cx('btn btn-small', role === nextRole ? 'btn-primary' : 'btn-missed')}
            onClick={() => updateDialog(addGroupBelow(dialog, group.id, role))}
          >
            + {ROLE_NAMES[role]} below
          </button>
        ))}
        {dialog.groups.length > 1 ? (
          <button
            type="button"
            className="btn btn-missed btn-small"
            onClick={() => updateDialog(removeGroup(dialog, group.id))}
          >
            Remove group
          </button>
        ) : null}
      </div>
    </li>
  );
}

/** One run through the dialog: their line, your answer, along the arrows. */
function Practice({
  dialog,
  audioOf,
  onClose,
}: {
  dialog: Dialog;
  audioOf: Map<string, string | null>;
  onClose: () => void;
}) {
  const rng = useMemo(() => createAppRng(), []);
  const [turn, setTurn] = useState<PracticeTurn | null>(() => firstTurn(dialog, rng));
  const [typed, setTyped] = useState('');
  const [misses, setMisses] = useState(0);
  const [said, setSaid] = useState<{ them: string | null; me: string }[]>([]);
  const [shown, setShown] = useState(false);
  const [rights, setRights] = useState(0);
  const [english, setEnglish] = useState(false);
  // Their lines in a row play one after another (decision 310); the learner's own aren't said.
  const audios = useMemo(
    () =>
      turn && !turn.mine
        ? [...turn.before, turn.line]
            .map((l) => (l.itemId ? (audioOf.get(l.itemId) ?? null) : null))
            .filter((a): a is string => !!a)
        : [],
    [turn, audioOf],
  );
  useEffect(() => {
    playAudioList(audios);
  }, [audios]);

  const answer = (text: string) => {
    if (!turn) return;
    const hit = matchAnswer(dialog, turn, text);
    if (!hit) {
      setMisses(misses + 1);
      return;
    }
    if (misses === 0 && !shown) setRights(rights + 1);
    const them = turn.mine ? null : [...turn.before, turn.line].map((l) => l.rw).join(' ');
    setSaid([...said, { them, me: hit.line.rw }]);
    setTyped('');
    setMisses(0);
    setShown(false);
    setEnglish(false);
    setTurn(nextTurn(dialog, hit.group, rng, hit.line));
  };
  /** On the learner's own turn: stop there, and let them talk. */
  const pass = () => {
    if (!turn) return;
    setTyped('');
    setMisses(0);
    setShown(false);
    setEnglish(false);
    setTurn(nextTurn(dialog, turn.group, rng));
  };

  const options = turn ? answersTo(dialog, turn.group) : [];
  return (
    <main className="screen screen-learn">
      <AppBar title={dialog.title} onBack={onClose} backLabel="Back to the dialog" />
      <div className="stack">
        {said.length ? (
          <ol className="dialog-said body-small" aria-label="Said so far">
            {said.map((s, i) => (
              <li key={i}>
                {s.them ? <span lang={language.tag}>{s.them}</span> : null} →{' '}
                <span lang={language.tag} className="body-bold">
                  {s.me}
                </span>
              </li>
            ))}
          </ol>
        ) : null}
        {turn?.mine ? (
          <section className="panel stack-tight" aria-label="Your turn">
            <p className="body-small">You said:</p>
            <p lang={language.tag} className="h3-bold">
              {turn.line.rw}
            </p>
            <p className="body-small">Go on: say more.</p>
          </section>
        ) : turn ? (
          <section className="panel stack-tight" aria-label="Their turn">
            <p className="body-small">{ROLE_NAMES[turn.group.role]}:</p>
            {turn.before.map((l) => (
              <p key={l.id} lang={language.tag} className="body-bold dialog-before">
                {l.rw}
              </p>
            ))}
            <p lang={language.tag} className="h3-bold">
              {turn.line.rw}
            </p>
            {english ? (
              <p className="body-small">{[...turn.before, turn.line].map((l) => l.en).join(' ')}</p>
            ) : null}
            <div className="admin-actions">
              {audios.length ? (
                <button
                  type="button"
                  className="btn btn-missed btn-small"
                  onClick={() => playAudioList(audios)}
                >
                  Play it again
                </button>
              ) : null}
              <button
                type="button"
                className="btn btn-missed btn-small"
                aria-pressed={english}
                onClick={() => setEnglish(!english)}
              >
                {english ? 'Hide English' : 'Show English'}
              </button>
            </div>
          </section>
        ) : null}
        {turn ? (
          <section className="panel stack-tight" aria-label="Answer">
            {options.length === 0 ? (
              <p className="body-small">
                This dialog has no answer here yet: add one with an arrow from this group.
              </p>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  answer(typed);
                }}
                className="stack-tight"
              >
                <label className="field">
                  <span className="body-small-bold">Your answer</span>
                  <input
                    className="field-input body"
                    lang={language.tag}
                    autoComplete="off"
                    autoCapitalize="off"
                    value={typed}
                    onChange={(e) => setTyped(e.target.value)}
                  />
                </label>
                {misses > 0 ? (
                  <p className="form-error" role="alert">
                    Not one of your answers here{misses >= 3 ? '' : ': try again'}.
                  </p>
                ) : null}
                <div className="admin-actions">
                  <button type="submit" className="btn btn-primary" disabled={!typed.trim()}>
                    Answer
                  </button>
                  {!shown ? (
                    <button type="button" className="btn btn-missed" onClick={() => setShown(true)}>
                      Show my answers
                    </button>
                  ) : null}
                  {turn.canPass ? (
                    <button type="button" className="btn btn-missed" onClick={pass}>
                      Let them talk
                    </button>
                  ) : null}
                </div>
              </form>
            )}
            {shown || misses >= 3 ? (
              <div className="mywords-tags" aria-label="Your answers">
                {options.map((o) => (
                  <button
                    key={o.line.id}
                    type="button"
                    className="mywords-tag"
                    onClick={() => {
                      setShown(true);
                      answer(o.line.rw);
                    }}
                  >
                    {o.line.rw}
                  </button>
                ))}
              </div>
            ) : null}
          </section>
        ) : (
          <section className="panel stack-tight" aria-label="Dialog done">
            <p className="h3-bold">Dialog done</p>
            <p className="body-small">
              {rights} of {said.length} answered at once, without help.
            </p>
            <div className="admin-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setSaid([]);
                  setRights(0);
                  setTurn(firstTurn(dialog, rng));
                }}
              >
                Again
              </button>
              <button type="button" className="btn btn-missed" onClick={onClose}>
                Back to the dialog
              </button>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
