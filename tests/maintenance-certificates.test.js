import test from 'node:test';
import assert from 'node:assert/strict';
import { createQuickJob } from '../src/model.js';
import { jobFormRoute } from '../src/job-options.js';
import { maintenanceCertificateKind, maintenanceTemplate } from '../src/maintenance-certificates.js';
import { CERTIFICATE_FIELDS, createCertificateDraft, certificateReadiness, issueCertificate, reviewCertificateDraft } from '../src/certificates.js';
import { createFireMaintenanceDraft, saveFireMaintenance } from '../src/fire-maintenance.js';
import { createJobPackage, importJobPackage } from '../src/packages.js';

const baseJob = discipline => createQuickJob(null, { discipline, workType:'Maintenance' });
function complete(draft) {
  for (const field of CERTIFICATE_FIELDS.filter(f=>f.required)) {
    draft.fields[field.key] ||= field.type==='date' ? '2026-12-05' : 'Synthetic '+field.key;
  }
  return draft;
}

test('CCTV, intruder and access-control maintenance auto-assign the matching unfilled visit record',()=>{
  for(const [discipline,kind,label] of [
    ['CCTV','cctv-maintenance',/recording/i],
    ['Intruder','intruder-maintenance',/tamper/i],
    ['Access control','access-maintenance',/credential/i],
  ]) {
    const job=baseJob(discipline);
    assert.equal(jobFormRoute(job),kind);
    assert.equal(jobFormRoute({...job,workType:'Call out'}),'general');
    const draft=createCertificateDraft(job,null,null,kind);
    assert.equal(draft.fields.certificateKind,kind);
    assert.match(draft.fields.title,/maintenance visit record/i);
    assert.match(maintenanceTemplate(kind).checks.join(' '),label);
    assert.equal(draft.fields.fireCheck0,'');
    assert.equal(draft.fields.standard,'');
    assert.equal(certificateReadiness(job,draft).ready,false);
  }
  assert.equal(maintenanceCertificateKind(baseJob('Security')),'');
  assert.equal(maintenanceCertificateKind({discipline:'__proto__',workType:'Maintenance'}),'');
});

test('a CCTV exception cannot be issued without its reason, handover and follow-up, and the reviewed PDF evidence is retained in transfer',async()=>{
  const job=baseJob('CCTV'),kind='cctv-maintenance';
  const draft=complete(createCertificateDraft(job,null,null,kind));
  maintenanceTemplate(kind).checks.forEach((_,i)=>{ draft.fields['fireCheck'+i]='OK'; });
  draft.fields.fireCheck0='Not tested';
  draft.fields.fireCheck1='Issue\nObstructed view recorded in the test fixture.';
  draft.fields.fireCheck4='N/A';
  assert.throws(()=>reviewCertificateDraft(job,draft),/exception evidence/);
  draft.fields.fireCheck0+='\nCamera 8 inaccessible; request a return visit.';
  draft.fields.fireCheck4+='\nNo PTZ, analytics or monitored triggers fitted.';
  assert.throws(()=>reviewCertificateDraft(job,draft),/Person informed/);
  draft.fields.handover='Demo site manager informed.';
  draft.fields.followUp='Obtain safe access for a return visit.';
  assert.throws(()=>issueCertificate(job,draft),/review/i);
  const reviewed=reviewCertificateDraft(job,draft);
  const certificates=issueCertificate(job,reviewed);
  assert.equal(certificates.issued[0].fields.fireCheck0,draft.fields.fireCheck0);
  const exported=await createJobPackage(null,{...job,certificates});
  const {job: restored}=await importJobPackage({sites:[],jobs:[]},JSON.stringify(exported));
  assert.deepEqual(restored.certificates.issued[0].fields,certificates.issued[0].fields);
  assert.throws(()=>reviewCertificateDraft({...job,settings:{version:1,overrides:{...job.settings?.overrides,discipline:'Intruder',customDiscipline:''}}},draft),/matching maintenance job/);
});

test('fire inspection and servicing requires saved visit evidence and freezes the original answers',()=>{
  const job=baseJob('Fire');
  const blank=complete(createCertificateDraft(job,null,null,'fire-servicing'));
  assert.throws(()=>reviewCertificateDraft(job,blank),/Saved Fire maintenance/);
  const form=createFireMaintenanceDraft(job);
  form.fields.visitDate='2026-12-05';
  form.systemAnswers['areas-devices-tested'].value='Sample of lobby devices.';
  const record=saveFireMaintenance(job,form);
  const saved={...job,fireMaintenance:record};
  const draft=complete(createCertificateDraft(saved,null,null,'fire-servicing'));
  assert.equal(draft.fields.standard,'BS 5839-1:2025');
  assert.equal(draft.fields.visitDate,'2026-12-05');
  assert.equal(draft.fields.workDescription,'Sample of lobby devices.');
  assert.match(certificateReadiness(saved,draft).warnings.join(' '),/not recorded/);
  const reviewed=reviewCertificateDraft(saved,draft);
  const [issued]=issueCertificate(saved,reviewed).issued;
  assert.equal(issued.evidence.job.fireMaintenance.systemAnswers['areas-devices-tested'].value,'Sample of lobby devices.');
  draft.fields.visitDate='2026-12-04';
  assert.throws(()=>reviewCertificateDraft(saved,draft),/matching the saved Fire/);
});
