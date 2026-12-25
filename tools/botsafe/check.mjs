import fs from 'node:fs';
import path from 'node:path';
import { copyNamed, DATABASE, filesIn, LIVE, readJson } from './places.mjs';

export function lostBetween(before, after) {
  const lost = [];
  const gone = (list, now, what) => {
    const ids = new Set(now.map(one => one.id));
    const missing = list.filter(one => one.id && !ids.has(one.id));
    if (missing.length) lost.push(`${missing.length} ${what}`);
  };
  for (const bot of Object.values(before.agents)) {
    const now = after.agents[bot.id];
    if (!now) {
      lost.push(`${bot.name}: the whole Bot`);
      continue;
    }
    for (const field of ['name', 'purpose', 'persona', 'sessionId'])
      if (bot[field] && !now[field]) lost.push(`${bot.name}: ${field}`);
    gone(before.transcripts[bot.id] || [], after.transcripts[bot.id] || [], `messages of ${bot.name}`);
  }
  gone(before.memories, after.memories, 'memories');
  for (const part of ['routines', 'tasks', 'skills'])
    for (const id of Object.keys(before[part] || {})) if (!after[part]?.[id]) lost.push(`${part}: ${id}`);
  return lost;
}

function lostFiles(copy) {
  const from = path.join(copy, 'data/bots');
  return filesIn(from)
    .map(file => path.relative(from, file))
    .filter(file => !fs.existsSync(path.join(LIVE, 'bots', file)));
}
function lostConversations(database) {
  const kept = new Set(
    filesIn(path.join(LIVE, 'claude-accounts'))
      .filter(file => file.endsWith('.jsonl'))
      .map(file => path.basename(file, '.jsonl')),
  );
  return Object.values(database.agents).filter(bot => bot.sessionId && !kept.has(bot.sessionId));
}

if (import.meta.main ?? process.argv[1] === import.meta.filename) {
  const copy = copyNamed(process.argv[2]);
  const now = readJson(path.join(LIVE, DATABASE));
  const lost = lostBetween(readJson(path.join(copy, 'data', DATABASE)), now);
  for (const bot of lostConversations(now)) lost.push(`${bot.name}: the file of its current conversation`);
  const files = lostFiles(copy);
  if (files.length)
    console.log(`Look at these, a Bot may have tidied up itself:\n${files.slice(0, 20).join('\n')}`);
  console.log(lost.length ? `LOST:\n${lost.join('\n')}` : 'Nothing is lost. Every Bot is complete.');
  process.exit(lost.length ? 1 : 0);
}
