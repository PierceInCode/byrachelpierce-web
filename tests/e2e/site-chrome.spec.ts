import { test, expect } from '@playwright/test';

/**
 * The shared header, mobile menu and footer (Jira BRP-9), checked with the
 * keyboard on a page under src/app/(site)/.
 */

test.describe('site chrome', () => {
  test('desktop: skip link, wordmark, then navigation; the Collection menu works by keyboard', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1380, height: 900 });
    await page.goto('/collection');
    const header = page.locator('.site-header');
    const collection = header.getByRole('button', { name: 'Collection' });

    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to content' });
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await page.keyboard.press('Tab');
    await expect(header.getByRole('link', { name: 'Rachel Pierce' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(collection).toBeFocused();

    // Closed, its links are not in the tab order.
    await page.keyboard.press('Tab');
    await expect(header.getByRole('link', { name: 'Murals', exact: true })).toBeFocused();
    await page.keyboard.press('Shift+Tab');

    await page.keyboard.press('Enter');
    await expect(collection).toHaveAttribute('aria-expanded', 'true');
    const viewAll = header.getByRole('link', { name: 'View all' });
    await expect(viewAll).toBeVisible();
    await expect(viewAll).toHaveAttribute('aria-current', 'page');
    await page.keyboard.press('Tab');
    await expect(header.getByRole('link', { name: 'Beach & Coastal' })).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(collection).toHaveAttribute('aria-expanded', 'false');
    await expect(viewAll).toBeHidden();
    await expect(collection).toBeFocused();
  });

  test('desktop: the skip link moves focus to the content', async ({ page }) => {
    await page.goto('/collection');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(page.locator('#main-content')).toBeFocused();
  });

  test('phone: the menu traps focus, closes on Escape and gives focus back', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/collection');
    const button = page.getByRole('button', { name: 'Menu' });
    const dialog = page.getByRole('dialog', { name: 'Menu' });

    await button.click();
    await expect(dialog).toBeVisible();
    await expect(dialog.locator(':focus')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(button).toBeFocused();

    await button.click();
    await dialog.getByRole('link', { name: 'Story' }).click();
    await expect(page).toHaveURL(/\/story$/);
    await expect(dialog).toBeHidden();
  });

  test('the footer carries the copyright line', async ({ page }) => {
    await page.goto('/collection');
    await expect(page.getByRole('contentinfo')).toContainText(
      `© ${new Date().getFullYear()} Rachel Pierce. All rights reserved.`,
    );
  });
});
