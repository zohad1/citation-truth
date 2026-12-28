import { describe, expect, test } from 'vitest';
import { createDownloader } from '../src/download.ts';
import { checkUrl, isPublic } from '../src/guard.ts';
import { html, LINE, site } from './site.ts';

describe('only the public internet can be reached', () => {
  test.each([
    'http://127.0.0.1/',
    'http://0x7f.1/',
    'http://2130706433/',
    'http://10.0.0.8/',
    'http://192.168.1.1/',
    'http://169.254.169.254/latest/meta-data',
    'http://100.64.0.1/',
    'http://0.0.0.0/',
    'http://[::1]/',
    'http://[::ffff:10.0.0.1]/',
    'http://[fd00::1]/',
    'http://8.8.8.8:22/',
    'http://user:secret@example.com/',
    'ftp://example.com/',
    'file:///etc/passwd',
    'not an address',
  ])('refuses %s', (url) => {
    expect(() => checkUrl(url, isPublic)).toThrow();
  });

  test('accepts ordinary addresses', () => {
    expect(checkUrl('https://example.com/a?b=c', isPublic).href).toBe('https://example.com/a?b=c');
    expect(checkUrl('http://8.8.8.8/', isPublic).hostname).toBe('8.8.8.8');
  });

  test('refuses names that point to this computer', async () => {
    await expect(createDownloader(isPublic)('http://localhost/')).rejects.toMatchObject({
      reason: 'address',
    });
  });

  test('checks again after a redirect, for numbers and for names', async () => {
    const to = (location: string) => (_: unknown, response: import('node:http').ServerResponse) =>
      response.writeHead(302, { location }).end();
    const home = await site({
      '/number': to('http://169.254.169.254/latest'),
      '/name': to('http://localhost:1/'),
      '/scheme': to('file:///etc/passwd'),
      '/good': to('/page'),
      '/page': html(LINE),
    });
    let checks = 0;
    // The first site is allowed. Everything after it has to be public.
    const download = createDownloader((ip) => (checks++ < 1 && ip === '127.0.0.1') || isPublic(ip));
    for (const path of ['/number', '/name', '/scheme']) {
      checks = 0;
      await expect(download(home + path)).rejects.toMatchObject({ reason: 'address' });
    }
    const friendly = createDownloader((ip) => ip === '127.0.0.1');
    expect((await friendly(`${home}/good`)).url).toBe(`${home}/page`);
  });
});
