import { test, expect, type Page } from '@playwright/test';

/**
 * The contact form on /contact and in the home page's panel, and the
 * commission form on /custom (Jira BRP-32). The test server has no mail key, so
 * messages are stored in the test database and nothing is emailed. What is and
 * is not stored is checked in tests/contact/submit.test.ts.
 */

const THANKS = 'Thank you. We have your message, and we reply within a few days.';
const FORMS = ['/contact', '/custom', '/'] as const;

/** Opens the page and waits past the time under which a message counts as spam. */
async function openForm(page: Page, path: string) {
  await page.goto(path);
  if (path === '/') {
    await page.waitForFunction(() => '__mosaic' in window);
    await page.getByRole('tab', { name: 'Contact' }).click();
  }
  const form = page.locator('form.contact-form');
  await expect(form).toBeVisible();
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3100);
  return form;
}

/** A new address each time, so runs never meet the limit on messages per address. */
async function fill(page: Page, path: string) {
  const form = page.locator('form.contact-form');
  await form.getByLabel('Name').fill('Test Visitor');
  await form.getByLabel('Email').fill(`visitor-${crypto.randomUUID()}@example.invalid`);
  if (path === '/custom') {
    await form.getByLabel('Idea or subject').fill('Our dog on the beach');
    await form.getByLabel('Rough budget').fill('About $500');
  }
  await form.getByLabel('Message').fill('Hello from the browser tests.');
}

for (const path of FORMS) {
  test.describe(`the form on ${path}`, () => {
    test('sends, and a thank-you takes its place', async ({ page }) => {
      const pageErrors: string[] = [];
      page.on('pageerror', (error) => pageErrors.push(error.message));
      const form = await openForm(page, path);
      await fill(page, path);
      await form.getByRole('button', { name: 'Send message' }).click();

      await expect(page.getByText(THANKS)).toBeVisible();
      await expect(page.getByText(THANKS)).toBeFocused();
      await expect(form).toHaveCount(0);
      expect(pageErrors).toEqual([]);
    });

    test('marks what is missing and goes to it', async ({ page }) => {
      const form = await openForm(page, path);
      await form.getByLabel('Name').fill('Test Visitor');
      await form.getByLabel('Email').fill('not-an-address');
      await form.getByRole('button', { name: 'Send message' }).click();

      await expect(form.getByText('Please check the marked fields.')).toBeVisible();
      await expect(form.getByLabel('Email')).toBeFocused();
      await expect(form.getByLabel('Email')).toHaveAccessibleDescription(
        'Please enter a valid email address.',
      );
      await expect(form.getByLabel('Name')).toHaveValue('Test Visitor');
    });

    test('its fields and button are at least 44px tall, and the trap is out of sight', async ({
      page,
    }) => {
      const form = await openForm(page, path);
      const controls = form.locator('.contact-field :is(input, textarea), button');
      for (const control of await controls.all()) {
        expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
      const trap = (await form.locator('.contact-trap').boundingBox())!;
      expect(trap.width * trap.height).toBeLessThanOrEqual(1);
    });
  });
}

test('a filled trap field gets the same thank-you', async ({ page }) => {
  const form = await openForm(page, '/contact');
  await fill(page, '/contact');
  await form
    .locator('input[name="website"]')
    .evaluate((input: HTMLInputElement) => (input.value = 'https://spam.example.invalid'));
  await form.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByText(THANKS)).toBeVisible();
});

test('the fourth message in a row from one address is asked to wait', async ({ page }) => {
  test.setTimeout(60_000);
  const email = `visitor-${crypto.randomUUID()}@example.invalid`;
  for (let sent = 0; sent <= 3; sent++) {
    const form = await openForm(page, '/contact');
    await fill(page, '/contact');
    await form.getByLabel('Email').fill(email);
    await form.getByRole('button', { name: 'Send message' }).click();
    await expect(
      page.getByText(sent < 3 ? THANKS : /^You have sent a few messages in a row\./),
    ).toBeVisible();
  }
});

test('/contact still says where the gallery is', async ({ page }) => {
  await page.goto('/contact');
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: 'Find Us' })).toBeVisible();
  await expect(main.getByText('1571 Periwinkle Way, Sanibel Island, FL 33957')).toBeVisible();
  await expect(main.getByRole('link', { name: /Commission an Original/ })).toHaveAttribute(
    'href',
    '/custom',
  );
});

test('/custom explains the four steps and no longer says the form is coming', async ({ page }) => {
  await page.goto('/custom');
  const main = page.getByRole('main');
  await expect(main.getByRole('listitem')).toHaveCount(4);
  await expect(main.getByText(/coming soon|on the way/i)).toHaveCount(0);
});

for (const path of ['/contact', '/custom']) {
  test(`${path} is one column on a phone and two at 1280px, with no sideways scroll`, async ({
    page,
  }) => {
    await page.goto(path);
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      const [first, second] = await page
        .locator('.contact-layout > *')
        .evaluateAll((columns) => columns.map((column) => column.getBoundingClientRect().toJSON()));
      if (width < 1024) expect(second.y).toBeGreaterThanOrEqual(first.y + first.height);
      else expect(second.x).toBeGreaterThanOrEqual(first.x + first.width);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `sideways scroll at ${width}px`).toBeLessThanOrEqual(0);
    }
  });
}
