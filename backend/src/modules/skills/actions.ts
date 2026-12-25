import * as Platform from '../../lib/platform.ts';
import { story, useVersion } from './history.ts';
import { fileOf, isSaved } from './repository.ts';
import { remove } from './saving.ts';
import type { SkillRequest, VersionRequest } from './types.ts';

const asked = ({ agentId, id }: SkillRequest) => [String(agentId || ''), String(id || '')] as const;

export const OPS = {
  'skill-story': (request: SkillRequest) => story(...asked(request)),
  'skill-open': (request: SkillRequest) => {
    if (!isSaved(...asked(request))) throw new Error('That skill is not there any more.');
    Platform.open(fileOf(...asked(request)));
  },
  'skill-remove': (request: SkillRequest) => {
    remove(...asked(request));
    return { ok: true };
  },
  'skill-use': (request: VersionRequest) => useVersion(...asked(request), request.key, !!request.undo),
};
