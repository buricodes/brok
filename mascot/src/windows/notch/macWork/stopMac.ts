import { notch } from '../state/NotchStore.ts';
import { tell } from '../state/post.ts';
import { stopInstructing } from './instruct.ts';
import { macWatch } from './macWatch.ts';

export function stopMac() {
  stopInstructing();
  macWatch.isStopped = true;
  void tell('/brok/mac/stop');
  notch.change({ news: { ...notch.state.news, mac: null } });
  notch.flash('Stopped');
}
