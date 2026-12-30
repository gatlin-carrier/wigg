import { expect, test } from '@playwright/test';

test('restores a rating draft after opening Log In and going Back', async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('wigg:onboarding:state', JSON.stringify({ version: 1, completed: true, step: 0 }));
  });
  await page.goto('/dashboard?tab=add', { waitUntil: 'domcontentloaded' });

  await page.getByLabel('Media Title').fill('Draft Movie');
  await page.getByLabel('Type', { exact: true }).click();
  await page.getByRole('option', { name: 'Movie', exact: true }).click();
  await page.getByLabel('When it gets good').fill('12.5');
  await page.getByLabel('Unit', { exact: true }).click();
  await page.getByRole('option', { name: 'Hours', exact: true }).click();
  await page.getByLabel('Why does it get good? (optional)').fill('The opening heist changes everything.');
  await page.getByLabel('Tags (press Enter to add)').fill('slow-burn');
  await page.getByLabel('Tags (press Enter to add)').press('Enter');
  await page.getByLabel('Spoiler Level', { exact: true }).click();
  await page.getByRole('option', { name: 'Minor spoilers', exact: true }).click();

  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(url => url.pathname === '/auth');
  await page.goBack({ waitUntil: 'domcontentloaded' });

  await expect(page.getByLabel('Media Title')).toHaveValue('Draft Movie');
  await expect(page.getByLabel('Type', { exact: true })).toHaveText('Movie');
  await expect(page.getByLabel('When it gets good')).toHaveValue('12.5');
  await expect(page.getByLabel('Unit', { exact: true })).toHaveText('Hours');
  await expect(page.getByLabel('Why does it get good? (optional)')).toHaveValue('The opening heist changes everything.');
  await expect(page.getByText('slow-burn', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Spoiler Level', { exact: true })).toHaveText('Minor spoilers');
});
