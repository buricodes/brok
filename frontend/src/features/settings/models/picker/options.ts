import type { Brain, BrainWish, Models, Ollama, OpenModel } from '@shared/models.ts';
import { makerLogo, serviceLogo } from '../logos.ts';
import { APPS_GB } from '../local/memory.ts';

const MODEL_NOTES: Record<string, string> = {
  opus: 'Smartest, uses the plan fastest',
  sonnet: 'Strong at most work, lighter',
  haiku: 'Fast, for short jobs',
};
const MOST_SHOWN = 60;

export interface ModelOption {
  name: string;
  note?: string;
  logo: string;
  brain?: BrainWish;
  service?: string;
  isOff?: boolean;
}

export function planOptions({ claude, names }: Models): ModelOption[] {
  if (!claude)
    return [
      {
        isOff: true,
        name: 'Claude Code is not installed',
        note: 'Install it to use a Claude plan',
        logo: 'Claude',
      },
    ];
  return Object.entries(names).map(([model, name]) => ({
    brain: { via: 'plan', model },
    name,
    note: MODEL_NOTES[model],
    logo: 'Claude',
  }));
}

export const serverOptions = ({ server }: Models): ModelOption[] =>
  server.models.map(model => ({
    brain: { via: 'server', model },
    name: model,
    note: 'On your server',
    logo: 'LM Studio',
  }));

function foundNote({ ready, tools, wants }: OpenModel) {
  if (!ready) return `On this computer, but needs ${wants} to run`;
  if (!tools) return 'Cannot use tools, so a Bot could only chat';
  return 'Files, commands and reminders. No email, apps or browser';
}

const foundOptions = ({ found }: Models): ModelOption[] =>
  found.map(model => ({
    brain: { via: 'local', model: model.id, provider: model.source },
    isOff: !model.ready || !model.tools,
    name: model.id,
    note: foundNote(model),
    logo: makerLogo(model.id),
  }));

function localNote(tools: boolean, need: number, memory: number) {
  if (!tools) return 'Cannot use tools, so a Bot could only chat';
  return need > memory - APPS_GB ? `Uses tools. Tight on ${memory} GB` : 'Uses tools. Runs on this computer';
}

function ollamaOptions({ running, models, memGB }: Ollama): ModelOption[] {
  const ready = models.filter(model => model.ready);
  if (!running)
    return [
      { isOff: true, name: 'Ollama is not running', note: 'Open Ollama, then come back', logo: 'Ollama' },
    ];
  if (!ready.length)
    return [{ isOff: true, name: 'No open models yet', note: 'Download one below', logo: 'Ollama' }];
  return ready.map(({ id, tools, need }) => ({
    brain: { via: 'local', model: id },
    isOff: !tools,
    name: id,
    note: localNote(tools, need, memGB),
    logo: makerLogo(id),
  }));
}

export function localOptions(models: Models): ModelOption[] {
  const found = foundOptions(models);
  const others = ollamaOptions(models.ollama);
  return found.length ? [...found, ...others.filter(({ isOff, brain }) => !isOff || brain)] : others;
}

export const keyOptions = ({ keys, names }: Models, isMainBot: boolean): ModelOption[] =>
  keys.flatMap((key): ModelOption[] =>
    key.id === 'anthropic'
      ? Object.entries(names).map(([model, name]) => ({
          brain: { via: 'key', provider: 'anthropic', model },
          name,
          note: 'Anthropic',
          logo: 'Anthropic',
        }))
      : [
          {
            service: key.id,
            name: key.name,
            note: isMainBot
              ? 'Choose any model on your key'
              : 'Files, commands and web. No browser of its own',
            logo: serviceLogo(key.id),
          },
        ],
  );

export const serviceOptions = (service: string, models: string[], search: string): ModelOption[] =>
  models
    .filter(model => model.toLowerCase().includes(search.toLowerCase()))
    .slice(0, MOST_SHOWN)
    .map(model => ({
      brain: { via: 'key', provider: service, model },
      name: model,
      logo: serviceLogo(service),
    }));

export const isChosen = (current: Brain | null, brain?: BrainWish) =>
  !!current &&
  !!brain &&
  current.via === brain.via &&
  (brain.via === 'local' ? current.model === brain.model : current.model.includes(brain.model)) &&
  current.provider === (brain.provider ?? '');
