#!/usr/bin/env node
const given = process.argv.slice(2);
const tell = value => process.stdout.write(JSON.stringify(value));
const USAGE = [
  'Current session: 14% used · resets 9pm (Europe/London)',
  'Current week (all models): 40% used · resets Dec 30 at 9am (Europe/London)',
];

if (given[0] === 'auth' && given[1] === 'status')
  tell({ loggedIn: !process.env.FAKE_SIGNED_OUT, email: 'sam@example.com', subscriptionType: 'max' });
if (given.includes('/usage')) tell({ result: USAGE.join('\n') });
