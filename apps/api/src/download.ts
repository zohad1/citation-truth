import { Agent, request } from 'undici';
import { checkUrl, guardedLookup, type IsAllowed, NotAllowed } from './guard.ts';
import type { Closed } from './page.ts';

const REDIRECTS = 5;
const LARGEST = 8_000_000;
const HEADERS = {
  'user-agent': 'Mozilla/5.0 (compatible; CitationChecker/1.0)',
  accept: 'text/html,application/xhtml+xml,application/pdf,text/plain;q=0.9,*/*;q=0.5',
  'accept-language': 'en,*;q=0.5',
};

export interface Download {
  url: string;
  type: string;
  body: Uint8Array<ArrayBuffer>;
}

export class Unread extends Error {
  readonly reason: Closed | 'missing';
  constructor(reason: Closed | 'missing') {
    super(reason);
    this.reason = reason;
  }
}

function reasonOf(status: number): Closed | 'missing' {
  if (status === 404 || status === 410) return 'missing';
  return status < 500 ? 'refused' : 'unreachable';
}

function reasonOfError(error: unknown): Closed | 'missing' {
  for (let cause = error; cause instanceof Error; cause = cause.cause) {
    if (cause instanceof NotAllowed) return 'address';
    const { code = '', name } = cause as NodeJS.ErrnoException;
    if (code === 'ENOTFOUND') return 'missing';
    if (/TIMEOUT|TIMEDOUT/.test(code) || /Timeout|Abort/.test(name)) return 'slow';
  }
  return 'unreachable';
}

export type Downloader = (url: string) => Promise<Download>;

export function createDownloader(isAllowed: IsAllowed, patience = 12_000): Downloader {
  const agent = new Agent({
    connect: { lookup: guardedLookup(isAllowed), timeout: patience },
    connections: 4,
  });

  return async (address) => {
    const signal = AbortSignal.timeout(patience);
    try {
      let url = checkUrl(address, isAllowed);
      for (let hop = 0; hop <= REDIRECTS; hop++) {
        const options = { dispatcher: agent, headers: HEADERS, signal };
        const { statusCode, headers, body } = await request(url, options);
        const next = headers.location;
        if (statusCode >= 300 && statusCode < 400 && next) {
          await body.dump({ limit: 16_384, signal });
          url = checkUrl(String(next), isAllowed, url.href);
          continue;
        }
        if (statusCode >= 300) {
          await body.dump({ limit: 16_384, signal });
          throw new Unread(reasonOf(statusCode));
        }
        const pieces: Uint8Array[] = [];
        let size = 0;
        for await (const piece of body) {
          size += piece.length;
          if (size > LARGEST) throw new Unread('large');
          pieces.push(piece);
        }
        const type = String(headers['content-type'] ?? '').toLowerCase();
        return { url: url.href, type, body: new Uint8Array(Buffer.concat(pieces)) };
      }
      throw new Unread('unreachable');
    } catch (error) {
      throw error instanceof Unread ? error : new Unread(reasonOfError(error));
    }
  };
}
