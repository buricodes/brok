import type { ToolInput } from './types.ts';

interface Folders {
  freely: (agentId: string, tool: string, input: ToolInput) => Promise<ToolInput | null>;
  keepBefore: (agentId: string, tool: string, input: ToolInput) => Promise<unknown>;
  asked: (agentId: string, tool: string, input: ToolInput, isAllowed: boolean) => void;
}

let folders: Folders | null = null;

export const useFolders = (given: Folders) => {
  folders = given;
};
export const freely = async (agentId: string, tool: string, input: ToolInput) =>
  folders?.freely(agentId, tool, input).catch(() => null) ?? null;
export const keepBefore = async (agentId: string, tool: string, input: ToolInput) =>
  folders?.keepBefore(agentId, tool, input).catch(() => null);
export const noteAsked = (agentId: string, tool: string, input: ToolInput, isAllowed: boolean) =>
  folders?.asked(agentId, tool, input, isAllowed);
