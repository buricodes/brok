import * as Approvals from '../../approvals/index.ts';
import { Forms, Questions as Asks, Secrets } from '../../approvals/index.ts';
import { text } from './schema.ts';
import type { BotTool, PermissionCheck } from '../types.ts';

type Question = Parameters<typeof Asks.ask>[1];
type FormRequest = Parameters<typeof Forms.ask>[1];
type SecretWish = Parameters<typeof Secrets.request>[1];

export const approve: BotTool = {
  name: 'approve',
  description: 'Internal: Brok permission check (called by the runtime, not by you).',
  inputSchema: {
    type: 'object',
    properties: { tool_name: text(''), input: { type: 'object' }, tool_use_id: text('') },
  },
  run: async (agentId: string, { tool_name, input }: PermissionCheck) =>
    JSON.stringify(await Approvals.decide(agentId, tool_name, input || {})),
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

export const askForm: BotTool = {
  name: 'ask_form',
  description:
    'Ask the user for several pieces of information at once with a proper form (name, email, address, options...). Use instead of ask_user when you need multiple fields together. Password/otp/secret fields are collected securely and never returned to you. Returns the submitted values (secrets hidden).',
  inputSchema: {
    type: 'object',
    required: ['title', 'fields'],
    properties: {
      title: text('Form title'),
      instruction: text('Optional line shown above the fields'),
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
            options: {
              type: 'array',
              items: { type: 'object', properties: { value: text(''), label: text('') } },
            },
          },
        },
      },
    },
  },
  run: async (agentId: string, form: FormRequest) => 'User submitted:\n' + (await Forms.ask(agentId, form)),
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
