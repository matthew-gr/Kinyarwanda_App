import { useEffect, useRef, useState, type FormEvent } from 'react';
import { INVITES_PER_MEMBER } from '../../supabase/functions/_shared/invite';
import { Link } from 'react-router';
import { AchievementCard } from '../components/AchievementCard';
import { Avatar } from '../components/Avatar';
import { SectionHeader } from '../components/SectionHeader';
import { StatRow } from '../components/StatRow';
import { loadProgressStats, type ProgressStats } from '../data/progressStats';
import { avatarFromFile, NAME_MAX } from '../data/avatar';
import { getProfile, setDailyGoal, setIdentity } from '../data/repo';
import { progressChanged } from '../data/signals';
import {
  getSyncStatus,
  onSyncStatus,
  signOut,
  requestSync,
  syncNow,
  type SyncStatus,
} from '../data/sync';
import { createInvite, listInvites, type InviteRow, type NewInvite } from '../data/invites';
import { useAdmin } from './admin/useAdmin';
import { EmailSignIn } from './EmailSignIn';
import { FeedbackPanel } from './FeedbackPanel';
import { APP_VERSION } from '../data/feedback';
import { PhonePanel } from './PhonePanel';
import { HintLanguageChecks, SchedulerSelect, SpeedSelect, ThemeSelect } from './SpeedButton';
import { DebugSwitch } from './DebugMode';
import { TypeExampleSwitch } from './TypeExample';
import { TypeHeardSwitch } from './HeardTyping';
import { downloadProgress, readProgressFile, restoreProgress } from '../data/backup';
import { waitInWords } from './cardText';
import { lastPlacement } from '../data/placement';
import { useProgressVersion } from './useProgressVersion';
import {
  DRAFT_LANGUAGES,
  hasFeature,
  language,
  languageName,
  otherLanguages,
  setCourseLanguage,
} from '../data/language';
import {
  LEARN_FROM_NAMES,
  learnFrom,
  learnFromChoices,
  setLearnFrom,
  type LearnFrom,
} from '../data/learnFrom';
import { meaningTable } from '../data/meanings';

/** The daily goal's range, in new items a day. */
const MIN_GOAL = 1;
const MAX_GOAL = 200;

