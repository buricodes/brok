import type { Action, AppAction, AskRequest, ToolInput } from './types.ts';

type Description = Pick<AskRequest, 'command' | 'summary'>;

const INPUT_LENGTH = 300;
const APP_INPUT_LENGTH = 1200;

const nameInWords = (name: string) => name.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ');
const asText = (value: unknown) => (typeof value === 'string' ? value : JSON.stringify(value));
const inWords = (input: ToolInput) =>
  Object.entries(input || {})
    .map(([name, value]) => `${nameInWords(name)}: ${asText(value)}`)
    .join('\n')
    .slice(0, APP_INPUT_LENGTH);

const describeAppAction = (app: AppAction, input: ToolInput): Description => ({
  command: inWords(input),
  summary: `${app.does.charAt(0).toUpperCase()}${app.does.slice(1)} in ${app.name}`,
});

export function describeAction({ tool, input, app }: Action): Description {
  if (app) return describeAppAction(app, input);
  const file = input.file_path;
  if (tool === 'Bash')
    return { command: input.command as string, summary: (input.description as string) || 'Run a command' };
  if (tool === 'Write') return { command: `write ${file}`, summary: `Create or overwrite ${file}` };
  if (tool === 'Edit' || tool === 'MultiEdit') return { command: `edit ${file}`, summary: `Edit ${file}` };
  return {
    command: `${tool} ${JSON.stringify(input).slice(0, INPUT_LENGTH)}`,
    summary: `Use ${tool.replace(/^mcp__([^_]+)__/, '$1: ')}`,
  };
}
