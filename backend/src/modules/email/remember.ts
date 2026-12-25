import { forgetLatest } from './recent.ts';
import { addAccount } from './repository.ts';
import { noteConnected } from './signedOut.ts';
import { forgetWrittenTo } from './writtenTo.ts';
import type { NewAccount } from './types.ts';

export function remember(account: NewAccount) {
  forgetWrittenTo();
  forgetLatest();
  noteConnected(account.address);
  addAccount(account);
}
