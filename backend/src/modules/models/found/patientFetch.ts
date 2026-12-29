import http from 'node:http';
import { Readable } from 'node:stream';

interface Sent {
  method: string;
  headers: Record<string, string>;
  body: string;
  signal?: AbortSignal;
}

export const patientFetch = (address: string, { body, ...options }: Sent) =>
  new Promise<Response>((resolve, reject) => {
    const request = http.request(address, options, answer =>
      resolve(new Response(Readable.toWeb(answer) as never, { status: answer.statusCode })),
    );
    request.once('error', reject).end(body);
  });
