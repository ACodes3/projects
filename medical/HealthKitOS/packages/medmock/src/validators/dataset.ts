import { ageInYears, isValidDate } from '@healthkitos/core';
import type { ScenarioDataset } from '../models/scenario.js';
import conditions from '../datasets/conditions.json' with { type: 'json' };
import allergies from '../datasets/allergies.json' with { type: 'json' };
import medications from '../datasets/medications.json' with { type: 'json' };
import observations from '../datasets/observations.json' with { type: 'json' };

export type ValidationIssueCode =
  | 'DUPLICATE_ID'
  | 'MISSING_REFERENCE'
  | 'PATIENT_MISMATCH'
  | 'ENCOUNTER_MISMATCH'
  | 'INVALID_DATE'
  | 'INVALID_CHRONOLOGY'
  | 'AGE_MISMATCH'
  | 'INVALID_STATUS'
  | 'CATALOG_MISMATCH'
  | 'ALLERGY_CONFLICT'
  | 'INVALID_VALUE';

export interface ValidationIssue {
  code: ValidationIssueCode;
  collection: Exclude<keyof ScenarioDataset, 'synthetic'>;
  recordId: string;
  field: string;
  message: string;
}

export interface DatasetValidationReport {
  valid: boolean;
  issues: ValidationIssue[];
}

