// Walk through Nyamirambo (decisions 231 and 232; learner feedback of 1 December): a street-view
// walk round a square of twelve stops, on a clock from the time the learner goes out. People sit
// at the roadside, each with a name, a home, work, a family, a pace of speech, a patience and an
// openness to faith. Turn to them and talk: they reply by the learner's rules (a missing one
// stops the clock and asks), go on by themselves when the learner keeps quiet, and the finish
// screen counts what the walk came to.

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router';
import { AppBar } from '../components/AppBar';
import { addMyWord, InCourseError } from '../data/myWords';
import { onWalkRules, putWalkRule, walkRules, walkRulesVersion } from '../data/walkRules';
import {
  addMinutes,
  ahead,
  clockAt,
  clockText,
  DIR_NAMES,
  forward,
  greetingAt,
  atHome,
  HOME,
  WALK_MS,
  MINUTES_PER_STEP,
  parseClock,
  periodAt,
  runClock,
  sceneAt,
  sideOf,
  START,
  startClock,
  stopClock,
  turnAround,
  turnLeft,
  turnRight,
  type Checkpoint,
  type Place,
  type Scene,
  type WalkClock,
} from '../engine/walk';
import {
  answer,
  askedToRepeat,
  boughtList,
  FACTS,
  fillReply,
  nextQuestion,
  PARTING,
  PEOPLE,
  sayingTime,
  SPIRITUAL_QUESTIONS,
  type Fact,
  type Person,
} from '../engine/walkPeople';
import { ideasFor } from '../engine/walkHelp';
import { MiniMap, Photo, StreetSound } from './WalkParts';
import { RuleList } from './WalkRules';
import { isTyping } from './typing';

type Phase =
  | { type: 'start' }
  | { type: 'rules' }
  | { type: 'walk'; startAt: number }
  | { type: 'done'; summary: Summary };

/** What a walk came to, for its finish screen (decision 232). */
interface Summary {
  start: number;
  end: number;
  steps: number;
  talks: number;
  rulesAdded: number;
  /** Each conversation: who, lines said, lines they understood, ideas used (decision 239). */
  convos: Convo[];
  /** People whose name, home, work, marriage and children the learner heard. */
  known: number;
  prayed: number;
  witnessed: number;
  /** Times the gospel was shared or a tract given. */
  gospel: number;
  accepted: number;
  bible: number;
  bought: string[];
  notes: number;
}

const nowMinutes = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};

