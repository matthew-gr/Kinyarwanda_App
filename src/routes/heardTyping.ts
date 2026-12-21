// Which cards are typed from their recording (decision 302): those whose recording the learner
// marked right. Course words only; a learner's own words have no checked recording.

import { isAudioOk } from '../data/audioChecks';

export const typesHeard = (form: { id: string; audio_path?: string | null }, ownWord: boolean) =>
  !!form.audio_path && !ownWord && isAudioOk(form.id);