export function validateDataset(dataset: ScenarioDataset): DatasetValidationReport {
  const issues: ValidationIssue[] = [];
  type Collection = ValidationIssue['collection'];
  function issue(
    collection: Collection,
    recordId: string,
    field: string,
    code: ValidationIssueCode,
    message: string,
  ): void {
    issues.push({ code, collection, recordId, field, message });
  }
  const seen = new Set<string>();
  function index<T extends { id: string }>(
    collection: Collection,
    records: readonly T[],
  ): Map<string, T> {
    const result = new Map<string, T>();
    for (const record of records) {
      if (seen.has(record.id))
        issue(collection, record.id, 'id', 'DUPLICATE_ID', 'Identifier already exists in dataset.');
      seen.add(record.id);
      if (!result.has(record.id)) result.set(record.id, record);
    }
    return result;
  }
  const patients = index('patients', dataset.patients);
  const encounters = index('encounters', dataset.encounters);
  const conditionIndex = index('conditions', dataset.conditions);
  index('allergies', dataset.allergies);
  index('medications', dataset.medications);
  index('observations', dataset.observations);

  function date(c: Collection, id: string, field: string, value: string): boolean {
    if (isValidDate(value)) return true;
    issue(c, id, field, 'INVALID_DATE', 'Expected a valid calendar date.');
    return false;
  }
  function order(
    c: Collection,
    id: string,
    field: string,
    earlier: string,
    later: string,
    message: string,
  ): void {
    if (isValidDate(earlier) && isValidDate(later) && earlier > later)
      issue(c, id, field, 'INVALID_CHRONOLOGY', message);
  }
  function owner(c: Collection, record: { id: string; patientId: string }) {
    const patient = patients.get(record.patientId);
    if (!patient) issue(c, record.id, 'patientId', 'MISSING_REFERENCE', 'Patient not found.');
    return patient;
  }
  function withinLife(
    c: Collection,
    id: string,
    field: string,
    value: string,
    patient: ScenarioDataset['patients'][number] | undefined,
    historical = true,
  ): void {
    if (!date(c, id, field, value) || !patient) return;
    order(c, id, field, patient.birthDate, value, 'Date precedes patient birth.');
    if (historical)
      order(c, id, field, value, patient.referenceDate, 'Date follows patient reference date.');
  }
  function optionalDate(
    c: Collection,
    id: string,
    field: string,
    value: string | undefined,
    required: boolean,
    start: string,
    patient: ScenarioDataset['patients'][number] | undefined,
  ): void {
    if ((value !== undefined) !== required)
      issue(c, id, field, 'INVALID_STATUS', 'Date presence does not match record status.');
    if (value !== undefined) {
      withinLife(c, id, field, value, patient);
      order(c, id, field, start, value, 'End date precedes start or documentation date.');
    }
  }
  function linkedEncounter(
    c: Collection,
    record: { id: string; patientId: string; encounterId?: string },
    field: string,
    value: string,
  ): void {
    if (record.encounterId === undefined) return;
    const encounter = encounters.get(record.encounterId);
    if (!encounter) {
      issue(c, record.id, 'encounterId', 'MISSING_REFERENCE', 'Encounter not found.');
      return;
    }
    if (encounter.patientId !== record.patientId) {
      issue(
        c,
        record.id,
        'encounterId',
        'PATIENT_MISMATCH',
        'Encounter belongs to another patient.',
      );
      return;
    }
    if (encounter.status !== 'finished' && encounter.status !== 'in-progress')
      issue(
        c,
        record.id,
        'encounterId',
        'INVALID_STATUS',
        'Linked encounter must be finished or in progress.',
      );
    order(c, record.id, field, encounter.startDate, value, 'Date precedes linked encounter.');
    if (encounter.endDate !== undefined)
      order(c, record.id, field, value, encounter.endDate, 'Date follows linked encounter.');
  }

  for (const p of dataset.patients) {
    const birthValid = date('patients', p.id, 'birthDate', p.birthDate);
    const referenceValid = date('patients', p.id, 'referenceDate', p.referenceDate);
    order(
      'patients',
      p.id,
      'birthDate',
      p.birthDate,
      p.referenceDate,
      'Birth date follows reference date.',
    );
    if (
      birthValid &&
      referenceValid &&
      p.birthDate <= p.referenceDate &&
      ageInYears(p.birthDate, p.referenceDate) !== p.age
    )
      issue(
        'patients',
        p.id,
        'age',
        'AGE_MISMATCH',
        'Age disagrees with birth and reference dates.',
      );
  }
  for (const e of dataset.encounters) {
    const p = owner('encounters', e);
    withinLife('encounters', e.id, 'startDate', e.startDate, p, e.status !== 'planned');
    if (
      e.status === 'planned' &&
      p &&
      isValidDate(e.startDate) &&
      isValidDate(p.referenceDate) &&
      e.startDate <= p.referenceDate
    )
      issue(
        'encounters',
        e.id,
        'startDate',
        'INVALID_CHRONOLOGY',
        'Planned encounter must start after reference date.',
      );
    optionalDate('encounters', e.id, 'endDate', e.endDate, e.status === 'finished', e.startDate, p);
  }
  for (const c of dataset.conditions) {
    const p = owner('conditions', c);
    withinLife('conditions', c.id, 'onsetDate', c.onsetDate, p);
    withinLife('conditions', c.id, 'recordedDate', c.recordedDate, p);
    order(
      'conditions',
      c.id,
      'onsetDate',
      c.onsetDate,
      c.recordedDate,
      'Onset follows documentation.',
    );
    optionalDate(
      'conditions',
      c.id,
      'resolvedDate',
      c.resolvedDate,
      c.clinicalStatus === 'resolved',
      c.recordedDate,
      p,
    );
    linkedEncounter('conditions', c, 'recordedDate', c.recordedDate);
    const def = conditions.find((item) => item.code === c.code);
    if (!def || def.display !== c.display || c.codeSystem !== 'healthkitos-condition')
      issue('conditions', c.id, 'code', 'CATALOG_MISMATCH', 'Condition disagrees with catalog.');
  }
  const activeAllergies = new Map<string, Set<string>>();
  for (const a of dataset.allergies) {
    const p = owner('allergies', a);
    withinLife('allergies', a.id, 'onsetDate', a.onsetDate, p);
    withinLife('allergies', a.id, 'recordedDate', a.recordedDate, p);
    order(
      'allergies',
      a.id,
      'onsetDate',
      a.onsetDate,
      a.recordedDate,
      'Onset follows documentation.',
    );
    optionalDate(
      'allergies',
      a.id,
      'resolvedDate',
      a.resolvedDate,
      a.clinicalStatus === 'resolved',
      a.recordedDate,
      p,
    );
    const def = allergies.find((item) => item.code === a.code);
    if (
      !def ||
      def.display !== a.display ||
      def.type !== a.type ||
      def.category !== a.category ||
      a.codeSystem !== 'healthkitos-allergy'
    )
      issue('allergies', a.id, 'code', 'CATALOG_MISMATCH', 'Allergy disagrees with catalog.');
    if (a.clinicalStatus === 'active') {
      const codes = activeAllergies.get(a.patientId) ?? new Set<string>();
      codes.add(a.code);
      activeAllergies.set(a.patientId, codes);
    }
  }
  for (const m of dataset.medications) {
    const p = owner('medications', m);
    withinLife('medications', m.id, 'authoredDate', m.authoredDate, p);
    optionalDate(
      'medications',
      m.id,
      'endDate',
      m.endDate,
      m.status === 'completed' || m.status === 'stopped',
      m.authoredDate,
      p,
    );
    linkedEncounter('medications', m, 'authoredDate', m.authoredDate);
    if (m.conditionId !== undefined) {
      const c = conditionIndex.get(m.conditionId);
      if (!c)
        issue('medications', m.id, 'conditionId', 'MISSING_REFERENCE', 'Condition not found.');
      else if (c.patientId !== m.patientId)
        issue(
          'medications',
          m.id,
          'conditionId',
          'PATIENT_MISMATCH',
          'Condition belongs to another patient.',
        );
      else {
        if (
          m.encounterId !== undefined &&
          c.encounterId !== undefined &&
          m.encounterId !== c.encounterId
        )
          issue(
            'medications',
            m.id,
            'encounterId',
            'ENCOUNTER_MISMATCH',
            'Medication and condition reference different encounters.',
          );
        order(
          'medications',
          m.id,
          'authoredDate',
          c.recordedDate,
          m.authoredDate,
          'Medication precedes condition documentation.',
        );
      }
    }
    const def = medications.find((item) => item.code === m.code);
    if (!def || def.display !== m.display || m.codeSystem !== 'healthkitos-medication')
      issue('medications', m.id, 'code', 'CATALOG_MISMATCH', 'Medication disagrees with catalog.');
    if (def?.excludedAllergyCodes.some((code) => activeAllergies.get(m.patientId)?.has(code)))
      issue(
        'medications',
        m.id,
        'code',
        'ALLERGY_CONFLICT',
        'Explicit active allergy fixture exclusion violated.',
      );
  }
  for (const o of dataset.observations) {
    const p = owner('observations', o);
    withinLife('observations', o.id, 'effectiveDate', o.effectiveDate, p);
    linkedEncounter('observations', o, 'effectiveDate', o.effectiveDate);
    const def = observations.find((item) => item.code === o.code);
    if (
      !def ||
      def.display !== o.display ||
      def.category !== o.category ||
      def.unit !== o.unit ||
      o.codeSystem !== 'healthkitos-observation'
    )
      issue(
        'observations',
        o.id,
        'code',
        'CATALOG_MISMATCH',
        'Observation disagrees with catalog.',
      );
    if (!Number.isFinite(o.value))
      issue('observations', o.id, 'value', 'INVALID_VALUE', 'Observation value must be finite.');
  }
  return { valid: issues.length === 0, issues };
}
