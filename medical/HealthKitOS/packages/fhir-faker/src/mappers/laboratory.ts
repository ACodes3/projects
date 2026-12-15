import { ageInYears, MILLISECONDS_PER_DAY, toEpochDay, toUtcTimestamp } from '@healthkitos/core';
import type {
  ClinicalLabPanel,
  ClinicalPatientRecord,
  LabResult,
  Patient,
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
import { createInternalConcept, toFhirQuantity } from '../terminology/index.js';
import { LAB_SOURCE_ANALYTES, LAB_SOURCE_PANELS } from '../terminology/laboratory.js';
import type {
  FhirDiagnosticReport,
  FhirLabObservation,
  FhirLaboratoryResource,
  FhirSpecimen,
} from '../types/laboratory.js';
import type { FhirResourceType } from '../types/resource.js';
import { FHIR_OBSERVATION_CATEGORY_SYSTEM } from './observation.js';
import { mapPatient } from './patient.js';

export const FHIR_DIAGNOSTIC_SERVICE_SYSTEM = 'http://terminology.hl7.org/CodeSystem/v2-0074';
export const FHIR_FASTING_STATUS_SYSTEM = 'http://terminology.hl7.org/CodeSystem/v2-0916';
export const FHIR_OBSERVATION_INTERPRETATION_SYSTEM =
  'http://terminology.hl7.org/CodeSystem/v3-ObservationInterpretation';

const INTERPRETATION = { low: 'L', 'within-range': 'N', high: 'H' } as const;

function timestampDay(value: string): number {
  return Math.floor(toUtcTimestamp(value) / MILLISECONDS_PER_DAY);
}

function validateResult(result: LabResult, age: number): void {
  const { reference } = result;
  const interpretation =
    result.value < reference.low ? 'low' : result.value > reference.high ? 'high' : 'within-range';
  if (
    !Object.hasOwn(LAB_SOURCE_ANALYTES, result.code) ||
    result.unit !== LAB_SOURCE_ANALYTES[result.code].unit ||
    result.display !== LAB_SOURCE_ANALYTES[result.code].display ||
    reference.unit !== result.unit ||
    ![result.value, reference.low, reference.high].every(Number.isFinite) ||
    reference.low >= reference.high ||
    reference.population !== (age >= 18 ? 'synthetic-adult' : 'synthetic-pediatric') ||
    result.interpretation !== interpretation
  ) {
    throw new RangeError(
      'Invalid laboratory quantity, reference interval, population or interpretation.',
    );
  }
}

function validatePanel(panel: ClinicalLabPanel, patient: Patient): void {
  const collected = timestampDay(panel.collectedAt);
  const reported = timestampDay(panel.reportedAt);
  if (
    panel.synthetic !== true ||
    panel.patientId !== patient.id ||
    !/^LAB-[0-9A-F]{12}$/.test(panel.id) ||
    !/^ENC-[0-9A-F]{12}$/.test(panel.encounterId) ||
    panel.status !== 'final' ||
    typeof panel.fasting !== 'boolean' ||
    collected < toEpochDay(patient.birthDate) ||
    reported > toEpochDay(patient.referenceDate) ||
    panel.reportedAt < panel.collectedAt ||
    !Object.hasOwn(LAB_SOURCE_PANELS, panel.code) ||
    !Array.isArray(panel.results) ||
    !Array.isArray(panel.conditionIds) ||
    new Set(panel.conditionIds).size !== panel.conditionIds.length ||
    !panel.conditionIds.every((id) => /^CON-[0-9A-F]{12}$/.test(id))
  ) {
    throw new RangeError('Invalid synthetic laboratory panel or patient relationship.');
  }
  const definition = LAB_SOURCE_PANELS[panel.code];
  const codes = new Set(panel.results.map((entry) => entry.code));
  if (
    panel.specimen !== definition.specimen ||
    panel.results.length !== definition.analytes.length ||
    codes.size !== panel.results.length ||
    !definition.analytes.every((code) => codes.has(code))
  ) {
    throw new RangeError('Invalid or incomplete laboratory panel composition.');
  }
  const age = ageInYears(patient.birthDate, panel.collectedAt.slice(0, 10));
  for (const result of panel.results) {
    validateResult(result, age);
  }
}

export interface FhirLaboratoryPanelResult {
  report: FhirDiagnosticReport;
  specimen: FhirSpecimen;
  observations: FhirLabObservation[];
  registry: FhirIdentityRegistry;
}

export interface FhirClinicalLaboratoryResult {
  resources: FhirLaboratoryResource[];
  /** Laboratory identities only. Merge with patient/encounter identities at dataset assembly. */
  registry: FhirIdentityRegistry;
}

/** Map a modeled panel without generating any new laboratory measurements. */
export function mapLaboratoryPanel(
  panel: ClinicalLabPanel,
  patient: Patient,
  mode: FhirReferenceMode = 'relative',
): FhirLaboratoryPanelResult {
  mapPatient(patient);
  validatePanel(panel, patient);
  const ref = (type: FhirResourceType, id: string) =>
    createFhirReference(createFhirIdentity(type, id), mode);
  const specimenId = deriveFhirId('specimen', panel.id);
  const specimen: FhirSpecimen = {
    ...createFhirIdentity('Specimen', specimenId),
    meta: createSyntheticMeta(),
    identifier: [createBusinessIdentifier(specimenId)],
    type: createInternalConcept('healthkitos-specimen', panel.specimen),
    subject: ref('Patient', patient.id),
    collection: {
      collectedDateTime: panel.collectedAt,
      fastingStatusCodeableConcept: {
        coding: [{ system: FHIR_FASTING_STATUS_SYSTEM, code: panel.fasting ? 'F' : 'NF' }],
      },
    },
  };
  const observations: FhirLabObservation[] = panel.results.map((result) => {
    const id = deriveFhirId('lab', panel.id, result.code);
    return {
      ...createFhirIdentity('Observation', id),
      meta: createSyntheticMeta(),
      identifier: [createBusinessIdentifier(id)],
      status: panel.status,
      category: [{ coding: [{ system: FHIR_OBSERVATION_CATEGORY_SYSTEM, code: 'laboratory' }] }],
      code: createInternalConcept('healthkitos-lab-analyte', result.code, result.display),
      subject: ref('Patient', patient.id),
      encounter: ref('Encounter', panel.encounterId),
      effectiveDateTime: panel.collectedAt,
      issued: panel.reportedAt,
      specimen: ref('Specimen', specimenId),
      valueQuantity: toFhirQuantity(result.value, result.unit),
      interpretation: [
        {
          coding: [
            {
              system: FHIR_OBSERVATION_INTERPRETATION_SYSTEM,
              code: INTERPRETATION[result.interpretation],
            },
          ],
        },
      ],
      referenceRange: [
        {
          low: toFhirQuantity(result.reference.low, result.reference.unit),
          high: toFhirQuantity(result.reference.high, result.reference.unit),
          text: result.reference.population,
        },
      ],
    };
  });
  const report: FhirDiagnosticReport = {
    ...createFhirIdentity('DiagnosticReport', panel.id),
    meta: createSyntheticMeta(),
    identifier: [createBusinessIdentifier(panel.id)],
    status: panel.status,
    category: [{ coding: [{ system: FHIR_DIAGNOSTIC_SERVICE_SYSTEM, code: 'LAB' }] }],
    code: createInternalConcept('healthkitos-lab-panel', panel.code),
    subject: ref('Patient', patient.id),
    encounter: ref('Encounter', panel.encounterId),
    effectiveDateTime: panel.collectedAt,
    issued: panel.reportedAt,
    specimen: [ref('Specimen', specimen.id)],
    result: observations.map((entry) => ref('Observation', entry.id)),
  };
  const registry = new FhirIdentityRegistry();
  registry.register('DiagnosticReport', report.id, [panel.id]);
  registry.register('Specimen', specimen.id, [panel.id, specimen.id]);
  for (const resource of observations) {
    registry.register('Observation', resource.id, [panel.id, resource.id]);
  }
  return { report, specimen, observations, registry };
}

/** Convert all panels and verify their source patient, encounter and condition links. */
export function mapClinicalLaboratories(
  record: Pick<ClinicalPatientRecord, 'patient' | 'encounters' | 'conditions' | 'laboratoryPanels'>,
  mode: FhirReferenceMode = 'relative',
): FhirClinicalLaboratoryResult {
  const { patient, encounters, conditions, laboratoryPanels } = record;
  mapPatient(patient);
  // Validate the mode even when the record has no laboratory panels.
  createFhirReference(createFhirIdentity('Patient', patient.id), mode);
  const encounterMap = new Map(encounters.map((entry) => [entry.id, entry]));
  const conditionMap = new Map(conditions.map((entry) => [entry.id, entry]));
  if (encounterMap.size !== encounters.length || conditionMap.size !== conditions.length) {
    throw new RangeError('Duplicate clinical encounter or condition identity.');
  }
  const resources: FhirLaboratoryResource[] = [];
  const registry = new FhirIdentityRegistry();
  for (const panel of laboratoryPanels) {
    const mapped = mapLaboratoryPanel(panel, patient, mode);
    const encounter = encounterMap.get(panel.encounterId);
    if (
      !encounter ||
      encounter.patientId !== patient.id ||
      encounter.synthetic !== true ||
      timestampDay(panel.collectedAt) < toEpochDay(encounter.startDate) ||
      timestampDay(panel.reportedAt) > toEpochDay(encounter.endDate)
    ) {
      throw new RangeError('Laboratory panel does not match its clinical encounter.');
    }
    for (const id of panel.conditionIds) {
      const condition = conditionMap.get(id);
      if (
        !condition ||
        condition.patientId !== patient.id ||
        condition.synthetic !== true ||
        toEpochDay(condition.recordedDate) > timestampDay(panel.collectedAt)
      ) {
        throw new RangeError('Laboratory panel references an invalid clinical condition.');
      }
    }
    const { report, specimen, observations } = mapped;
    registry.register('DiagnosticReport', report.id, [panel.id]);
    registry.register('Specimen', specimen.id, [panel.id, specimen.id]);
    for (const resource of observations) {
      registry.register('Observation', resource.id, [panel.id, resource.id]);
    }
    resources.push(report, specimen, ...observations);
  }
  return { resources, registry };
}
