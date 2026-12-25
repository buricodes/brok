import type { Routine } from '../types.ts';
import { MOST_MINUTES } from './computer.ts';

export const TAG = '[Brok lighter routine]';

export const writingWords = (routine: Routine) =>
  `${TAG} The user wants your routine “${routine.name}” to use less of their plan. Today you open the same pages yourself on every run. Write a script that fetches them without AI, so on later runs you only read what is new.

This is the routine, for reference only. Do not carry it out now:
<routine>
${routine.prompt}
</routine>

Use your memories, skills and files to see which pages and searches you really look at. Then write one Python 3 script and hand it over with save_fetch_script (routine_id "${routine.id}"). It runs on your own computer, signed in as you are, with the standard library only plus this helper:
from brokweb import Page
with Page('https://example.com', wait=2) as p: p.wait_for('article'); p.scroll(3); rows = p.js("[...document.querySelectorAll('article')].map(a => ({...}))")
Page also has open(url, wait) to go to the next page in the same tab. p.js returns plain values and may await.

Rules for the script:
- It only reads. It never posts, likes, follows, sends, signs in, or changes anything.
- It prints one JSON list and nothing else: [{"id": "stable id or link", "text": "the full text", "url": "...", "by": "...", and any numbers you judge by}].
- It finishes within ${MOST_MINUTES} minutes. If one page fails, skip it and carry on. If every page fails, let it raise an error.
- No clever filtering by meaning. Leave that to you, later.

save_fetch_script runs it straight away and tells you what it found. Fix it until the items are right. If these pages cannot be fetched like this, say so in one line and stop. Do not message or notify the user.`;
