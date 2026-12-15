import { toEpochDay } from '@healthkitos/core';
import { OBSERVATION_CATEGORIES, OBSERVATION_STATUSES } from '@healthkitos/medmock';
import type {
  Observation,
  ClinicalVital,
  Patient,
  ClinicalPatientRecord,
  PhysicalSnapshot,
} from '@healthkitos/medmock';
import {
  createBusinessIdentifier,
  createFhirIdentity,
  createFhirReference,
  createSyntheticMeta,
  deriveFhirId,
  FhirIdentityRegistry,
} from '../references/index.js';
import type { FhirReferenceMode } from '../references/index.js';
import {
  createBloodPressurePanelConcept,
  createInternalConcept,
  FHIR_CODE_SYSTEMS,
  getVitalMapping,
  mapVitalMeasurement,
  toFhirQuantity,
} from '../terminology/index.js';
import type { FhirObservation, FhirObservationComponent } from '../types/observation.js';
import { mapPatient } from './patient.js';

export const FHIR_OBSERVATION_CATEGORY_SYSTEM =
  'http://terminology.hl7.org/CodeSystem/observation-category';
export const FHIR_DATA_ABSENT_REASON_SYSTEM =
  'http://terminology.hl7.org/CodeSystem/data-absent-reason';
const SYSTOLIC = 'HK-OBS-002';
const DIASTOLIC = 'HK-OBS-003';
const WEIGHT = 'HK-OBS-007';
const HEIGHT = 'HK-OBS-008';
const BMI = 'HK-CVIT-001';
const VITAL_CODES = [
  'HK-OBS-001',
  SYSTOLIC,
  DIASTOLIC,
  'HK-OBS-004',
  'HK-OBS-005',
  'HK-OBS-006',
  WEIGHT,
  HEIGHT,
  BMI,
] as const;

function isClinical(source: Observation): source is ClinicalVital {
  return 'measuredAt' in source || 'measurementSetId' in source;
}

function base(source: Observation, patient: Patient, mode: FhirReferenceMode, id = source.id) {
  mapPatient(patient);
  const day = toEpochDay(source.effectiveDate);
  if (
    source.synthetic !== true ||
    source.patientId !== patient.id ||
    !/^OBS-[0-9A-F]{12}$/.test(source.id) ||
    source.codeSystem !== 'healthkitos-observation' ||
    !OBSERVATION_CATEGORIES.includes(source.category) ||
    !OBSERVATION_STATUSES.includes(source.status) ||
    typeof source.display !== 'string' ||
    !source.display.trim() ||
    !Number.isFinite(source.value) ||
    day < toEpochDay(patient.birthDate) ||
    day > toEpochDay(patient.referenceDate) ||
    (source.encounterId !== undefined && !/^ENC-[0-9A-F]{12}$/.test(source.encounterId))
  ) {
    throw new RangeError('Invalid synthetic observation or patient relationship.');
  }
  let effectiveDateTime = source.effectiveDate;
  if (isClinical(source)) {
    if (
      source.category !== 'vital-signs' ||
      source.value <= 0 ||
      !/^VSET-[0-9A-F]{12}$/.test(source.measurementSetId) ||
      source.encounterId === undefined ||
      typeof source.measuredAt !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(source.measuredAt) ||
      source.measuredAt.slice(0, 10) !== source.effectiveDate ||
      !Number.isFinite(Date.parse(source.measuredAt)) ||
      new Date(source.measuredAt).toISOString() !== source.measuredAt
    ) {
      throw new RangeError('Invalid clinical measurement timestamp or set.');
    }
    effectiveDateTime = source.measuredAt;
  }
  if (getVitalMapping(source.code) !== undefined && source.category !== 'vital-signs') {
    throw new RangeError('Vital sign code requires the vital-signs category.');
  }
  return {
    ...createFhirIdentity('Observation', id),
    meta: createSyntheticMeta(),
    identifier: [createBusinessIdentifier(source.id)],
    status: source.status,
    category: [{ coding: [{ system: FHIR_OBSERVATION_CATEGORY_SYSTEM, code: source.category }] }],
    subject: createFhirReference(createFhirIdentity('Patient', patient.id), mode),
    ...(source.encounterId === undefined
      ? {}
      : {
          encounter: createFhirReference(createFhirIdentity('Encounter', source.encounterId), mode),
        }),
    effectiveDateTime,
  };
}

