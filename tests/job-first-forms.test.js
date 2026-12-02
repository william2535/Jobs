import test from 'node:test';
import assert from 'node:assert/strict';
import { createQuickJob } from '../src/model.js';
import { jobFormRoute, validateFireSmallWorksType } from '../src/job-options.js';
import { createJobPackage, importJobPackage } from '../src/packages.js';

test('assign the fire form only from declared type or scope', () => {
  const job = (discipline, workType, fireSmallWorksType) => ({discipline, workType, fireSmallWorksType});
  assert.equal(jobFormRoute(job('Fire', 'Maintenance')), 'maintenance');
  assert.equal(jobFormRoute(job('', 'Fire alarm maintenance')), 'maintenance');
  assert.equal(jobFormRoute(job('Fire', 'Small works')), 'choose-small-works');
  assert.equal(jobFormRoute(job('Fire', 'Small works', 'repair')), 'repair');
  assert.equal(jobFormRoute(job('Fire', 'Small works', 'modification')), 'modification');
  assert.equal(jobFormRoute(job('Fire', 'Call out', 'modification')), 'general');
  assert.equal(jobFormRoute(job('CCTV', 'Small works', 'repair')), 'general');
  assert.throws(() => validateFireSmallWorksType(['repair']), /Choose/);
});

test('small works scope survives a job pack round trip', async () => {
  const job = createQuickJob(null, { discipline: 'Fire', workType: 'Small works' });
  job.fireSmallWorksType = 'repair';
  const pack = await createJobPackage(null, job);
  const { job: imported } = await importJobPackage({ sites: [], jobs: [] }, JSON.stringify(pack));
  assert.equal(imported.fireSmallWorksType, 'repair');
  assert.equal(jobFormRoute(imported), 'repair');
});
