import * as Files from '../../lib/files.ts';
import { PORT } from '../../lib/rpc.ts';
import { onCall } from './service.ts';

const ADDRESS = `http://127.0.0.1:${PORT}`;

type Upload = Parameters<typeof Files.begin>[0];
type Chunk = Parameters<typeof Files.chunk>[0];
interface Read {
  path: string;
  offset: number;
  length?: number;
}

onCall('BeginAttachmentUpload', (upload: Upload) => Files.begin(upload, ADDRESS));
onCall('CompleteAttachmentUpload', ({ uploadToken }: { uploadToken: string }) => Files.complete(uploadToken));
onCall('AbortAttachmentUpload', () => ({}));
onCall('UploadAgentAttachmentChunk', (chunk: Chunk) => Files.chunk(chunk));
onCall('ResolveAttachmentReads', ({ paths }: { paths: string[] }) => ({
  reads: paths.map(path => Files.readUrl(path, ADDRESS)),
}));
onCall('ReadAgentAttachmentChunk', ({ path, offset, length }: Read) => Files.readChunk(path, offset, length));
