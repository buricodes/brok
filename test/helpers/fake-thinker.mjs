#!/usr/bin/env node
import fs from 'node:fs';

const given = process.argv.slice(2);
const isQuestion = given[given.indexOf('--output-format') + 1] === 'text' && given[0] !== 'auth';
const prompt = isQuestion ? fs.readFileSync(0, 'utf8') : '';
const said = prompt.split('<text>').at(-1);
const tell = value => process.stdout.write(JSON.stringify(value));

const HELPERS = {
  helpers: [
    { id: 'quill', because: 'answer every order by email' },
    {
      name: 'Rosie — <b>',
      purpose: 'Keeps the plants — alive',
      what: 'You get a note when a plant needs water.',
      first: 'List every plant you own',
      needs: ['calendar', 'bank'],
      because: 'water forty plants',
    },
    { id: 'quill', because: '' },
    { name: 'Nameless' },
  ],
  ask: '',
};

if (given[0] === 'auth') tell({ loggedIn: true, email: 'sam@example.com', subscriptionType: 'max' });
else if (!isQuestion) await import('./fake-claude.mjs');
else if (/fill(s)? their week/.test(prompt)) {
  if (/vague/.test(said)) tell({ helpers: [], ask: 'What did you do too often last week?' });
  else if (!/broken/.test(said)) tell(HELPERS);
} else if (/requests one person made/.test(prompt))
  tell({
    ideas: [
      {
        id: 'prep',
        requests: [1, 2, 3],
        title: 'You ask about meetings a lot',
        text: 'Prep would have it ready.',
      },
      { id: 'trim', requests: [4, 99], title: 'Too little proof', text: 'Trim would look.' },
      { id: 'nobody', requests: [1, 2], title: 'Unknown', text: 'Unknown.' },
    ],
  });
