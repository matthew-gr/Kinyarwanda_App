// The learner's own memory bridges, spoken (decision 227; learner feedback of 30 November:
// "record a mnemonic bridge with the microphone; it should play when I get the card wrong").
// Kept on this device, by item id, beside the typed ones (ownBridges.ts).

import { countWhilePlaying } from './activity';
import { db, type KinyaDb } from './db';

const listeners = new Set<() => void>();
/** Item ids with a recording, known once loaded; null until then. */
let withAudio: Set<string> | null = null;
let version = 0;

const changed = () => {
  version++;
  for (const fn of listeners) fn();
};

export const bridgeAudioVersion = () => version;

export function onBridgeAudio(fn: () => void): () => void {
  listeners.add(fn);
  if (withAudio === null)
    void db.bridge_audio
      .toCollection()
      .primaryKeys()
      .then((ids) => {
        withAudio = new Set(ids);
        changed();
      })
      .catch(() => undefined);
  return () => listeners.delete(fn);
}

/** Whether the word has a recorded bridge, once known. */
export const hasBridgeAudio = (itemId: string) => withAudio?.has(itemId) ?? false;

export async function saveBridgeAudio(
  itemId: string,
  blob: Blob | null,
  d: KinyaDb = db,
): Promise<void> {
  if (blob) await d.bridge_audio.put({ item_id: itemId, blob, at: Date.now() });
  else await d.bridge_audio.delete(itemId);
  withAudio ??= new Set();
  if (blob) withAudio.add(itemId);
  else withAudio.delete(itemId);
  changed();
}

export async function loadBridgeAudio(itemId: string, d: KinyaDb = db): Promise<Blob | null> {
  return (await d.bridge_audio.get(itemId))?.blob ?? null;
}

/** Plays the word's recorded bridge, if it has one; true when it did. */
/** The spoken bridge playing now, so the next card can stop it (decision 309). */
let playing: HTMLAudioElement | null = null;

export function stopBridgeAudio(): void {
  playing?.pause();
  playing = null;
}

export async function playBridgeAudio(itemId: string, d: KinyaDb = db): Promise<boolean> {
  const blob = await loadBridgeAudio(itemId, d).catch(() => null);
  if (!blob) return false;
  const url = URL.createObjectURL(blob);
  stopBridgeAudio();
  const audio = new Audio(url);
  playing = audio;
  audio.onended = () => URL.revokeObjectURL(url);
  countWhilePlaying(audio);
  await audio.play().catch(() => URL.revokeObjectURL(url));
  return true;
}
