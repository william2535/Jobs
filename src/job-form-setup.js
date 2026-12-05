import { maintenanceTemplate } from './maintenance-certificates.js';
import { DISCIPLINES, JOB_TYPES, LEGACY_JOB_TYPES, FIRE_SMALL_WORKS_TYPES, jobFormRoute, validateJobClassification, validateFireSmallWorksType } from './job-options.js';

const esc = text => String(text ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);
const options = (entries, value) => entries.map(([key, label]) => `<option value="${esc(key)}"${value === key ? ' selected' : ''}>${esc(label)}</option>`).join('');
const labels = { discipline: 'Discipline', workType: 'Job type' };
const keys = Object.keys(labels);
const values = { discipline: DISCIPLINES, workType: [...JOB_TYPES, ...LEGACY_JOB_TYPES] };
const customKey = { discipline: 'customDiscipline', workType: 'customWorkType' };

function previewText(job) {
  const route = jobFormRoute(job);
  return ({
    maintenance: 'Fire inspection & servicing certificate',
    modification: 'Fire alarm modification certificate draft',
    repair: 'Fire alarm remedial works record',
  })[route] || maintenanceTemplate(route)?.title || '';
}

/** New jobs use a single setup panel above the existing notes editor. */
export function renderJobFormSetup(job, onChange, { smallWorksOnly = false, sites = [], siteLabel } = {}) {
  const root = document.createElement('section');
  root.className = 'job-form-setup panel';
  const draft = !smallWorksOnly;
  if (draft) root.classList.add('job-create');
  const choiceMarkup = (name) => `<fieldset class="creation-choices"><legend>${labels[name]}</legend><div class="creation-choice-grid" data-options="${name}"></div><label class="creation-custom" data-custom="${name}" hidden>Custom ${labels[name].toLowerCase()}<input name="${customKey[name]}" maxlength="120" value="${esc(job[customKey[name]])}"></label></fieldset>`;
  root.innerHTML = `${draft ? `<div class="creation-heading"><div><span class="eyebrow">NEW VISIT</span><h1 tabindex="-1">New job</h1></div><button class="primary" type="submit" form="new-job-notes">Create job</button></div>${sites.length && !job.siteId ? `<label class="creation-site">Site (optional)<select name="siteId">${options([['', 'No site'], ...sites.map(site => [site.id, site.name])], job.initialSiteId)}</select></label>` : siteLabel ? `<p class="creation-site-name"><strong>Site:</strong> ${esc(siteLabel)}</p>` : ''}<div class="creation-fields">${choiceMarkup('workType')}${choiceMarkup('discipline')}</div>` : '<h2>Choose the scope of small works</h2>'}<fieldset class="creation-scope" data-small-works><legend>What are you doing on this visit?</legend><div class="job-form-choices">${Object.entries(FIRE_SMALL_WORKS_TYPES).map(([key, label]) => `<label><input type="radio" name="fireSmallWorksType" value="${key}"${job.fireSmallWorksType === key ? ' checked' : ''}> ${label}</label>`).join('')}</div></fieldset><p data-form-preview aria-live="polite"></p>${draft ? '' : '<button type="button" class="primary" data-save-scope>Save scope</button>'}`;
  const field = name => root.querySelector(`[name="${name}"]`);
  const selected = Object.fromEntries(keys.map(name => [name, job[name] || '']));
  const edited = new Set();
  let siteId = field('siteId')?.value || '';
  let lastValid = job;
  const chips = name => Array.from(root.querySelectorAll(`[data-options="${name}"] button`));
  function drawChips(name) {
    const shown = values[name].filter(value => !LEGACY_JOB_TYPES.includes(value) || value === selected[name]);
    const holder = root.querySelector(`[data-options="${name}"]`);
    holder.innerHTML = shown.map(value => `<button type="button" value="${esc(value)}" data-job-choice="${name}" aria-pressed="false">${esc(value)}</button>`).join('');
  }
  if (draft) keys.forEach(drawChips);
  function update(notify = false) {
    const { discipline, workType } = selected;
    const smallWorks = discipline === 'Fire' && workType === 'Small works';
    root.querySelector('[data-small-works]').hidden = !smallWorks;
    for (const name of keys) {
      const custom = root.querySelector(`[data-custom="${name}"]`);
      if (custom) {
        custom.hidden = selected[name] !== 'Custom';
        const input = field(customKey[name]);
        input.disabled = custom.hidden;
      }
      for (const chip of chips(name)) chip.setAttribute('aria-pressed', String(chip.value === selected[name]));
    }
    const fireSmallWorksType = validateFireSmallWorksType(smallWorks ? root.querySelector('[name="fireSmallWorksType"]:checked')?.value : undefined);
    const candidate = {
      discipline, workType, fireSmallWorksType,
      customDiscipline: field('customDiscipline')?.value ?? job.customDiscipline,
      customWorkType: field('customWorkType')?.value ?? job.customWorkType,
    };
    const preview = root.querySelector('[data-form-preview]');
    const route = jobFormRoute(candidate);
    const assignment = previewText(candidate);
    const hint = route === 'choose-small-works' ? 'Choose the scope to assign the right form.'
      : assignment ? `Finalisation: ${assignment}`
      : !workType && !discipline ? 'Pick the type and discipline, or leave them blank and add them later.'
      : !workType ? 'Pick a job type to see the matching form.'
      : !discipline ? 'Pick a discipline to see the matching form.'
      : workType === 'Call out' ? 'Use the job report for this visit.' : 'Job reports and available forms are in Finalisation.';
    const save = root.querySelector('[data-save-scope]');
    if (save) save.disabled = !fireSmallWorksType || fireSmallWorksType === job.fireSmallWorksType;
    try {
      lastValid = { ...validateJobClassification(candidate), fireSmallWorksType };
      preview.textContent = hint;
      if (draft && notify) onChange({ fields: lastValid, siteId }, true);
    } catch {
      preview.textContent = 'Enter a name for the custom selection before saving.';
      if (draft && notify) onChange(null, false);
    }
  }
  root.addEventListener('click', event => {
    const chip = event.target.closest('[data-job-choice]');
    if (!chip || chip.disabled) return;
    const name = chip.dataset.jobChoice;
    edited.add(name);
    selected[name] = selected[name] === chip.value ? '' : chip.value;
    update(true);
  });
  root.addEventListener('change', event => {
    if (event.target.name === 'siteId') {
      siteId = event.target.value;
      const defaults = sites.find(site => site.id === siteId)?.profile;
      for (const name of keys) {
        if (edited.has(name)) continue;
        selected[name] = defaults?.[name] || '';
        field(customKey[name]).value = defaults?.[customKey[name]] || '';
        drawChips(name);
      }
    }
    update(true);
  });
  root.addEventListener('input', event => {
    const name = keys.find(key => customKey[key] === event.target.name);
    if (!name) return;
    edited.add(name);
    update(true);
  });
  root.querySelector('[data-save-scope]')?.addEventListener('click', () => onChange(lastValid, true));
  update();
  return root;
}
