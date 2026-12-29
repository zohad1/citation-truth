import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from '../apps/api/src/app.ts';
import { createArchive } from '../apps/api/src/archive.ts';
import { createDownloader } from '../apps/api/src/download.ts';
import { isPublic } from '../apps/api/src/guard.ts';
import { createReader, withMemory } from '../apps/api/src/reader.ts';

/** The same server as `apps/api`, as one function on Vercel. */
const download = createDownloader(isPublic);
const read = withMemory(createReader(download, createArchive(download)));
const app = await createApp({ read, requestsPerMinute: 60, logger: true, isBehindProxy: true });
await app.ready();

export default (request: IncomingMessage, response: ServerResponse) => {
  app.server.emit('request', request, response);
};
