import { describe, expect, test } from 'vitest';
import { CLUES, findClues, judge, passages } from '../src/index.ts';
import weights from '../src/weights.json' with { type: 'json' };

const page = `The Farmington River is a river in the northeastern United States. It is 46.7 miles long.
The West Branch begins at Hayden Pond in Otis, Massachusetts. The East Branch begins in Hartland, Connecticut.
The two branches join in New Hartford, Connecticut. The river flows into the Connecticut River at Windsor.
Salmon were brought back to the river in the 1980s. Some 1,250 people swim there every year.`;

describe('the judge', () => {
  test('lets a true claim hold, and shows the passage', () => {
    const { verdict, passage, missing } = judge(
      'The West Branch begins at Hayden Pond in Otis, Massachusetts.',
      page,
    );
    expect(verdict).toBe('holds');
    expect(passage).toContain('Hayden Pond');
    expect(missing).toEqual([]);
  });

  test('takes off a claim that the page does not make', () => {
    expect(
      judge('The city council raised taxes to build a new airport terminal.', page).verdict,
    ).toBe('off');
  });

  test('names numbers and names that are not on the page', () => {
    const { missing } = judge('The river is 98.2 miles long and passes Boston.', page);
    expect(missing).toEqual(['98.2', 'Boston']);
  });

  test('never fully supports a name that is not on the page', () => {
    const long = `${page} Gustave Eiffel was a French engineer. He was born in Dijon in 1832.`;
    const { verdict, missing } = judge('Gustave Eiffel was born on Mars.', long);
    expect(missing).toEqual(['Mars']);
    expect(verdict).not.toBe('holds');
  });

  test('a comma in a number does not matter', () => {
    expect(judge('Some 1250 people swim there.', page).missing).toEqual([]);
    expect(judge('Some 1,250 people swim there.', page).missing).toEqual([]);
  });

  test('works on empty pages and claims', () => {
    expect(judge('A claim about something.', '').verdict).toBe('off');
    for (const value of findClues('', '').values) expect(Number.isFinite(value)).toBe(true);
  });
});

test('there is a weight for every clue', () => {
  expect(weights.full.each).toHaveLength(CLUES.length);
  expect(weights.some.each).toHaveLength(CLUES.length);
  expect(findClues('One claim.', page).values).toHaveLength(CLUES.length);
});

test('a passage starts at every sentence and stays short', () => {
  expect(passages(page)[2]).toMatch(/^The West Branch/);
  for (const passage of passages(page.repeat(50))) expect(passage.length).toBeLessThanOrEqual(900);
});
