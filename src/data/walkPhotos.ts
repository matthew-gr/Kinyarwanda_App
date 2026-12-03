// The Nyamirambo walk's photos (decision 256), one for each direction at each checkpoint, and
// its street sounds (decision 257), one for each stretch of the square: in private buckets only
// admins can read, so only an admin's device fetches them, and only in debug mode (decisions 258
// and 259). The links last an hour and the browser keeps what it fetched. A failure is kept
// for the frame to explain, but not remembered: the next look asks again.

import type { Checkpoint, Dir } from '../engine/walk';
import { isAdmin } from './admin';
import { supabase } from './supabase';

const LINK_SECONDS = 3600;

/** A link, or why there is none. */
export type MediaLink = { url: string } | { error: string };

let admin: Promise<boolean> | null = null;
const links = new Map<string, Promise<MediaLink>>();

/** A link to the photo of this checkpoint facing this way. */
export const walkPhotoUrl = (at: Checkpoint, facing: Dir) =>
  privateLink('walk-photos', `${at}-${facing}.jpg`);

/** The street recordings, each for the checkpoints in its name. */
const SOUNDS = ['S1_S2', 'NW_W1_W2_SW', 'N1_N2_N3', 'SE_E2_NE'] as const;

/** The recording for this checkpoint's stretch of the square. */
export const walkSoundName = (at: Checkpoint): string | null =>
  SOUNDS.find((s) => s.split('_').includes(at)) ?? null;

/** A link to the street recording heard at this checkpoint. */
export function walkSoundUrl(at: Checkpoint): Promise<MediaLink> {
  const name = walkSoundName(at);
  return name
    ? privateLink('walk-sounds', `${name}.m4a`)
    : Promise.resolve({ error: 'no recording for this stop' });
}

function privateLink(bucket: string, name: string): Promise<MediaLink> {
  const key = `${bucket}/${name}`;
  let link = links.get(key);
  if (!link) {
    link = (async (): Promise<MediaLink> => {
      if (!supabase) return { error: 'no server in this build' };
      admin ??= isAdmin().catch(() => false);
      if (!(await admin)) {
        // Signed in later, or a network slip: ask again next time.
        admin = null;
        return { error: 'not signed in as an admin on this device' };
      }
      const { data, error } = await supabase.storage
        .from(bucket)
        .createSignedUrl(name, LINK_SECONDS);
      return error ? { error: `${name}: ${error.message}` } : { url: data.signedUrl };
    })();
    links.set(key, link);
    void link.then((l) => {
      // A failure isn't kept; a link is, until most of its hour is gone.
      if ('error' in l) links.delete(key);
      else setTimeout(() => links.delete(key), (LINK_SECONDS - 300) * 1000);
    });
  }
  return link;
}
