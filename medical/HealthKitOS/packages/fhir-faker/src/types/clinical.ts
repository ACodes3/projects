import type {
  ClinicalPatientRecord,
  ClinicalRecordOptions,
  ClinicalTimelineEvent,
  PatientOptions,
} from '@healthkitos/medmock';
import type { FhirReferenceMode, FhirIdentityRegistry } from '../references/index.js';
import type { FhirPatient } from './patient.js';
import type { FhirEncounter } from './encounter.js';
import type { FhirCondition } from './condition.js';
import type { FhirAllergyIntolerance } from './allergy-intolerance.js';
import type { FhirMedicationRequest } from './medication-request.js';
import type { FhirObservation } from './observation.js';
import type { FhirLaboratoryResource } from './laboratory.js';
import type { FhirInterventionResource } from './intervention.js';
import type { FhirHistoryResource } from './history.js';
import type { FhirDocumentReference } from './document.js';
import type { FhirReference } from './resource.js';

export type FhirClinicalResource =
  | FhirPatient
  | FhirEncounter
  | FhirCondition
  | FhirAllergyIntolerance
  | FhirMedicationRequest
  | FhirObservation
  | FhirLaboratoryResource
  | FhirInterventionResource
  | FhirHistoryResource
  | FhirDocumentReference;

export interface FhirClinicalConversionOptions {
  referenceMode?: FhirReferenceMode;
}

export interface FhirClinicalPatientOptions
  extends
    ClinicalRecordOptions,
    Pick<PatientOptions, 'administrativeGender'>,
    FhirClinicalConversionOptions {}

export type FhirClinicalSourceCollection =
  | 'patient'
  | 'encounters'
  | 'conditions'
  | 'allergies'
  | 'medications'
  | 'observations'
  | 'laboratoryPanels'
  | 'procedures'
  | 'immunizations'
  | 'physicalProfile'
  | 'familyHistory'
  | 'socialHistory'
  | 'clinicalNotes'
  | 'timeline';

/** Sidecar coverage, not a FHIR resource or extension. */
export interface FhirClinicalSourceCoverage {
  collection: FhirClinicalSourceCollection;
  sourceId: string;
  targets: FhirReference[];
  disposition: 'mapped' | 'empty-family-history' | 'timeline-metadata';
}

export interface FhirClinicalTimelineCoverage extends ClinicalTimelineEvent {
  targets: FhirReference[];
}

export interface FhirClinicalPatientResult<
  T extends ClinicalPatientRecord = ClinicalPatientRecord,
> {
  synthetic: true;
  referenceMode: FhirReferenceMode;
  patient: FhirPatient;
  resources: FhirClinicalResource[];
  registry: FhirIdentityRegistry;
  /** Original source record, never mutated by conversion. */
  source: T;
  coverage: FhirClinicalSourceCoverage[];
  timeline: FhirClinicalTimelineCoverage[];
}

export interface FhirClinicalPopulationResult<
  T extends ClinicalPatientRecord = ClinicalPatientRecord,
> {
  synthetic: true;
  referenceMode: FhirReferenceMode;
  patients: FhirClinicalPatientResult<T>[];
  resources: FhirClinicalResource[];
  registry: FhirIdentityRegistry;
}
