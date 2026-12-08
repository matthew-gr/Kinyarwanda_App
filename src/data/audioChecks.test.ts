import { describe, expect, it } from 'vitest';
import {
  audioCheckOf,
  clearAudioChecks,
  rerecordRequest,
  sameRecording,
  setAudioCheck,
  setRerecordRequest,
} from './audioChecks';

describe('marks on recordings (decision 263)', () => {
  it('counts the MP3 made from a WAV as the same recording, and a new file as another', () => {
    expect(sameRecording('https://x/audio/forms/a/b.wav', 'https://x/audio/forms/a/b.mp3')).toBe(
      true,
    );
    expect(sameRecording('https://x/a/b.mp3?v=2', 'https://x/a/b.mp3')).toBe(true);
    expect(sameRecording('https://x/a/b.mp3', 'https://x/a/c.mp3')).toBe(false);
    expect(sameRecording(null, 'https://x/a/c.mp3')).toBe(false);
    expect(sameRecording(null, null)).toBe(true);
  });

  it('forgets a form’s mark and re-record request when its recording changes', () => {
    setAudioCheck('f1', 'wrong');
    setRerecordRequest('f1', 'Re-record requested; an admin will check it');
    setAudioCheck('f2', 'ok');
    clearAudioChecks(['f1']);
    expect(audioCheckOf('f1')).toBeNull();
    expect(rerecordRequest('f1')).toBeNull();
    expect(audioCheckOf('f2')).toBe('ok');
  });
});
