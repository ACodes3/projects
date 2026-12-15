import { toEpochDay, toUtcTimestamp } from '@healthkitos/core';
import type { ClinicalNote, ClinicalPatientRecord } from '@healthkitos/medmock';
import {
  createBusinessIdentifier,
  createFhirIdentity,
  createFhirReference,
  createSyntheticMeta,
  FhirIdentityRegistry,
} from '../references/index.js';
import type { FhirReferenceMode } from '../references/index.js';
import type { FhirClinicalNoteAttachment, FhirDocumentReference } from '../types/document.js';
import type { FhirReference, FhirResourceType } from '../types/resource.js';
import { mapClinicalLaboratories } from './laboratory.js';
import { mapClinicalObservations } from './observation.js';
import { mapPatient } from './patient.js';

export const FHIR_CLINICAL_NOTE_ATTACHMENT_VERSION = '1.0.0';
const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Portable UTF-8 and base64 encoding without Node, DOM or additional dependencies. */
function attachment(
  text: string,
  contentType: FhirClinicalNoteAttachment['contentType'],
  title: string,
  creation: string,
): FhirClinicalNoteAttachment {
  const encoded = encodeURIComponent(text);
  const bytes: number[] = [];
  for (let index = 0; index < encoded.length; index++) {
    if (encoded.charAt(index) === '%') {
      bytes.push(Number.parseInt(encoded.slice(index + 1, index + 3), 16));
      index += 2;
    } else {
      bytes.push(encoded.charCodeAt(index));
    }
  }
  let data = '';
  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index] ?? 0;
    const second = bytes[index + 1] ?? 0;
    const third = bytes[index + 2] ?? 0;
    data += BASE64.charAt(first >> 2) + BASE64.charAt(((first & 3) << 4) | (second >> 4));
    data += index + 1 < bytes.length ? BASE64.charAt(((second & 15) << 2) | (third >> 6)) : '=';
    data += index + 2 < bytes.length ? BASE64.charAt(third & 63) : '=';
  }
  return { contentType, data, size: bytes.length, title, creation };
}

type NoteSource = Pick<
  ClinicalPatientRecord,
  | 'patient'
  | 'encounters'
  | 'conditions'
  | 'medications'
  | 'observations'
  | 'physicalProfile'
  | 'laboratoryPanels'
  | 'procedures'
  | 'immunizations'
>;
type NoteRecord = NoteSource & Pick<ClinicalPatientRecord, 'clinicalNotes' | 'synthetic'>;

interface OwnedRecord {
  id: string;
  patientId: string;
  synthetic: true;
  encounterId?: string;
}

function indexRecords<T extends OwnedRecord>(
  rows: readonly T[],
  patientId: string,
  resourceType: FhirResourceType,
): Map<string, T> {
  const result = new Map<string, T>();
  for (const row of rows) {
    createFhirIdentity(resourceType, row.id);
    if (row.patientId !== patientId || row.synthetic !== true || result.has(row.id)) {
      throw new RangeError(`Invalid or duplicate ${resourceType} source record.`);
    }
    result.set(row.id, row);
  }
  return result;
}

function prepare(source: NoteSource, mode: FhirReferenceMode) {
  const patient = source.patient;
  mapPatient(patient);
  const patientReference = createFhirReference(createFhirIdentity('Patient', patient.id), mode);
  return {
    source,
    mode,
    patientReference,
    encounters: indexRecords(source.encounters, patient.id, 'Encounter'),
    conditions: indexRecords(source.conditions, patient.id, 'Condition'),
    medications: indexRecords(source.medications, patient.id, 'MedicationRequest'),
    observations: indexRecords(source.observations, patient.id, 'Observation'),
    laboratories: indexRecords(source.laboratoryPanels, patient.id, 'DiagnosticReport'),
    procedures: indexRecords(source.procedures, patient.id, 'Procedure'),
    immunizations: indexRecords(source.immunizations, patient.id, 'Immunization'),
    observationRegistry: mapClinicalObservations(source, mode).registry,
    laboratoryRegistry: mapClinicalLaboratories(source, mode).registry,
  };
}

type DocumentContext = ReturnType<typeof prepare>;

