// Which cards are typed from their recording (decision 302): those whose recording the learner
// marked right, when the learner turned it on in Profile (decision 304). Course words only; a
// learner's own words have no checked recording.

import { isAudioOk } from '../data/audioChecks';
import { getTypeHeard } from '../data/typeExample';

export const typesHeard = (form: { id: string; audio_path?: string | null }, ownWord: boolean) =>
  getTypeHeard() && !!form.audio_path && !ownWord && isAudioOk(form.id);
