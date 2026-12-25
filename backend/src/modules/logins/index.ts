import { closeOldAsks } from './openAsks.ts';

export { OPS } from './actions.ts';
export { Tab } from './browserTab.ts';
export { add, forgetBot, remove, state } from './savedLogins.ts';
export { cancel, setComputer, signIn } from './signIn.ts';
export { look } from './signInPage.ts';
export { siteOf } from './sites.ts';
export { TOOLS, promptNote } from './tools.ts';
export { type } from './typeLogin.ts';
export { borrow, typing } from './typingNow.ts';

closeOldAsks();
