import type { Notice } from '../state/types.ts';

const fault = (title: string, message: string, settingsPage = 'voice'): Notice => ({
  title,
  message,
  settingsPage,
});

export const FAULTS = {
  blocked: fault('Your Mac is not letting Brok listen', 'Open Settings to switch the microphone on.'),
  none: fault('No microphone is connected', 'Plug one in, or choose one in Settings.'),
  busy: fault(
    'The microphone could not be opened',
    'Another app may be using it. You can choose another one in Settings.',
  ),
  key: fault('Brok cannot write down what you say', 'It needs a Deepgram key. Add one in Settings.', 'keys'),
  service: fault(
    'Brok heard you, but could not write it down',
    'Check your internet, or run the voice test in Settings.',
  ),
};
export const nothingHeard = (microphone: string) =>
  fault('Brok heard nothing', `Is ${microphone} the right microphone? Check it in Settings.`);
