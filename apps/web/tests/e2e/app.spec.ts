import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const ANSWER = `The Eiffel Tower is 330 metres tall [1]. It was painted green in 1887 [2].
Gustave Eiffel was born on Mars [3]. Everybody likes it.

[1] https://tower.example/height
[2] https://tower.example/gone
[3] https://tower.example/locked`;

const HEIGHT = `The Eiffel Tower is a wrought-iron tower in Paris. The Eiffel Tower is 330 metres tall, about the same height as an 81-storey building. Its base is square.`;

const PAGES: Record<string, object> = {
  'https://tower.example/height': { state: 'read', title: 'Height of the tower', text: HEIGHT },
  'https://tower.example/gone': { state: 'missing', never: true },
  'https://tower.example/locked': { state: 'closed', reason: 'refused' },
};

let errors: string[] = [];

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', ({ message }) => errors.push(message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.route('**/api/pages', (route) => {
    const { url } = route.request().postDataJSON();
    return route.fulfill({ json: { url, ...PAGES[url] } });
  });
});

const thread = (page: Page, number: number, words: string) =>
  page.getByRole('button', { name: new RegExp(`^Pull thread ${number}: .*${words}`) });
const card = (page: Page) => page.getByRole('status');

async function paste(page: Page, text = ANSWER) {
  await page.goto('/');
  await page.getByLabel('Paste an answer').fill(text);
  await page.getByRole('button', { name: 'Check the links' }).click();
}

test('shows what a cited page says', async ({ page }) => {
  await paste(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your answer');
  await thread(page, 1, 'Eiffel Tower').click();
  await expect(card(page)).toContainText('The page seems to say this.');
  await expect(card(page)).toContainText('330 metres tall');
  await expect(page.getByText('1 of 3 pulled: 1 hold')).toBeVisible();
  expect(errors).toEqual([]);
});

test('says when a page never existed', async ({ page }) => {
  await paste(page);
  await thread(page, 2, 'painted green').click();
  await expect(card(page)).toContainText('This page does not exist.');
  await expect(card(page)).toContainText('may have been invented');
});

test('takes the text of a page that we may not read', async ({ page }) => {
  await paste(page);
  await thread(page, 3, 'Mars').click();
  await expect(card(page)).toContainText('does not let programs read this page');
  await page
    .getByLabel('Open it yourself')
    .fill(
      'Gustave Eiffel was a French engineer. He was born in Dijon in 1832, and studied in Paris.',
    );
  await page.getByRole('button', { name: 'Use this text' }).click();
  await expect(card(page)).toContainText('The page says something close, but not all of it.');
  await expect(card(page)).toContainText('Nowhere on the page: Mars');
});

test('pulls every thread, and copies the result', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await paste(page);
  await page.getByRole('button', { name: 'Pull all' }).click();
  await expect(
    page.getByText('3 of 3 pulled: 1 hold, 1 without a page, 1 could not be opened'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Copy the result' }).click();
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain('- [holds] The Eiffel Tower is 330 metres tall');
  expect(text).toContain('- [no such page] It was painted green in 1887');
});

test('can be pulled with a mouse', async ({ page, isMobile }) => {
  test.skip(isMobile);
  await paste(page);
  const box = await thread(page, 1, 'Eiffel Tower').boundingBox();
  if (!box) throw new Error('no button');
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 40, y + 60, { steps: 6 });
  await expect(card(page)).toContainText('The page seems to say this.');
  await page.mouse.up();
  await expect(page.locator('[data-thread="0-0"] path').first()).toHaveAttribute('d', /^M/);
});

test('asks for links when there are none', async ({ page }) => {
  await paste(page, 'The Eiffel Tower is 330 metres tall.');
  await expect(page.getByRole('alert')).toContainText('There are no links in this text');
});

test('goes back to the pasted text', async ({ page }) => {
  await paste(page);
  await expect(page.getByRole('heading', { name: 'Your answer' })).toBeVisible();
  await page.goBack();
  await expect(page.getByLabel('Paste an answer')).toHaveValue(ANSWER);
});

test('finds the mistakes planted in the example', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: /How high is K2/ }).click();
  await expect(page.getByText('with mistakes planted in it')).toBeVisible();
  await page.getByRole('button', { name: 'Pull all' }).click();
  await expect(page.getByText('4 of 4 pulled: 2 hold, 1 came off, 1 without a page')).toBeVisible();
  await thread(page, 1, 'reached the top').click();
  await expect(card(page)).toContainText('Nowhere on the page: 5,214');
  expect(errors).toEqual([]);
});

test('shows what a person said about a real answer', async ({ page }) => {
  await page.goto('/#sleep');
  await page
    .getByRole('button', { name: /^Pull thread 1/ })
    .first()
    .click();
  await expect(card(page)).toContainText('A person who read this page in 2023 said:');
});

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };

async function ask(page: Page, status: number, json: object) {
  let sent: { model?: string; messages?: { content: string }[] } = {};
  await page.route('https://api.anthropic.com/**', (route) => {
    if (route.request().method() === 'OPTIONS')
      return route.fulfill({ status: 204, headers: cors });
    sent = route.request().postDataJSON();
    return route.fulfill({ status, headers: cors, json });
  });
  await paste(page);
  await page.getByRole('button', { name: 'Pull all' }).click();
  await page.getByRole('button', { name: 'Ask Claude too' }).click();
  await page.getByLabel('Your Anthropic API key').fill('test-key');
  await page.getByRole('button', { name: 'Ask Claude', exact: true }).click();
  return () => sent;
}

const says = (quote: string) => ({
  id: 'msg_test',
  type: 'message',
  role: 'assistant',
  model: 'claude-opus-5-6',
  stop_reason: 'end_turn',
  stop_sequence: null,
  usage: { input_tokens: 1, output_tokens: 1 },
  content: [
    {
      type: 'text',
      text: JSON.stringify({
        claims: [{ number: 1, verdict: 'loose', quote, why: 'It leaves out the antenna.' }],
      }),
    },
  ],
});

test('shows a second opinion with a real quote', async ({ page }) => {
  const sent = await ask(page, 200, says('The Eiffel Tower is 330 metres tall'));
  await expect(page.getByText('3 of 3 pulled: 1 loose')).toBeVisible();
  await thread(page, 1, 'Eiffel Tower').click();
  await expect(card(page)).toContainText('It leaves out the antenna.');
  expect(sent().model).toBe('claude-opus-5-6');
  expect(sent().messages?.[0]?.content).toContain('wrought-iron');
  const kept = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }));
  expect(kept).toBe('{}');
});

test('drops a second opinion with an invented quote', async ({ page }) => {
  await ask(page, 200, says('The tower is 12 metres tall.'));
  await expect(page.getByRole('alert')).toContainText('not on the page');
  await expect(page.getByText('3 of 3 pulled: 1 hold')).toBeVisible();
});

test('says when a key is not accepted', async ({ page }) => {
  await ask(page, 401, { type: 'error', error: { type: 'authentication_error', message: 'no' } });
  await expect(page.getByRole('alert')).toHaveText('Anthropic did not accept this key.');
});

test('has no accessibility problems', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const check = async () => {
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(over).toBeLessThanOrEqual(0);
  };
  await page.goto('/');
  await check();
  await paste(page);
  await page.getByRole('button', { name: 'Pull all' }).click();
  await thread(page, 3, 'Mars').click();
  await check();
  await page.getByRole('button', { name: 'Ask Claude too' }).click();
  await check();
});
