import * as Approvals from '../../approvals/index.ts';
import { Forms, Questions as Asks, Secrets } from '../../approvals/index.ts';
import { dateFor, valueFor } from '../../aboutYou/index.ts';
import { linkIn } from '../../handy/index.ts';
import type { BotTool, PermissionCheck } from '../types.ts';
import { text } from '../../../lib/toolInput.ts';

type Question = Parameters<typeof Asks.ask>[1];
type FormRequest = Parameters<typeof Forms.ask>[1];
interface GivenField {
  type?: unknown;
  about?: unknown;
  value?: unknown;
  source?: unknown;
}
type SecretWish = Parameters<typeof Secrets.request>[1];

export const approve: BotTool = {
  name: 'approve',
  description: 'Internal: Brok permission check (called by the runtime, not by you).',
  inputSchema: {
    type: 'object',
    properties: { tool_name: text(''), input: { type: 'object' }, tool_use_id: text('') },
  },
  run: async (agentId: string, { tool_name, input }: PermissionCheck) =>
    JSON.stringify(await Approvals.decideAndWake(agentId, tool_name, input || {})),
};

export const askUser: BotTool = {
  name: 'ask_user',
  description:
    'Ask the user a question and wait for the answer. Use it when you need a decision or preference before continuing; give 2-6 short options when there are clear choices (the user can still type a free answer). Returns the answer text.',
  inputSchema: {
    type: 'object',
    required: ['question'],
    properties: {
      question: text('The question'),
      options: {
        type: 'array',
        items: {
          type: 'object',
          required: ['label'],
          properties: { label: text('Short option'), description: text('Optional detail') },
        },
      },
      multi_select: { type: 'boolean' },
    },
  },
  run: async (agentId: string, question: Question) => 'User answered: ' + (await Asks.ask(agentId, question)),
};

function filledIn(agentId: string, field: GivenField) {
  const { about, value, source, ...rest } = field;
  const known = about ? valueFor(agentId, about) : undefined;
  if (known) {
    const day = rest.type === 'date' ? dateFor(known) : '';
    const type = rest.type === 'date' && !day ? 'text' : rest.type;
    return { ...rest, type, defaultValue: day || known, source: 'About you' };
  }
  return value === undefined || value === null ? rest : { ...rest, defaultValue: value, source };
}

function askWithAnswers(agentId: string, form: FormRequest) {
  const fields = Array.isArray(form.fields) ? form.fields.map(field => filledIn(agentId, field)) : [];
  return Forms.ask(agentId, { ...form, picture: linkIn(form.picture), fields });
}

export const askForm: BotTool = {
  name: 'ask_form',
  description:
    'Ask the user for several pieces of information at once with a proper form (name, email, address, options...). Fill in everything you already know, so the user only looks it over: give value and, in source, where it is from in a few words ("You said it", "The free table"), or set about to take a line of what the user wrote down about themselves. Never fill in a guess. Use instead of ask_user when you need multiple fields together. Password/otp/secret fields are collected securely and never returned to you. Returns the submitted values (secrets hidden).',
  inputSchema: {
    type: 'object',
    required: ['title', 'fields'],
    properties: {
      title: text('Form title'),
      instruction: text('Optional line shown above the fields'),
      picture: text('Optional: link to a photo of the place or thing this is for'),
      button: text('Optional: what the button says, like "Send to Taberna Alta"'),
      fields: {
        type: 'array',
        items: {
          type: 'object',
          required: ['id', 'label'],
          properties: {
            id: text('Field key'),
            label: text('Field label'),
            type: text('text|email|password|otp|tel|textarea|checkbox|select|date'),
            required: { type: 'boolean' },
            placeholder: text('Optional'),
            value: text('What you already know'),
            source: text('Where the value is from, at most 5 words'),
            about: text('A line from about_user, like Mobile'),
            options: {
              type: 'array',
              items: { type: 'object', properties: { value: text(''), label: text('') } },
            },
          },
        },
      },
    },
  },
  run: async (agentId: string, form: FormRequest) =>
    'User submitted:\n' + (await askWithAnswers(agentId, form)),
};

export const requestSecret: BotTool = {
  name: 'request_secret',
  description:
    'Ask the user for a secret (API key, token, password) through a secure masked form. The value is never shown to you; it is saved privately and available to your shell as $NAME. Waits for the user.',
  inputSchema: {
    type: 'object',
    required: ['name', 'label'],
    properties: {
      name: text('Env var name, e.g. OPENWEATHER_API_KEY'),
      label: text('What it is, shown to the user'),
      help: text('Optional: where to find it'),
    },
  },
  run: (agentId: string, wish: SecretWish) => Secrets.request(agentId, wish),
};

export const makeSecret: BotTool = {
  name: 'make_secret',
  description:
    'Make a new random secret for something you build or set up, such as a session key or a webhook secret. It is saved privately and available to your shell as $NAME, and you never see it. Never make up such values yourself or write them into code. For keys from a service use request_secret.',
  inputSchema: {
    type: 'object',
    required: ['name'],
    properties: {
      name: text('Env var name that ends in _SECRET, _KEY, _TOKEN, _PASSWORD or _SALT, e.g. SESSION_SECRET'),
    },
  },
  run: (agentId: string, { name }: { name?: unknown }) => Secrets.make(agentId, String(name ?? '')),
};
