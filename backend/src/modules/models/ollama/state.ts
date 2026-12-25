import * as Config from '../../../config/config.ts';
import { CATALOGUE, memoryNeeded } from './catalogue.ts';
import { currentDownload } from './download.ts';
import { look } from './server.ts';

export async function state() {
  const { running, version, models } = await look();
  const suggested = CATALOGUE.map(suggestion => ({
    ...suggestion,
    ready: models.some(model => model.id === suggestion.id),
    tools: true,
  }));
  const others = models
    .filter(model => model.thinks && !CATALOGUE.some(suggestion => suggestion.id === model.id))
    .map(({ id, gb, tools }) => ({
      id,
      gb,
      need: memoryNeeded(gb),
      note: 'Already on this computer',
      ready: true,
      tools,
    }));
  return {
    running,
    version,
    memGB: Config.machine().memGB,
    models: [...suggested, ...others],
    pull: currentDownload(),
  };
}
