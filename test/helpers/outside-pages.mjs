import { EventEmitter } from 'node:events';
import https from 'node:https';
import { syncBuiltinESMExports } from 'node:module';
import { Readable } from 'node:stream';

export function useOutsidePages(pageAt) {
  https.get = (url, options, answer) => {
    const request = Object.assign(new EventEmitter(), { destroy() {} });
    const { status = 200, text = '' } = pageAt(url.href);
    const response = Object.assign(Readable.from([Buffer.from(text)]), { statusCode: status, headers: {} });
    queueMicrotask(() => answer(response));
    response.on('end', () => request.emit('close'));
    return request;
  };
  syncBuiltinESMExports();
}
