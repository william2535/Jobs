import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { openJobSection } from './helpers/job-creation.js';

async function openAssigned(page, discipline, title) {
  await page.goto('/');
  await page.locator('[data-action="create"]').first().click();
  const setup = page.locator('.job-form-setup');
  await setup.getByRole('combobox', { name: 'Discipline', exact: true }).selectOption(discipline);
  await setup.getByRole('combobox', { name: 'Job type', exact: true }).selectOption('Maintenance');
  const notes = page.locator('.job-notes');
  await notes.getByRole('textbox', { name: 'Job title' }).fill('Synthetic ' + discipline + ' visit');
  await notes.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByTestId('save-status')).toContainText('Saved');
  await openJobSection(page, 'Finalisation');
  await page.getByRole('button', { name: discipline === 'Fire' ? 'Inspection & servicing certificate' : 'Maintenance visit record', exact: true }).click();
  const record = page.locator('.certificates-ui');
  await expect(record.getByRole('heading', { name: title, exact: true })).toBeVisible();
  await expect(record.locator('[name="certificateKind"]')).toHaveCount(0);
  return record;
}

for (const [discipline, title, prompt] of [
  ['Intruder', 'Intruder alarm maintenance visit record', /standby batteries checked/],
  ['Access control', 'Access control maintenance visit record', /door position monitoring checked/],
]) test(`${discipline} maintenance assigns its own quick checks without a template picker`, async ({ page }) => {
  const record = await openAssigned(page, discipline, title);
  await expect(record.getByText(prompt).first()).toBeVisible();
  await expect(record.locator('.certificate-check-progress')).toHaveText(/^0 \/ [1-9]+ checks recorded$/);
});

test('CCTV visit evidence starts blank, gates issue, and downloads an issued PDF', async ({ page }) => {
  test.setTimeout(90000);
  const record = await openAssigned(page, 'CCTV', 'CCTV maintenance visit record');
  const rows = await record.locator('[data-fire-row]').all();
  expect(rows.length).toBeGreaterThanOrEqual(4);
  await expect(record.locator('[data-fire-choice][aria-pressed="true"]')).toHaveCount(0);
  const choices = ['OK', 'Issue', 'Not tested', 'N/A'];
  for (const [i,row] of rows.entries()) await row.getByRole('button', { name: choices[i] || 'OK', exact: true }).click();
  await expect(rows[1].getByRole('textbox')).toHaveAttribute('aria-required', 'true');
  await expect(record.locator('.certificate-check-progress')).toHaveText(`${rows.length} / ${rows.length} checks recorded`);
  const values = {
    number: 'TEST-CCTV-01', issueDate: '2026-12-05', visitDate: '2026-12-05',
    siteName: 'Example premises', siteAddress: 'Example test location', clientName: 'Demo customer',
    companyName: 'Training organisation', engineerName: 'Example Engineer',
    scope: 'Fictional cameras and recording sample.', workDescription: 'Documented a training visit.', findings: 'One example obstruction remains.',
    limitations: 'One fixture not tested.', outcome: 'Limitations remain.', declaration: 'I reviewed the example visit and its limitations.',
  };
  for (const [key,value] of Object.entries(values)) await record.locator(`#certificate-${key}`).fill(value);
  const review = record.locator('[data-certificate-review]');
  const confirm = record.locator('[data-certificate-confirm]');
  const issue = record.locator('[data-certificate-issue]');
  await review.click();
  await expect(record.locator('.certificate-missing')).toContainText('result and exception evidence');
  await confirm.check();
  await expect(issue).toBeDisabled();
  await record.locator('[data-certificate-edit]').click();
  for (const [i,note] of ['Fictional housing obstruction.', 'No authorised playback access.', 'No sample recorder export in scope.'].entries()) await rows[i+1].getByRole('textbox').fill(note);
  await record.locator('#certificate-handover').fill('Example building manager informed.');
  await record.locator('#certificate-followUp').fill('Agree a return visit to inspect the obstruction.');
  await review.click();
  await expect(record.locator('.certificate-review-preview')).toContainText('Fictional housing obstruction.');
  await expect(issue).toBeDisabled();
  await confirm.check();
  await expect(issue).toBeEnabled();
  await issue.click();
  await expect(record.locator('.certificate-issued-preview')).toContainText('Issued visit record');
  await expect(record.locator('.certificate-issued-preview')).toContainText('TEST-CCTV-01');
  const pending = page.waitForEvent('download');
  await record.getByRole('button', { name: 'Download PDF', exact: true }).click();
  const pdf = await readFile(await (await pending).path());
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  expect(pdf.length).toBeGreaterThan(1000);
});

test('fire inspection and servicing cannot issue without saved maintenance evidence', async ({ page }) => {
  const form = await openAssigned(page, 'Fire', 'Fire alarm inspection and servicing certificate');
  await form.locator('[data-certificate-review]').click();
  await expect(form.locator('.certificate-missing')).toContainText('Saved Fire maintenance questions for this visit');
  await form.locator('[data-certificate-confirm]').check();
  await expect(form.locator('[data-certificate-issue]')).toBeDisabled();
});

test('Fire certificate prefills saved visit answers and renders them in the issued PDF evidence', async ({ page }) => {
  test.setTimeout(90000);
  const form = await openAssigned(page, 'Fire', 'Fire alarm inspection and servicing certificate');
  await page.getByRole('button', { name: 'Maintenance questions', exact: true }).click();
  await page.locator('[data-check-id="areas-devices-tested"] [data-answer-value]').fill('Example lobby and call points');
  await page.locator('[data-section-id="report-details"] summary').click();
  for (const [key, value] of Object.entries({
    visitDate:'2026-12-05', engineer:'Training Engineer', company:'Test Service Co.',
    scope:'Fictional inspection and servicing sample.', limitations:'Limited to the areas recorded.',
    conditionLeft:'Demo condition only.',
  })) await page.locator('[data-report-field="'+key+'"]').fill(value);
  await page.getByRole('button',{name:'Save maintenance',exact:true}).click();
  await expect(page.locator('.fire-maintenance-save-state')).toContainText('saved');
  await page.getByRole('button',{name:'Back to report',exact:true}).click();
  await page.getByRole('button',{name:'Inspection & servicing certificate',exact:true}).click();
  await expect(form.locator('#certificate-workDescription')).toHaveValue('Example lobby and call points');
  await expect(form.locator('#certificate-visitDate')).toHaveValue('2026-12-05');
  for (const [key,value] of Object.entries({
    siteName:'Example premises', siteAddress:'Example test location', clientName:'Demo customer',
    findings:'The reported checks were completed within the stated scope.',
  })) await form.locator('#certificate-'+key).fill(value);
  await form.locator('[data-certificate-review]').click();
  const preview=form.locator('.certificate-review-preview');
  await expect(preview).toContainText('Annex G.6');
  await expect(preview.locator('.certificate-evidence-appendix')).toContainText('Example lobby and call points');
  await form.locator('[data-certificate-confirm]').check();
  await form.locator('[data-certificate-issue]').click();
  await expect(form.locator('.certificate-issued-preview')).toContainText('Issued certificate');
  const pending=page.waitForEvent('download');
  await form.getByRole('button',{name:'Download PDF',exact:true}).click();
  const pdf=await readFile(await (await pending).path());
  expect(pdf.subarray(0,5).toString()).toBe('%PDF-');
});
