import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query';
import { computerViewSchema } from '@shared/botComputer.ts';
import { backgroundSchema, botFilesSchema, botSkillsSchema } from '@shared/sidePanel.ts';
import { callBrok } from '@/lib/api.ts';
import { computerAddress } from '@/lib/computerAddress.ts';
import { wordsOf } from '@/lib/saving.ts';
import type { SideContent, SideNews } from './sidePanel.ts';

export const SIDE_CONTENT = 'side-content';

async function loadComputer(agentId: string) {
  try {
    const { vncUrl } = await callBrok('box', { agentId, wake: true }, computerViewSchema);
    return { address: computerAddress(vncUrl), problem: '' };
  } catch (problem) {
    return { address: '', problem: wordsOf(problem) };
  }
}

async function loadContent({ tab, bot, opening }: SideNews): Promise<SideContent> {
  const about = { bot, opening };
  const agentId = bot.id;
  switch (tab) {
    case 'computer':
      return { tab, ...about, ...(await loadComputer(agentId)) };
    case 'library': {
      const nothing = { files: [] };
      const { files } = await callBrok('bot-files', { agentId }, botFilesSchema).catch(() => nothing);
      return { tab, ...about, files };
    }
    case 'background': {
      const nothing = { items: [] };
      const { items } = await callBrok('background', { agentId }, backgroundSchema).catch(() => nothing);
      return { tab, ...about, items };
    }
    case 'info': {
      const nothing = { skills: [] };
      if (bot.isRoom) return { tab, ...about, ...nothing };
      const { skills } = await callBrok('skill-files', { agentId }, botSkillsSchema).catch(() => nothing);
      return { tab, ...about, skills };
    }
  }
}

export function useSideContent(news?: SideNews) {
  const { data } = useQuery({
    queryKey: [SIDE_CONTENT, news?.opening],
    queryFn: news ? () => loadContent(news) : skipToken,
    placeholderData: keepPreviousData,
    staleTime: Infinity,
    gcTime: 0,
  });
  return data;
}
