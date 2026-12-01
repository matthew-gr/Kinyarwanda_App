// Parts of the Nyamirambo walk's screen (decision 231): the photo of a view and the map.

import {
  CHECKPOINTS,
  DIR_NAMES,
  POSITION,
  scenePrompt,
  type Place,
  type Scene,
} from '../engine/walk';

/** The photo of this stop in this direction: a placeholder until the photos come. */
export function Photo({ place, scene }: { place: Place; scene: Scene | null }) {
  return (
    <figure className="walk-photo">
      <div
        className="walk-photo-frame"
        role="img"
        aria-label={`Photo of ${place.at}, facing ${DIR_NAMES[place.facing]}`}
      >
        <span className="body-small">
          Photo {place.at} · facing {DIR_NAMES[place.facing]}
        </span>
        {scene ? (
          <span className="walk-people" aria-hidden="true">
            {scene.seller ? '👩🏾🧺' : scene.people === 1 ? '🧔🏾' : '🧔🏾🧔🏿'}
          </span>
        ) : null}
      </div>
      {scene ? (
        <details className="walk-prompt body-small">
          <summary>Prompt for Gemini, to add the people to this photo</summary>
          <p>{scenePrompt(scene)}</p>
          <button
            type="button"
            className="report-link body-small"
            onClick={() =>
              void navigator.clipboard?.writeText(scenePrompt(scene)).catch(() => undefined)
            }
          >
            Copy
          </button>
        </details>
      ) : null}
    </figure>
  );
}

const ARROW: Readonly<Record<Place['facing'], string>> = { N: '▲', E: '▶', S: '▼', W: '◀' };

/** The square from above: the stops, where people sit, and where the learner is. */
export function MiniMap({ place }: { place: Place }) {
  const at = (c: (typeof CHECKPOINTS)[number]) => {
    const [x, y] = POSITION[c];
    return { cx: 14 + x * 34, cy: 116 - y * 34 };
  };
  return (
    <svg
      className="walk-map"
      viewBox="0 0 130 130"
      role="img"
      aria-label={`Map: you are at ${place.at}`}
    >
      <rect x="14" y="14" width="102" height="102" className="walk-map-road" />
      {/* The house, on the north side of S1 (decision 236). */}
      <text x={14 + 2 * 34} y={104} textAnchor="middle" fontSize="12" aria-hidden="true">
        🏠
      </text>
      {CHECKPOINTS.map((c) => {
        const p = at(c);
        const here = c === place.at;
        return (
          <g key={c}>
            <circle {...p} r={here ? 7 : 4} className={here ? 'walk-map-here' : 'walk-map-stop'} />
            {here ? (
              <text x={p.cx} y={p.cy + 3} textAnchor="middle" className="walk-map-arrow">
                {ARROW[place.facing]}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
