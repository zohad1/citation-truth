import { lookup as resolve } from 'node:dns';
import type { LookupFunction } from 'node:net';
import ipaddr from 'ipaddr.js';

/**
 * Visitors choose the addresses, so this server could be used to reach machines that only it can
 * see. Every address is checked at the moment of connecting, also after a redirect. A name cannot
 * point to one place while it is checked and to another when it is used.
 */

export type IsAllowed = (ip: string) => boolean;

export class NotAllowed extends Error {}

/** Only addresses of the public internet. */
export const isPublic: IsAllowed = (ip) =>
  ipaddr.isValid(ip) && ipaddr.process(ip).range() === 'unicast';

/** Throws unless this is an ordinary web address. */
export function checkUrl(input: string, isAllowed: IsAllowed, base?: string): URL {
  const url = URL.parse(input, base);
  if (!url || !/^https?:$/.test(url.protocol) || url.username || url.password) {
    throw new NotAllowed('Not a web address');
  }
  // Names are checked when they are looked up. Numbers are never looked up.
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (ipaddr.isValid(host) && !isAllowed(host)) throw new NotAllowed('Not a public address');
  // Tests use other ports, on addresses that they allow themselves.
  if (url.port && isAllowed === isPublic) throw new NotAllowed('Not a usual port');
  return url;
}

export const guardedLookup =
  (isAllowed: IsAllowed): LookupFunction =>
  (host, options, callback) => {
    resolve(host, { ...options, all: true }, (error, addresses) => {
      if (error) return callback(error, '', 0);
      const first = addresses[0];
      if (!first || !addresses.every(({ address }) => isAllowed(address))) {
        return callback(new NotAllowed('Not a public address'), '', 0);
      }
      if (options.all) return callback(null, addresses);
      return callback(null, first.address, first.family);
    });
  };
