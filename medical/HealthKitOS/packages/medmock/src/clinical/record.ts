// packages/medmock/src/clinical/record.ts

import { ageInYears } from '@healthkitos/core';
import type { RandomGenerator } from '@healthkitos/core';

import {
  MEDICATION_DISPLAYS,
  PROCEDURE_RULES,
  VACCINE_RULES,
  VITAL_DEFINITIONS,
} from '../datasets/clinical-rules.js';

import type {
  ClinicalCondition,
  ClinicalImmunization,
  ClinicalLabPanel,
  ClinicalMedication,
  ClinicalPatientRecord,
  ClinicalPlan,
  ClinicalProcedure,
  ClinicalRecordOptions,
  ClinicalVital,
  PlannedClinicalVisit,
  PlannedImmunization,
  PlannedLabPanel,
  PlannedProcedure,
  SyntheticPatientRecord,
  VitalCode,
} from '../models/clinical.js';

import {
  generateAllergies,
  generateBaselinePhysical,
  generateFamilyHistory,
  generateSocialHistory,
} from './history.js';

import type { GeneratedSocialHistory } from './history.js';

import { generateClinicalNotes } from './notes.js';

import {
  ageInMonths,
  resolveClinicalOptions,
  sampleClinicalLabValues,
  sampleClinicalVitalValues,
} from './rules.js';

import { buildClinicalTimeline, generateClinicalPlan } from './timeline.js';

export interface GeneratedClinicalPatientRecord extends ClinicalPatientRecord {
  socialHistory: GeneratedSocialHistory;
}

function identifierAllocator(random: RandomGenerator, existing: readonly string[]) {
  const used = new Set(existing);

  return (prefix: string): string => {
    for (let attempt = 0; attempt < 33; attempt++) {
      const id = random.identifier(prefix);

      if (!used.has(id)) {
        used.add(id);

        return id;
      }
    }

    throw new Error(`Unable to allocate a unique ${prefix} identifier.`);
  };
}

type AllocateId = ReturnType<typeof identifierAllocator>;

function timestamp(date: string, time: string): string {
  return `${date}T${time}:00.000Z`;
}

function materializeMedications(plan: ClinicalPlan, allocateId: AllocateId): ClinicalMedication[] {
  const conditions = new Map(plan.conditions.map((condition) => [condition.id, condition]));

  return plan.treatments.map((treatment): ClinicalMedication => {
    const condition = conditions.get(treatment.conditionId);

    if (condition === undefined) {
      throw new Error('Treatment references an unavailable condition.');
    }

    const review = plan.visits.find(
      (visit) =>
        visit.encounter.startDate > treatment.startDate &&
        visit.encounter.reasonConditionIds.includes(condition.id),
    );

    const medication: ClinicalMedication = {
      id: allocateId('MED'),
      patientId: plan.patientId,
      encounterId: treatment.encounterId,
      conditionId: condition.id,
      code: treatment.medicationCode,
      codeSystem: 'healthkitos-medication',
      display: MEDICATION_DISPLAYS[treatment.medicationCode],

      status: treatment.endDate === null ? 'active' : 'completed',

      authoredDate: treatment.startDate,

      dose: Object.assign({}, treatment.dose),

      intendedDurationDays: treatment.intendedDurationDays,

      indication: condition.display,

      reviewDate: review?.encounter.startDate ?? null,

      synthetic: true,
    };

    if (treatment.endDate !== null) {
      medication.endDate = treatment.endDate;
    }

    return medication;
  });
}

function materializeVitals(
  random: RandomGenerator,
  visit: PlannedClinicalVisit,
  allocateId: AllocateId,
): ClinicalVital[] {
  return visit.measurements.flatMap((measurement) => {
    const measuredAt = timestamp(measurement.physical.date, '08:00');

    const measurementSetId = allocateId('VSET');

    const values = Object.assign(
      {},
      measurement.physical,
      sampleClinicalVitalValues(random, measurement.targets),
    );

    return (Object.keys(VITAL_DEFINITIONS) as VitalCode[]).map((code): ClinicalVital => {
      const definition = VITAL_DEFINITIONS[code];

      return {
        id: allocateId('OBS'),
        patientId: visit.encounter.patientId,
        encounterId: visit.encounter.id,
        measurementSetId,

        code,
        codeSystem: 'healthkitos-observation',
        display: definition.display,

        category: 'vital-signs',
        status: 'final',

        value: values[definition.source],

        unit: definition.unit,

        effectiveDate: measurement.physical.date,

        measuredAt,

        synthetic: true,
      };
    });
  });
}

