import { askApple } from './ask.ts';
import { text } from '../../../lib/toolInput.ts';

interface Labelled {
  label?: string;
  value: string;
}
export interface Contact {
  name?: string;
  nickname?: string;
  organisation?: string;
  jobTitle?: string;
  phones: Labelled[];
  emails: Labelled[];
  addresses: string[];
  birthday?: string;
}

const describeLabelled = (kind: string, { label, value }: Labelled) =>
  `- ${kind}${label ? ` (${label})` : ''}: ${value}`;

function describeContact(contact: Contact) {
  const name = contact.name || contact.organisation || '(no name)';
  return [
    `## ${name}${contact.nickname ? ` (${contact.nickname})` : ''}`,
    [contact.jobTitle, contact.organisation].filter(Boolean).join(', '),
    ...contact.phones.map(phone => describeLabelled('phone', phone)),
    ...contact.emails.map(email => describeLabelled('email', email)),
    ...contact.addresses.map(address => `- address: ${address}`),
    contact.birthday && `- birthday: ${contact.birthday.replace(/^--/, '')}`,
  ]
    .filter(Boolean)
    .join('\n');
}

async function findContact(agentId: string, { query }: { query: string }) {
  const contacts = await askApple<Contact[]>('contacts', { query: String(query) }, 'contacts');
  if (!contacts.length) return `Nobody in Contacts matches "${query}".`;
  return contacts.map(describeContact).join('\n\n');
}

export const TOOLS = [
  {
    name: 'find_contact',
    description:
      "Look someone up in the user's Contacts by name, email or phone number. Returns phones, emails, addresses, company and birthday. Use before writing to or about someone when you need their details.",
    inputSchema: {
      type: 'object',
      required: ['query'],
      properties: { query: text('Name, email address or phone number') },
    },
    run: findContact,
  },
];
