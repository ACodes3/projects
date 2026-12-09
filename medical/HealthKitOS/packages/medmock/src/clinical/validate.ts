// packages/medmock/src/clinical/validate.ts

import { ageInYears, isValidDate, toEpochDay } from '@healthkitos/core';

import {
  CLINICAL_RULE_VERSION,
  CONDITION_RULES,
  MEDICATION_DISPLAYS,
  ALLERGY_RULES,
  LAB_ANALYTES,
  LAB_PANELS,
  LAB_DERIVED_ANALYTES,
  VACCINE_RULES,
  VITAL_DEFINITIONS,
  PROCEDURE_RULES,
} from '../datasets/clinical-rules.js';

import type {
  ClinicalPatientRecord,
  ClinicalValidationIssue,
  ClinicalValidationReport,
  ClinicalValidationIssueCode,
  ClinicalCSVExport,
  ClinicalVital,
} from '../models/clinical.js';

import {
  ageInMonths,
  calculateBMI,
  correlateLabValues,
  medicationExclusions,
  validatePlanningInput,
  vaccineExcluded,
  roundClinical,
  physicalSnapshotAt,
} from './rules.js';

import { buildClinicalTimeline, planClinicalImmunizations } from './timeline.js';

type Collection = keyof ClinicalCSVExport;
type Check = (value: unknown) => boolean;
type Shape = Readonly<Record<string, Check>>;

const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const text: Check = (value) => typeof value === 'string' && value.trim().length > 0;

const number: Check = (value) => typeof value === 'number' && Number.isFinite(value);

const nonnegative: Check = (value) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

const integer: Check = (value) =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

const positive: Check = (value) => typeof value === 'number' && Number.isFinite(value) && value > 0;

const boolean: Check = (value) => typeof value === 'boolean';

const date: Check = (value) => typeof value === 'string' && isValidDate(value);

const timestamp: Check = (value) =>
  typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) &&
  isValidDate(value.slice(0, 10)) &&
  Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString() === value;

const literal =
  (...values: readonly unknown[]): Check =>
  (value) =>
    values.includes(value);

const optional =
  (check: Check): Check =>
  (value) =>
    value === undefined || check(value);

const nullable =
  (check: Check): Check =>
  (value) =>
    value === null || check(value);

const array =
  (check: Check): Check =>
  (value) =>
    Array.isArray(value) && Array.from(value).every(check);

const shape =
  (fields: Shape): Check =>
  (value) =>
    object(value) && Object.entries(fields).every(([key, check]) => check(value[key]));

const id =
  (prefix: string): Check =>
  (value) =>
    typeof value === 'string' && new RegExp(`^${prefix}-[0-9A-F]{12}$`).test(value);

const ids = array(text);

const entity = {
  patientId: id('PAT'),
  synthetic: literal(true),
};

const snapshot = shape({
  date,
  heightCm: positive,
  weightKg: positive,
  bmi: positive,
});

const conditionDates = {
  onsetDate: date,
  recordedDate: date,
  resolvedDate: optional(date),
};

const severity = literal('mild', 'moderate', 'severe');

const catalogCode =
  (catalog: object): Check =>
  (value) =>
    typeof value === 'string' && Object.hasOwn(catalog, value);

const reason = literal(
  'routine-review',
  'new-diagnosis',
  'condition-follow-up',
  'acute-illness',
  'recovery-review',
  'vaccination',
);

const profile = literal('general', 'healthy', 'chronic-care', 'acute-care');

const clinicalStatus = literal('active', 'inactive', 'resolved');

const contactPoint = (system: string): Check =>
  shape({
    system: literal(system),
    value: text,
    use: literal('home', 'work', 'mobile'),
    synthetic: literal(true),
  });

