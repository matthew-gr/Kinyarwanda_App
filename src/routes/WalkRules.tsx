// The learner's rules for the Nyamirambo walk (decisions 231 and 232): what they say, what the
// people answer, when, whether each is spiritual, and what an answer counts for.

import { useMemo, useState, useSyncExternalStore } from 'react';
import {
  deleteWalkRule,
  onWalkRules,
  putWalkRule,
  restoreDraftRules,
  walkRules,
  walkRulesVersion,
} from '../data/walkRules';
import type { Period } from '../engine/walk';
import { RECORD_NAMES, type WalkRecord, type WalkRule } from '../engine/walkRules';

const PERIODS: [Period | '', string][] = [
  ['', 'Any time'],
  ['morning', 'Morning'],
  ['afternoon', 'Afternoon'],
  ['evening', 'Evening'],
];

/** The rule's extras, in a few words: "spiritual → spiritual · prayed for them · draft". */
function ruleMeta(r: WalkRule): string {
  return [
    r.period ?? '',
    r.whenSpiritual || r.replySpiritual
      ? `${r.whenSpiritual ? 'spiritual' : 'common'} → ${r.replySpiritual ? 'spiritual' : 'common'}`
      : '',
    r.records ? RECORD_NAMES[r.records] : '',
    r.bought ? `buys ${r.bought}` : '',
    r.draft ? 'draft' : '',
  ]
    .filter(Boolean)
    .map((x) => ` · ${x}`)
    .join('');
}

export function RuleList({ onBack }: { onBack: () => void }) {
  useSyncExternalStore(onWalkRules, walkRulesVersion);
  const rules = walkRules();
  const [editing, setEditing] = useState<WalkRule | 'new' | null>(null);
  const sorted = useMemo(
    () => [...rules].sort((a, b) => a.when.localeCompare(b.when, 'rw', { sensitivity: 'base' })),
    [rules],
  );
  return (
    <section className="stack walk-rules">
      <h2 className="h2-bold">Your rules</h2>
      <p className="body-small">
        When you say the first, they answer the second. Small differences don’t matter: capitals,
        punctuation, a typo, or extra words (Mwiriwe neza fits Mwiriwe). {'{name}'}, {'{home}'},{' '}
        {'{work}'}, {'{married}'} and {'{children}'} in a reply become that person’s own. Something
        spiritual you say is taken up by those open to it (a spiritual reply), and passed over by
        the others (a common one). Drafts came with the app and wait for a native speaker’s check.
      </p>
      {editing ? (
        <RuleForm rule={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />
      ) : (
        <button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>
          Add a rule
        </button>
      )}
      <ul className="walk-rule-list" aria-label="Rules">
        {sorted.map((r) => (
          <li key={r.id} className="walk-rule">
            <span>
              <span lang="rw" className="body-bold">
                {r.when}
              </span>{' '}
              → <span lang="rw">{r.reply}</span>
              <span className="body-small walk-rule-meta">{ruleMeta(r)}</span>
            </span>
            <span className="walk-rule-actions">
              <button
                type="button"
                className="report-link body-small"
                aria-label={`Change ${r.when} → ${r.reply}`}
                onClick={() => setEditing(r)}
              >
                Change
              </button>
              <button
                type="button"
                className="report-link body-small"
                aria-label={`Remove ${r.when} → ${r.reply}`}
                onClick={() => deleteWalkRule(r.id)}
              >
                Remove
              </button>
            </span>
          </li>
        ))}
      </ul>
      <button type="button" className="report-link body-small" onClick={restoreDraftRules}>
        Put back the app’s drafts
      </button>
      <button type="button" className="btn btn-missed" onClick={onBack}>
        Back
      </button>
    </section>
  );
}

function RuleForm({ rule, onDone }: { rule: WalkRule | null; onDone: () => void }) {
  const [when, setWhen] = useState(rule?.when ?? '');
  const [reply, setReply] = useState(rule?.reply ?? '');
  const [period, setPeriod] = useState<Period | ''>(rule?.period ?? '');
  const [whenSpiritual, setWhenSpiritual] = useState(!!rule?.whenSpiritual);
  const [replySpiritual, setReplySpiritual] = useState(!!rule?.replySpiritual);
  const [records, setRecords] = useState<WalkRecord | ''>(rule?.records ?? '');
  const [bought, setBought] = useState(rule?.bought ?? '');
  const kind = (v: boolean, set: (b: boolean) => void, id: string, label: string) => (
    <label className="field body-small" htmlFor={id}>
      {label}
      <select
        id={id}
        className="field-input body field-select"
        value={v ? 'spiritual' : 'common'}
        onChange={(e) => set(e.target.value === 'spiritual')}
      >
        <option value="common">Common</option>
        <option value="spiritual">Spiritual</option>
      </select>
    </label>
  );
  return (
    <form
      className="panel walk-rule-form"
      onSubmit={(e) => {
        e.preventDefault();
        putWalkRule({
          id: rule?.id,
          when: when.trim(),
          reply: reply.trim(),
          period: period || undefined,
          whenSpiritual,
          replySpiritual,
          records: records || undefined,
          bought: bought.trim() || undefined,
        });
        onDone();
      }}
    >
      <label className="field body-small" htmlFor="rule-when">
        When you say
        <input
          id="rule-when"
          className="field-input body"
          lang="rw"
          value={when}
          onChange={(e) => setWhen(e.target.value)}
        />
      </label>
      {kind(whenSpiritual, setWhenSpiritual, 'rule-when-kind', 'What you say is')}
      <label className="field body-small" htmlFor="rule-reply">
        They answer
        <input
          id="rule-reply"
          className="field-input body"
          lang="rw"
          value={reply}
          onChange={(e) => setReply(e.target.value)}
        />
      </label>
      {kind(replySpiritual, setReplySpiritual, 'rule-reply-kind', 'Their answer is')}
      <label className="field body-small" htmlFor="rule-period">
        When
        <select
          id="rule-period"
          className="field-input body field-select"
          value={period}
          onChange={(e) => setPeriod(e.target.value as Period | '')}
        >
          {PERIODS.map(([v, label]) => (
            <option key={label} value={v}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="field body-small" htmlFor="rule-records">
        Counts as
        <select
          id="rule-records"
          className="field-input body field-select"
          value={records}
          onChange={(e) => setRecords(e.target.value as WalkRecord | '')}
        >
          <option value="">Nothing</option>
          {(Object.keys(RECORD_NAMES) as WalkRecord[]).map((k) => (
            <option key={k} value={k}>
              {RECORD_NAMES[k]}
            </option>
          ))}
        </select>
      </label>
      <label className="field body-small" htmlFor="rule-bought">
        You buy (such as 3 avocados)
        <input
          id="rule-bought"
          className="field-input body"
          value={bought}
          onChange={(e) => setBought(e.target.value)}
        />
      </label>
      <div className="admin-actions">
        <button type="submit" className="btn btn-primary" disabled={!when.trim() || !reply.trim()}>
          Save
        </button>
        <button type="button" className="btn btn-missed" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}
