// Today's wall (decisions 202 and 204, learner feedback of 27 November): one block per Review
// round and per batch of 20 Learn answers, five to a row, built up from the bottom left. A Review
// block's colour is its share known, from red (0%) through yellow (50%) to green (100%); a Learn
// block's goes from red (0%) through purple to blue (100%). Tapping a block shows how it went
// and the words missed; tapping a gray one, the rounds still to come.

import { useState, type PointerEvent, type ReactNode } from 'react';
import type { WallBlock } from '../data/wall';
import type { Forecast } from '../engine/rounds';

/**
 * Every block is equally bright, whatever its hue (decision 218; feedback of 27 November): the
 * colours are OKLCH, whose first number is the lightness the eye sees, held at one value, so a
 * yellow block is no brighter than a red or blue one.
 */
const LIGHTNESS = 0.68;
const CHROMA = 0.16;
const oklch = (hue: number) =>
  `oklch(${LIGHTNESS} ${CHROMA} ${Math.round((((hue % 360) + 360) % 360) * 10) / 10})`;

/** A Review round: red at 0%, yellow at 50%, green at 100% (hues 29, 87 and 145). */
const accuracyColour = (share: number) => oklch(29 + 116 * share);

/**
 * A Learn batch: red at 0%, through purple, to blue at 100% (hues 29, 320 and 250), so Learn
 * blocks never look like Review ones (decisions 213 and 214).
 */
const learnColour = (share: number) => oklch(29 - 139 * share);

/** A cell of the wall: a finished block, or a predicted round still to come. */
type Cell = { block: number } | { predicted: 'soon' | 'later' };

/** What a tapped or hovered cell describes: a finished block, or the predicted rounds of a kind. */
type Shown = { block: number } | { predicted: 'soon' | 'later' };

const same = (a: Shown | null, b: Shown) =>
  a !== null &&
  ('block' in a && 'block' in b
    ? a.block === b.block
    : 'predicted' in a && 'predicted' in b && a.predicted === b.predicted);

const rounds = (n: number) => `${n} more ${n === 1 ? 'round' : 'rounds'}`;

export function RoundWall({
  blocks,
  forecast,
  perfectNote,
}: {
  blocks: WallBlock[];
  forecast?: Forecast;
  /** Shown under a perfect Review round of 20 when it is hovered or tapped (decision 265). */
  perfectNote?: ReactNode;
}) {
  // Descriptions show only for the cell tapped, or the one under the pointer (learner feedback,
  // 27 November: a cleaner finish screen).
  const [open, setOpen] = useState<Shown | null>(null);
  const [hover, setHover] = useState<Shown | null>(null);
  // Numbered within their kind: Round 3, Learn batch 2.
  const names = (() => {
    const seen = { review: 0, learn: 0, story: 0 };
    return blocks.map((b) =>
      b.kind === 'learn'
        ? `Learn batch ${++seen.learn}`
        : b.kind === 'story'
          ? `Story ${++seen.story}`
          : `Round ${++seen.review}`,
    );
  })();
  const pct = (b: WallBlock) => (b.done ? Math.round((100 * b.known) / b.done) : 0);
  const say = (b: WallBlock, i: number) =>
    b.kind === 'learn'
      ? `${names[i]}: ${b.known} of ${b.done} right`
      : b.kind === 'story'
        ? `${names[i]}: ${pct(b)}% right the first time${
            (b.runs ?? 1) > 1 ? `, all right after ${b.runs} runs` : ''
          }`
        : `${names[i]}: ${pct(b)}% known`;
  const sayPredicted = (kind: 'soon' | 'later') =>
    kind === 'soon'
      ? `About ${rounds(forecast?.soon ?? 0)} for what is due now`
      : `About ${rounds(forecast?.later ?? 0)} for what comes due later today`;
  // Finished blocks first, then predicted rounds: the darker gray for what is due now, the
  // lighter for later today, so the wall fades out and finished blocks fill it as the day goes.
  const cells: Cell[] = [
    ...blocks.map((_, i) => ({ block: i })),
    ...Array.from({ length: forecast?.soon ?? 0 }, () => ({ predicted: 'soon' as const })),
    ...Array.from({ length: forecast?.later ?? 0 }, () => ({ predicted: 'later' as const })),
  ];
  const rows: Cell[][] = [];
  for (let i = 0; i < cells.length; i += 5) rows.push(cells.slice(i, i + 5));
  const current = hover ?? open;
  const props = (cell: Shown, label: string) => ({
    type: 'button' as const,
    'aria-pressed': same(open, cell),
    'aria-label': label,
    onClick: () => setOpen(same(open, cell) ? null : cell),
    // Only a mouse hovers: on a phone a tap would leave a hover behind.
    onPointerEnter: (e: PointerEvent) => {
      if (e.pointerType === 'mouse') setHover(cell);
    },
    onPointerLeave: () => setHover(null),
  });
  const shownBlock = current && 'block' in current ? blocks[current.block] : undefined;
  return (
    <div className="round-wall-wrap">
      <div className="round-wall" role="group" aria-label="Today’s rounds">
        {[...rows].reverse().map((row, k) => (
          <div className="round-wall-row" key={k}>
            {row.map((cell, k) => {
              if ('predicted' in cell)
                return (
                  <button
                    key={`p${k}`}
                    className={`round-block round-block-${cell.predicted}`}
                    {...props(cell, sayPredicted(cell.predicted))}
                  />
                );
              const i = cell.block;
              const b = blocks[i]!;
              // A perfect round or batch of 20 gets a star (learner feedback of 2 December,
              // decision 252).
              const perfect = b.done >= 20 && b.known === b.done;
              return (
                <button
                  key={i}
                  className={perfect ? 'round-block round-block-perfect' : 'round-block'}
                  style={{
                    background:
                      b.kind === 'learn'
                        ? learnColour(b.done ? b.known / b.done : 0)
                        : accuracyColour(b.done ? b.known / b.done : 0),
                  }}
                  {...props(cell, perfect ? `${say(b, i)}, perfect` : say(b, i))}
                >
                  {perfect ? <span aria-hidden="true">★</span> : null}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      {current && 'predicted' in current ? (
        <div className="round-wall-detail body-small" aria-live="polite">
          <p className="body-small-bold">{sayPredicted(current.predicted)}.</p>
        </div>
      ) : null}
      {shownBlock && current && 'block' in current ? (
        <div className="round-wall-detail body-small" aria-live="polite">
          <p className="body-small-bold">
            {shownBlock.kind !== 'review'
              ? say(shownBlock, current.block)
              : `${names[current.block]}: ${pct(shownBlock)}% known (${shownBlock.known} of ${shownBlock.done})`}
          </p>
          {shownBlock.missed.length > 0 ? (
            <ul>
              {shownBlock.missed.map((m, i) => (
                <li key={i}>
                  <span lang="rw">{m.text}</span>: {m.en}
                </li>
              ))}
            </ul>
          ) : (
            <p className="body-small">
              {shownBlock.kind === 'story'
                ? 'Every line right the first time.'
                : 'No words missed.'}
            </p>
          )}
          {shownBlock.kind === 'review' &&
          shownBlock.done >= 20 &&
          shownBlock.known === shownBlock.done
            ? perfectNote
            : null}
        </div>
      ) : null}
    </div>
  );
}
