import { call } from './account/call.ts';
import { FileGone, SignedOut } from './account/errors.ts';
import { HOST } from './kinds.ts';
import { markSignedOut, saveAndTell } from './repository.ts';
import type { CallOptions, GoogleFile } from './types.ts';

export async function askGoogle<Answer>(
  file: GoogleFile,
  path: string,
  options?: CallOptions,
): Promise<Answer> {
  try {
    return await call(file.account, HOST[file.kind], path, options);
  } catch (error) {
    if (error instanceof SignedOut) {
      markSignedOut(file.account);
      saveAndTell();
      throw new Error(
        'Google has signed the user out. Ask them to pick the file again in Settings, Google files.',
      );
    }
    if (error instanceof FileGone) {
      file.gone = true;
      saveAndTell();
    }
    throw error;
  }
}
