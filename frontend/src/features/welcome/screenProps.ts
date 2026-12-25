import type { Desk } from './desk/Desk.ts';
import type { WelcomeState } from './desk/state.ts';

export interface ScreenProps {
  desk: Desk;
  state: WelcomeState;
}
