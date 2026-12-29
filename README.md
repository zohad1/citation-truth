# Citation Truth

**AI answers come with links. Pull one, and see whether the page really says it.** Every claim is sewn to its source. A good thread holds, a weak one hangs loose, and a false one comes off.

**[Open citation-truth.vercel.app](https://citation-truth.vercel.app)**

[![CI](https://github.com/zohad1/citation-truth/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/zohad1/citation-truth/actions/workflows/ci.yml)
[![Licence: MIT](https://img.shields.io/badge/licence-MIT-b51b30)](LICENSE)

![Three threads of an answer about K2 are pulled. One holds, one comes off, and one leads to a page that never existed](docs/images/demo.webp)

## Why

In 2023, researchers at Stanford read the answers of four AI search engines. Only 51.5% of the sentences were fully supported by their sources, and only 74.5% of the links supported the sentence that they stood behind ([Liu, Zhang and Liang, 2023](https://arxiv.org/abs/2304.09848)). A link looks like proof, and few people click it.

## What you can do

- **Paste an answer** from any assistant, with its links. It understands `[1]`, `[^1]`, Markdown links, bare addresses and source lists.
- **Pull a thread**, by click, key or mouse. You see the closest passage of the page, and names or numbers that are nowhere on it.
- **Find invented pages.** When a page does not exist, the Internet Archive is asked if it ever did.
- **Try real answers** of Neeva and Bing Chat from 2023, next to what a person said about them.
- **Ask Claude too**, with your own key, when meaning matters more than words.

| Start | On a phone |
| --- | --- |
| ![Pull the thread: a field for an answer, and four examples](docs/images/start.webp) | <img src="docs/images/phone.webp" alt="A claim that came off, on a phone" width="260"> |

## How good is it?

Measured on 1,097 links that people had judged, and that were never used in training:

| People said | Links | Holds | Loose | Came off |
| --- | --- | --- | --- | --- |
| Fully supported | 797 | **73%** | 15% | 12% |
| Partly supported | 183 | 20% | **30%** | 50% |
| Not supported | 117 | 13% | 10% | **77%** |

For good links, the passage on the card was one that the person had marked in 82% of cases.

**So it is wrong quite often.** It compares words, not meaning. If a page says 384,399 km and the answer says 384,400 km, a true claim can come off. If a sentence is twisted but uses the same words, it can hold. Take it as a reason to read the passage, never as a verdict.

## How it works

- [Step by step, with the reasons](docs/how-it-works.md)
- [Architecture, API and security](docs/architecture.md)
- [Five ways to judge a citation, measured](docs/adr/0001-count-words.md)
- [Data and licences](docs/data.md)
- [Design notes and references](docs/design.md)

Built with TypeScript, React and Fastify. The judge is a model of 13 clues that takes under 3 milliseconds.

## Run it

You need Node 22.18 or newer. There are no accounts or keys.

```bash
git clone https://github.com/zohad1/citation-truth.git
cd citation-truth
npm install
npm run api        # opens the cited pages, on port 3001
npm run dev        # in a second terminal: http://localhost:5173
```

The examples also work without the server.

| Command | What it does |
| --- | --- |
| `npm test` | Tests the parser, the judge and the server |
| `npm run evaluate` | Prints the table above. Downloads the judgements first |
| `npm run train` | Finds the weights of the judge again |
| `npm run build && npm run test:e2e` | Uses the site in a browser, on desktop and phone sizes. Needs Chrome |

## Licence

The code is [MIT](LICENSE). The examples have [their own licences](docs/data.md).
