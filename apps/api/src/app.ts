import rateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyInstance } from 'fastify';
import type { Reader } from './reader.ts';

interface Options {
  read: Reader;
  requestsPerMinute: number;
  logger?: boolean;
  /** Takes the address of a visitor from the header that the proxy sets. */
  isBehindProxy?: boolean;
}

const body = {
  type: 'object',
  required: ['url'],
  additionalProperties: false,
  properties: { url: { type: 'string', minLength: 8, maxLength: 2000, pattern: '^https?://' } },
} as const;

export async function createApp(options: Options): Promise<FastifyInstance> {
  const { read, requestsPerMinute, logger = false, isBehindProxy = false } = options;
  const app = Fastify({
    trustProxy: isBehindProxy,
    // What people check is their own business: the address of a page is never written down.
    logger: logger ? { serializers: { req: ({ method, url }) => ({ method, url }) } } : false,
    bodyLimit: 4096,
    ajv: { customOptions: { removeAdditional: false, coerceTypes: false } },
  });
  await app.register(rateLimit, { max: requestsPerMinute, timeWindow: '1 minute' });

  app.setErrorHandler((error: Error & { statusCode?: number }, request, reply) => {
    const status = error.statusCode ?? 500;
    if (status >= 500) request.log.error(error);
    const message = status >= 500 ? 'The page could not be opened.' : error.message;
    return reply.code(status).send({ error: { message } });
  });

  app.get('/api/health', () => ({ status: 'ok' }));

  app.post<{ Body: { url: string } }>(
    '/api/pages',
    { schema: { body } },
    async (request, reply) => {
      reply.header('cache-control', 'no-store');
      return read(request.body.url);
    },
  );

  return app;
}