function materializeLabPanel(
  random: RandomGenerator,
  visit: PlannedClinicalVisit,
  panel: PlannedLabPanel,
  allocateId: AllocateId,
): ClinicalLabPanel {
  const values = sampleClinicalLabValues(random, panel);

  return {
    id: allocateId('LAB'),

    patientId: visit.encounter.patientId,

    encounterId: visit.encounter.id,

    conditionIds: Array.from(panel.conditionIds),

    code: panel.code,

    collectedAt: timestamp(panel.date, '08:30'),

    reportedAt: timestamp(panel.date, '10:00'),

    specimen: panel.specimen,

    fasting: panel.fasting,

    status: 'final',

    results: panel.analytes.map((analyte) => {
      const value = values[analyte.code];

      if (value === undefined || !Number.isFinite(value)) {
        throw new Error(`Laboratory sampling omitted ${analyte.code}.`);
      }

      return {
        code: analyte.code,
        display: analyte.display,
        value,
        unit: analyte.unit,

        reference: Object.assign({}, analyte.reference),

        interpretation:
          value < analyte.reference.low
            ? 'low'
            : value > analyte.reference.high
              ? 'high'
              : 'within-range',
      };
    }),

    synthetic: true,
  };
}

function materializeImmunization(
  patient: SyntheticPatientRecord,
  visit: PlannedClinicalVisit,
  vaccination: PlannedImmunization,
  allocateId: AllocateId,
): ClinicalImmunization {
  const rule = VACCINE_RULES[vaccination.code];

  const months = ageInMonths(patient.birthDate, vaccination.date);

  return {
    id: allocateId('IMM'),

    patientId: patient.id,

    encounterId: visit.encounter.id,

    code: vaccination.code,

    display: rule.display,

    administeredAt: timestamp(vaccination.date, '15:00'),

    ageAtAdministration: ageInYears(patient.birthDate, vaccination.date),

    ageMonthsAtAdministration: months,

    doseNumber: vaccination.doseNumber,

    route: rule.route,

    site: months < 36 ? 'anterolateral-thigh' : 'deltoid',

    status: 'completed',

    synthetic: true,
  };
}

function procedureOutcome(
  procedure: PlannedProcedure,
  conditions: readonly ClinicalCondition[],
  vitals: readonly ClinicalVital[],
  panels: readonly ClinicalLabPanel[],
  immunizations: readonly ClinicalImmunization[],
): string {
  const relevant = conditions.filter((condition) => procedure.conditionIds.includes(condition.id));

  const names = relevant.map((condition) => condition.display).join('; ');

  const symptoms = Array.from(new Set(relevant.flatMap((condition) => condition.symptoms)));

  const symptomsText =
    symptoms.length === 0
      ? 'No specific associated symptoms documented.'
      : `Associated symptoms: ${symptoms.join(', ')}.`;

  switch (procedure.code) {
    case 'blood-draw':
      return `Venous specimens collected for ${panels
        .filter((panel) => panel.collectedAt.slice(0, 10) === procedure.date)
        .map((panel) => panel.code.toUpperCase())
        .join(', ')} laboratory panels.`;

    case 'bp-assessment': {
      const systolic = vitals.find(
        (vital) => vital.code === 'HK-OBS-002' && vital.effectiveDate === procedure.date,
      );

      const diastolic = vitals.find(
        (vital) => vital.code === 'HK-OBS-003' && vital.effectiveDate === procedure.date,
      );

      if (
        systolic === undefined ||
        diastolic === undefined ||
        systolic.measurementSetId !== diastolic.measurementSetId
      ) {
        throw new Error('Blood pressure assessment lacks a paired measurement.');
      }

      return `Paired upper-arm blood pressure recorded: ${systolic.value}/${diastolic.value} mmHg.`;
    }

    case 'spirometry':
      return `Spirometry completed as part of respiratory function review for ${names}. ${symptomsText}`;

    case 'foot-exam':
      return `Preventive examination of both feet completed during ${names} review.`;

    case 'joint-assessment':
      return `Knee joint assessment completed for ${names}. ${symptomsText}`;

    case 'physiotherapy-assessment':
      return `Mobility and functional assessment completed for ${names}. ${symptomsText}`;

    case 'neurological-exam':
      return `Neurological assessment completed during ${names} review. ${symptomsText}`;

    case 'abdominal-exam':
      return `Abdominal examination completed during ${names} assessment. ${symptomsText}`;

    case 'nasal-exam':
      return `Nasal examination completed during ${names} review. ${symptomsText}`;

    case 'respiratory-exam':
      return `Respiratory examination completed during ${names} review. ${symptomsText}`;

    case 'immunization-administration':
      return `Recorded vaccine administrations: ${immunizations
        .filter((vaccine) => vaccine.administeredAt.slice(0, 10) === procedure.date)
        .map((vaccine) => `${vaccine.display}, dose ${vaccine.doseNumber}`)
        .join('; ')}.`;

    case 'appendectomy':
      return 'Laparoscopic appendectomy completed for modeled uncomplicated acute appendicitis.';
  }
}

