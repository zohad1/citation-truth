import { describe, expect, test } from 'vitest';
import { readAnswer } from '../src/index.ts';

const flat = (input: string) => {
  const { paragraphs, sources } = readAnswer(input);
  return paragraphs.flat().map(({ text, sources: at }) => [text, at.map((i) => sources[i]?.url)]);
};

describe('reads the styles of different assistants', () => {
  test('numbers in brackets with a list below', () => {
    const answer = readAnswer(`The river is **short**.[1][2] It floods in July [2, 3].

Sources:
[1] Rivers of Asia https://a.org/one
[2]: https://b.org/two "Floods"
3. [July](https://c.org/three)`);
    expect(answer.sources).toEqual([
      { url: 'https://a.org/one', title: 'Rivers of Asia' },
      { url: 'https://b.org/two', title: 'Floods' },
      { url: 'https://c.org/three', title: 'July' },
    ]);
    expect(answer.paragraphs).toEqual([
      [
        { text: 'The river is short.', sources: [0, 1] },
        { text: 'It floods in July.', sources: [1, 2] },
      ],
    ]);
  });

  test('links inside the text', () => {
    expect(
      flat(
        'Honey [keeps for years](https://a.org/honey). Bees fly far ([study](https://b.org/bees)).',
      ),
    ).toEqual([
      ['Honey keeps for years.', ['https://a.org/honey']],
      ['Bees fly far.', ['https://b.org/bees']],
    ]);
  });

  test('footnotes', () => {
    expect(flat('Tea is old.[^1]\n\n[^1]: https://a.org/tea')).toEqual([
      ['Tea is old.', ['https://a.org/tea']],
    ]);
  });

  test('a number as a link', () => {
    expect(flat('Tea is old.[[1]](https://a.org/tea) Coffee is newer.')).toEqual([
      ['Tea is old.', ['https://a.org/tea']],
      ['Coffee is newer.', []],
    ]);
  });

  test('plain addresses, also with brackets inside', () => {
    expect(flat('Mercury is hot (https://en.wikipedia.org/wiki/Mercury_(planet)).')).toEqual([
      ['Mercury is hot.', ['https://en.wikipedia.org/wiki/Mercury_(planet)']],
    ]);
  });

  test('a list of links without numbers', () => {
    expect(flat('Tea is old [2].\n\n## References\n- https://a.org/x\n- https://b.org/y')).toEqual([
      ['Tea is old.', ['https://b.org/y']],
    ]);
  });
});

test('keeps lists of claims, and numbers that are not sources', () => {
  expect(
    flat(
      '# Tea\n1. Green tea has 28 mg of caffeine [1].\n2. Black tea has 47 mg.\n\n[1] https://a.org',
    ),
  ).toEqual([
    ['Tea', []],
    ['Green tea has 28 mg of caffeine.', ['https://a.org']],
    ['Black tea has 47 mg.', []],
  ]);
});

test('a number without a source stays in the text', () => {
  expect(flat('Nobody knows this [7].')).toEqual([['Nobody knows this [7].', []]]);
});

test('the same page is listed once', () => {
  const { sources } = readAnswer('One [a](https://a.org/x). Two [b](https://a.org/x).');
  expect(sources).toEqual([{ url: 'https://a.org/x', title: 'a' }]);
});

test('empty and strange texts do no harm', () => {
  expect(readAnswer('')).toEqual({ paragraphs: [], sources: [] });
  expect(readAnswer('[](').paragraphs.flat()).toEqual([]);
  const long = `${'['.repeat(20_000)}${'('.repeat(20_000)}`;
  const start = performance.now();
  readAnswer(long);
  readAnswer(`https://a.org/${'('.repeat(5000)}`);
  expect(performance.now() - start).toBeLessThan(1500);
});