function pressureComponent(source: Observation): FhirObservationComponent {
  const { code, valueQuantity } = mapVitalMeasurement(source);
  return { code, valueQuantity };
}

function absentPressure(code: string): FhirObservationComponent {
  const mapping = getVitalMapping(code);
  if (mapping === undefined) throw new RangeError('Unknown blood pressure component.');
  return {
    code: { coding: [{ system: FHIR_CODE_SYSTEMS.loinc, code: mapping.loincCode }] },
    dataAbsentReason: { coding: [{ system: FHIR_DATA_ABSENT_REASON_SYSTEM, code: 'unknown' }] },
  };
}

/** Map a single source. Clinical blood pressure must be mapped as a pair. */
export function mapObservation(
  source: Observation,
  patient: Patient,
  mode: FhirReferenceMode = 'relative',
): FhirObservation {
  const resource = base(source, patient, mode);
  if (source.category === 'vital-signs') {
    const { code, valueQuantity, bloodPressureComponent } = mapVitalMeasurement(source);
    if (bloodPressureComponent) {
      if (isClinical(source))
        throw new RangeError(
          'Use mapBloodPressure or mapClinicalObservations for clinical blood pressure.',
        );
      const component: FhirObservationComponent = { code, valueQuantity };
      return {
        ...resource,
        code: createBloodPressurePanelConcept(),
        component:
          source.code === SYSTOLIC
            ? [component, absentPressure(DIASTOLIC)]
            : [absentPressure(SYSTOLIC), component],
      };
    }
    return { ...resource, code, valueQuantity };
  }
  return {
    ...resource,
    code: createInternalConcept(source.codeSystem, source.code, source.display),
    valueQuantity: toFhirQuantity(source.value, source.unit),
  };
}

/** Combine only the explicitly related clinical systolic and diastolic measurements. */
export function mapBloodPressure(
  systolic: ClinicalVital,
  diastolic: ClinicalVital,
  patient: Patient,
  mode: FhirReferenceMode = 'relative',
): FhirObservation {
  if (
    !isClinical(systolic) ||
    !isClinical(diastolic) ||
    systolic.code !== SYSTOLIC ||
    diastolic.code !== DIASTOLIC ||
    systolic.id === diastolic.id ||
    systolic.measurementSetId !== diastolic.measurementSetId ||
    systolic.encounterId !== diastolic.encounterId ||
    systolic.measuredAt !== diastolic.measuredAt ||
    systolic.effectiveDate !== diastolic.effectiveDate ||
    systolic.status !== diastolic.status
  ) {
    throw new RangeError('Blood pressure requires a matching clinical measurement pair.');
  }
  const resource = base(systolic, patient, mode, deriveFhirId('bp', systolic.measurementSetId));
  base(diastolic, patient, mode);
  if (systolic.value <= diastolic.value)
    throw new RangeError('Invalid clinical blood pressure ordering.');
  return {
    ...resource,
    identifier: [createBusinessIdentifier(systolic.id), createBusinessIdentifier(diastolic.id)],
    code: createBloodPressurePanelConcept(),
    component: [pressureComponent(systolic), pressureComponent(diastolic)],
  };
}

export interface FhirClinicalObservationResult {
  resources: FhirObservation[];
  /** Local observation identities and source aliases; not a complete patient registry. */
  registry: FhirIdentityRegistry;
}

function requireSnapshot(
  snapshot: PhysicalSnapshot,
  group: ReadonlyMap<string, ClinicalVital>,
): void {
  if (
    snapshot.heightCm !== group.get(HEIGHT)?.value ||
    snapshot.weightKg !== group.get(WEIGHT)?.value ||
    snapshot.bmi !== group.get(BMI)?.value
  ) {
    throw new RangeError('Physical snapshot does not match its clinical measurements.');
  }
}