const fields: Readonly<Record<string, readonly [Collection, Check]>> = {
  patient: [
    'patients',
    shape({
      id: id('PAT'),
      givenName: text,
      familyName: text,
      birthDate: date,
      referenceDate: date,
      age: integer,
      administrativeGender: literal('male', 'female', 'other', 'unknown'),
      active: boolean,
      synthetic: literal(true),
      address: shape({
        line: array(text),
        city: text,
        postalCode: text,
        country: text,
        countryCode: literal('GB', 'SI'),
        synthetic: literal(true),
      }),
      contact: shape({
        email: contactPoint('email'),
        phone: contactPoint('phone'),
        synthetic: literal(true),
      }),
    }),
  ],

  physicalProfile: [
    'physicalProfiles',
    shape({
      ...entity,
      id: id('PHY'),
      baseline: snapshot,
      snapshots: array(snapshot),
    }),
  ],

  conditions: [
    'conditions',
    array(
      shape({
        ...entity,
        id: id('CON'),
        encounterId: id('ENC'),
        code: catalogCode(CONDITION_RULES),
        codeSystem: literal('healthkitos-condition'),
        display: text,
        clinicalStatus,
        ...conditionDates,
        course: literal('acute', 'chronic', 'episodic'),
        phenotype: text,
        severity,
        symptoms: array(text),
      }),
    ),
  ],

  allergies: [
    'allergies',
    array(
      shape({
        ...entity,
        id: id('ALG'),
        code: catalogCode(ALLERGY_RULES),
        codeSystem: literal('healthkitos-allergy'),
        display: text,
        type: literal('allergy', 'intolerance'),
        category: literal('food', 'medication', 'environment'),
        clinicalStatus,
        criticality: literal('low', 'high', 'unable-to-assess'),
        ...conditionDates,
        reactions: array(text),
        severity,
        excludedMedicationCodes: array(text),
        excludedVaccineCodes: array(catalogCode(VACCINE_RULES)),
      }),
    ),
  ],

  medications: [
    'medications',
    array(
      shape({
        ...entity,
        id: id('MED'),
        encounterId: id('ENC'),
        conditionId: id('CON'),
        code: catalogCode(MEDICATION_DISPLAYS),
        codeSystem: literal('healthkitos-medication'),
        display: text,
        status: literal('active', 'completed'),
        authoredDate: date,
        endDate: optional(date),
        dose: shape({
          amount: positive,
          unit: literal('mg', 'microgram', 'puff'),
          route: literal('oral', 'inhalation'),
          frequency: literal('once-daily', 'twice-daily', 'as-needed'),
          maxAdministrationsPerDay: positive,
          formulation: text,
          administration: text,
        }),
        intendedDurationDays: nullable(integer),
        indication: text,
        reviewDate: nullable(date),
      }),
    ),
  ],

  encounters: [
    'encounters',
    array(
      shape({
        ...entity,
        id: id('ENC'),
        type: literal('outpatient', 'inpatient', 'emergency'),
        status: literal('finished'),
        startDate: date,
        endDate: date,
        reason,
        reasons: array(reason),
        reasonConditionIds: ids,
        activeConditionIds: ids,
        symptoms: array(text),
        outcome: literal(
          'reviewed',
          'treatment-initiated',
          'recovered',
          'vaccinated',
          'procedure-completed',
        ),
      }),
    ),
  ],

  observations: [
    'observations',
    array(
      shape({
        ...entity,
        id: id('OBS'),
        encounterId: id('ENC'),
        measurementSetId: id('VSET'),
        code: catalogCode(VITAL_DEFINITIONS),
        codeSystem: literal('healthkitos-observation'),
        display: text,
        category: literal('vital-signs'),
        status: literal('final'),
        value: number,
        unit: text,
        effectiveDate: date,
        measuredAt: timestamp,
      }),
    ),
  ],

  laboratoryPanels: [
    'laboratoryPanels',
    array(
      shape({
        ...entity,
        id: id('LAB'),
        encounterId: id('ENC'),
        conditionIds: ids,
        code: catalogCode(LAB_PANELS),
        collectedAt: timestamp,
        reportedAt: timestamp,
        specimen: literal('whole-blood', 'serum', 'plasma'),
        fasting: boolean,
        status: literal('final'),
        results: array(
          shape({
            code: catalogCode(LAB_ANALYTES),
            display: text,
            value: number,
            unit: text,
            reference: shape({
              low: number,
              high: number,
              unit: text,
              population: literal('synthetic-adult', 'synthetic-pediatric'),
            }),
            interpretation: literal('low', 'within-range', 'high'),
          }),
        ),
      }),
    ),
  ],

  procedures: [
    'procedures',
    array(
      shape({
        ...entity,
        id: id('PRC'),
        encounterId: id('ENC'),
        conditionIds: ids,
        code: catalogCode(PROCEDURE_RULES),
        display: text,
        category: literal('diagnostic', 'therapeutic', 'surgical', 'preventive'),
        performedAt: timestamp,
        status: literal('completed'),
        outcome: text,
        bodySite: text,
        anesthesia: literal('none', 'local', 'general'),
        complications: array(text),
      }),
    ),
  ],

  immunizations: [
    'immunizations',
    array(
      shape({
        ...entity,
        id: id('IMM'),
        encounterId: id('ENC'),
        code: catalogCode(VACCINE_RULES),
        display: text,
        administeredAt: timestamp,
        ageAtAdministration: integer,
        ageMonthsAtAdministration: integer,
        doseNumber: integer,
        route: literal('intramuscular', 'subcutaneous'),
        site: literal('deltoid', 'anterolateral-thigh'),
        status: literal('completed'),
      }),
    ),
  ],

  familyHistory: [
    'familyHistory',
    shape({
      ...entity,
      id: id('FAM'),
      recordedDate: date,
      entries: array(
        shape({
          relationship: literal(
            'mother',
            'father',
            'sibling',
            'maternal-grandparent',
            'paternal-grandparent',
          ),
          conditionCode: catalogCode(CONDITION_RULES),
          conditionDisplay: text,
          onsetAge: integer,
        }),
      ),
    }),
  ],

  socialHistory: [
    'socialHistory',
    shape({
      ...entity,
      id: id('SOC'),
      recordedDate: date,
      smokingStatus: literal('never', 'former', 'current'),
      cigarettesPerDay: integer,
      smokingYears: nonnegative,
      smokingStartedDate: nullable(date),
      smokingStoppedDate: nullable(date),
      alcoholUnitsPerWeek: nonnegative,
      activityMinutesPerWeek: integer,
      occupation: text,
      livingArrangement: literal('with-family', 'alone', 'shared-household', 'assisted-living'),
      historicalCigarettesPerDay: optional(integer),
      packYears: optional(nonnegative),
    }),
  ],

  clinicalNotes: [
    'clinicalNotes',
    array(
      shape({
        ...entity,
        id: id('NOT'),
        encounterId: id('ENC'),
        authoredAt: timestamp,
        authorRole: literal('physician', 'nurse'),
        subjective: text,
        objective: text,
        assessment: text,
        plan: text,
        conditionIds: ids,
        medicationIds: ids,
        observationIds: ids,
        laboratoryPanelIds: ids,
        procedureIds: ids,
        immunizationIds: ids,
      }),
    ),
  ],

  timeline: [
    'timelines',
    shape({
      ...entity,
      id: id('TLN'),
      startDate: date,
      endDate: date,
      events: array(
        shape({
          date,
          kind: text,
          recordId: text,
          encounterId: optional(id('ENC')),
        }),
      ),
    }),
  ],

  ruleVersion: ['patients', literal(CLINICAL_RULE_VERSION)],

  profile: ['patients', profile],

  synthetic: ['patients', literal(true)],
};