function checkedReferences<T extends OwnedRecord>(
  ids: readonly string[],
  rows: ReadonlyMap<string, T>,
  type: FhirResourceType,
  context: DocumentContext,
  note: ClinicalNote,
  available: (row: T) => boolean,
  sameEncounter: boolean,
  registry?: FhirIdentityRegistry,
): FhirReference[] {
  if (!Array.isArray(ids) || new Set(ids).size !== ids.length) {
    throw new RangeError(`Invalid or duplicate note ${type} references.`);
  }
  return Array.from(ids, (id) => {
    const row = rows.get(id);
    if (!row || (sameEncounter && row.encounterId !== note.encounterId) || !available(row)) {
      throw new RangeError(`Note references an unavailable or unrelated ${type}: ${id}`);
    }
    return registry === undefined
      ? createFhirReference(createFhirIdentity(type, id), context.mode)
      : registry.referenceForSource(id, type, context.mode);
  });
}

function mapWithContext(note: ClinicalNote, context: DocumentContext): FhirDocumentReference {
  const { patient } = context.source;
  const authored = toUtcTimestamp(note.authoredAt);
  const day = note.authoredAt.slice(0, 10);
  const encounter = context.encounters.get(note.encounterId);
  if (
    note.synthetic !== true ||
    note.patientId !== patient.id ||
    !/^NOT-[0-9A-F]{12}$/.test(note.id) ||
    (note.authorRole !== 'physician' && note.authorRole !== 'nurse') ||
    ![note.subjective, note.objective, note.assessment, note.plan].every(
      (value) => typeof value === 'string' && value.trim().length > 0,
    ) ||
    !encounter ||
    encounter.status !== 'finished' ||
    toEpochDay(day) < toEpochDay(patient.birthDate) ||
    toEpochDay(day) > toEpochDay(patient.referenceDate) ||
    toEpochDay(day) < toEpochDay(encounter.startDate) ||
    toEpochDay(day) > toEpochDay(encounter.endDate)
  ) {
    throw new RangeError(
      'Invalid synthetic clinical note, authorship, patient or encounter chronology.',
    );
  }
  const onOrBefore = (date: string): boolean => toEpochDay(date) <= toEpochDay(day);
  const timeAvailable = (timestamp: string): boolean => toUtcTimestamp(timestamp) <= authored;
  const links = [
    ...checkedReferences(
      note.conditionIds,
      context.conditions,
      'Condition',
      context,
      note,
      (row) => onOrBefore(row.recordedDate),
      false,
    ),
    ...checkedReferences(
      note.medicationIds,
      context.medications,
      'MedicationRequest',
      context,
      note,
      (row) => onOrBefore(row.authoredDate),
      false,
    ),
    ...checkedReferences(
      note.observationIds,
      context.observations,
      'Observation',
      context,
      note,
      (row) => timeAvailable(row.measuredAt),
      true,
      context.observationRegistry,
    ),
    ...checkedReferences(
      note.laboratoryPanelIds,
      context.laboratories,
      'DiagnosticReport',
      context,
      note,
      (row) => timeAvailable(row.reportedAt),
      true,
      context.laboratoryRegistry,
    ),
    ...checkedReferences(
      note.procedureIds,
      context.procedures,
      'Procedure',
      context,
      note,
      (row) => timeAvailable(row.performedAt),
      true,
    ),
    ...checkedReferences(
      note.immunizationIds,
      context.immunizations,
      'Immunization',
      context,
      note,
      (row) => timeAvailable(row.administeredAt),
      true,
    ),
  ];
  // Preserve first occurrence order, including many-to-one blood pressure aliases.
  const related = [...new Map(links.map((link) => [link.reference, link])).values()];
  // Explicit field order makes encoding deterministic for equivalent input objects.
  const payload = {
    version: FHIR_CLINICAL_NOTE_ATTACHMENT_VERSION,
    note: {
      id: note.id,
      patientId: note.patientId,
      encounterId: note.encounterId,
      authoredAt: note.authoredAt,
      authorRole: note.authorRole,
      subjective: note.subjective,
      objective: note.objective,
      assessment: note.assessment,
      plan: note.plan,
      conditionIds: note.conditionIds,
      medicationIds: note.medicationIds,
      observationIds: note.observationIds,
      laboratoryPanelIds: note.laboratoryPanelIds,
      procedureIds: note.procedureIds,
      immunizationIds: note.immunizationIds,
      synthetic: note.synthetic,
    },
  };
  const text = [
    'SOAP clinical note — synthetic test data',
    `Note: ${note.id}`,
    `Patient: ${note.patientId}`,
    `Encounter: ${note.encounterId}`,
    `Authored: ${note.authoredAt}`,
    `Author role: ${note.authorRole}`,
    '',
    'Subjective',
    note.subjective,
    '',
    'Objective',
    note.objective,
    '',
    'Assessment',
    note.assessment,
    '',
    'Plan',
    note.plan,
    '',
    'Original source references',
    `Conditions: ${note.conditionIds.join(', ')}`,
    `Medications: ${note.medicationIds.join(', ')}`,
    `Observations: ${note.observationIds.join(', ')}`,
    `Laboratory panels: ${note.laboratoryPanelIds.join(', ')}`,
    `Procedures: ${note.procedureIds.join(', ')}`,
    `Immunizations: ${note.immunizationIds.join(', ')}`,
    '',
  ].join('\n');
  return {
    ...createFhirIdentity('DocumentReference', note.id),
    meta: createSyntheticMeta(),
    identifier: [createBusinessIdentifier(note.id)],
    status: 'current',
    type: { text: 'SOAP clinical note' },
    subject: { ...context.patientReference },
    description: `Synthetic SOAP clinical note; recorded author role: ${note.authorRole}.`,
    content: [
      {
        attachment: attachment(
          text,
          'text/plain; charset=utf-8',
          'SOAP clinical note (text)',
          note.authoredAt,
        ),
      },
      {
        attachment: attachment(
          JSON.stringify(payload, null, 2),
          'application/json',
          'SOAP clinical note (source JSON)',
          note.authoredAt,
        ),
      },
    ],
    context: {
      encounter: [
        createFhirReference(createFhirIdentity('Encounter', note.encounterId), context.mode),
      ],
      ...(related.length > 0 ? { related } : {}),
    },
  };
}