export function Walk() {
  const navigate = useNavigate();
  const [phase, setPhase] = useState<Phase>({ type: 'start' });
  const [time, setTime] = useState(() => clockText(nowMinutes()));
  useSyncExternalStore(onWalkRules, walkRulesVersion);
  const startAt = parseClock(time);

  return (
    <main className="screen screen-learn screen-drill">
      <AppBar title="Nyamirambo Walk" onBack={() => navigate('/')} backLabel="Back to Home" />
      {phase.type === 'start' ? (
        <section className="learn-done walk-start">
          <h2 className="h2-bold">A walk through Nyamirambo</h2>
          <p className="body">
            Walk round a square of four streets, twelve stops in all, three minutes apart. People
            sit by the road and greet you: turn to them and talk, as you would aloud, so without
            going back over what you typed. They reply by your rules; when none fits, the clock
            stops and you write their reply. Keep quiet too long and they go on talking.
          </p>
          <label className="field body" htmlFor="walk-time">
            When do you go out today?
            <input
              id="walk-time"
              className="field-input body"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="btn btn-primary"
            disabled={startAt === null}
            onClick={() => startAt !== null && setPhase({ type: 'walk', startAt })}
          >
            Go out
          </button>
          <button
            type="button"
            className="btn btn-missed"
            onClick={() => setPhase({ type: 'rules' })}
          >
            Your rules ({walkRules().length})
          </button>
        </section>
      ) : phase.type === 'rules' ? (
        <RuleList onBack={() => setPhase({ type: 'start' })} />
      ) : phase.type === 'walk' ? (
        <WalkView
          startAt={phase.startAt}
          onEnd={(summary) => setPhase({ type: 'done', summary })}
        />
      ) : (
        <Finish
          s={phase.summary}
          onAgain={() => setPhase({ type: 'start' })}
          onRules={() => setPhase({ type: 'rules' })}
          onHome={() => navigate('/')}
        />
      )}
    </main>
  );
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Finish({
  s,
  onAgain,
  onRules,
  onHome,
}: {
  s: Summary;
  onAgain: () => void;
  onRules: () => void;
  onHome: () => void;
}) {
  const community = Math.max(0, Math.round(s.end - s.start));
  const walking = s.steps * MINUTES_PER_STEP;
  const rows: [string, string][] = [
    ['Back home at', clockText(s.end)],
    ['Out in the community', plural(community, 'minute', 'minutes')],
    ['Practising Kinyarwanda', plural(Math.max(0, community - walking), 'minute', 'minutes')],
    ['Stops walked', String(s.steps)],
    ['Conversations', String(s.talks)],
    ['Locals you got to know', String(s.known)],
    ['Locals you prayed for', String(s.prayed)],
    ['Locals you witnessed Christ to', String(s.witnessed)],
    ['Gospel shared or tract given', plural(s.gospel, 'time', 'times')],
    ['Accepted the gospel', String(s.accepted)],
    ['Read the Bible with', plural(s.bible, 'person', 'people')],
    ['Bought', boughtList(s.bought).join(', ') || 'nothing'],
    ['Words and phrases noted', String(s.notes)],
    ['New rules', String(s.rulesAdded)],
  ];
  return (
    <section className="learn-done drill-results" role="status">
      <h2 className="h2-bold">Back home</h2>
      <dl className="walk-summary body">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd className="body-bold">{v}</dd>
          </div>
        ))}
      </dl>
      {s.convos.length > 0 ? (
        <>
          <h3 className="h3-bold">Conversations</h3>
          <ul className="walk-convos body-small">
            {s.convos.map((c) => (
              <li key={c.name}>
                <span className="body-small-bold">{c.name}</span>: {plural(c.said, 'line', 'lines')}{' '}
                said, {c.understood} understood
                {c.helps > 0 ? `, ${c.helps} with an idea` : ''}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <button type="button" className="btn btn-primary" onClick={onAgain}>
        Walk again
      </button>
      <button type="button" className="btn btn-missed" onClick={onRules}>
        Your rules
      </button>
      <button type="button" className="btn btn-missed" onClick={onHome}>
        Done for now
      </button>
    </section>
  );
}

interface Line {
  who: 'you' | 'them';
  text: string;
  /** For their lines: milliseconds a word, to show it word by word as if spoken. */
  msPerWord?: number;
}

interface Talk {
  at: Checkpoint;
  scene: Scene;
  person: Person;
  lines: Line[];
  /** Their questions asked so far, so the next comes in the usual order. */
  asked: string[];
  /** 2 once asked to speak slower. */
  slower: number;
  /** They said goodbye: no more going on by themselves. */
  over: boolean;
  /** Francs spent with a seller in this conversation (decision 238). */
  spent: number;
}

/** What the people did and heard over the walk, by stop. */
interface Convo {
  name: string;
  said: number;
  understood: number;
  helps: number;
}

interface Tally {
  convos: Partial<Record<Checkpoint, Convo>>;
  steps: number;
  talks: Checkpoint[];
  rulesAdded: number;
  facts: Partial<Record<Checkpoint, Fact[]>>;
  prayed: Checkpoint[];
  witnessed: Checkpoint[];
  gospel: number;
  accepted: Checkpoint[];
  bible: Checkpoint[];
  bought: string[];
  notes: number;
}

const EMPTY: Tally = {
  steps: 0,
  talks: [],
  rulesAdded: 0,
  facts: {},
  prayed: [],
  witnessed: [],
  gospel: 0,
  accepted: [],
  bible: [],
  bought: [],
  notes: 0,
  convos: {},
};

const add = <T,>(list: T[], x: T) => (list.includes(x) ? list : [...list, x]);

const peopleText = (s: Scene, place: Place) => {
  if (s.seller) {
    const where = sideOf(place, s);
    return where === 'ahead'
      ? 'A woman sells fruit and vegetables in front of you.'
      : where === 'behind'
        ? 'A woman sells fruit and vegetables behind you.'
        : `A woman sells fruit and vegetables on your ${where}.`;
  }
  const who = s.people === 1 ? 'A man sits' : 'Two men sit';
  const where = sideOf(place, s);
  return where === 'ahead'
    ? `${who} in front of you.`
    : where === 'behind'
      ? `${who} behind you.`
      : `${who} on your ${where}.`;
};

const msPerWordOf = (x: Person, slower: number) => Math.round((60_000 * slower) / x.wordsPerMinute);

const newTalk = (at: Checkpoint, scene: Scene, person: Person): Talk => ({
  at,
  scene,
  person,
  lines: [],
  asked: [],
  slower: 1,
  over: false,
  spent: 0,
});

type Panel = 'note' | 'bible' | null;

function WalkView({ startAt, onEnd }: { startAt: number; onEnd: (s: Summary) => void }) {
  const [place, setPlace] = useState<Place>(START);
  const [clock, setClock] = useState<WalkClock>(() => startClock(startAt, Date.now()));
  const [now, setNow] = useState(() => Date.now());
  // The seller across from the house greets as the learner steps out (decision 238).
  const [talk, setTalk] = useState<Talk | null>(() => {
    const s = sceneAt(START.at);
    const person = PEOPLE[START.at];
    return s && person
      ? {
          ...newTalk(START.at, s, person),
          lines: [{ who: 'them', text: greetingAt(startAt), msPerWord: msPerWordOf(person, 1) }],
        }
      : null;
  });
  const [said, setSaid] = useState('');
  const [asking, setAsking] = useState<{ said: string; reply: string; spiritual: boolean } | null>(
    null,
  );
  const [panel, setPanel] = useState<Panel>(null);
  /** The 💡 ideas are open (decision 239). */
  const [ideas, setIdeas] = useState(false);
  const [tally, setTally] = useState<Tally>(EMPTY);
  /** When their patience runs out and they go on, epoch ms; null while not waiting. */
  const [waitUntil, setWaitUntil] = useState<number | null>(null);
  /** On the way to the next stop: where to, and since when, epoch ms. */
  const [transit, setTransit] = useState<{ to: Place; since: number } | null>(null);

  // The walk's clock runs in real time.
  useEffect(() => {
    // Faster while walking, so the clock is seen running on (decision 236).
    const t = setInterval(() => setNow(Date.now()), transit ? 100 : 1000);
    return () => clearInterval(t);
  }, [transit]);
  // The tick can be up to a second older than the clock's last start; never read before it.
  const real = Math.max(now, clock.since ?? 0);
  // On the way, the clock runs the stretch's 3 minutes in WALK_MS.
  const minutes =
    clockAt(clock, real) +
    (transit ? MINUTES_PER_STEP * Math.min(1, (real - transit.since) / WALK_MS) : 0);
  const period = periodAt(minutes);
  const scene = sceneAt(place.at);
  const facingThem = talk !== null && scene !== null && sideOf(place, scene) === 'ahead';
  const next = ahead(place);
  const busy = asking !== null || transit !== null;

  /** They say a line, word by word at their pace; their patience counts from its end. */
  const themSay = (t: Talk, text: string): Talk => {
    const msPerWord = msPerWordOf(t.person, t.slower);
    setWaitUntil(Date.now() + sayingTime(text, t.person, t.slower) + t.person.patience * 1000);
    return { ...t, lines: [...t.lines, { who: 'them', text, msPerWord }] };
  };
  const youSay = (t: Talk, text: string): Talk => ({
    ...t,
    lines: [...t.lines, { who: 'you', text }],
  });
  const talked = (at: Checkpoint) => setTally((x) => ({ ...x, talks: add(x.talks, at) }));

  /** Walking on takes WALK_MS (decision 236); the stop is reached at its end. */
  const walkOn = () => {
    const to = forward(place);
    if (!to || busy) return;
    setSaid('');
    setPanel(null);
    setWaitUntil(null);
    setTalk(null);
    setTransit({ to, since: Date.now() });
  };
  useEffect(() => {
    if (!transit) return;
    const t = setTimeout(
      () => arrive(transit.to),
      Math.max(0, transit.since + WALK_MS - Date.now()),
    );
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transit]);

  const arrive = (to: Place) => {
    setTransit(null);
    setPlace(to);
    const at = addMinutes(clock, MINUTES_PER_STEP);
    setClock(at);
    // Leaving ends a conversation; whoever sits at the next stop greets.
    const s = sceneAt(to.at);
    const person = PEOPLE[to.at];
    if (s && person) {
      const t = newTalk(to.at, s, person);
      setTalk(themSay(t, greetingAt(clockAt(at, Date.now()))));
    } else setTalk(null);
    setTally((x) => ({ ...x, steps: x.steps + 1 }));
  };
  const turn = (f: (p: Place) => Place) => !busy && setPlace(f(place));

  /** Their reply to a rule: the person's facts filled in, and what it counts for. */
  const byRule = (talkNow: Talk, rule: ReturnType<typeof walkRules>[number]): Talk => {
    const spent = talkNow.spent + (rule.price ?? 0);
    const { text, told } = fillReply(rule.reply, talkNow.person, { spent });
    const t = { ...talkNow, spent };
    const at = t.at;
    setTally((x) => ({
      ...x,
      facts: { ...x.facts, [at]: [...new Set([...(x.facts[at] ?? []), ...told])] },
      prayed: rule.records === 'prayed' ? add(x.prayed, at) : x.prayed,
      witnessed: rule.records === 'witnessed' ? add(x.witnessed, at) : x.witnessed,
      gospel: rule.records === 'gospel' ? x.gospel + 1 : x.gospel,
      accepted: rule.records === 'accepted' ? add(x.accepted, at) : x.accepted,
      bought: rule.bought ? [...x.bought, rule.bought] : x.bought,
    }));
    return themSay(t, text);
  };

  /** Adds to a conversation's score (decision 239). */
  const count = (t: Talk, add: Partial<Omit<Convo, 'name'>>) =>
    setTally((x) => {
      const c = x.convos[t.at] ?? { name: t.person.name, said: 0, understood: 0, helps: 0 };
      return {
        ...x,
        convos: {
          ...x.convos,
          [t.at]: {
            ...c,
            said: c.said + (add.said ?? 0),
            understood: c.understood + (add.understood ?? 0),
            helps: c.helps + (add.helps ?? 0),
          },
        },
      };
    });

  const speak = () => {
    const text = said.trim();
    if (!text || !talk || !facingThem) return;
    talked(talk.at);
    setSaid('');
    let t = youSay(talk, text);
    const again = askedToRepeat(text);
    const last = [...talk.lines].reverse().find((l) => l.who === 'them')?.text;
    if (again && last) {
      count(talk, { said: 1, understood: 1 });
      if (again === 'slower') t = { ...t, slower: 2 };
      setTalk(themSay(t, last));
      return;
    }
    const a = answer(walkRules(), text, period, t.person, Math.random(), t.asked);
    count(talk, { said: 1, understood: a.kind === 'none' ? 0 : 1 });
    if (a.kind === 'rule') setTalk(byRule(t, a.rule));
    else if (a.kind === 'question') setTalk(themSay({ ...t, asked: [...t.asked, a.text] }, a.text));
    else {
      // No rule yet: the clock stops while the learner writes the reply.
      setTalk(t);
      setWaitUntil(null);
      setClock(stopClock(clock, Date.now()));
      setAsking({ said: text, reply: '', spiritual: false });
    }
  };

  const answerAsked = (reply: string | null) => {
    if (!asking || !talk) return;
    if (reply) {
      const rule = putWalkRule({ when: asking.said, reply, whenSpiritual: asking.spiritual });
      setTalk(byRule(talk, rule));
      setTally((x) => ({ ...x, rulesAdded: x.rulesAdded + 1 }));
    }
    setAsking(null);
    setClock(runClock(clock, Date.now()));
  };

  /** Something spiritual done, not said: taken up by the open, passed over by the rest. */
  const spiritualAct = (t: Talk, open: string) => {
    if (Math.random() < t.person.openness) setTalk(themSay(t, open));
    else {
      const q = nextQuestion(t.asked, t.person);
      setTalk(themSay(q ? { ...t, asked: [...t.asked, q] } : t, q ?? 'Yego.'));
    }
  };

  const giveTract = () => {
    if (!talk || !facingThem || busy) return;
    talked(talk.at);
    setTally((x) => ({ ...x, gospel: x.gospel + 1 }));
    spiritualAct(youSay(talk, '📄 (You give a tract.)'), 'Murakoze! Nzarisoma.');
  };

  const readBible = (ref: string, verse: string) => {
    if (!talk) return;
    talked(talk.at);
    const at = talk.at;
    setTally((x) => ({ ...x, bible: add(x.bible, at) }));
    setPanel(null);
    const asked = talk.asked;
    const q = SPIRITUAL_QUESTIONS.find((x) => !asked.includes(x));
    const t = youSay(talk, `📖 ${ref}: ${verse}`);
    spiritualAct(q ? { ...t, asked: [...asked, q] } : t, q ?? 'Amina. Ni ijambo ryiza.');
  };

  // Their patience: when the learner keeps quiet, they go on with the next question of the
  // usual talk, and part when there is none. Only while turned to them, and not while the
  // learner writes a reply, a note or a verse.
  useEffect(() => {
    if (waitUntil === null || !talk || talk.over || !facingThem || busy || panel) return;
    const t = setTimeout(
      () => {
        setTalk((cur) => {
          if (!cur || cur.over) return cur;
          const q = nextQuestion(cur.asked, cur.person);
          if (!q) {
            setWaitUntil(null);
            return { ...themSay(cur, PARTING), over: true };
          }
          return themSay({ ...cur, asked: [...cur.asked, q] }, q);
        });
      },
      Math.max(0, waitUntil - Date.now()),
    );
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waitUntil, talk?.over, facingThem, busy, panel]);
  // Turning to them starts their patience afresh.
  useEffect(() => {
    if (facingThem && talk && !talk.over)
      setWaitUntil((w) => Math.max(w ?? 0, Date.now() + talk.person.patience * 1000));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facingThem]);

  // Arrows walk and turn, unless the learner is typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e)) return;
      if (e.key === 'ArrowUp') walkOn();
      else if (e.key === 'ArrowLeft') turn(turnLeft);
      else if (e.key === 'ArrowRight') turn(turnRight);
      else if (e.key === 'ArrowDown') turn(turnAround);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const end = () => {
    const known = Object.values(tally.facts).filter((f) =>
      FACTS.every((x) => f?.includes(x)),
    ).length;
    onEnd({
      start: startAt,
      end: minutes,
      steps: tally.steps,
      talks: tally.talks.length,
      rulesAdded: tally.rulesAdded,
      known,
      prayed: tally.prayed.length,
      witnessed: tally.witnessed.length,
      gospel: tally.gospel,
      accepted: tally.accepted.length,
      bible: tally.bible.length,
      bought: tally.bought,
      notes: tally.notes,
      convos: Object.values(tally.convos).filter((c): c is Convo => !!c),
    });
  };

  return (
    <>
      <div className="walk-status">
        <span className="h3-bold" aria-label={`Walk time ${clockText(minutes)}`}>
          🕐 {clockText(minutes)}
        </span>
        <span className="body-small">
          {transit
            ? `On the way to ${transit.to.at}…`
            : `${place.at}, facing ${DIR_NAMES[place.facing]}`}
          {clock.since === null ? ' · clock stopped' : ''}
        </span>
      </div>
      <Photo place={place} scene={scene && sideOf(place, scene) === 'ahead' ? scene : null} />
      <StreetSound at={transit ? transit.to.at : place.at} />
      <div className="walk-controls" role="group" aria-label="Walk">
        <button
          type="button"
          className="walk-btn"
          aria-label="Turn left"
          disabled={busy}
          onClick={() => turn(turnLeft)}
        >
          ↩️
        </button>
        <button
          type="button"
          className="walk-btn"
          aria-label={next ? `Walk on to ${next}` : 'No road ahead'}
          disabled={!next || busy}
          onClick={walkOn}
        >
          ⬆️
        </button>
        <button
          type="button"
          className="walk-btn"
          aria-label="Turn right"
          disabled={busy}
          onClick={() => turn(turnRight)}
        >
          ↪️
        </button>
        <button
          type="button"
          className="walk-btn"
          aria-label="Turn around"
          disabled={busy}
          onClick={() => turn(turnAround)}
        >
          🔄
        </button>
      </div>
      <div className="walk-controls" role="group" aria-label="Things to do">
        <button
          type="button"
          className="walk-btn"
          aria-label="Take a note"
          aria-pressed={panel === 'note'}
          disabled={busy}
          onClick={() => setPanel(panel === 'note' ? null : 'note')}
        >
          📓
        </button>
        <button
          type="button"
          className="walk-btn"
          aria-label="Open the Bible with them"
          aria-pressed={panel === 'bible'}
          disabled={!facingThem || busy}
          onClick={() => setPanel(panel === 'bible' ? null : 'bible')}
        >
          📖
        </button>
        <button
          type="button"
          className="walk-btn"
          aria-label="Give a tract"
          disabled={!facingThem || busy}
          onClick={giveTract}
        >
          📄
        </button>
      </div>
      {panel === 'note' ? (
        <NotePanel
          onSaved={() => setTally((x) => ({ ...x, notes: x.notes + 1 }))}
          onClose={() => setPanel(null)}
        />
      ) : panel === 'bible' ? (
        <BiblePanel onRead={readBible} onClose={() => setPanel(null)} />
      ) : null}
      <MiniMap place={place} />
      {scene ? <p className="body-small walk-where">{peopleText(scene, place)}</p> : null}
      {talk ? (
        <section className="panel walk-talk" aria-label="Conversation">
          <ul className="walk-lines" aria-live="polite">
            {talk.lines.map((l, i) => (
              <li key={i} className={`walk-line walk-line-${l.who}`}>
                <span aria-hidden="true">
                  {l.who === 'you' ? '🙂' : talk.scene.seller ? '👩🏾' : '🧔🏾'}
                </span>{' '}
                <span lang="rw">
                  {l.msPerWord ? <Spoken text={l.text} msPerWord={l.msPerWord} /> : l.text}
                </span>
              </li>
            ))}
          </ul>
          {asking ? (
            <form
              className="walk-ask"
              onSubmit={(e) => {
                e.preventDefault();
                answerAsked(asking.reply.trim() || null);
              }}
            >
              <label className="body-small-bold" htmlFor="walk-reply">
                No rule yet for “{asking.said}”. What does {talk.person.name} answer?
              </label>
              <input
                id="walk-reply"
                className="field-input body"
                lang="rw"
                autoFocus
                value={asking.reply}
                onChange={(e) => setAsking({ ...asking, reply: e.target.value })}
              />
              <label className="body-small">
                <input
                  type="checkbox"
                  checked={asking.spiritual}
                  onChange={(e) => setAsking({ ...asking, spiritual: e.target.checked })}
                />{' '}
                What I said was spiritual
              </label>
              <div className="admin-actions">
                <button type="submit" className="btn btn-primary" disabled={!asking.reply.trim()}>
                  Save the reply
                </button>
                <button type="button" className="btn btn-missed" onClick={() => answerAsked(null)}>
                  No answer
                </button>
              </div>
            </form>
          ) : facingThem ? (
            <>
              {ideas ? (
                <div className="walk-ideas" role="group" aria-label="Ideas">
                  {ideasFor(
                    [...talk.lines].reverse().find((l) => l.who === 'them')?.text ?? '',
                  ).map((idea) => (
                    <button
                      key={idea}
                      type="button"
                      className="mywords-tag"
                      onClick={() => {
                        // Put into what is being said, as if said: added, not replacing.
                        const words = idea.replace(/\s*…$/, ' ');
                        setSaid((cur) => (cur.trim() ? `${cur.trimEnd()} ${words}` : words));
                        setIdeas(false);
                        count(talk, { helps: 1 });
                      }}
                    >
                      {idea}
                    </button>
                  ))}
                </div>
              ) : null}
              <form
                className="walk-say"
                onSubmit={(e) => {
                  e.preventDefault();
                  speak();
                }}
              >
                <button
                  type="button"
                  className="walk-btn"
                  aria-label="Ideas for what to say"
                  aria-expanded={ideas}
                  onClick={() => setIdeas(!ideas)}
                >
                  💡
                </button>
                <SpeakInput
                  value={said}
                  onChange={(v) => {
                    setSaid(v);
                    // Typing shows they are being answered: their patience starts again.
                    if (talk && !talk.over) setWaitUntil(Date.now() + talk.person.patience * 1000);
                  }}
                />
                <button
                  type="submit"
                  className="walk-btn"
                  aria-label="Say it"
                  disabled={!said.trim()}
                >
                  💬
                </button>
              </form>
            </>
          ) : (
            <p className="body-small">Turn to them to answer.</p>
          )}
        </section>
      ) : null}
      {atHome(place) ? (
        <button type="button" className="btn btn-primary" onClick={end}>
          🏠 Go into the house
        </button>
      ) : (
        <p className="body-small walk-where">
          {place.at === HOME.at
            ? 'Your house is here, on the north side: face north to go in.'
            : 'Your house is at S1, on the north side.'}
        </p>
      )}
    </>
  );
}

/** A line shown word by word, at the speaker's pace (no voice yet: decision 232). */
function Spoken({ text, msPerWord }: { text: string; msPerWord: number }) {
  const words = text.split(/\s+/).filter(Boolean);
  const [shown, setShown] = useState(1);
  useEffect(() => {
    if (shown >= words.length) return;
    const t = setTimeout(() => setShown((n) => n + 1), msPerWord);
    return () => clearTimeout(t);
  }, [shown, words.length, msPerWord]);
  return <>{words.slice(0, shown).join(' ')}</>;
}

/**
 * What the learner says, typed as if spoken: no going back over it (decision 232), so
 * Backspace, Delete and cutting do nothing.
 */
function SpeakInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const block = (e: InputEvent) => {
      if (e.inputType.startsWith('delete')) e.preventDefault();
    };
    el.addEventListener('beforeinput', block);
    return () => el.removeEventListener('beforeinput', block);
  }, []);
  return (
    <input
      ref={ref}
      className="field-input body"
      lang="rw"
      aria-label="What you say"
      placeholder="Say something"
      autoComplete="off"
      value={value}
      onKeyDown={(e) => {
        if (e.key === 'Backspace' || e.key === 'Delete') e.preventDefault();
      }}
      onCut={(e) => e.preventDefault()}
      // A change that takes letters away (autocorrect included) is not taken.
      onChange={(e) => {
        if (e.target.value.length >= value.length) onChange(e.target.value);
      }}
    />
  );
}

