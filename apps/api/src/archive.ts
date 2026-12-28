import type { Downloader } from './download.ts';

/** The Internet Archive knows whether a missing page ever existed. */

const HOME = 'https://web.archive.org';

export interface Copy {
  url: string;
  date: string;
}

export type FindCopy = (url: string) => Promise<Copy | null>;

/** The newest good copy, or null when the archive has never seen this address. */
export function createArchive(download: Downloader): FindCopy {
  return async (url) => {
    const query = new URLSearchParams({
      url,
      output: 'json',
      limit: '-1',
      filter: 'statuscode:200',
    });
    query.set('fl', 'timestamp,original');
    const { body } = await download(`${HOME}/cdx/search/cdx?${query}`);
    const [, row] = JSON.parse(new TextDecoder().decode(body) || '[]') as string[][];
    const [time, original] = row ?? [];
    if (!time || !original) return null;
    const date = `${time.slice(0, 4)}-${time.slice(4, 6)}-${time.slice(6, 8)}`;
    // "id_" asks for the page as it was, without the archive's own frame.
    return { url: `${HOME}/web/${time}id_/${original}`, date };
  };
}
