// Parts of the Nyamirambo walk's screen (decision 231): the photo of a view and the map.

import { useEffect, useState } from 'react';
import { walkPhotoUrl, walkSoundName, walkSoundUrl } from '../data/walkPhotos';
import { useDebugMode } from './useDebugMode';

import {
  CHECKPOINTS,
  DIR_NAMES,
  DIRS,
  POSITION,
  scenePrompt,
  type Place,
  type Scene,
} from '../engine/walk';

/**
 * The photo of this stop in this direction, in debug mode on an admin's device, whether or not
 * someone sits there (decisions 256 and 259); elsewhere a placeholder. In debug mode the frame
 * says why a photo is missing.
 */
export function Photo({ place, scene }: { place: Place; scene: Scene | null }) {
  const debug = useDebugMode();
  const key = `${place.at}-${place.facing}`;
  const [photo, setPhoto] = useState<{ key: string; url?: string; problem?: string } | null>(null);
  useEffect(() => {
    if (!debug) return;
    let alive = true;
    void walkPhotoUrl(place.at, place.facing).then((l) => {
      if (alive) setPhoto('url' in l ? { key, url: l.url } : { key, problem: l.error });
    });
    // The other three ways from here, so a turn shows at once.
    for (const d of DIRS)
      if (d !== place.facing)
        void walkPhotoUrl(place.at, d).then((l) => {
          if ('url' in l) new Image().src = l.url;
        });
    return () => {
      alive = false;
    };
  }, [debug, place.at, place.facing, key]);
  const shown = debug && photo?.key === key ? photo : null;
  const url = shown?.url ?? null;
  return (
    <figure className="walk-photo">
      <div
        className={url ? 'walk-photo-frame has-photo' : 'walk-photo-frame'}
        role="img"
        aria-label={`Photo of ${place.at}, facing ${DIR_NAMES[place.facing]}`}
      >
        {url ? (
          <img
            className="walk-photo-img"
            src={url}
            alt=""
            onError={() => setPhoto({ key, problem: 'the picture did not load' })}
          />
        ) : null}
        <span className="body-small walk-photo-label">
          Photo {place.at} · facing {DIR_NAMES[place.facing]}
          {shown?.problem ? ` · no photo: ${shown.problem}` : debug && !shown ? ' · loading…' : ''}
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

/** How loud the street plays behind the walk: quiet enough to read and think. */
const STREET_VOLUME = 0.35;

/**
 * The street around the learner (decision 257): the recording of this stretch of the square,
 * looped, in debug mode on an admin's device. A new stretch changes it; the same one plays on.
 */
export function StreetSound({ at }: { at: Place['at'] }) {
  const debug = useDebugMode();
  const name = walkSoundName(at);
  const [src, setSrc] = useState<{ name: string; url: string } | null>(null);
  useEffect(() => {
    if (!debug || !name) return;
    let alive = true;
    void walkSoundUrl(at).then((l) => {
      if (alive && 'url' in l) setSrc((s) => (s?.name === name ? s : { name, url: l.url }));
    });
    return () => {
      alive = false;
    };
  }, [debug, name, at]);
  if (!debug || !src || src.name !== name) return null;
  return (
    <audio
      key={src.name}
      className="walk-sound"
      src={src.url}
      autoPlay
      loop
      ref={(el) => {
        if (el) el.volume = STREET_VOLUME;
      }}
      aria-label={`Street sound near ${src.name.replaceAll('_', ', ')}`}
    />
  );
}

const ARROW: Readonly<Record<Place['facing'], string>> = { N: '▲', E: '▶', S: '▼', W: '◀' };

/** The square from above: the stops, where people sit, and where the learner is. */
export function MiniMap({ place }: { place: Place }) {
  const at = (c: (typeof CHECKPOINTS)[number]) => {
    // Four steps west to east (the north road has five stops since decision 256), three south
    // to north.
    const [x, y] = POSITION[c];
    return { cx: 14 + x * 25.5, cy: 116 - y * 34 };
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
      <text
        x={14 + POSITION.S1[0] * 25.5}
        y={104}
        textAnchor="middle"
        fontSize="12"
        aria-hidden="true"
      >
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
