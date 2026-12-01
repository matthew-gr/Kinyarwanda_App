// Recordings decoded in the browser, for the audio editor (decision 228) and the story split
// editor (decision 233): fetched, mixed to one channel, and played in parts.

export interface Decoded {
  samples: Float32Array;
  rate: number;
  buffer: AudioBuffer;
}

let context: AudioContext | null = null;
export const audioContext = () => (context ??= new AudioContext());

/** Fetches and decodes a recording, mixed down to one channel. */
export async function decode(url: string): Promise<Decoded> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`The recording didn’t load (${res.status}).`);
  const buffer = await audioContext().decodeAudioData(await res.arrayBuffer());
  const samples = new Float32Array(buffer.length);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const ch = buffer.getChannelData(c);
    for (let i = 0; i < ch.length; i++) samples[i]! += ch[i]! / buffer.numberOfChannels;
  }
  return { samples, rate: buffer.sampleRate, buffer };
}

let playing: AudioBufferSourceNode | null = null;

/** Plays a recording from `from` to `to` seconds, stopping whatever this played before. */
export function playPart(clip: Decoded, from: number, to: number): void {
  playing?.stop();
  const src = audioContext().createBufferSource();
  src.buffer = clip.buffer;
  src.connect(audioContext().destination);
  src.start(0, from, Math.max(0, to - from));
  playing = src;
}

export const stopPlaying = () => playing?.stop();
