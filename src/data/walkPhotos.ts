// The Nyamirambo walk's photos (decision 256), one for each direction at each checkpoint, and
// its street sounds (decision 257), one for each stretch of the square: in private buckets only
// admins can read, so only an admin's device fetches them; the sounds only in debug mode
// (decision 258). The links last an hour and the browser keeps what it fetched.

import type { Checkpoint, Dir } from '../engine/walk';
import { isAdmin } from './admin';
import { supabase } from './supabase';

const LINK_SECONDS = 3600;

let admin: Promise<boolean> | null = null;
const links = new Map<string, Promise<string | null>>();

/** A link to the photo of this checkpoint facing this way, or null when not an admin. */
export const walkPhotoUrl = (at: Checkpoint, facing: Dir) =>
  privateLink('walk-photos', `${at}-${facing}.jpg`);

/** The street recordings, each for the checkpoints in its name. */
const SOUNDS = ['S1_S2', 'NW_W1_W2_SW', 'N1_N2_N3', 'SE_E2_NE'] as const;

/** The recording for this checkpoint's stretch of the square. */
export const walkSoundName = (at: Checkpoint): string | null =>
  SOUNDS.find((s) => s.split('_').includes(at)) ?? null;

/** A link to the street recording heard at this checkpoint, or null when not an admin. */
export function walkSoundUrl(at: Checkpoint): Promise<string | null> {
  const name = walkSoundName(at);
  return name ? privateLink('walk-sounds', `${name}.m4a`) : Promise.resolve(null);
}

function privateLink(bucket: string, name: string): Promise<string | null> {
  const key = `${bucket}/${name}`;
  let link = links.get(key);
  if (!link) {
    link = (async () => {
      if (!supabase) return null;
      admin ??= isAdmin().catch(() => false);
      if (!(await admin)) return null;
      const { data, error } = await supabase.storage
        .from(bucket)
        .createSignedUrl(name, LINK_SECONDS);
      return error ? null : data.signedUrl;
    })();
    links.set(key, link);
    // A link expires: ask again after most of its hour.
    setTimeout(() => links.delete(key), (LINK_SECONDS - 300) * 1000);
  }
  return link;
}