/** Convert a single note using its existing patient context and source aliases. */
export function mapClinicalNote(
  note: ClinicalNote,
  source: NoteSource,
  mode: FhirReferenceMode = 'relative',
): FhirDocumentReference {
  return mapWithContext(note, prepare(source, mode));
}

export interface FhirClinicalDocumentResult {
  resources: FhirDocumentReference[];
  /** Document identities only; full dataset assembly is a separate phase. */
  registry: FhirIdentityRegistry;
}

/** Convert all notes in source order. The dependent alias maps are constructed once. */
export function mapClinicalDocuments(
  source: NoteRecord,
  mode: FhirReferenceMode = 'relative',
): FhirClinicalDocumentResult {
  if (source.synthetic !== true) throw new RangeError('Expected a synthetic clinical record.');
  const context = prepare(source, mode);
  const registry = new FhirIdentityRegistry();
  const resources: FhirDocumentReference[] = [];
  const documentedEncounters = new Set<string>();
  // The modeled complete clinical record has exactly one note per encounter.
  // Enforce its encounter-local coverage without restricting the single-note API.
  const localRecords = [
    [source.observations, 'observationIds'],
    [source.laboratoryPanels, 'laboratoryPanelIds'],
    [source.procedures, 'procedureIds'],
    [source.immunizations, 'immunizationIds'],
  ] as const;
  const expected = new Map<string, Map<string, string[]>>();
  for (const [rows, field] of localRecords) {
    for (const row of rows) {
      let group = expected.get(row.encounterId);
      if (group === undefined) {
        group = new Map<string, string[]>();
        expected.set(row.encounterId, group);
      }
      let ids = group.get(field);
      if (ids === undefined) {
        ids = [];
        group.set(field, ids);
      }
      ids.push(row.id);
    }
  }
  for (const note of source.clinicalNotes) {
    const resource = mapWithContext(note, context);
    if (documentedEncounters.has(note.encounterId)) {
      throw new RangeError('Duplicate clinical note for encounter.');
    }
    for (const [, field] of localRecords) {
      const ids = expected.get(note.encounterId)?.get(field) ?? [];
      if (note[field].length !== ids.length) {
        throw new RangeError(`Incomplete clinical note encounter coverage: ${field}`);
      }
    }
    documentedEncounters.add(note.encounterId);
    registry.register('DocumentReference', resource.id, [note.id]);
    resources.push(resource);
  }
  if (documentedEncounters.size !== context.encounters.size) {
    throw new RangeError('Missing clinical note for encounter.');
  }
  return { resources, registry };
}
