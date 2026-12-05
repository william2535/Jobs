/** Original engineer visit prompts, not reproductions of accredited scheme forms. */
export const MAINTENANCE_CHOICES = Object.freeze(['OK', 'Issue', 'Not tested', 'N/A']);
export const maintenanceNeedsNotes = result => ['Issue', 'Not tested', 'N/A'].includes(result);

const fire = {
  title: 'Fire alarm inspection and servicing certificate',
  shortTitle: 'Fire inspection & servicing',
  guidance: 'For non-domestic systems. Review the saved answers, scope and limitations against BS 5839-1:2025 Section 6 and the Annex G.6 model before issue.',
  basis: 'BS 5839-1:2025',
};
const cctv = {
  title: 'CCTV maintenance visit record',
  shortTitle: 'CCTV maintenance',
  guidance: 'Record what you checked against the agreed camera views and recording requirements. Attach or reference a camera schedule for exceptions; do not include credentials or live footage.',
  basisHint: 'If applicable: BS EN IEC 62676-4:2025; BS 8418:2021 for detection-activated systems only.',
  checks: [
    'Camera views, picture quality and obstructions checked against the agreed requirements',
    'Camera mounts, housings, connections and lighting checked',
    'Recording and playback sampled; timestamps checked',
    'Retention and sample export checked against the agreed requirements',
    'PTZ, analytics, triggers or remote monitoring checked where fitted',
    'Recorder, storage, power and network health checked',
    'System left in the agreed operating state and exceptions handed over',
  ],
};
const intruder = {
  title: 'Intruder alarm maintenance visit record',
  shortTitle: 'Intruder maintenance',
  guidance: 'Record the areas and devices tested. Keep any omitted checks, defects, actions and ARC results visible. Do not enter codes or signalling credentials.',
  basisHint: 'If applicable: BS 9263:2016, together with the site’s documented system basis.',
  checks: [
    'System records and changes to the premises or protected areas checked',
    'Detection devices, door contacts and hold-up devices checked where fitted',
    'Control equipment, tamper monitoring and local warning devices checked',
    'Power supplies and standby batteries checked',
    'Alarm signals and receipt by the monitoring centre checked where applicable',
    'Log updated and system left in the agreed operating state',
  ],
};
const access = {
  title: 'Access control maintenance visit record',
  shortTitle: 'Access control maintenance',
  guidance: 'Identify the doors checked and any limitations. Record release and fire-interface checks only where in scope and authorised. Do not enter access codes or personal credential details.',
  basisHint: 'If applicable: BS EN 60839-11-2:2015 or the specified NSI NCP 109 issue 4 basis.',
  checks: [
    'Door, closer, lock, reader and door position monitoring checked',
    'Authorised and denied credential responses checked',
    'Request-to-exit and door alarms checked where fitted',
    'Authorised emergency-release and fire-interface checks recorded where applicable',
    'Controller events, communications and recorded software version reviewed where applicable',
    'Power supplies and standby batteries checked',
    'Door operation restored to the agreed state and exceptions handed over',
  ],
};
export const MAINTENANCE_CERTIFICATES = Object.freeze({
  'fire-servicing': Object.freeze(fire),
  'cctv-maintenance': Object.freeze(cctv),
  'intruder-maintenance': Object.freeze(intruder),
  'access-maintenance': Object.freeze(access),
});
export function maintenanceCertificateKind(job) {
  if ((!job?.discipline || job.discipline === 'Fire') && job?.workType === 'Fire alarm maintenance') return 'fire-servicing';
  if (job?.workType !== 'Maintenance') return '';
  const kinds = {
    Fire: 'fire-servicing', CCTV: 'cctv-maintenance', Intruder: 'intruder-maintenance', 'Access control': 'access-maintenance',
  };
  return Object.hasOwn(kinds, job.discipline) ? kinds[job.discipline] : '';
}
export const maintenanceTemplate = kind => Object.hasOwn(MAINTENANCE_CERTIFICATES, kind) ? MAINTENANCE_CERTIFICATES[kind] : null;
export function certificateChecks(kind, fireChecks) {
  const service = maintenanceTemplate(kind);
  return service ? service.checks || null : Object.hasOwn(fireChecks, kind) ? fireChecks[kind] : null;
}