/** Map the complete modeled vital-sign subset without duplicating physical snapshots. */
export function mapClinicalObservations(
  record: Pick<
    ClinicalPatientRecord,
    'patient' | 'encounters' | 'observations' | 'physicalProfile'
  >,
  mode: FhirReferenceMode = 'relative',
): FhirClinicalObservationResult {
  const { patient, observations, physicalProfile, encounters } = record;
  mapPatient(patient);
  if (
    physicalProfile.synthetic !== true ||
    physicalProfile.patientId !== patient.id ||
    !/^PHY-[0-9A-F]{12}$/.test(physicalProfile.id)
  )
    throw new RangeError('Invalid physical profile.');
  const encounterMap = new Map(encounters.map((entry) => [entry.id, entry]));
  if (encounterMap.size !== encounters.length)
    throw new RangeError('Duplicate clinical encounter identity.');
  const groups = new Map<string, Map<string, ClinicalVital>>();
  const sourceIds = new Set<string>();
  for (const source of observations) {
    base(source, patient, mode);
    const encounter = encounterMap.get(source.encounterId);
    if (
      !isClinical(source) ||
      source.category !== 'vital-signs' ||
      !getVitalMapping(source.code) ||
      !encounter ||
      encounter.patientId !== patient.id ||
      encounter.synthetic !== true ||
      toEpochDay(source.effectiveDate) < toEpochDay(encounter.startDate) ||
      toEpochDay(source.effectiveDate) > toEpochDay(encounter.endDate) ||
      sourceIds.has(source.id)
    ) {
      throw new RangeError('Invalid or duplicate clinical measurement or encounter.');
    }
    sourceIds.add(source.id);
    let group = groups.get(source.measurementSetId);
    if (!group) {
      group = new Map();
      groups.set(source.measurementSetId, group);
    }
    const first = group.values().next().value;
    if (
      group.has(source.code) ||
      (first !== undefined &&
        (source.encounterId !== first.encounterId ||
          source.measuredAt !== first.measuredAt ||
          source.status !== first.status))
    ) {
      throw new RangeError('Inconsistent clinical measurement set.');
    }
    group.set(source.code, source);
  }
  const snapshots = new Map<string, PhysicalSnapshot>();
  for (const snapshot of physicalProfile.snapshots) {
    toEpochDay(snapshot.date);
    if (
      snapshots.has(snapshot.date) ||
      ![snapshot.heightCm, snapshot.weightKg, snapshot.bmi].every(
        (v) => Number.isFinite(v) && v > 0,
      )
    )
      throw new RangeError('Invalid or duplicate physical snapshot.');
    snapshots.set(snapshot.date, snapshot);
  }
  const baseline = snapshots.get(physicalProfile.baseline.date);
  if (
    !baseline ||
    baseline.date !== patient.referenceDate ||
    baseline.heightCm !== physicalProfile.baseline.heightCm ||
    baseline.weightKg !== physicalProfile.baseline.weightKg ||
    baseline.bmi !== physicalProfile.baseline.bmi
  )
    throw new RangeError('Physical baseline does not match a snapshot.');
  const covered = new Set<string>();
  const resources: FhirObservation[] = [];
  const registry = new FhirIdentityRegistry();
  for (const [setId, group] of groups) {
    const systolic = group.get(SYSTOLIC);
    const diastolic = group.get(DIASTOLIC);
    const weight = group.get(WEIGHT);
    const height = group.get(HEIGHT);
    if (
      group.size !== VITAL_CODES.length ||
      !VITAL_CODES.every((code) => group.has(code)) ||
      !systolic ||
      !diastolic ||
      !weight ||
      !height
    )
      throw new RangeError('Incomplete clinical measurement set.');
    const snapshot = snapshots.get(systolic.effectiveDate);
    if (!snapshot) throw new RangeError('Missing physical snapshot.');
    requireSnapshot(snapshot, group);
    covered.add(snapshot.date);
    for (const code of VITAL_CODES) {
      const source = group.get(code);
      if (!source) throw new RangeError('Missing clinical vital sign.');
      if (code === DIASTOLIC) continue;
      if (code === SYSTOLIC) {
        const resource = mapBloodPressure(systolic, diastolic, patient, mode);
        registry.register('Observation', resource.id, [systolic.id, diastolic.id, setId]);
        resources.push(resource);
      } else {
        const resource = mapObservation(source, patient, mode);
        const keys = [source.id, setId];
        if (code === WEIGHT || code === HEIGHT || code === BMI) keys.push(physicalProfile.id);
        if (code === BMI)
          resource.derivedFrom = [height, weight].map((entry) =>
            createFhirReference(createFhirIdentity('Observation', entry.id), mode),
          );
        registry.register('Observation', resource.id, keys);
        resources.push(resource);
      }
    }
  }
  if (covered.size !== snapshots.size)
    throw new RangeError('Unrepresented physical snapshot; no measurement will be invented.');
  return { resources, registry };
}
