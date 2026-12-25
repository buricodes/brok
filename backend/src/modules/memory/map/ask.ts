import { haiku, jsonIn } from '../quickModel.ts';
import type { MapNode } from '../types.ts';
import { graph } from './index.ts';

interface Answer {
  answer?: unknown;
  ids?: unknown;
}

const DETAIL_LENGTH = 110;
const SYSTEM = [
  "You are Brok, the user's team lead, looking at the map of everything the user's Bots know.",
  'Answer the question from the map below in one to three short spoken sentences, warm and direct, UK English, never use dashes. If the map does not cover it, say so plainly.',
  'Then pick the map entries that matter most for the answer (at most 25).',
  'Reply with JSON only: {"answer": "...", "ids": [numbers]}',
].join(' ');

function lineOf({ type, name, detail, purpose }: MapNode, index: number) {
  const about = String(detail || purpose || '').replace(/\s+/g, ' ');
  return `${index}|${type}|${name}|${about.slice(0, DETAIL_LENGTH)}`;
}

function answerIn(said: string): Answer {
  try {
    return jsonIn(said) as Answer;
  } catch {
    return {};
  }
}

export async function ask(asked: unknown) {
  const question = String(asked || '').trim();
  if (!question) throw new Error('Ask something first.');
  const { nodes } = graph();
  const entries = nodes.map(lineOf).join('\n');
  const said = await haiku(
    SYSTEM,
    `Map entries (index|type|name|detail):\n${entries}\n\nQuestion: ${question}`,
  );
  const { answer, ids } = answerIn(said);
  const chosen = (Array.isArray(ids) ? ids : []).map(index => nodes[Number(index)]);
  return {
    answer: String(answer || said || 'I could not work that out.').trim(),
    ids: chosen.filter(node => !!node).map(({ id }) => id),
  };
}
