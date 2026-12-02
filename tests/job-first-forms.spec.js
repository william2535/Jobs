import { test, expect } from '@playwright/test';
import { openJobSection } from './helpers/job-creation.js';

async function startFireJob(page, type, scope) {
  await page.goto('/');
  await page.locator('[data-action="create"]').first().click();
  const setup = page.locator('.job-form-setup');
  await setup.getByRole('combobox', { name: 'Discipline', exact: true }).selectOption('Fire');
  await setup.getByRole('combobox', { name: 'Job type', exact: true }).selectOption(type);
  if (scope) await setup.getByRole('radio', { name: scope }).check();
  await page.locator('.job-notes').getByRole('textbox', { name: 'Job title' }).fill('Example fire visit');
  await page.locator('.job-notes').getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByTestId('save-status')).toContainText('Saved');
  await openJobSection(page, 'Finalisation');
}

test('maintenance is assigned, starts blank and saved choice feeds the report', async ({ page }) => {
  await startFireJob(page, 'Maintenance');
  await expect(page.getByRole('heading', { name: 'Fire maintenance form', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Create certificate', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Maintenance questions', exact: true }).click();
  const changes = page.locator('[data-check-id="layout-changes"]');
  const unchanged = changes.getByRole('button', { name: /No changes$/ });
  await expect(unchanged).toHaveAttribute('aria-pressed', 'false');
  await unchanged.click();
  await page.getByRole('button', { name: 'Save maintenance', exact: true }).click();
  await expect(page.locator('.fire-maintenance-save-state')).toContainText('saved');
  await page.getByRole('button', { name: 'Back to report', exact: true }).click();
  await expect(page.locator('#job-report-root')).toContainText('No changes');
});

test('modification opens the existing certificate draft without choosing a template', async ({ page }) => {
  await startFireJob(page, 'Small works', 'System modification');
  const cert = page.locator('.certificates-ui');
  await expect(cert.getByRole('heading', { name: 'Fire alarm modification certificate', exact: true })).toBeVisible();
  await expect(cert.getByRole('button', { name: 'Create certificate', exact: true })).toHaveCount(0);
  await expect(cert.locator('[name="certificateKind"]')).toHaveCount(0);
  const first = cert.locator('[data-fire-row]').first();
  const no = first.getByRole('button', { name: 'No', exact: true });
  await expect(no).toHaveAttribute('aria-pressed', 'false');
  await no.click();
  await expect(first.getByRole('textbox')).toHaveAttribute('aria-required', 'true');
  await first.getByRole('textbox').fill('Example exception for training.');
  await cert.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(cert.locator('.certificate-save-state')).toHaveText('Saved draft');
  await expect(no).toHaveAttribute('aria-pressed', 'true');
  await cert.getByRole('button', { name: 'Review certificate', exact: true }).click();
  await expect(cert.getByRole('button', { name: 'Issue certificate', exact: true })).toBeDisabled();
});

test('repair-only job gets a remedial record and no certificate', async ({ page }) => {
  await startFireJob(page, 'Small works', 'Repair only');
  await expect(page.locator('.finalisation-actions h1')).toHaveText('Fire alarm remedial works record');
  await expect(page.locator('#job-report-root')).toContainText('Draft Fire alarm remedial works record');
  await expect(page.locator('.certificates-ui')).toHaveCount(0);
  await page.reload();
  await page.getByTestId('job-card').filter({ hasText: 'Example fire visit' }).click();
  await openJobSection(page, 'Finalisation');
  await expect(page.locator('.finalisation-actions h1')).toHaveText('Fire alarm remedial works record');
});

test('small works without a scope asks instead of guessing a certificate', async ({ page }) => {
  await startFireJob(page, 'Small works');
  const setup = page.locator('.job-form-setup');
  await expect(setup.getByRole('button', { name: 'Save scope' })).toBeDisabled();
  await expect(page.locator('.certificates-ui')).toHaveCount(0);
  await setup.getByRole('radio', { name: 'Repair only' }).check();
  await setup.getByRole('button', { name: 'Save scope' }).click();
  await expect(page.locator('.finalisation-actions h1')).toHaveText('Fire alarm remedial works record');
});