/** The notebook: a word or phrase heard, noted to learn later in My words. */
function NotePanel({ onSaved, onClose }: { onSaved: () => void; onClose: () => void }) {
  const [rw, setRw] = useState('');
  const [en, setEn] = useState('');
  const [note, setNote] = useState('');
  return (
    <form
      className="panel walk-ask"
      aria-label="Notebook"
      onSubmit={(e) => {
        e.preventDefault();
        void addMyWord({ rw, en, tags: ['nyamirambo'] })
          .then(() => setNote(`Noted ${rw.trim()}: it’s in My words, to learn.`))
          .catch((err: unknown) =>
            setNote(
              err instanceof InCourseError
                ? `Noted ${rw.trim()}: it’s in the course already.`
                : err instanceof Error
                  ? err.message
                  : String(err),
            ),
          )
          .finally(() => {
            onSaved();
            setRw('');
            setEn('');
          });
      }}
    >
      <label className="field body-small" htmlFor="note-rw">
        Word or phrase
        <input
          id="note-rw"
          className="field-input body"
          lang="rw"
          value={rw}
          onChange={(e) => setRw(e.target.value)}
        />
      </label>
      <label className="field body-small" htmlFor="note-en">
        Meaning
        <input
          id="note-en"
          className="field-input body"
          value={en}
          onChange={(e) => setEn(e.target.value)}
        />
      </label>
      <div className="admin-actions">
        <button type="submit" className="btn btn-primary" disabled={!rw.trim() || !en.trim()}>
          Note it
        </button>
        <button type="button" className="btn btn-missed" onClick={onClose}>
          Close
        </button>
      </div>
      {note ? (
        <p className="body-small" role="status">
          {note}
        </p>
      ) : null}
    </form>
  );
}

