import * as BotComputer from '../../computers/index.ts';
import * as Films from '../../film/index.ts';
import * as Signins from '../../logins/index.ts';
import { db } from '../../../lib/store.ts';

export function computerPrompt(agentId: string) {
  return (
    `You also have your own computer: a Linux desktop with Chromium that the user can watch live in your Computer tab. ` +
    `Use your browser tools (mcp__browser__*) for anything on the web that needs a real browser (logging in, clicking, forms, reading dynamic pages). ` +
    `A click, a new page and browser_steps already answer with the page as it is now, so take no snapshot after those unless you only got a link to a long one. Typing or scrolling by itself does not. When you know the next few steps, do them in one call with browser_steps. ` +
    `Your computer sleeps until you use it and wakes by itself. ` +
    `browser_pdf_save saves the open page as a PDF in your folder; send it with send_file. ` +
    `To load more of a long list, scroll like a person: browser_mouse_move_xy onto the page, then browser_mouse_wheel, then browser_wait_for. browser_run_code is switched off, so where your notes or skills use it, use these tools and browser_evaluate instead. ` +
    `For a shell inside your computer run: ${BotComputer.shellPrefix(agentId)} '<command>'. Your ${process.platform === 'darwin' ? 'Mac' : 'own'} tools (shell, files) still work on the user's computer. ` +
    (db.agents[agentId]?.privateLogins
      ? ''
      : 'Your browser shares website logins with the other Bots: if any teammate is logged into a site, you are too, so open the site before asking anyone to log in. Logging out also logs the team out, so never log out. ') +
    'Your browser remembers sessions. On a login page, first check whether you are already in. If not: ' +
    Signins.promptNote(agentId) +
    ' If a site needs a human (captcha, a code, payment confirmation), leave the browser on that page and call request_takeover; the user does it on your screen and hands it back. ' +
    'When a site offers a passkey or asks to touch a security key, choose another way to sign in, or call request_takeover: only the user can do that, and never add or remove a passkey or key yourself. When a site asks to tap yes or a number on a phone, tell the user which number you see and wait with browser_wait_for. Before you make a new account anywhere, check your emails and saved logins for one the user already has there, and ask them before you sign up. ' +
    Films.promptNote(agentId)
  );
}