export function validateClinicalPatient(input: unknown): ClinicalValidationReport {
  const issues: ClinicalValidationIssue[] = [];

  function issue(
    code: ClinicalValidationIssueCode,
    collection: Collection,
    recordId: string,
    field: string,
    message: string,
  ): void {
    issues.push({
      code,
      collection,
      recordId,
      field,
      message,
    });
  }

  const report = (): ClinicalValidationReport => ({
    valid: issues.length === 0,
    issues,
  });

  if (!object(input)) {
    issue('INVALID_STRUCTURE', 'patients', '', 'record', 'Expected a clinical patient object.');

    return report();
  }

  for (const [key, [collection, check]] of Object.entries(fields)) {
    if (!check(input[key])) {
      issue(
        'INVALID_STRUCTURE',
        collection,
        '',
        key,
        'Missing or incorrectly typed clinical section or nested field.',
      );
    }
  }

  if (issues.length > 0) {
    return report();
  }

  const record = input as unknown as ClinicalPatientRecord;

  const { patient } = record;

  const within = (value: string): boolean =>
    value.slice(0, 10) >= patient.birthDate && value.slice(0, 10) <= patient.referenceDate;

  if (
    patient.age > 120 ||
    patient.birthDate > patient.referenceDate ||
    ageInYears(patient.birthDate, patient.referenceDate) !== patient.age
  ) {
    issue(
      'AGE_MISMATCH',
      'patients',
      patient.id,
      'age',
      'Patient age or reference date is inconsistent.',
    );

    return report();
  }

  if (
    patient.address.line.length === 0 ||
    !patient.contact.email.value.endsWith('@healthkitos.invalid') ||
    !/^TEST-PHONE-\d{6}$/.test(patient.contact.phone.value)
  ) {
    issue(
      'RECORD_COMPLETENESS',
      'patients',
      patient.id,
      'contact',
      'Missing address or unsafe synthetic contact information.',
    );
  }

  const groups = {
    physicalProfiles: [record.physicalProfile],
    encounters: record.encounters,
    conditions: record.conditions,
    allergies: record.allergies,
    medications: record.medications,
    observations: record.observations,
    laboratoryPanels: record.laboratoryPanels,
    procedures: record.procedures,
    immunizations: record.immunizations,
    familyHistory: [record.familyHistory],
    socialHistory: [record.socialHistory],
    clinicalNotes: record.clinicalNotes,
    timelines: [record.timeline],
  } satisfies Partial<
    Record<
      Collection,
      readonly {
        id: string;
        patientId: string;
      }[]
    >
  >;

  const used = new Set([patient.id]);

  for (const [collection, entities] of Object.entries(groups)) {
    for (const entry of entities) {
      if (used.has(entry.id)) {
        issue(
          'DUPLICATE_ID',
          collection as Collection,
          entry.id,
          'id',
          'Duplicate record identifier.',
        );
      }

      used.add(entry.id);

      if (entry.patientId !== patient.id) {
        issue(
          'PATIENT_MISMATCH',
          collection as Collection,
          entry.id,
          'patientId',
          'Record belongs to another patient.',
        );
      }
    }
  }

  let planningInputValid = true;

  try {
    validatePlanningInput({
      patient,
      baseline: record.physicalProfile.baseline,
      allergies: record.allergies,
      familyHistory: record.familyHistory,
      socialHistory: record.socialHistory,
      options: { maxAge: 120 },
    });
  } catch (error) {
    planningInputValid = false;

    issue(
      'INVALID_VALUE',
      'patients',
      patient.id,
      'clinicalState',
      error instanceof Error ? error.message : 'Invalid initial clinical state.',
    );
  }

  const encounters = new Map(record.encounters.map((entry) => [entry.id, entry]));

  const conditions = new Map(record.conditions.map((entry) => [entry.id, entry]));

  function linkedDate(
    collection: Collection,
    entryId: string,
    encounterId: string,
    value: string,
  ): void {
    const encounter = encounters.get(encounterId);

    if (!encounter) {
      issue('MISSING_REFERENCE', collection, entryId, 'encounterId', 'Encounter does not exist.');
    } else if (
      !within(value) ||
      value.slice(0, 10) < encounter.startDate ||
      value.slice(0, 10) > encounter.endDate
    ) {
      issue(
        'INVALID_CHRONOLOGY',
        collection,
        entryId,
        'date',
        'Record lies outside the linked encounter.',
      );
    }
  }

  function conditionRefs(
    collection: Collection,
    entryId: string,
    refs: readonly string[],
    day: string,
  ): void {
    for (const ref of refs) {
      const condition = conditions.get(ref);

      if (!condition) {
        issue(
          'MISSING_REFERENCE',
          collection,
          entryId,
          'conditionIds',
          `Unknown condition ${ref}.`,
        );
      } else if (condition.recordedDate > day.slice(0, 10)) {
        issue(
          'INVALID_CHRONOLOGY',
          collection,
          entryId,
          'conditionIds',
          'Condition not yet recorded.',
        );
      }
    }
  }

  const physical = new Map<string, ClinicalPatientRecord['physicalProfile']['baseline']>();

  const baseline = record.physicalProfile.baseline;

  for (const [index, snap] of record.physicalProfile.snapshots.entries()) {
    if (physical.has(snap.date)) {
      issue(
        'PHYSICAL_MISMATCH',
        'physicalSnapshots',
        record.physicalProfile.id,
        'date',
        'Duplicate physical snapshot date.',
      );
    }

    physical.set(snap.date, snap);

    if (
      !within(snap.date) ||
      snap.bmi !== calculateBMI(snap.heightCm, snap.weightKg) ||
      (index > 0 && record.physicalProfile.snapshots[index - 1]!.date >= snap.date)
    ) {
      issue(
        'PHYSICAL_MISMATCH',
        'physicalSnapshots',
        record.physicalProfile.id,
        'measurements',
        'Inconsistent physical measurements or date.',
      );
    }

    if (planningInputValid && within(snap.date)) {
      const day = toEpochDay(snap.date);

      const low = physicalSnapshotAt(patient, baseline, day, 0.035);

      const high = physicalSnapshotAt(patient, baseline, day, -0.035);

      if (
        snap.heightCm !== low.heightCm ||
        snap.weightKg < low.weightKg ||
        snap.weightKg > high.weightKg
      ) {
        issue(
          'PHYSICAL_MISMATCH',
          'physicalSnapshots',
          record.physicalProfile.id,
          'measurements',
          'Height or weight disagrees with the modeled growth and weight history.',
        );
      }
    }
  }

  const last = physical.get(patient.referenceDate);

  if (
    !last ||
    last.heightCm !== baseline.heightCm ||
    last.weightKg !== baseline.weightKg ||
    last.bmi !== baseline.bmi
  ) {
    issue(
      'PHYSICAL_MISMATCH',
      'physicalProfiles',
      record.physicalProfile.id,
      'baseline',
      'Baseline is missing from snapshots or differs.',
    );
  }

  const ordered = record.encounters.slice().sort((a, b) => a.startDate.localeCompare(b.startDate));

  if (!ordered.length) {
    issue(
      'RECORD_COMPLETENESS',
      'encounters',
      patient.id,
      'encounters',
      'At least one clinical encounter is required.',
    );
  }

  for (const [index, encounter] of ordered.entries()) {
    if (
      !within(encounter.startDate) ||
      !within(encounter.endDate) ||
      encounter.startDate > encounter.endDate
    ) {
      issue(
        'INVALID_CHRONOLOGY',
        'encounters',
        encounter.id,
        'startDate',
        'Invalid encounter interval.',
      );
    }

    if (index > 0 && ordered[index - 1]!.endDate >= encounter.startDate) {
      issue(
        'OVERLAPPING_ENCOUNTER',
        'encounters',
        encounter.id,
        'startDate',
        'Encounter overlaps a previous encounter.',
      );
    }

    conditionRefs(
      'encounters',
      encounter.id,
      encounter.reasonConditionIds.concat(encounter.activeConditionIds),
      encounter.endDate,
    );

    if (!encounter.reasons.includes(encounter.reason)) {
      issue(
        'INVALID_VALUE',
        'encounters',
        encounter.id,
        'reason',
        'Primary reason is missing from encounter reasons.',
      );
    }
  }

  for (const condition of record.conditions) {
    const rule = CONDITION_RULES[condition.code];

    linkedDate('conditions', condition.id, condition.encounterId!, condition.recordedDate);

    if (
      condition.display !== rule.display ||
      condition.course !== rule.course ||
      condition.phenotype !== rule.phenotype ||
      condition.severity !== rule.severity
    ) {
      issue(
        'CATALOG_MISMATCH',
        'conditions',
        condition.id,
        'code',
        'Condition differs from the clinical catalog.',
      );
    }

    if (
      !within(condition.onsetDate) ||
      !within(condition.recordedDate) ||
      condition.onsetDate > condition.recordedDate ||
      (within(condition.recordedDate) &&
        ageInYears(patient.birthDate, condition.recordedDate) < rule.minimumAge) ||
      (condition.clinicalStatus === 'resolved') !== (condition.resolvedDate !== undefined) ||
      (condition.resolvedDate !== undefined &&
        (!within(condition.resolvedDate) || condition.resolvedDate < condition.recordedDate))
    ) {
      issue(
        'INVALID_CHRONOLOGY',
        'conditions',
        condition.id,
        'onsetDate',
        'Invalid disease chronology or age.',
      );
    }
  }

  if (
    (record.profile === 'healthy' && record.conditions.length !== 0) ||
    (record.profile === 'chronic-care' &&
      (!record.conditions.length || record.conditions.some((item) => item.course === 'acute'))) ||
    (record.profile === 'acute-care' && !record.conditions.some((item) => item.course === 'acute'))
  ) {
    issue(
      'INVALID_VALUE',
      'conditions',
      patient.id,
      'profile',
      'Conditions do not match the selected clinical profile.',
    );
  }

  const excluded = medicationExclusions(record.allergies);

  const conditionCodes = new Set(record.conditions.map((entry) => entry.code));

  for (const medication of record.medications) {
    linkedDate('medications', medication.id, medication.encounterId, medication.authoredDate);

    const condition = conditions.get(medication.conditionId);

    if (!condition) {
      issue(
        'MISSING_REFERENCE',
        'medications',
        medication.id,
        'conditionId',
        'Medication condition does not exist.',
      );
    } else {
      const candidates = CONDITION_RULES[condition.code].regimens
        .flat()
        .filter((rule) => rule.medicationCode === medication.code);

      const snap = physical.get(medication.authoredDate);

      const age = within(medication.authoredDate)
        ? ageInYears(patient.birthDate, medication.authoredDate)
        : -1;

      if (
        condition.clinicalStatus === 'inactive' ||
        condition.recordedDate > medication.authoredDate ||
        (condition.resolvedDate !== undefined &&
          condition.resolvedDate < medication.authoredDate) ||
        condition.encounterId !== medication.encounterId ||
        medication.indication !== condition.display ||
        !candidates.some(
          (rule) =>
            age >= rule.minimumAge &&
            age <= rule.maximumAge &&
            snap !== undefined &&
            snap.weightKg >= rule.minimumWeightKg &&
            !rule.excludedConditionCodes.some((item) => conditionCodes.has(item)) &&
            rule.durationDays === medication.intendedDurationDays &&
            Object.entries(rule.dose).every(
              ([key, value]) => medication.dose[key as keyof typeof medication.dose] === value,
            ),
        )
      ) {
        issue(
          'MEDICATION_INDICATION_MISMATCH',
          'medications',
          medication.id,
          'conditionId',
          'Treatment does not match an eligible modeled regimen.',
        );
      }

      const intendedEnd =
        medication.intendedDurationDays === null
          ? Infinity
          : toEpochDay(medication.authoredDate) + medication.intendedDurationDays - 1;

      const expectedEnd = Math.min(
        intendedEnd,
        condition.resolvedDate === undefined ? Infinity : toEpochDay(condition.resolvedDate),
      );

      if (
        expectedEnd <= toEpochDay(patient.referenceDate)
          ? toEpochDay(medication.endDate ?? medication.authoredDate) !== expectedEnd ||
            medication.endDate === undefined
          : medication.endDate !== undefined
      ) {
        issue(
          'INVALID_CHRONOLOGY',
          'medications',
          medication.id,
          'endDate',
          'Medication course length disagrees with modeled treatment.',
        );
      }

      for (const other of record.medications) {
        if (
          other.id === medication.id ||
          other.authoredDate > (medication.endDate ?? patient.referenceDate) ||
          medication.authoredDate > (other.endDate ?? patient.referenceDate)
        ) {
          continue;
        }

        if (
          other.code === medication.code ||
          candidates.every((rule) => rule.excludedMedicationCodes.includes(other.code))
        ) {
          issue(
            'MEDICATION_INDICATION_MISMATCH',
            'medications',
            medication.id,
            'code',
            'Overlapping duplicate or incompatible modeled medication.',
          );
        }
      }

      if (
        condition.resolvedDate !== undefined &&
        (medication.endDate === undefined || medication.endDate > condition.resolvedDate)
      ) {
        issue(
          'INVALID_CHRONOLOGY',
          'medications',
          medication.id,
          'endDate',
          'Treatment extends beyond modeled condition resolution.',
        );
      }
    }

    if (medication.display !== MEDICATION_DISPLAYS[medication.code]) {
      issue(
        'CATALOG_MISMATCH',
        'medications',
        medication.id,
        'display',
        'Medication display differs from catalog.',
      );
    }

    if (excluded.has(medication.code)) {
      issue(
        'ALLERGY_CONFLICT',
        'medications',
        medication.id,
        'code',
        'Medication excluded by recorded allergy history.',
      );
    }

    if (
      (medication.status === 'completed') !== (medication.endDate !== undefined) ||
      (medication.endDate !== undefined &&
        (!within(medication.endDate) || medication.endDate < medication.authoredDate)) ||
      (medication.reviewDate !== null &&
        (!within(medication.reviewDate) || medication.reviewDate <= medication.authoredDate))
    ) {
      issue(
        'INVALID_CHRONOLOGY',
        'medications',
        medication.id,
        'endDate',
        'Invalid treatment interval or review date.',
      );
    }
  }

  const measurementSets = new Map<string, ClinicalVital[]>();

  for (const observation of record.observations) {
    linkedDate('observations', observation.id, observation.encounterId, observation.measuredAt);

    const definition = VITAL_DEFINITIONS[observation.code];

    if (
      observation.display !== definition.display ||
      observation.unit !== definition.unit ||
      observation.effectiveDate !== observation.measuredAt.slice(0, 10) ||
      observation.value <= 0
    ) {
      issue(
        'CATALOG_MISMATCH',
        'observations',
        observation.id,
        'value',
        'Observation metadata, value or date is inconsistent.',
      );
    }

    const group = measurementSets.get(observation.measurementSetId) ?? [];

    group.push(observation);

    measurementSets.set(observation.measurementSetId, group);
  }

  for (const [setId, group] of measurementSets) {
    const first = group[0]!;

    const values = new Map(group.map((item) => [item.code, item.value]));

    if (
      used.has(setId) ||
      group.length !== Object.keys(VITAL_DEFINITIONS).length ||
      values.size !== group.length ||
      group.some(
        (item) => item.encounterId !== first.encounterId || item.measuredAt !== first.measuredAt,
      ) ||
      (values.get('HK-OBS-002') ?? 0) <= (values.get('HK-OBS-003') ?? Infinity)
    ) {
      issue(
        'VITAL_PAIR_MISMATCH',
        'observations',
        setId,
        'measurementSetId',
        'Incomplete or inconsistent vital measurement set.',
      );
    }

    const snap = physical.get(first.effectiveDate);

    if (
      !snap ||
      values.get('HK-OBS-007') !== snap.weightKg ||
      values.get('HK-OBS-008') !== snap.heightCm ||
      values.get('HK-CVIT-001') !== snap.bmi
    ) {
      issue(
        'PHYSICAL_MISMATCH',
        'observations',
        setId,
        'value',
        'Vital measurements disagree with physical profile.',
      );
    }
  }

  for (const panel of record.laboratoryPanels) {
    linkedDate('laboratoryPanels', panel.id, panel.encounterId, panel.collectedAt);

    linkedDate('laboratoryPanels', panel.id, panel.encounterId, panel.reportedAt);

    conditionRefs('laboratoryPanels', panel.id, panel.conditionIds, panel.collectedAt);

    const rule = LAB_PANELS[panel.code];

    const age = within(panel.collectedAt)
      ? ageInYears(patient.birthDate, panel.collectedAt.slice(0, 10))
      : -1;

    const values = Object.fromEntries(panel.results.map((result) => [result.code, result.value]));

    if (
      panel.reportedAt < panel.collectedAt ||
      panel.specimen !== rule.specimen ||
      age < rule.minimumAge ||
      panel.results.length !== rule.analytes.length ||
      new Set(panel.results.map((result) => result.code)).size !== panel.results.length ||
      !rule.analytes.every((key) => Object.hasOwn(values, key))
    ) {
      issue(
        'RECORD_COMPLETENESS',
        'laboratoryPanels',
        panel.id,
        'results',
        'Invalid or incomplete laboratory panel.',
      );
    }

    for (const result of panel.results) {
      const definition = LAB_ANALYTES[result.code];

      const interval =
        result.code === 'glucose' && !panel.fasting
          ? [3.9, 7.8]
          : age >= 18
            ? definition.adult
            : definition.pediatric;

      const expected =
        result.value < result.reference.low
          ? 'low'
          : result.value > result.reference.high
            ? 'high'
            : 'within-range';

      if (
        result.display !== definition.display ||
        result.unit !== definition.unit ||
        result.reference.unit !== definition.unit ||
        result.reference.low !== interval[0] ||
        result.reference.high !== interval[1] ||
        result.reference.low >= result.reference.high ||
        result.reference.population !== (age >= 18 ? 'synthetic-adult' : 'synthetic-pediatric') ||
        result.interpretation !== expected
      ) {
        issue(
          'CATALOG_MISMATCH',
          'laboratoryResults',
          panel.id,
          result.code,
          'Invalid analyte reference interval, unit or interpretation.',
        );
      }
    }

    try {
      const correlated = correlateLabValues(panel.code, values);

      for (const key of LAB_DERIVED_ANALYTES[panel.code]) {
        if (values[key] !== correlated[key]) {
          issue(
            'LAB_CORRELATION_MISMATCH',
            'laboratoryResults',
            panel.id,
            key,
            'Derived laboratory result is inconsistent.',
          );
        }
      }
    } catch (error) {
      issue(
        'LAB_CORRELATION_MISMATCH',
        'laboratoryPanels',
        panel.id,
        'results',
        error instanceof Error ? error.message : 'Invalid laboratory correlation.',
      );
    }
  }

  for (const procedure of record.procedures) {
    linkedDate('procedures', procedure.id, procedure.encounterId, procedure.performedAt);

    conditionRefs('procedures', procedure.id, procedure.conditionIds, procedure.performedAt);

    const rule = PROCEDURE_RULES[procedure.code];

    if (
      procedure.display !== rule.display ||
      procedure.category !== rule.category ||
      procedure.bodySite !== rule.bodySite ||
      !within(procedure.performedAt) ||
      ageInYears(patient.birthDate, procedure.performedAt.slice(0, 10)) < rule.minimumAge
    ) {
      issue(
        'CATALOG_MISMATCH',
        'procedures',
        procedure.id,
        'code',
        'Procedure differs from modeled catalog or age eligibility.',
      );
    }
  }

  const vaccineKey = (code: string, day: string, dose: number): string => `${code}:${day}:${dose}`;

  const vaccineKeys = new Set<string>();

  let eligibleVaccines: Set<string> | undefined;

  if (planningInputValid && record.immunizations.length > 0) {
    try {
      eligibleVaccines = new Set(
        planClinicalImmunizations(
          patient,
          toEpochDay(patient.birthDate),
          toEpochDay(patient.referenceDate),
          record.allergies,
          record.conditions,
        ).map((entry) => vaccineKey(entry.code, entry.date, entry.doseNumber)),
      );
    } catch (error) {
      issue(
        'VACCINE_AGE_MISMATCH',
        'immunizations',
        patient.id,
        'schedule',
        error instanceof Error ? error.message : 'Invalid modeled vaccination schedule.',
      );
    }
  }

  for (const vaccine of record.immunizations) {
    linkedDate('immunizations', vaccine.id, vaccine.encounterId, vaccine.administeredAt);

    const rule = VACCINE_RULES[vaccine.code];

    const day = vaccine.administeredAt.slice(0, 10);

    if (!within(day)) {
      continue;
    }

    const months = ageInMonths(patient.birthDate, day);

    const key = vaccineKey(vaccine.code, day, vaccine.doseNumber);

    if (
      months !== vaccine.ageMonthsAtAdministration ||
      ageInYears(patient.birthDate, day) !== vaccine.ageAtAdministration ||
      months < rule.minimumAgeMonths ||
      day < rule.recordedFrom ||
      vaccine.doseNumber < 1 ||
      (eligibleVaccines !== undefined && !eligibleVaccines.has(key)) ||
      vaccineKeys.has(key) ||
      vaccine.route !== rule.route ||
      vaccine.display !== rule.display
    ) {
      issue(
        'VACCINE_AGE_MISMATCH',
        'immunizations',
        vaccine.id,
        'ageAtAdministration',
        'Vaccine differs from modeled age, dose or route eligibility.',
      );
    }

    vaccineKeys.add(key);

    if (vaccineExcluded(record.allergies, vaccine.code, day)) {
      issue(
        'ALLERGY_CONFLICT',
        'immunizations',
        vaccine.id,
        'code',
        'Vaccine conflicts with recorded allergy.',
      );
    }
  }

  const noteCounts = new Map<string, number>();

  for (const note of record.clinicalNotes) {
    linkedDate('clinicalNotes', note.id, note.encounterId, note.authoredAt);

    conditionRefs('clinicalNotes', note.id, note.conditionIds, note.authoredAt);

    noteCounts.set(note.encounterId, (noteCounts.get(note.encounterId) ?? 0) + 1);

    const references = [
      [note.observationIds, record.observations],
      [note.laboratoryPanelIds, record.laboratoryPanels],
      [note.procedureIds, record.procedures],
      [note.immunizationIds, record.immunizations],
    ] as const;

    for (const [refs, rows] of references) {
      const expected = rows
        .filter((entry) => entry.encounterId === note.encounterId)
        .map((entry) => entry.id);

      if (
        refs.length !== expected.length ||
        new Set(refs).size !== refs.length ||
        refs.some((ref) => !expected.includes(ref))
      ) {
        issue(
          'NOTE_REFERENCE_MISMATCH',
          'clinicalNotes',
          note.id,
          'references',
          'Note does not cover its encounter records.',
        );
      }
    }

    for (const ref of note.medicationIds) {
      const medication = record.medications.find((entry) => entry.id === ref);

      if (!medication || medication.authoredDate > note.authoredAt.slice(0, 10)) {
        issue(
          'NOTE_REFERENCE_MISMATCH',
          'clinicalNotes',
          note.id,
          'medicationIds',
          'Note references an unavailable medication.',
        );
      }
    }
  }

  for (const encounter of record.encounters) {
    if (
      noteCounts.get(encounter.id) !== 1 ||
      !record.observations.some((entry) => entry.encounterId === encounter.id)
    ) {
      issue(
        'RECORD_COMPLETENESS',
        'encounters',
        encounter.id,
        'records',
        'Encounter requires one note and vital measurements.',
      );
    }
  }

  const social = record.socialHistory;

  if (
    'packYears' in social &&
    'historicalCigarettesPerDay' in social &&
    typeof social.packYears === 'number' &&
    typeof social.historicalCigarettesPerDay === 'number'
  ) {
    const years =
      social.smokingStartedDate === null
        ? 0
        : (toEpochDay(social.smokingStoppedDate ?? social.recordedDate) -
            toEpochDay(social.smokingStartedDate)) /
          365.2425;

    if (social.packYears !== roundClinical((years * social.historicalCigarettesPerDay) / 20)) {
      issue(
        'INVALID_VALUE',
        'socialHistory',
        social.id,
        'packYears',
        'Pack-years disagree with smoking exposure.',
      );
    }
  }

  try {
    const expected = buildClinicalTimeline(record);

    const key = (event: (typeof expected.events)[number]) =>
      JSON.stringify([event.date, event.kind, event.recordId, event.encounterId ?? null]);

    if (
      record.timeline.id !== expected.id ||
      record.timeline.startDate !== expected.startDate ||
      record.timeline.endDate !== expected.endDate ||
      record.timeline.events.length !== expected.events.length ||
      record.timeline.events.some((event, index) => key(event) !== key(expected.events[index]!))
    ) {
      issue(
        'TIMELINE_MISMATCH',
        'timelines',
        record.timeline.id,
        'events',
        'Timeline is incomplete, inconsistent or out of order.',
      );
    }
  } catch (error) {
    issue(
      'TIMELINE_MISMATCH',
      'timelines',
      record.timeline.id,
      'events',
      error instanceof Error ? error.message : 'Invalid timeline.',
    );
  }

  return report();
}
