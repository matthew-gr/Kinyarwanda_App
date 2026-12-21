// Reviews held back by the backlog spread (decision 291), pulled forward on request (decision
// 300): on Review's finish screens and on History.

import { useEffect, useState } from 'react';
import { heldToday, releaseHeld } from '../data/backlog';
import { useProgressVersion } from './useProgressVersion';

export function ReleaseHeldButton({ held }: { held: number }) {
  return (
    <button type="button" className="btn btn-missed" onClick={() => releaseHeld(Date.now())}>
      {held} held for later days: review them now
    </button>
  );
}

/** History's line: how many reviews wait for later days, if any. */
export function HeldReviews() {
  const version = useProgressVersion();
  const [held, setHeld] = useState(() => heldToday(Date.now()));
  useEffect(() => setHeld(heldToday(Date.now())), [version]);
  if (held === 0) return null;
  return (
    <section className="panel" aria-labelledby="held-reviews">
      <h2 id="held-reviews" className="h3-bold">
        Reviews held for later
      </h2>
      <p className="body-small">
        A big overdue pile is spread out, a hundred a day. {held}{' '}
        {held === 1 ? 'card waits' : 'cards wait'} for later days.
      </p>
      <ReleaseHeldButton held={held} />
    </section>
  );
}
