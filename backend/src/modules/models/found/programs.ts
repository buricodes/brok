import { MAC } from '../../../lib/platform.ts';
import { findProgram } from './places.ts';
import type { OnDisk, Program, Runnable } from './types.ts';

const HERE = '127.0.0.1';

const PROGRAMS: Program[] = [
  {
    name: 'llama.cpp',
    file: 'llama-server',
    runs: ({ weights }) => weights === 'gguf',
    start: ({ file, id }, { port, room }) => [
      ...['--model', file, '--alias', id, '--jinja', '--parallel', '1', '--ctx-size', String(room)],
      ...['--host', HERE, '--port', String(port)],
    ],
    settings: key => ({ LLAMA_API_KEY: key }),
  },
  {
    name: 'Fermion',
    file: 'fermion',
    runs: ({ library }) => library === 'fermion',
    start: ({ repository, folder, id }, { port, key, room }) => [
      ...['serve', repository || folder, '--served-model-name', id, '--ctx', String(room)],
      ...['--host', HERE, '--port', String(port), '--api-key', key],
    ],
  },
  {
    name: 'MLX',
    file: 'mlx_lm.server',
    runs: ({ weights, library }) => MAC && weights === 'safetensors' && library !== 'fermion',
    start: ({ folder }, { port }) => ['--model', folder, '--host', HERE, '--port', String(port)],
    nameFor: ({ folder }) => folder,
  },
];

export const programFor = (model: OnDisk) => PROGRAMS.find(program => program.runs(model));

export function runnable(model: OnDisk): Runnable | null {
  const program = programFor(model);
  const file = program && findProgram(program.file);
  return file ? { model, program, file } : null;
}
