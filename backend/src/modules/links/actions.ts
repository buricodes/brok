import { previewOf } from './preview.ts';

const MOST_LINKS = 6;

export const OPS = {
  links: async ({ links = [] }: { links?: unknown[] }) => {
    const wanted = [...new Set((links || []).map(String))].slice(0, MOST_LINKS);
    const seen = await Promise.all(wanted.map(async link => [link, await previewOf(link)]));
    return { seen: Object.fromEntries(seen) };
  },
};
