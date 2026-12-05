import { maintenanceTemplate } from './maintenance-certificates.js';
import { DISCIPLINES, JOB_TYPES, LEGACY_JOB_TYPES, FIRE_SMALL_WORKS_TYPES, jobFormRoute, validateJobClassification, validateFireSmallWorksType } from './job-options.js';

const esc = text => String(text ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);
const options = (entries, value) => entries.map(([key, label]) => `<option value="${esc(key)}"${value === key ? ' selected' : ''}>${esc(label)}</option>`).join('');
const choices = list => [['', 'Choose…'], ...list.map(item => [item, item])];

export function renderJobFormSetup(job, onChange, { smallWorksOnly = false } = {}) {
  const root = document.createElement('section');
  root.className = 'job-form-setup panel';
  const heading = smallWorksOnly ? 'Choose the scope of small works' : 'Job type & form';
  root.innerHTML = `<h2>${heading}</h2>${smallWorksOnly ? '' : `<div class="job-form-fields"><label>Discipline<select name="discipline">${options(choices(DISCIPLINES), job.discipline)}</select></label><label>Job type<select name="workType">${options(choices([...JOB_TYPES, ...LEGACY_JOB_TYPES.filter(kind => kind === job.workType)]), job.workType)}</select></label><label data-custom="discipline">Custom discipline<input name="customDiscipline" maxlength="120" value="${esc(job.customDiscipline)}"></label><label data-custom="workType">Custom job type<input name="customWorkType" maxlength="120" value="${esc(job.customWorkType)}"></label></div>`}<fieldset data-small-works><legend>What are you doing on this visit?</legend><div class="job-form-choices">${Object.entries(FIRE_SMALL_WORKS_TYPES).map(([key, label]) => `<label><input type="radio" name="fireSmallWorksType" value="${key}"${job.fireSmallWorksType === key ? ' checked' : ''}> ${label}</label>`).join('')}</div></fieldset><p data-form-preview aria-live="polite"></p>${smallWorksOnly ? '<button type="button" class="primary" data-save-scope>Save scope</button>' : ''}`;
  const field = name => root.querySelector(`[name="${name}"]`);
  let lastValid = job, touched = false;
  const update = () => {
    const discipline = field('discipline')?.value ?? job.discipline;
    const workType = field('workType')?.value ?? job.workType;
    const smallWorks = discipline === 'Fire' && workType === 'Small works';
    root.querySelector('[data-small-works]').hidden = !smallWorks;
    for (const name of ['discipline', 'workType']) {
      const custom = root.querySelector(`[data-custom="${name}"]`);
      if (custom) custom.hidden = field(name).value !== 'Custom';
    }
    const fireSmallWorksType = validateFireSmallWorksType(smallWorks ? root.querySelector('[name="fireSmallWorksType"]:checked')?.value : undefined);
    const selected = {
      discipline, workType, fireSmallWorksType,
      customDiscipline: field('customDiscipline')?.value ?? job.customDiscipline,
      customWorkType: field('customWorkType')?.value ?? job.customWorkType,
    };
    const preview = root.querySelector('[data-form-preview]');
    const labels = {
      maintenance: 'Assigned: Fire maintenance form.',
      modification: 'Assigned: Fire alarm modification certificate draft.',
      repair: 'Assigned: Fire alarm remedial works record. No certificate is assigned.',
      'choose-small-works': 'Choose the scope to assign the right form.',
      general: workType === 'Call out' ? 'Use the job report for this visit.' : 'Job reports and available forms are in Finalisation.',
    };
    const route = jobFormRoute(selected);
    preview.textContent = labels[route] || `Assigned: ${maintenanceTemplate(route).title}.`;
    const save = root.querySelector('[data-save-scope]');
    if (save) save.disabled = !fireSmallWorksType || fireSmallWorksType === job.fireSmallWorksType;
    try {
      lastValid = { ...validateJobClassification(selected), fireSmallWorksType };
      if (!smallWorksOnly && touched) onChange(lastValid, true);
    } catch {
      if (!smallWorksOnly && touched) onChange(null, false);
      preview.textContent = 'Enter a name for the custom selection before saving.';
    }
  };
  root.addEventListener('change', () => { touched = true; update(); });
  root.addEventListener('input', event => {
    if (!event.target.name?.startsWith('custom')) return;
    touched = true;
    update();
  });
  root.querySelector('[data-save-scope]')?.addEventListener('click', () => onChange(lastValid, true));
  update();
  return root;
}