/** The daily goal as a number; saved once it is a whole number in range and the field is left. */
function GoalInput({ goal, onChange }: { goal: number; onChange: (g: number) => void }) {
  const [text, setText] = useState(String(goal));
  const n = Number(text);
  const ok = Number.isInteger(n) && n >= MIN_GOAL && n <= MAX_GOAL;
  const save = () => {
    if (ok && n !== goal) onChange(n);
    else if (!ok) setText(String(goal));
  };
  return (
    <input
      className="field-input body"
      type="number"
      inputMode="numeric"
      min={MIN_GOAL}
      max={MAX_GOAL}
      step={1}
      value={text}
      aria-invalid={!ok || undefined}
      onChange={(e) => setText(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => {
        if (e.key === 'Enter') save();
      }}
    />
  );
}
const TONES = ['orange', 'green', 'blue'] as const;
const EARNED = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const days = (n: number) => `${n} day${n === 1 ? '' : 's'}`;

function Progress() {
  const [stats, setStats] = useState<ProgressStats | null>(null);
  const [reload, setReload] = useState(0);
  const version = useProgressVersion();

  useEffect(() => {
    let alive = true;
    void loadProgressStats(Date.now()).then((s) => {
      if (alive) setStats(s);
    });
    return () => {
      alive = false;
    };
  }, [version, reload]);

  if (!stats) return null;

  const changeGoal = async (goal: number) => {
    await setDailyGoal(goal);
    requestSync();
    setReload((r) => r + 1);
  };

  return (
    <>
      <StatRow
        label="Day streak"
        value={
          stats.streak.practicedToday || stats.streak.current === 0
            ? days(stats.streak.current)
            : `${days(stats.streak.current)}, practise today to keep it`
        }
        icon="fire"
        strong
      />
      <StatRow label="Streak freezes" value={stats.streak.freezes} strong />
      <p className="body-small profile-freeze-note">
        A day without practice uses one. You get one free each week when you have none, and one for
        perfect rounds of 20 in a row: {stats.streak.nextFreezeAfter} in a row for the next (you
        have {stats.streak.perfectInARow}).
      </p>
      <StatRow label="Words learned" value={stats.wordsLearned} strong />
      <StatRow label="Phrases learned" value={stats.phrasesLearned} strong />
      <StatRow label="Best streak" value={days(stats.streak.best)} strong />
      <StatRow label="Level" value={`Verb level ${stats.verbLevel}`} badge />

      <section className="badge-row" aria-label="Badges">
        <SectionHeader title="Badges" subtitle="For words learned" />
        <div className="kn-carousel" role="list">
          {stats.badges.map((b, i) => (
            <div key={b.words} role="listitem">
              <AchievementCard
                value={b.words.toLocaleString()}
                title={`${b.words.toLocaleString()} words`}
                lines={
                  b.earnedAt === null
                    ? [`${(b.words - stats.wordsLearned).toLocaleString()} to go`, 'Not earned yet']
                    : ['Earned', EARNED.format(new Date(b.earnedAt))]
                }
                icon={b.earnedAt === null ? undefined : 'confetti'}
                tone={TONES[i % TONES.length]}
                muted={b.earnedAt === null}
              />
            </div>
          ))}
        </div>
      </section>

      <section className="panel" aria-labelledby="settings-title">
        <h2 id="settings-title" className="h2-bold">
          Settings
        </h2>
        <label className="field">
          <span className="body-bold">Daily goal: new items to learn each day</span>
          {/* Any number, typed (learner feedback of 1 December, decision 241). */}
          <GoalInput key={stats.dailyGoal} goal={stats.dailyGoal} onChange={changeGoal} />
        </label>
        <p className="body-small">
          The goal is shown on Home. It never stops you learning more or reviewing.
        </p>
        <label className="field" htmlFor="scheduler">
          <span className="body-bold">Review timing</span>
          <SchedulerSelect className="field-input field-select body" />
        </label>
        <p className="body-small">
          FSRS, the scheduler Anki uses, fits each card’s wait to how well you know it, and a late
          right answer counts for the time you remembered it. Switching reschedules every card from
          your answers so far, and you can switch back. Kept on this device.
        </p>
        <label className="field" htmlFor="theme">
          <span className="body-bold">Appearance</span>
          <ThemeSelect className="field-input field-select body" />
        </label>
        <label className="field" htmlFor="audio-speed">
          <span className="body-bold">Audio speed</span>
          <SpeedSelect className="field-input field-select body" />
        </label>
        <p className="body-small">
          Slows down every word, phrase and story you hear, without changing the voice. Stories also
          have a Speed button. Kept on this device.
        </p>
        <HintLanguageChecks />
        <TypeExampleSwitch />
        <TypeHeardSwitch />
        <BackupButton />
        <DebugSwitch />
      </section>
    </>
  );
}

function useSyncStatus(): SyncStatus {
  const [status, setStatus] = useState(getSyncStatus);
  useEffect(() => onSyncStatus(setStatus), []);
  return status;
}

const answers = (n: number) => `${n} answer${n === 1 ? '' : 's'}`;

function statusLine(s: SyncStatus): string {
  switch (s.state) {
    case 'syncing':
      return 'Syncing…';
    case 'offline':
      return s.pending > 0
        ? `Offline. ${answers(s.pending)} saved on this device will upload when you are back online.`
        : 'Offline. Your answers save on this device and upload when you are back online.';
    case 'error':
      return `Could not sync: ${s.error ?? 'unknown error'}. It will try again.`;
    default:
      if (s.pending > 0) return `${answers(s.pending)} waiting to upload.`;
      if (s.lastSyncedAt) {
        const ago = Date.now() - Date.parse(s.lastSyncedAt);
        return ago < 60_000
          ? 'All progress saved. Synced just now.'
          : `All progress saved. Synced ${waitInWords(ago)} ago.`;
      }
      return 'All progress saved.';
  }
}

export function Profile() {
  const status = useSyncStatus();

  return (
    <div className="stack">
      <SectionHeader as="h1" size="large" title="Profile" subtitle="Your progress and account" />
      <LanguagePanel />
      <Identity />
      <Progress />
      {hasFeature('placement') ? <PlacementPanel /> : null}
      <PhonePanel signedIn={!!status.email} />
      {status.state === 'unavailable' ? (
        <section className="panel">
          <p className="body">
            Accounts are not set up in this build. Progress stays on this device.
          </p>
        </section>
      ) : status.email ? (
        <SignedIn status={status} />
      ) : (
        <EmailSignIn
          title="Save your progress"
          intro={`Sign in to keep your words and reviews safe and use them on your other devices.${
            status.pending > 0
              ? ` The ${answers(status.pending)} on this device come with you.`
              : ''
          }`}
        />
      )}
      {status.email ? <Invites email={status.email} /> : null}
      {status.state === 'unavailable' ? null : <FeedbackPanel signedIn={!!status.email} />}
      <AdminLink email={status.email} />
      <p className="body-small profile-version">
        Version {APP_VERSION} · <Link to="/changelog">What’s new</Link>
      </p>
    </div>
  );
}

/** The learner's name and picture, shown on Home (decision 179). */
function Identity() {
  const [loaded, setLoaded] = useState(false);
  const [name, setName] = useState('');
  const [saved, setSaved] = useState('');
  const [avatar, setAvatar] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void getProfile().then((p) => {
      if (!alive) return;
      setName(p.display_name ?? '');
      setSaved(p.display_name ?? '');
      setAvatar(p.avatar ?? null);
      setLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  const save = async (next: { display_name: string | null; avatar: string | null }) => {
    await setIdentity(next);
    setSaved(next.display_name ?? '');
    setAvatar(next.avatar);
    requestSync();
    progressChanged.emit();
  };

  const saveName = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim().slice(0, NAME_MAX);
    setName(trimmed);
    await save({ display_name: trimmed || null, avatar });
  };

  const choosePicture = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      await save({ display_name: saved || null, avatar: await avatarFromFile(file) });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  if (!loaded) return null;
  return (
    <section className="panel identity" aria-labelledby="identity-title">
      <h2 id="identity-title" className="h2-bold">
        You
      </h2>
      <div className="identity-row">
        <Avatar src={avatar ?? undefined} name={saved || 'Learner'} size={72} />
        <div className="identity-picture">
          <label className="btn btn-missed identity-upload">
            {avatar ? 'Change picture' : 'Add a picture'}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                void choosePicture(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
          {avatar ? (
            <button
              type="button"
              className="btn btn-missed"
              onClick={() => void save({ display_name: saved || null, avatar: null })}
            >
              Remove picture
            </button>
          ) : null}
        </div>
      </div>
      {error ? (
        <p className="form-error body-small" role="alert">
          {error}
        </p>
      ) : null}
      <form className="form" onSubmit={(e) => void saveName(e)}>
        <label className="field">
          <span className="body-bold">Your name</span>
          <input
            className="field-input body"
            type="text"
            name="display-name"
            autoComplete="given-name"
            maxLength={NAME_MAX}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <button type="submit" className="btn btn-primary" disabled={name.trim() === saved}>
          Save name
        </button>
      </form>
    </section>
  );
}

/**
 * Which language the learner studies (decisions 296 and 297). Each has its own course and progress
 * on this device and on the account; switching reloads the app in the other one. Shown to everyone.
 */
function LanguagePanel() {
  const drafts = [language, ...otherLanguages()].filter((l) => DRAFT_LANGUAGES.has(l.code));
  return (
    <section className="panel" aria-labelledby="language-title">
      <h2 id="language-title" className="h2-bold">
        Language
      </h2>
      <p className="body">You’re learning {languageName}.</p>
      <LearnFromChoice />
      {otherLanguages().map((l) => (
        <button
          key={l.code}
          type="button"
          className="btn btn-missed"
          onClick={() => setCourseLanguage(l.code)}
        >
          Switch to {l.name}
        </button>
      ))}
      <p className="body-small">
        Each language keeps its own words, reviews, streak and own words list, so switching back
        finds everything where you left it. Your name, picture, daily goal and time spent are
        shared.
      </p>
      {drafts.map((l) => (
        <p key={l.code} className="body-small">
          The {l.name} course is new: its words are a first draft that a {l.name} speaker hasn’t
          checked yet, and they have no recordings yet.
        </p>
      ))}
    </section>
  );
}

/**
 * The language the learner learns from (decision 313): Kinyarwanda is learned from English;
 * Swahili from English or Kinyarwanda. Changing it reloads the app with the other meanings.
 */
function LearnFromChoice() {
  const choices = learnFromChoices();
  if (choices.length < 2) {
    return <p className="body-small">You learn it from {LEARN_FROM_NAMES[learnFrom]}.</p>;
  }
  const kept = Object.keys(meaningTable.items).length;
  return (
    <>
      <label className="field" htmlFor="learn-from">
        <span className="body-bold">Learn from</span>
        <select
          id="learn-from"
          className="field-input field-select body"
          value={learnFrom}
          onChange={(e) => setLearnFrom(e.target.value as LearnFrom)}
        >
          {choices.map((c) => (
            <option key={c} value={c}>
              {LEARN_FROM_NAMES[c]}
            </option>
          ))}
        </select>
      </label>
      <p className="body-small">
        {learnFrom === 'rw'
          ? `Cards, drills and the Verb Builder show each word’s meaning in Kinyarwanda. The ${kept.toLocaleString('en')} Kinyarwanda meanings are a first draft that a speaker hasn’t checked yet; the few words without one, and example sentences, stay in English.`
          : 'Choose Kinyarwanda to see each word’s meaning in Kinyarwanda instead of English, on cards, in drills and in the Verb Builder.'}
      </p>
    </>
  );
}

/** The placement check (decision 177), with the last result on this device. */
function PlacementPanel() {
  const last = lastPlacement();
  return (
    <section className="panel" aria-labelledby="placement-title">
      <h2 id="placement-title" className="h2-bold">
        Placement check
      </h2>
      <p className="body">
        {last
          ? `Last check: about the first ${last.point} words, Verb Builder level ${last.verbLevel}. A retake only adds words.`
          : `Already know some ${languageName}? About five minutes of questions puts the words you know straight into Review.`}
      </p>
      <Link to="/placement" className="btn btn-missed">
        {last ? 'Take it again' : 'Take the placement check'}
      </Link>
    </section>
  );
}

/** Shown only to admins. */
function AdminLink({ email }: { email: string | null }) {
  const admin = useAdmin(email);
  if (!email || !admin) return null;
  return (
    <section className="panel" aria-labelledby="admin-title">
      <h2 id="admin-title" className="h2-bold">
        Admin
      </h2>
      <p className="body">Edit the course, make audio and read mistake reports.</p>
      <Link to="/admin" className="btn btn-missed">
        Open admin
      </Link>
    </section>
  );
}

function SignedIn({ status }: { status: SyncStatus }) {
  const [unsent, setUnsent] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const leave = async (force: boolean) => {
    setBusy(true);
    try {
      const left = await signOut(force);
      setUnsent(left > 0 ? left : null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel" aria-labelledby="account">
      <h2 id="account" className="h2-bold">
        Signed in
      </h2>
      <p className="body">{status.email}</p>
      <p className="body" role="status" aria-live="polite">
        {statusLine(status)}
      </p>
      <button
        type="button"
        className="btn btn-missed"
        disabled={status.state === 'syncing'}
        onClick={() => void syncNow()}
      >
        Sync now
      </button>
      {unsent ? (
        <div className="form" role="alert">
          <p className="body">
            {answers(unsent)} could not be uploaded yet. Signing out now removes them from this
            device for good.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={() => setUnsent(null)}
          >
            Stay signed in
          </button>
          <button
            type="button"
            className="btn btn-missed"
            disabled={busy}
            onClick={() => void leave(true)}
          >
            Sign out anyway
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="btn btn-missed"
          disabled={busy}
          onClick={() => void leave(false)}
        >
          Sign out
        </button>
      )}
    </section>
  );
}

/** Inviting others while the app is invite only: 2 each, any number for admins. */
function Invites({ email }: { email: string }) {
  const admin = useAdmin(email);
  const [invites, setInvites] = useState<InviteRow[] | null>(null);
  const [to, setTo] = useState('');
  const [made, setMade] = useState<NewInvite | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    listInvites().then(
      (list) => alive && setInvites(list),
      () => alive && setInvites([]),
    );
    return () => {
      alive = false;
    };
  }, [made]);

  const left = admin ? null : Math.max(0, INVITES_PER_MEMBER - (invites?.length ?? 0));

  const invite = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setMade(await createInvite(to));
      setTo('');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  if (invites === null) return null;
  return (
    <section className="panel" aria-labelledby="invite-title">
      <h2 id="invite-title" className="h2-bold">
        Invite friends
      </h2>
      <p className="body">
        The app is invite only while we test it.{' '}
        {left === null
          ? 'As an admin you can invite as many people as you like.'
          : left > 0
            ? `You can invite ${left} more ${left === 1 ? 'person' : 'people'}.`
            : `You've used your ${INVITES_PER_MEMBER} invitations.`}
      </p>
      {made ? (
        <div className="stack" role="status">
          <p className="body">
            {made.emailed ? 'Invitation sent. ' : ''}Their invite code is{' '}
            <strong>{made.code}</strong>, or they can open this link:
          </p>
          <p className="body-small invite-link">{made.link}</p>
          <button
            type="button"
            className="btn btn-missed"
            onClick={() => void navigator.clipboard?.writeText(made.link)}
          >
            Copy link
          </button>
        </div>
      ) : null}
      {left === null || left > 0 ? (
        <form className="form" onSubmit={(e) => void invite(e)}>
          <label className="field">
            <span className="body-bold">Their email (optional)</span>
            <input
              className="field-input body"
              type="email"
              name="invite-email"
              autoComplete="off"
              inputMode="email"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </label>
          <p className="body-small">
            With an email, we send the invitation and only that address can use it. Without one, you
            get a code to share yourself.
          </p>
          {error ? (
            <p className="form-error body-small" role="alert">
              {error}
            </p>
          ) : null}
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Making invitation…' : to.trim() ? 'Send invitation' : 'Make an invite code'}
          </button>
        </form>
      ) : null}
      {invites.length > 0 ? (
        <ul className="invite-list body-small">
          {invites.map((i) => (
            <li key={i.code}>
              <strong>{i.code}</strong>
              {i.email ? ` · ${i.email}` : ''} ·{' '}
              {i.used_at ? 'Joined' : Date.parse(i.expires_at) < Date.now() ? 'Ran out' : 'Waiting'}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

/** Loads a progress file back, in place of the progress on this device (decision 283). */
function RestoreButton() {
  const [message, setMessage] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const restore = async (picked: File) => {
    const file = readProgressFile(await picked.text());
    if (typeof file === 'string') {
      setMessage(file);
      return;
    }
    const when = file.exported_at ? new Date(file.exported_at).toLocaleString() : 'an unknown date';
    if (
      !window.confirm(
        `Replace the progress on this device with the file saved on ${when}? What you did here since then is lost, unless it is already on your account.`,
      )
    )
      return;
    try {
      await restoreProgress(file);
      setMessage('Restored. Reloading…');
      window.location.reload();
    } catch {
      setMessage('The file could not be loaded. Nothing was changed.');
    }
  };
  return (
    <>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        className="sr-only"
        aria-label="Progress file to restore"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void restore(f);
        }}
      />
      <button type="button" className="btn btn-missed" onClick={() => input.current?.click()}>
        Restore from a file
      </button>
      {message ? (
        <p className="body-small" role="status">
          {message}
        </p>
      ) : null}
    </>
  );
}

/** Downloads everything learned on this device as one file, to keep as a backup. */
function BackupButton() {
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'failed'>('idle');
  const save = async () => {
    setState('busy');
    try {
      await downloadProgress();
      setState('done');
    } catch {
      setState('failed');
    }
  };
  return (
    <div className="field">
      <span className="body-bold">Backup</span>
      <button
        type="button"
        className="btn btn-missed"
        disabled={state === 'busy'}
        onClick={() => void save()}
      >
        {state === 'busy' ? 'Preparing…' : 'Download my progress'}
      </button>
      <p className="body-small" role="status">
        {state === 'done'
          ? 'Saved to your downloads.'
          : state === 'failed'
            ? 'The file could not be made. Try again.'
            : 'One file with your words, reviews, stories and settings on this device. Pictures and recordings on My words are not included.'}
      </p>
      <RestoreButton />
    </div>
  );
}
