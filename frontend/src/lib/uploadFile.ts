import { z } from 'zod';
import { callBrok, putFile } from './api.ts';

const placeSchema = z.object({ token: z.string(), url: z.string() });
const uploadedSchema = z.object({ path: z.string() });

export async function uploadFile(
  agentId: string,
  file: File,
  problem = `Could not add ${file.name}. Try it again.`,
) {
  const { token, url } = await callBrok(
    'upload-begin',
    { agentId, name: file.name, size: file.size },
    placeSchema,
  );
  if (!(await putFile(new URL(url, location.origin).pathname, file))) throw new Error(problem);
  return callBrok('upload-done', { token }, uploadedSchema);
}
