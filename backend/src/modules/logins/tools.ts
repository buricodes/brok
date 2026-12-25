import { loginsOf } from './savedLogins.ts';
import { signIn } from './signIn.ts';

export function promptNote(agentId: string) {
  const sites = [...new Set(loginsOf(agentId).map(({ site }) => site))];
  return `When a website in your browser needs a login, open its own sign in page and call sign_in. Brok types the user's saved login into the page, or asks the user for it. You are never given the password, so do not ask for one, look for one or try to read the field.${sites.length ? ` Saved for you: ${sites.join(', ')}.` : ''}`;
}

export const TOOLS = [
  {
    name: 'sign_in',
    description:
      'Sign in to a website that is open in your browser. First open its own sign in page, then call this. Brok types a login the user saved, or asks the user in this chat, and you carry on in the same turn. You never see the password. Do not use your browser while this runs. For a code, a captcha or a payment use request_takeover instead.',
    inputSchema: {
      type: 'object',
      required: ['why'],
      properties: {
        why: {
          type: 'string',
          description:
            'One plain sentence for the user: what you need there, for example "I need your November tickets for the travel sheet."',
        },
        site: {
          type: 'string',
          description: 'The website, only if you have more than one sign in page open',
        },
      },
    },
    run: signIn,
  },
];
