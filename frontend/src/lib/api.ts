import type { ZodType } from 'zod';
import { failureSchema } from '@shared/answer.ts';

const UNKNOWN_PROBLEM = 'Something went wrong';

async function readAnswer<Answer>(response: Response, schema: ZodType<Answer>): Promise<Answer> {
  const answer: unknown = await response.json().catch(() => ({}));
  const failure = failureSchema.safeParse(answer);
  if (failure.success) throw new Error(failure.data.error);
  if (!response.ok) throw new Error(UNKNOWN_PROBLEM);
  return schema.parse(answer);
}

export async function getFromBrok<Answer>(address: string, schema: ZodType<Answer>) {
  return readAnswer(await fetch(address), schema);
}

export async function postToBrok<Answer>(address: string, input: object, schema: ZodType<Answer>) {
  const response = await fetch(address, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
  return readAnswer(response, schema);
}

export const callBrok = <Answer>(action: string, input: object, schema: ZodType<Answer>) =>
  postToBrok(`/brok/app/${action}`, input, schema);

export async function pictureFromBrok(address: string) {
  const answer = await fetch(address).catch(() => null);
  return answer?.status === 200 ? answer.blob() : null;
}

export async function isMissing(address: string) {
  const answer = await fetch(address, { headers: { range: 'bytes=0-0' } }).catch(() => null);
  return !!answer && !answer.ok;
}

export async function putFile(address: string, file: Blob) {
  const answer = await fetch(address, { method: 'PUT', body: file });
  return answer.ok;
}

interface FileUpload {
  signal: AbortSignal;
  onProgress: (share: number) => void;
}

export const putFileWithProgress = (address: string, file: File, { signal, onProgress }: FileUpload) =>
  new Promise<void>((resolve, reject) => {
    const fail = () => reject(new Error(UNKNOWN_PROBLEM));
    if (signal.aborted) return fail();
    const request = new XMLHttpRequest();
    signal.addEventListener('abort', () => request.abort(), { once: true });
    request.open('PUT', address);
    request.upload.onprogress = ({ lengthComputable, loaded, total }) => {
      if (lengthComputable) onProgress(loaded / total);
    };
    request.onload = () => (request.status === 200 ? resolve() : fail());
    request.onerror = request.onabort = fail;
    request.send(file);
  });
