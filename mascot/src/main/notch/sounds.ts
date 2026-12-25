import { isOn } from '../prefs/index.ts';
import { tellNotch } from './notchWindow.ts';

export const tellSounds = () => tellNotch('sounds', isOn('sounds'));