function materializeProcedure(
  visit: PlannedClinicalVisit,
  procedure: PlannedProcedure,
  conditions: readonly ClinicalCondition[],
  vitals: readonly ClinicalVital[],
  panels: readonly ClinicalLabPanel[],
  immunizations: readonly ClinicalImmunization[],
  allocateId: AllocateId,
): ClinicalProcedure {
  const rule = PROCEDURE_RULES[procedure.code];

  const time =
    procedure.code === 'blood-draw'
      ? '08:30'
      : procedure.code === 'immunization-administration'
        ? '15:00'
        : rule.category === 'surgical'
          ? '13:00'
          : '08:15';

  return {
    id: allocateId('PRC'),

    patientId: visit.encounter.patientId,

    encounterId: visit.encounter.id,

    conditionIds: Array.from(procedure.conditionIds),

    code: procedure.code,

    category: rule.category,

    display: rule.display,

    performedAt: timestamp(procedure.date, time),

    status: 'completed',

    outcome: procedureOutcome(procedure, conditions, vitals, panels, immunizations),

    bodySite: rule.bodySite,

    anesthesia: rule.category === 'surgical' ? 'general' : 'none',

    // The existing procedure catalog models uncomplicated
    // interventions without additional adverse events.
    complications: [],

    synthetic: true,
  };
}

export function generateClinicalRecord(
  random: RandomGenerator,
  patient: SyntheticPatientRecord,
  options: ClinicalRecordOptions = {},
): GeneratedClinicalPatientRecord {
  const resolved = resolveClinicalOptions(options);

  const baseline = generateBaselinePhysical(random, patient, patient.referenceDate);

  const allergies = generateAllergies(
    random,
    patient,
    patient.referenceDate,
    resolved.allergyCodes,
  );

  const familyHistory = generateFamilyHistory(random, patient, patient.referenceDate);

  const socialHistory = generateSocialHistory(random, patient, patient.referenceDate);

  const plan = generateClinicalPlan(random, {
    patient,
    baseline,
    allergies,
    familyHistory,
    socialHistory,
    options,
  });

  const encounters = plan.visits.map((visit) => visit.encounter);

  const existing = [
    patient.id,
    plan.physicalProfile.id,
    familyHistory.id,
    socialHistory.id,
    plan.timeline.id,
  ];

  for (const entity of allergies) {
    existing.push(entity.id);
  }

  for (const condition of plan.conditions) {
    existing.push(condition.id);
  }

  for (const encounter of encounters) {
    existing.push(encounter.id, `NOT-${encounter.id.slice(4)}`);
  }

  const allocateId = identifierAllocator(random, existing);

  const medications = materializeMedications(plan, allocateId);

  const visits = plan.visits.map((visit) => {
    const observations = materializeVitals(random, visit, allocateId);

    const laboratoryPanels = visit.labPanels.map((panel) =>
      materializeLabPanel(random, visit, panel, allocateId),
    );

    const immunizations = visit.immunizations.map((vaccination) =>
      materializeImmunization(patient, visit, vaccination, allocateId),
    );

    const procedures = visit.procedures.map((procedure) =>
      materializeProcedure(
        visit,
        procedure,
        plan.conditions,
        observations,
        laboratoryPanels,
        immunizations,
        allocateId,
      ),
    );

    const currentMedications = medications.filter(
      (medication) =>
        medication.authoredDate <= visit.encounter.endDate &&
        (medication.endDate === undefined || medication.endDate >= visit.encounter.startDate),
    );

    const clinicalNote = generateClinicalNotes(
      {
        plan: visit,
        conditions: plan.conditions,
        medications: currentMedications,
        procedures,
        immunizations,
      },
      observations,
      laboratoryPanels,
    );

    return {
      observations,
      laboratoryPanels,
      procedures,
      immunizations,
      clinicalNote,
    };
  });

  const record: Omit<GeneratedClinicalPatientRecord, 'timeline'> = {
    patient,

    ruleVersion: plan.ruleVersion,

    profile: plan.profile,

    physicalProfile: plan.physicalProfile,

    conditions: plan.conditions,

    allergies,

    medications,

    encounters,

    observations: visits.flatMap((visit) => visit.observations),

    laboratoryPanels: visits.flatMap((visit) => visit.laboratoryPanels),

    procedures: visits.flatMap((visit) => visit.procedures),

    immunizations: visits.flatMap((visit) => visit.immunizations),

    familyHistory,

    socialHistory,

    clinicalNotes: visits.map((visit) => visit.clinicalNote),

    synthetic: true,
  };

  return Object.assign(record, {
    timeline: buildClinicalTimeline(record),
  });
}
