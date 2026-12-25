import '../helpers/as-mac.mjs';
import test, { after, before } from 'node:test';
import path from 'node:path';
import { startFakeClock, stopFakeClock } from '../helpers/fake-clock.mjs';
import { useRecording } from '../helpers/recording.mjs';
import { setEngineStage } from './stage.mjs';

process.env.TZ = 'Europe/London';
const stage = await setEngineStage();
const { db, Config } = {
  ...stage,
  Config: await import('../../backend/src/config/config.ts'),
};
const steady = text =>
  stage
    .steady(text)
    .replaceAll(new Date(HANDED_OVER).toLocaleString(), '1/6/2031, 10:00:00 am')
    .replace(/run: \S*docker exec/g, 'run: /usr/local/bin/docker exec');
const record = useRecording(path.join(import.meta.dirname, 'prompt-recorded.json'), steady);
const Prompt = await import('../../backend/src/modules/engine/prompt/index.ts');
const LOCAL = { via: 'local', lane: 'local', name: 'gpt-oss', where: 'on this Mac' };
const PLAN = { via: 'plan', lane: 'claude', name: 'Claude Opus', where: '' };
const HANDED_OVER = Date.UTC(2031, 5, 1, 9);

before(() => startFakeClock(Date.UTC(2031, 5, 3, 9)));
after(stopFakeClock);

const onSystem = platform => Object.defineProperty(process, 'platform', { value: platform });

test('a plain Bot gets the shared parts only', () => {
  onSystem('darwin');
  record('plain', Prompt.systemPrompt(db.agents.nova).split('\n\n'));
  record('local model', Prompt.systemPrompt(db.agents.nova, true, LOCAL).split('\n\n').slice(0, 4));
  record('plan model', Prompt.systemPrompt(db.agents.nova, false, PLAN).split('\n\n').slice(0, 3));
  record('without an id', Prompt.systemPrompt({ name: 'Someone' }).split('\n\n').slice(-3));
  onSystem('linux');
  record('on Linux', Prompt.systemPrompt(db.agents.nova).split('\n\n')[0]);
  onSystem('darwin');
});

test('the lead hears about the team and the Mac', () => {
  const about = () =>
    Prompt.systemPrompt(db.agents.brok)
      .split('\n\n')
      .filter(part => /team of Bots|own Mac|user's screen/.test(part));
  record('lead: with a quick model', about());
  Config.set({ apiProvider: 'anthropic', apiKey: '' });
  record('lead: without one', about());
  Config.set({ ...stage.model.settings });
});

test('everything a Bot has grown is in its place', () => {
  db.memories = [
    { id: 'm1', text: 'Likes tea', at: 1 },
    { id: 'm2', text: 'Maybe', status: 'proposed', at: 1 },
  ];
  Object.assign(db.agents.kim, {
    purpose: 'Notes',
    description: 'Be brief.',
    persona: 'Dry humour.',
    reachRules: 'Only on weekdays.',
    handover: { text: 'I was reading.', at: HANDED_OVER, recent: [] },
  });
  record('grown', Prompt.systemPrompt(db.agents.kim).split('\n\n'));
  record('grown: fresh', Prompt.systemPrompt(db.agents.kim, true).includes('I was reading.'));
});

test('a computer and Chrome add their own parts', () => {
  record('computer', Prompt.claudePrompt(db.agents.nova, false, PLAN, true).split('\n\n').at(-1));
  db.agents.nova.privateLogins = true;
  Config.set({ useChrome: true });
  record(
    'computer: own logins',
    Prompt.claudePrompt(db.agents.nova, false, PLAN, true).split('\n\n').slice(-2),
  );
  record('Chrome only', Prompt.claudePrompt(db.agents.nova, false, PLAN, false).split('\n\n').at(-1));
});
