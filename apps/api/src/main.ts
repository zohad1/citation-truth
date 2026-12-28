import { createApp } from './app.ts';
import { createArchive } from './archive.ts';
import { createDownloader } from './download.ts';
import { isPublic } from './guard.ts';
import { createReader, withMemory } from './reader.ts';

const { PORT = '3001', HOST = '127.0.0.1' } = process.env;

const download = createDownloader(isPublic);
const read = withMemory(createReader(download, createArchive(download)));
const app = await createApp({ read, requestsPerMinute: 60, logger: true });
await app.listen({ port: Number(PORT), host: HOST });
