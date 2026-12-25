declare module 'ws' {
  import type { IncomingMessage } from 'node:http';
  import type { Duplex } from 'node:stream';

  export interface SocketClient {
    readonly readyState: number;
    send(data: string | Uint8Array): void;
    close(code?: number): void;
    on(event: 'message', listener: (data: Buffer<ArrayBuffer>, isBinary: boolean) => void): void;
    on(event: 'close' | 'error', listener: () => void): void;
  }

  export class WebSocketServer {
    constructor(options: { noServer: true });
    handleUpgrade(
      request: IncomingMessage,
      socket: Duplex,
      head: Buffer,
      ready: (client: SocketClient) => void,
    ): void;
  }
}
