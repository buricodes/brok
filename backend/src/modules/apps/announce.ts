import * as Transcript from '../../lib/transcript.ts';

export const announceChange = () => Transcript.emitStateChanged('', ['apps']);
