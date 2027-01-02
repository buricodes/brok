import * as Email from '../../email/index.ts';
import type { BillsRequest, SpamRequest } from '../../email/index.ts';
import type { CardRequest, ReadRequest } from '../../email/types.ts';
import { routineRuns } from '../wiring.ts';
import { NO_INPUT } from './schema.ts';
import type { BotTool } from '../types.ts';
import { text } from '../../../lib/toolInput.ts';

export const connectEmail: BotTool = {
  name: 'connect_email',
  description:
    "Connect one of the user's email accounts (Gmail, Google Workspace, iCloud, Outlook, Microsoft 365, Yahoo, Proton, any other). Works out the provider, opens the right settings page, shows the user a secure box for the password (you never see it) and tests it. Personal accounts use an app password; Microsoft and company accounts that block app passwords go through Apple Mail. Before calling it for a personal account, tell the user in one or two lines what will happen and why: their provider will make a separate app password just for Brok, so their real password stays private and they can revoke it any time. If it returns steps, relay them to the user briefly and call it again when they are done. Use when the user wants Brok to see their email.",
  inputSchema: {
    type: 'object',
    required: ['address'],
    properties: {
      address: text('The email address'),
      via: {
        type: 'string',
        enum: ['direct', 'apple_mail'],
        description: 'Force a route. Use apple_mail when a work account blocks app passwords.',
      },
    },
  },
  run: (agentId: string, wish: { address?: string; via?: string }) => Email.connect(agentId, wish),
};

export const emailAccounts: BotTool = {
  name: 'email_accounts',
  description: 'List the connected email accounts.',
  inputSchema: NO_INPUT,
  run: () => Email.list(),
};

export const disconnectEmail: BotTool = {
  name: 'disconnect_email',
  description: 'Disconnect an email account and delete its saved password. Only when the user asks.',
  inputSchema: { type: 'object', required: ['address'], properties: { address: text('The email address') } },
  run: (agentId: string, account: { address?: string }) => Email.disconnect(account),
};

export const readEmail: BotTool = {
  name: 'read_email',
  description:
    "Read recent emails in the user's connected inboxes (all accounts, or one). Returns sender, subject, time, unread state, a short preview and an id per email. Use for inbox digests, sorting what needs a reply, or when the user asks about their email. Read only: nothing is marked as read. To look further back or for something special, use since, before, find, from and with_files. Set folder to spam to look for real emails there.",
  inputSchema: {
    type: 'object',
    properties: {
      account: text('Optional: one address'),
      hours: { type: 'number', description: 'How far back, in hours (default 24)' },
      unread_only: { type: 'boolean' },
      limit: { type: 'number', description: 'Per account (default 40, at most 100, the newest ones)' },
      since: text('Optional: first day, like 2026-12-01. Replaces hours'),
      before: text('Optional: only emails before this day'),
      find: {
        type: 'array',
        items: { type: 'string' },
        description:
          'Optional: words, one of which must be in the email (for bills: invoice, bill, and the same in the languages the user gets mail in)',
      },
      from: text('Optional: part of the sender name or address'),
      with_files: { type: 'boolean', description: 'Only emails with attached files' },
      folder: { type: 'string', enum: ['inbox', 'spam'] },
    },
  },
  run: (agentId: string, request: ReadRequest) => Email.read(request),
};

export const openEmail: BotTool = {
  name: 'open_email',
  description:
    'Read one email in full by its id from read_email: headers, text, attachment names and the text of attached PDFs.',
  inputSchema: { type: 'object', required: ['id'], properties: { id: text('Email id from read_email') } },
  run: (agentId: string, email: { id?: string }) => Email.openEmail(email),
};

export const draftEmail: BotTool = {
  name: 'draft_email',
  description:
    'Write an email for the user. It appears in this chat as a card they can edit, then send with one click or keep in their Drafts. Nothing goes out until they press Send. During a routine it goes straight to their Drafts folder instead. To reply, pass reply_to with the email id and it threads correctly. To change the email that is still open in the chat, set change to true and pass only what changes.',
  inputSchema: {
    type: 'object',
    properties: {
      change: {
        type: 'boolean',
        description: 'Change the email still open in this chat instead of writing a new one',
      },
      files: {
        type: 'array',
        items: { type: 'string' },
        description: 'Optional: full paths of files to attach',
      },
      reply_to: text('Optional: id of the email being answered'),
      account: text('Address to write from (needed for a new email when several are connected)'),
      to: text('Recipient(s); defaults to the sender when replying'),
      cc: text('Optional'),
      bcc: text('Optional: people the others do not see'),
      subject: text('Optional when replying'),
      body: text('Plain text body. If the user has a signature, it is added by itself'),
    },
  },
  run: (agentId: string, email: CardRequest) =>
    routineRuns.has(agentId) ? Email.draft(email) : Email.propose(agentId, email),
};

export const saveEmailFiles: BotTool = {
  name: 'save_email_files',
  description: 'Save the files attached to an email into your own folder, so you can read or send them on.',
  inputSchema: {
    type: 'object',
    required: ['id'],
    properties: {
      id: text('Email id from read_email'),
      names: { type: 'array', items: { type: 'string' }, description: 'Optional: only these files' },
    },
  },
  run: (agentId: string, wish: { id?: string; names?: unknown }) => Email.saveFiles(agentId, wish),
};

export const showBills: BotTool = {
  name: 'show_bills',
  description:
    'Show the user bills that came by email: one card with the total, each bill with its file, amount and due day, and buttons to save or forward them. Find them with read_email (since, find, with_files), read each one with open_email, and take the amount and due day from the bill itself, never a guess. Leave out reminders for a bill that is already in the list.',
  inputSchema: {
    type: 'object',
    required: ['title', 'bills'],
    properties: {
      title: text('Short, like "Four bills in December"'),
      bills: {
        type: 'array',
        items: {
          type: 'object',
          required: ['id', 'sender', 'what', 'amount', 'currency'],
          properties: {
            id: text('Email id from read_email'),
            file: text('Name of the attached bill, needed when the email holds several PDFs'),
            sender: text('Who sent it, as a short name'),
            what: text('What it is, like "Invoice 2291" or "Internet, December"'),
            amount: { type: 'number', description: 'The total to pay, like 412.5' },
            currency: text('Like CHF or EUR'),
            due: text('Optional: last day to pay, like 2026-12-30'),
          },
        },
      },
    },
  },
  run: (agentId: string, bills: BillsRequest) => Email.showBills(agentId, bills),
};

export const showRealSpam: BotTool = {
  name: 'show_real_spam',
  description:
    'Show the user emails in their spam folder that are really meant for them. Look with read_email (folder "spam", hours 720) and open what might be real. An email is real when the user knows the sender, wrote to them before, or it answers something they did. A scam often pretends to be a bank, a parcel service or a shop: when in doubt, leave it out. The user decides what moves to the inbox.',
  inputSchema: {
    type: 'object',
    required: ['real'],
    properties: {
      real: {
        type: 'array',
        items: {
          type: 'object',
          required: ['id', 'why'],
          properties: {
            id: text('Email id from read_email'),
            why: text('One short sentence: how you know it is real'),
          },
        },
      },
    },
  },
  run: (agentId: string, finds: SpamRequest) => Email.showRealSpam(agentId, finds),
};
