import { expect, test } from '@playwright/test';

test('resolves editor preview and render output', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Invoice template' })).toBeVisible();
  const preview = page.getByLabel('PDF page preview');
  await expect(preview.getByText('INV-100')).toBeVisible();
  await expect(preview.getByText('{{items.quantity}}')).toBeVisible();

  await page.getByLabel('items.quantity').fill('2');
  await expect(preview.getByText('{{items.quantity}}')).toHaveCount(0);
  await expect(preview.getByText('2')).toBeVisible();

  await page.getByLabel('show_logo').setChecked(true, { force: true });
  await expect(preview.getByText('LOGO')).toBeVisible();

  await page.getByRole('button', { name: 'PDF render' }).click();
  await page.getByLabel('items.quantity').fill('');
  await expect(preview.getByText('{{items.quantity}}')).toHaveCount(0);
});
