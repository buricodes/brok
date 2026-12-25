import dns from 'node:dns/promises';
import type { Provider } from './types.ts';

type ProviderId =
  | 'google'
  | 'google-work'
  | 'icloud'
  | 'yahoo'
  | 'aol'
  | 'fastmail'
  | 'zoho'
  | 'microsoft'
  | 'microsoft-work'
  | 'proton'
  | 'other';
const PROVIDERS: Record<ProviderId, Provider> = {
  google: {
    name: 'Gmail',
    imap: ['imap.gmail.com', 993],
    page: 'https://myaccount.google.com/apppasswords',
    squash: true,
    steps: [
      'Make sure 2-Step Verification is on for this Google account.',
      'On the Google page I opened, sign in to this account and create an app password called Brok.',
      'Copy the 16 letter code Google shows and paste it into the secure box.',
    ],
    refused:
      'Google refused it. Check it was the 16 letter app password (not the normal password) and that it was made while signed in to this exact account.',
  },
  'google-work': {
    name: 'Google Workspace',
    imap: ['imap.gmail.com', 993],
    page: 'https://myaccount.google.com/apppasswords',
    squash: true,
    mailKind: 'Google',
    steps: [
      'Make sure 2-Step Verification is on for this work account.',
      'On the Google page I opened, sign in to this account and create an app password called Brok.',
      'Copy the 16 letter code and paste it into the secure box.',
      'If Google says the setting is not available, your company has switched app passwords off. Close the box and I will use Apple Mail instead.',
    ],
    refused:
      'Google refused it. Either it was not an app password, or the company blocks them. If app passwords are not available, connect it through Apple Mail instead (call connect_email again with via "apple_mail").',
  },
  icloud: {
    name: 'iCloud Mail',
    imap: ['imap.mail.me.com', 993],
    page: 'https://account.apple.com/account/manage',
    steps: [
      'On the Apple Account page I opened, go to Sign-In and Security, then App-Specific Passwords.',
      'Create one called Brok.',
      'Copy the code and paste it into the secure box.',
    ],
    refused:
      'Apple refused it. It needs an app specific password from account.apple.com, not the Apple Account password.',
  },
  yahoo: {
    name: 'Yahoo Mail',
    imap: ['imap.mail.yahoo.com', 993],
    page: 'https://login.yahoo.com/account/security',
    squash: true,
    steps: [
      'On the Yahoo security page I opened, choose Generate app password and call it Brok.',
      'Copy the code and paste it into the secure box.',
    ],
    refused: 'Yahoo refused it. It needs a generated app password, not the normal password.',
  },
  aol: {
    name: 'AOL Mail',
    imap: ['imap.aol.com', 993],
    page: 'https://login.aol.com/account/security',
    squash: true,
    steps: [
      'On the AOL security page I opened, choose Generate app password and call it Brok.',
      'Copy the code and paste it into the secure box.',
    ],
    refused: 'AOL refused it. It needs a generated app password, not the normal password.',
  },
  fastmail: {
    name: 'Fastmail',
    imap: ['imap.fastmail.com', 993],
    page: 'https://app.fastmail.com/settings/security',
    steps: [
      'In the Fastmail settings I opened, go to Privacy and Security, then Manage app passwords.',
      'Create one called Brok with mail (IMAP) access.',
      'Copy it and paste it into the secure box.',
    ],
    refused: 'Fastmail refused it. It needs an app password with IMAP access.',
  },
  zoho: {
    name: 'Zoho Mail',
    page: 'https://accounts.zoho.com/home#security/app_password',
    askHost: true,
    steps: [
      'On the Zoho page I opened, create an app password called Brok.',
      'Make sure IMAP access is on in Zoho Mail settings.',
      'Paste the app password into the secure box.',
    ],
    refused: 'Zoho refused it. Use an app password and check IMAP is switched on in Zoho Mail settings.',
  },
  microsoft: {
    name: 'Outlook',
    route: 'mail',
    mailKind: 'Outlook.com',
    why: 'Microsoft no longer lets apps read mail with a password, so this one goes through Apple Mail, which signs in the proper Microsoft way.',
  },
  'microsoft-work': {
    name: 'Microsoft 365',
    route: 'mail',
    mailKind: 'Microsoft Exchange',
    why: 'Work Microsoft accounts only allow the official Microsoft sign in, so this one goes through Apple Mail, which handles that sign in and any company approval.',
  },
  proton: {
    name: 'Proton Mail',
    route: 'mail',
    why: 'Proton encrypts mail end to end, so it needs Proton Mail Bridge.',
    steps: [
      'Install Proton Mail Bridge from proton.me/mail/bridge and sign in.',
      'In Bridge, choose to set up Apple Mail for this address.',
      'Open the Mail app once, then tell me it is done.',
    ],
  },
  other: {
    name: 'email',
    askHost: true,
    steps: [
      'Use your normal email password.',
      'If your provider has 2 step sign in, make an app password in its security settings and use that instead.',
      'Add the incoming mail server if you know it; otherwise I will find it.',
    ],
    refused:
      'The mail server refused the password. If the provider uses 2 step sign in, it needs an app password. If it is a work account that uses a company sign in page, connect it through Apple Mail instead (call connect_email again with via "apple_mail").',
  },
};

const BY_DOMAIN: [RegExp, ProviderId][] = [
  [/^(gmail|googlemail)\.com$/, 'google'],
  [/^(icloud|me|mac)\.com$/, 'icloud'],
  [/^(outlook|hotmail|live|msn)\./, 'microsoft'],
  [/^(yahoo|ymail|rocketmail)\./, 'yahoo'],
  [/^(aol|aim)\./, 'aol'],
  [/^fastmail\./, 'fastmail'],
  [/^zoho(mail)?\./, 'zoho'],
  [/^(proton\.me|protonmail\.(com|ch)|pm\.me)$/, 'proton'],
];
const BY_MAIL_SERVER: [RegExp, ProviderId][] = [
  [/google(mail)?\.com$/, 'google-work'],
  [/(outlook\.com|office365\.us)$/, 'microsoft-work'],
  [/(icloud|me)\.com$/, 'icloud'],
  [/messagingengine\.com$/, 'fastmail'],
  [/zoho/, 'zoho'],
  [/protonmail\.ch$/, 'proton'],
  [/yahoodns\.net$/, 'yahoo'],
];

async function detect(address: string): Promise<ProviderId> {
  const domain = address.split('@')[1]!;
  for (const [pattern, provider] of BY_DOMAIN) if (pattern.test(domain)) return provider;
  const servers = await dns.resolveMx(domain).catch(() => []);
  for (const { exchange } of servers)
    for (const [pattern, provider] of BY_MAIL_SERVER)
      if (pattern.test(exchange.toLowerCase())) return provider;
  return 'other';
}
export const providerOf = async (address: string) => PROVIDERS[await detect(address)];
