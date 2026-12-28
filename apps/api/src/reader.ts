import type { FindCopy } from './archive.ts';
import { type Downloader, Unread } from './download.ts';
import { extract } from './extract.ts';
import type { Page } from './page.ts';

export type Reader = (url: string) => Promise<Page>;

/** Opens a cited page. When it is gone, looks for it in the Internet Archive. */
export function createReader(download: Downloader, findCopy: FindCopy): Reader {
  return async (url) => {
    try {
      return { state: 'read', url, ...(await extract(await download(url))) };
    } catch (error) {
      if (!(error instanceof Unread)) return { state: 'closed', url, reason: 'format' };
      if (error.reason !== 'missing') return { state: 'closed', url, reason: error.reason };
    }
    let never: boolean | null = null;
    try {
      const copy = await findCopy(url);
      never = copy === null;
      if (copy) {
        const { title, text } = await extract(await download(copy.url));
        return { state: 'read', url, title, text, copyFrom: copy.date };
      }
    } catch {
      // The archive is slow at times. Then nobody knows, and `never` says so.
    }
    return { state: 'missing', url, never };
  };
}

/** Remembers pages for a while, so that a second look does not ask the site again. */
export function withMemory(read: Reader, most = 200, age = 10 * 60_000): Reader {
  const memory = new Map<string, { page: Promise<Page>; until: number }>();
  return (url) => {
    const known = memory.get(url);
    if (known && known.until > Date.now()) return known.page;
    const page = read(url);
    memory.delete(url);
    memory.set(url, { page, until: Date.now() + age });
    const oldest = memory.keys().next().value;
    if (memory.size > most && oldest !== undefined) memory.delete(oldest);
    return page;
  };
}
