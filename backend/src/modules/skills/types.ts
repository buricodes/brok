export interface SkillFile {
  name: string;
  description: string;
  body: string;
}
export interface Skill extends SkillFile {
  id: string;
  mtime: number;
}

export interface NewSkill {
  name: unknown;
  description?: unknown;
  content?: unknown;
}
export interface SavedSkill {
  name: string;
  description: string;
  content: unknown;
  sourcePath: string;
}

export interface SkillVersion {
  key: number;
  at: number;
  body: string;
}
export interface SkillRequest {
  agentId?: unknown;
  id?: unknown;
}
export interface VersionRequest extends SkillRequest {
  key?: unknown;
  undo?: unknown;
}
