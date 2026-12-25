import { haiku } from '../memory/index.ts';
import { beforeAfter } from './beforeAfter.ts';
import { candidatesFor } from './candidates.ts';
import { reportOf } from './report.ts';
import { memory, save } from './repository.ts';
import { sortNewNames } from './sortNames.ts';
import { factsOf, WRITE_SUMMARY } from './summaryPrompt.ts';
import { MINUTE_MS } from './time.ts';
import type { Candidate, Idea, StoredSummary, Summary, WrittenIdea, WrittenSummary } from './ideaTypes.ts';
import { objectIn } from './written.ts';

const WRITE_AGAIN_MS = 30 * MINUTE_MS;
const LEAST_ACTIVE_MINUTES = 20;
const MOST_IDEAS = 3;
const MOST_REASONS = 3;
const MOST_WINS = 2;
const SUMMARIES_KEPT = 30;
const GAINS = [
  { below: 15, text: '' },
  { below: 25, text: 'about 20m back' },
  { below: 35, text: 'about 30m back' },
  { below: 50, text: 'about 40m back' },
  { below: 75, text: 'about 1h back' },
  { below: 105, text: 'about 1h 30m back' },
];
const LARGEST_GAIN = 'about 2h back';

const shortText = (value: unknown, length: number) => String(value || '').slice(0, length);
const gainText = (minutes: number) => GAINS.find(gain => minutes < gain.below)?.text ?? LARGEST_GAIN;

function ideaFrom(written: WrittenIdea, candidate: Candidate): Idea {
  const isProtect = candidate.kind === 'protect';
  const gain = Math.max(0, Math.round(Number(written.gainMin) || 0));
  return {
    id: written.id,
    kind: candidate.kind,
    title: shortText(written.title, 80),
    body: shortText(written.body, 320),
    gainMin: isProtect ? 0 : gain,
    gainText: isProtect ? 'keep this' : gainText(gain),
    why: (written.why || []).slice(0, MOST_REASONS).map(reason => String(reason).slice(0, 140)),
    app: candidate.app || candidate.apps?.[0] || candidate.on,
    ranges: candidate.ranges || [],
  };
}

function offeredIdeas(written: WrittenIdea[], candidates: Candidate[]) {
  const offered = new Map(candidates.map(candidate => [candidate.id, candidate]));
  return written
    .filter(idea => offered.has(idea.id))
    .slice(0, MOST_IDEAS)
    .map(idea => ideaFrom(idea, offered.get(idea.id)!));
}

function withChoices(summary: StoredSummary): Summary {
  const choices = memory().ideas;
  const ideas = (summary.ideas || []).map(idea => ({
    ...idea,
    state: choices[idea.id]?.state || 'new',
    since: choices[idea.id]?.since || null,
  }));
  return { ...summary, ideas, beforeAfter: beforeAfter() };
}

const nothingYet = (day: string): Summary => ({
  at: Date.now(),
  date: day,
  headline: 'Not much tracked yet today.',
  line: '',
  wins: [],
  ideas: [],
});

function keep(day: string, summary: StoredSummary) {
  const { summaries } = memory();
  summaries[day] = summary;
  for (const old of Object.keys(summaries).sort().slice(0, -SUMMARIES_KEPT)) delete summaries[old];
  save();
}

export async function summaryOf(day: string, { fresh = false } = {}): Promise<Summary> {
  const last = memory().summaries[day];
  if (!fresh && last && Date.now() - last.at < WRITE_AGAIN_MS) return withChoices(last);
  await sortNewNames(day).catch(() => {});
  const report = reportOf(day);
  if (report.active < LEAST_ACTIVE_MINUTES) return nothingYet(day);
  const candidates = candidatesFor(report);
  const facts = JSON.stringify(factsOf(report, candidates));
  const answer = await haiku(WRITE_SUMMARY, facts).catch(() => '');
  const written = objectIn<WrittenSummary>(answer);
  const summary = {
    at: Date.now(),
    date: day,
    headline: shortText(written.headline, 400),
    line: shortText(written.line, 140),
    wins: (written.wins || []).slice(0, MOST_WINS).map(win => String(win).slice(0, 160)),
    ideas: offeredIdeas(written.ideas || [], candidates),
  };
  keep(day, summary);
  return withChoices(summary);
}
