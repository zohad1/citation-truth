# Architecture

```text
answer ──► readAnswer ──► claims and links ──► judge ──► threads and cards
                              │                  ▲
                              ▼                  │ text
                     POST /api/pages ──► guard ──► download ──► extract
                                                      │ gone?
                                                      ▼
                                               Internet Archive
```

The answer never leaves the browser. The server only gets one address at a time, and does not know what was claimed.

## Folders

```text
packages/check/    Reads answers and judges claims. No browser code, no dependencies
  src/             answer, text, clues, judge, weights.json
  train/           Downloads the judgements, trains, evaluates, builds the examples
apps/api/
  src/             guard, download, extract, archive, reader, app, main
  tests/           Against a small website that behaves badly
apps/web/
  public/examples/ Four answers with the text of their pages
  src/features/    start, check (cloth, threads, cards, opinion), card, store
  src/lib/         api, claude, report, words
  tests/e2e/       Playwright, on desktop and phone sizes
```

## Rules

- `packages/check` runs in the browser, in tests and in training, so all use the same code.
- `rope.ts` knows nothing about React. `Threads.tsx` measures where the ends are, and stops drawing when nothing moves.
- A page is always one of three things: `read`, `missing` or `closed`. The type checker makes sure that each is handled.

## API

`POST /api/pages` with `{ "url": "https://…" }` always answers 200 with one of these:

| `state` | Also contains |
| --- | --- |
| `read` | `title`, `text`, and `copyFrom` if it is a copy of the archive |
| `missing` | `never`: true if the archive has never seen it, null if it did not answer |
| `closed` | `reason`: refused, slow, large, format, empty, address or unreachable |

Errors are for wrong requests: 400 for a bad address, 429 after 60 requests in a minute. `GET /api/health` says if the server runs.

## Security

A server that opens any address can be tricked into opening things inside its own network. So:

- Only `http` and `https`, on their normal ports, without a user name.
- The address is checked **after** the name was looked up, at the moment of connecting. A name that points somewhere else the second time does not help.
- Private, local and reserved addresses are refused, also when written as a number or inside IPv6.
- Every redirect is checked again, and there can be five.
- 8 MB and 12 seconds are the limit.
- Addresses are not written to the log. Pages are kept in memory for ten minutes.

## Online

The site runs on Vercel, and the server is one function there. [`api/index.ts`](../api/index.ts) starts the same Fastify app as `npm run api`, so there is no second version of the rules.

Visitors come through a proxy. So the function uses [`trustProxy`](https://fastify.dev/docs/latest/Reference/Server/#trustproxy), or all of them would share one limit. Vercel can run several copies of the function, and each has its own memory. So the limit of 60 requests a minute counts for each copy.
