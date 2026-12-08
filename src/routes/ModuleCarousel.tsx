import { useEffect, useRef, useState } from 'react';
import { CourseCard } from '../components/CourseCard';
import { PageDots } from '../components/PageDots';

export interface ModuleCard {
  title: string;
  description: string;
  /** Left meta line; "Coming soon" for modules not built yet. */
  meta: string;
  /** Right meta line, next to the clock. */
  detail?: string;
  onClick?: () => void;
  /** Set on the module Home suggests next, with why (decision 227). */
  next?: string;
  /** What a module still to open waits for (decision 240); it can still be looked at. */
  soon?: string;
  /** Opened since the first visit, and not tried yet (decision 240). */
  isNew?: boolean;
}

const TONES = ['yellow', 'blue', 'green'] as const;
/** Card width plus the gap, from the design system's CourseCard and carousel. */
const STEP = 220 + 9;

/** The eight modules as a swipeable row of course cards, with page dots under it. */
export function ModuleCarousel({ cards }: { cards: ModuleCard[] }) {
  const [active, setActive] = useState(0);
  const row = useRef<HTMLDivElement>(null);
  // The suggested module scrolls into view, once it is known.
  const nextAt = cards.findIndex((c) => c.next);
  useEffect(() => {
    if (nextAt > 0) row.current?.scrollTo?.({ left: nextAt * STEP });
  }, [nextAt]);

  return (
    <div className="module-carousel">
      <div
        ref={row}
        className="kn-carousel"
        role="list"
        aria-label="Modules"
        onScroll={() => {
          const el = row.current;
          if (!el) return;
          const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
          setActive(atEnd ? cards.length - 1 : Math.round(el.scrollLeft / STEP));
        }}
      >
        {cards.map((c, i) => (
          <div
            key={c.title}
            role="listitem"
            className={c.next ? 'module-item module-next' : 'module-item'}
          >
            {c.next ? (
              <span className="module-next-badge caption">Next · {c.next}</span>
            ) : c.isNew ? (
              <span className="module-next-badge module-new-badge caption">New</span>
            ) : null}
            <CourseCard
              title={c.title}
              description={c.description}
              tone={TONES[i % TONES.length]}
              courses={c.soon ? `🔒 ${c.soon}` : c.meta}
              duration={c.soon ? undefined : c.detail}
              onClick={c.onClick}
              locked={!c.onClick}
              className={c.soon ? 'is-soon' : undefined}
            />
          </div>
        ))}
      </div>
      <PageDots count={cards.length} active={active} />
    </div>
  );
}