/**
 * Reading the Bible with them: no Kinyarwanda Bible is free to put in the app (decision 232),
 * so the learner opens their own and types the verse.
 */
function BiblePanel({
  onRead,
  onClose,
}: {
  onRead: (ref: string, verse: string) => void;
  onClose: () => void;
}) {
  const [ref, setRef] = useState('');
  const [verse, setVerse] = useState('');
  return (
    <form
      className="panel walk-ask"
      aria-label="Bible"
      onSubmit={(e) => {
        e.preventDefault();
        onRead(ref.trim(), verse.trim());
      }}
    >
      <p className="body-small">
        Open your own Bible now, Bibiliya Ijambo ry’Imana, at the verse to read with them, and type
        it here.
      </p>
      <label className="field body-small" htmlFor="bible-ref">
        Verse (such as Yohana 3:16)
        <input
          id="bible-ref"
          className="field-input body"
          lang="rw"
          value={ref}
          onChange={(e) => setRef(e.target.value)}
        />
      </label>
      <label className="field body-small" htmlFor="bible-verse">
        What it says
        <textarea
          id="bible-verse"
          className="field-input body"
          lang="rw"
          rows={3}
          value={verse}
          onChange={(e) => setVerse(e.target.value)}
        />
      </label>
      <div className="admin-actions">
        <button type="submit" className="btn btn-primary" disabled={!ref.trim() || !verse.trim()}>
          Read it with them
        </button>
        <button type="button" className="btn btn-missed" onClick={onClose}>
          Close
        </button>
      </div>
    </form>
  );
}
