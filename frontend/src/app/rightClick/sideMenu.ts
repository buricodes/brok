import { foldAway } from '../actions/foldAway.ts';
import { showPlace } from '../actions/places.ts';
import { chatStore } from '../state/chatStore.ts';
import { note } from '../state/note.ts';
import { deletes, send, type Menu } from './entries.tsx';

function skillMenu(skill: HTMLElement): Menu {
  const { botId: agentId } = chatStore.state;
  const id = skill.dataset.botSkill;
  return {
    title: skill.querySelector('b')?.textContent ?? '',
    items: [
      { label: 'Open', icon: 'open', run: () => showPlace('skill', { agentId, item: id }) },
      deletes('Delete skill', async () => {
        await send('skill-remove', { agentId, id });
        await foldAway(skill);
        note('Skill deleted');
      }),
    ],
  };
}

export function sideMenu(target: Element): Menu | null {
  const kept = target.closest('[data-kept-thing]')?.querySelector<HTMLElement>('[data-remove-kept]');
  if (kept) return { title: 'Background', items: [deletes('Delete', () => kept.click())] };
  const skill = target.closest<HTMLElement>('[data-bot-skill]');
  return skill && skillMenu(skill);
}
