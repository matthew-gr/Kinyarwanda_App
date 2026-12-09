// English voice typing (decision 284; learner feedback of 9 December: "Add English STT for the
// English text fields, if it is possible for free"). The browser's own speech recognition, in
// Chrome, Edge and Safari, at no cost to the app; where a browser has none (Firefox), the button
// doesn't show. Kinyarwanda isn't offered by browsers.

interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start(): void;
  stop(): void;
}
type RecognitionClass = new () => Recognition;

function recognitionClass(): RecognitionClass | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionClass;
    webkitSpeechRecognition?: RecognitionClass;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const canListen = () => recognitionClass() !== null;

/**
 * Listens for English until the speaker stops: `onText` gets what was heard so far, as it comes,
 * and `onEnd` the reason it stopped (null when it ended normally). Returns a stop function.
 */
export function listen(
  onText: (text: string) => void,
  onEnd: (problem: string | null) => void,
): () => void {
  const Class = recognitionClass();
  if (!Class) {
    onEnd('Voice typing isn’t available in this browser.');
    return () => {};
  }
  const r = new Class();
  r.lang = 'en-GB';
  r.interimResults = true;
  r.continuous = false;
  let problem: string | null = null;
  r.onresult = (e) => {
    const text = Array.from(e.results)
      .map((res) => res[0]?.transcript ?? '')
      .join(' ');
    onText(text.trim());
  };
  r.onerror = (e) => {
    problem =
      e.error === 'not-allowed' || e.error === 'service-not-allowed'
        ? 'The microphone isn’t allowed. Allow it in the browser to type by voice.'
        : e.error === 'no-speech'
          ? 'Nothing was heard. Try again.'
          : 'Voice typing stopped. Try again, or type.';
  };
  r.onend = () => onEnd(problem);
  r.start();
  return () => r.stop();
}
