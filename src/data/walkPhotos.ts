// The Nyamirambo walk's photos (decision 256): one for each direction at each checkpoint, in a
// private bucket only admins can read. Asked for only in debug mode on an admin's device; the
// links last an hour and the browser keeps the pictures.

import type { Checkpoint, Dir } from '../engine/walk';
import { isAdmin } from './admin';
import { supabase } from './supabase';

const BUCKET = 'walk-photos';
const LINK_SECONDS = 3600;

let admin: Promise<boolean> | null = null;
const links = new Map<string, Promise<string | null>>();

/** A link to the photo of this checkpoint facing this way, or null when not an admin. */
export function walkPhotoUrl(at: Checkpoint, facing: Dir): Promise<string | null> {
  const name = `${at}-${facing}.jpg`;
  let link = links.get(name);
  if (!link) {
    link = (async () => {
      if (!supabase) return null;
      admin ??= isAdmin().catch(() => false);
      if (!(await admin)) return null;
      const { data, error } = await supabase.storage
        .from(BUCKET)
        .createSignedUrl(name, LINK_SECONDS);
      return error ? null : data.signedUrl;
    })();
    links.set(name, link);
    // A link expires: ask again after most of its hour.
    setTimeout(() => links.delete(name), (LINK_SECONDS - 300) * 1000);
  }
  return link;
}
