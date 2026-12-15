import { expect, test } from '@playwright/test';

// These specs start with nothing saved in the browser, and the browser asks for English: the app must still open in
// Portuguese, because the language of the browser is not read (src/i18n/language.ts).
test.use({ locale: 'en-US', storageState: { cookies: [], origins: [] } });

test.describe('the language of the interface', () => {
  test('opens in Portuguese even when the browser asks for English', async ({ page }) => {
    await page.goto('/login');

    await expect(page.getByLabel('Senha')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
  });

  test('keeps English once the user picks it, after a reload', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('combobox').selectOption('en');

    await expect(page.getByLabel('Password')).toBeVisible();

    await page.reload();

    await expect(page.getByLabel('Password')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
  });
});
