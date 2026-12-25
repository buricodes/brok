interface SuggestedModel {
  id: string;
  gb: number;
  need: number;
  note: string;
}

export const CATALOGUE: SuggestedModel[] = [
  { id: 'gpt-oss:20b', gb: 13.8, need: 16, note: 'OpenAI, good with tools' },
  { id: 'qwen3:30b', gb: 18.6, need: 21, note: 'Alibaba, strong all round' },
  { id: 'qwen3:8b', gb: 5.2, need: 8, note: 'Alibaba, quick for simple routines' },
  { id: 'qwen3-coder:30b', gb: 18.6, need: 21, note: 'Alibaba, made for code' },
  { id: 'gpt-oss:120b', gb: 65, need: 70, note: 'OpenAI, for much bigger machines' },
];

const GROWTH_WHEN_LOADED = 1.08;
const ROOM_FOR_THE_CHAT = 2;

export const memoryNeeded = (gb: number) =>
  CATALOGUE.find(model => model.gb === gb)?.need ?? Math.ceil(gb * GROWTH_WHEN_LOADED + ROOM_FOR_THE_CHAT);
