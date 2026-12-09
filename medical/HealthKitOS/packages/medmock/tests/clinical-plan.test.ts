import { assert, describe, it } from 'vitest';
import { RandomGenerator, ageInYears, toEpochDay } from '@healthkitos/core';

import { MedMock } from '../src/index.js';
import { ALLERGY_RULES, LAB_PANELS, VACCINE_RULES } from '../src/datasets/clinical-rules.js';
import {
  ageInMonths,
  calculateBMI,
  physicalGenerationBounds,
  resolveClinicalOptions,
  roundClinical,
  sampleClinicalLabValues,
  sampleClinicalVitalValues,
} from '../src/clinical/rules.js';
import { buildClinicalTimeline, generateClinicalPlan } from '../src/clinical/timeline.js';
import type {
  ClinicalAllergy,
  ClinicalConditionCode,
  ClinicalPatientRecord,
  ClinicalPlanningInput,
  ClinicalRecordOptions,
  SyntheticPatientRecord,
} from '../src/models/clinical.js';

const REFERENCE_DATE = '2026-12-09';

function input(
  seed: number,
  age: number,
  options: ClinicalRecordOptions = {},
  birthDate?: string,
): ClinicalPlanningInput {
  const mock = new MedMock({ seed, locale: 'sl', referenceDate: REFERENCE_DATE });
  const patient = mock.patient({
    minAge: age,
    maxAge: age,
    includeAddress: true,
    includeContact: true,
  });
  if (birthDate !== undefined) {
    patient.birthDate = birthDate;
    patient.age = ageInYears(birthDate, REFERENCE_DATE);
  }
  const random = new RandomGenerator(seed);
  const bounds = physicalGenerationBounds(patient);
  const heightCm = roundClinical((bounds.heightCm[0] + bounds.heightCm[1]) / 2);
  const weightKg = roundClinical(
    patient.age >= 18 ? 25 * (heightCm / 100) ** 2 : (bounds.weightKg[0] + bounds.weightKg[1]) / 2,
  );
  const allergies = (options.allergyCodes ?? []).map((code): ClinicalAllergy => {
    const rule = ALLERGY_RULES[code]!;
    return {
      id: random.identifier('ALG'),
      patientId: patient.id,
      code,
      codeSystem: 'healthkitos-allergy',
      display: rule.display,
      category: rule.category,
      type: rule.type,
      clinicalStatus: 'active',
      criticality: rule.severity === 'severe' ? 'high' : 'low',
      onsetDate: REFERENCE_DATE,
      recordedDate: REFERENCE_DATE,
      reactions: Array.from(rule.reactions),
      severity: rule.severity,
      excludedMedicationCodes: Array.from(rule.excludedMedicationCodes),
      excludedVaccineCodes: Array.from(rule.excludedVaccineCodes),
      synthetic: true,
    };
  });
  return {
    patient,
    baseline: { date: REFERENCE_DATE, heightCm, weightKg, bmi: calculateBMI(heightCm, weightKg) },
    allergies,
    familyHistory: {
      id: random.identifier('FAM'),
      patientId: patient.id,
      recordedDate: REFERENCE_DATE,
      entries: [],
      synthetic: true,
    },
    socialHistory: {
      id: random.identifier('SOC'),
      patientId: patient.id,
      recordedDate: REFERENCE_DATE,
      smokingStatus: 'never',
      cigarettesPerDay: 0,
      smokingYears: 0,
      smokingStartedDate: null,
      smokingStoppedDate: null,
      alcoholUnitsPerWeek: 0,
      activityMinutesPerWeek: patient.age === 0 ? 0 : 150,
      occupation:
        patient.age < 5
          ? 'Preschool child'
          : patient.age < 18
            ? 'Student'
            : patient.age >= 65
              ? 'Retired'
              : 'Office administrator',
      livingArrangement: 'with-family',
      synthetic: true,
    },
    options,
  };
}

describe('MedMock clinical planning engine', () => {
  it('is deterministic without mutating its patient state', () => {
    const state = input(42, 70, { historyDays: 730 });
    const original = JSON.stringify(state);
    const a = generateClinicalPlan(new RandomGenerator(42), state);
    const b = generateClinicalPlan(new RandomGenerator(42), state);
    assert.deepEqual(a, b);
    assert.equal(JSON.stringify(state), original);
  });

  it('derives eligible patient ages from requested clinical conditions and allergies', () => {
    assert.equal(resolveClinicalOptions({ conditionCodes: ['HK-CON-005'] }).minAge, 40);
    assert.equal(resolveClinicalOptions({ profile: 'chronic-care' }).minAge, 6);
    assert.equal(resolveClinicalOptions({ allergyCodes: ['HK-ALG-006'] }).minAge, 4);
    assert.throws(
      () => resolveClinicalOptions({ maxAge: 20, conditionCodes: ['HK-CON-005'] }),
      RangeError,
    );
    assert.throws(
      () => resolveClinicalOptions({ conditionCodes: ['HK-CCON-001'], historyDays: 0 }),
      RangeError,
    );
  });

  it('rejects invalid planning inputs without consuming randomness', () => {
    const state = input(42, 30, { conditionCodes: ['HK-CON-005'] });
    const random = new RandomGenerator(42);
    assert.throws(() => generateClinicalPlan(random, state), RangeError);
    assert.equal(random.nextUint32(), new RandomGenerator(42).nextUint32());
  });

  it('maintains a stable adult height and bounded longitudinal weight', () => {
    const state = input(42, 70, { historyDays: 3650, profile: 'healthy' });
    const plan = generateClinicalPlan(new RandomGenerator(42), state);
    for (const snapshot of plan.physicalProfile.snapshots) {
      assert.equal(snapshot.heightCm, state.baseline.heightCm);
      assert.equal(snapshot.bmi, calculateBMI(snapshot.heightCm, snapshot.weightKg));
      assert.ok(
        Math.abs(snapshot.weightKg - state.baseline.weightKg) <=
          state.baseline.weightKg * 0.12 + 0.1,
      );
    }
    assert.deepEqual(plan.physicalProfile.baseline, state.baseline);
    assert.deepEqual(plan.physicalProfile.snapshots.at(-1), state.baseline);
  });

  it('models childhood growth and age-appropriate measurement targets', () => {
    const state = input(12, 8, { historyDays: 730, profile: 'healthy' });
    const plan = generateClinicalPlan(new RandomGenerator(12), state);
    const snapshots = plan.physicalProfile.snapshots;
    assert.ok(snapshots[0]!.heightCm < snapshots.at(-1)!.heightCm);
    for (let index = 1; index < snapshots.length; index++) {
      assert.ok(snapshots[index]!.heightCm >= snapshots[index - 1]!.heightCm);
      assert.ok(snapshots[index]!.weightKg >= snapshots[index - 1]!.weightKg);
    }
    assert.ok(plan.visits.every((visit) => visit.labPanels.length === 0));
    assert.ok(
      plan.visits.every((visit) =>
        visit.measurements.every((measurement) => measurement.targets.heartRate[0] >= 70),
      ),
    );
  });

  it('uses the physical baseline to influence adult blood pressure targets', () => {
    const state = input(42, 50, { profile: 'healthy', includeImmunizations: false });
    const lower = generateClinicalPlan(new RandomGenerator(42), state);
    state.baseline.weightKg = roundClinical(state.baseline.weightKg * 1.3);
    state.baseline.bmi = calculateBMI(state.baseline.heightCm, state.baseline.weightKg);
    const higher = generateClinicalPlan(new RandomGenerator(42), state);
    assert.ok(
      higher.visits.at(-1)!.measurements[0]!.targets.systolic[0] >
        lower.visits.at(-1)!.measurements[0]!.targets.systolic[0],
    );
  });

  it('links all prescriptions to their modeled indications', () => {
    const codes: ClinicalConditionCode[] = [
      'HK-CON-001',
      'HK-CON-002',
      'HK-CON-006',
      'HK-CON-008',
      'HK-CON-009',
      'HK-CCON-002',
    ];
    const plan = generateClinicalPlan(
      new RandomGenerator(42),
      input(42, 70, { conditionCodes: codes, historyDays: 730 }),
    );
    const mapping = new Map(plan.conditions.map((condition) => [condition.id, condition]));
    const expected = new Map([
      ['HK-CON-001', 'HK-MED-001'],
      ['HK-CON-002', 'HK-MED-002'],
      ['HK-CON-006', 'HK-MED-007'],
      ['HK-CON-008', 'HK-MED-008'],
      ['HK-CON-009', 'HK-MED-006'],
      ['HK-CCON-002', 'HK-MED-010'],
    ]);
    assert.equal(plan.treatments.length, codes.length);
    for (const treatment of plan.treatments) {
      const condition = mapping.get(treatment.conditionId)!;
      assert.equal(treatment.medicationCode, expected.get(condition.code));
      assert.equal(treatment.encounterId, condition.encounterId);
      assert.equal(treatment.startDate, condition.recordedDate);
      assert.ok(treatment.dose.amount > 0);
    }
  });

  it('excludes every modeled conflicting allergy and preserves asthma regimen integrity', () => {
    const state = input(42, 40, {
      conditionCodes: ['HK-CON-003', 'HK-CON-004'],
      allergyCodes: ['HK-CALG-001', 'HK-ALG-007', 'HK-CALG-003'],
    });
    const blocked = generateClinicalPlan(new RandomGenerator(42), state);
    assert.equal(blocked.treatments.length, 0);
    assert.equal(
      blocked.visits
        .flatMap((visit) => visit.treatmentDecisions)
        .filter((decision) => decision.status === 'deferred').length,
      2,
    );
    const asthma = generateClinicalPlan(
      new RandomGenerator(42),
      input(42, 40, { conditionCodes: ['HK-CON-003'] }),
    );
    assert.deepEqual(
      asthma.treatments.map((treatment) => treatment.medicationCode),
      ['HK-CMED-001', 'HK-MED-009'],
    );
  });

  it('does not prescribe the same active medication twice for different conditions', () => {
    const state = input(42, 70, {
      historyDays: 0,
      conditionCodes: ['HK-CON-004', 'HK-CON-005', 'HK-CON-010'],
    });
    const plan = generateClinicalPlan(new RandomGenerator(42), state);
    assert.equal(
      plan.treatments.filter((treatment) => treatment.medicationCode === 'HK-MED-003').length,
      1,
    );
    assert.equal(
      plan.visits
        .flatMap((visit) => visit.treatmentDecisions)
        .filter((decision) => decision.status === 'deferred').length,
      2,
    );
  });

  it('keeps acute respiratory infections within the modeled episode duration', () => {
    for (let seed = 0; seed < 30; seed++) {
      const plan = generateClinicalPlan(
        new RandomGenerator(seed),
        input(seed, 40, { conditionCodes: ['HK-CON-010'], historyDays: 365 }),
      );
      const condition = plan.conditions[0]!;
      assert.ok(toEpochDay(condition.recordedDate) - toEpochDay(condition.onsetDate) <= 3);
      if (condition.resolvedDate !== undefined) {
        const duration = toEpochDay(condition.resolvedDate) - toEpochDay(condition.onsetDate);
        assert.ok(duration >= 7 && duration <= 14);
        assert.ok(
          plan.visits.some(
            (visit) =>
              visit.encounter.reasons.includes('recovery-review') &&
              visit.encounter.reasonConditionIds.includes(condition.id),
          ),
        );
      } else {
        assert.ok(toEpochDay(REFERENCE_DATE) - toEpochDay(condition.onsetDate) < 14);
      }
      assert.ok(plan.treatments.every((treatment) => treatment.medicationCode === 'HK-MED-003'));
    }
  });

  it('creates a single indicated appendectomy and a non-overlapping admission', () => {
    const plan = generateClinicalPlan(
      new RandomGenerator(42),
      input(42, 35, { conditionCodes: ['HK-CCON-001'], historyDays: 365 }),
    );
    const condition = plan.conditions[0]!;
    const surgeries = plan.visits.flatMap((visit) =>
      visit.procedures.filter((procedure) => procedure.code === 'appendectomy'),
    );
    assert.equal(surgeries.length, 1);
    assert.deepEqual(surgeries[0]!.conditionIds, [condition.id]);
    const encounter = plan.visits.find((visit) => visit.encounter.id === condition.encounterId)!;
    assert.equal(encounter.encounter.type, 'inpatient');
    assert.equal(encounter.encounter.outcome, 'procedure-completed');
    assert.equal(encounter.measurements.length, 2);
    assert.equal(surgeries[0]!.date, condition.recordedDate);
    for (let index = 1; index < plan.visits.length; index++)
      assert.ok(
        plan.visits[index]!.encounter.startDate > plan.visits[index - 1]!.encounter.endDate,
      );
  });

  it('produces age-eligible vaccinations without future dates', () => {
    const state = input(42, 0, { profile: 'healthy', historyDays: 365 }, '2026-12-09');
    const plan = generateClinicalPlan(new RandomGenerator(42), state);
    const vaccines = plan.visits.flatMap((visit) => visit.immunizations);
    assert.deepEqual(vaccines, [{ code: 'hepatitis-b', date: REFERENCE_DATE, doseNumber: 1 }]);
    const child = input(42, 4, { profile: 'healthy', historyDays: 3650 }, '2022-01-15');
    const childPlan = generateClinicalPlan(new RandomGenerator(42), child);
    const childVaccines = childPlan.visits.flatMap((visit) => visit.immunizations);
    for (const vaccine of childVaccines) {
      assert.ok(
        ageInMonths(child.patient.birthDate, vaccine.date) >=
          VACCINE_RULES[vaccine.code].minimumAgeMonths,
      );
      assert.ok(vaccine.date <= REFERENCE_DATE);
    }
    const hepatitis = childVaccines.filter((vaccine) => vaccine.code === 'hepatitis-b');
    assert.equal(hepatitis.length, 3);
    assert.ok(toEpochDay(hepatitis[1]!.date) - toEpochDay(hepatitis[0]!.date) >= 28);
    assert.ok(toEpochDay(hepatitis[2]!.date) - toEpochDay(hepatitis[1]!.date) >= 56);
  });

  it('blocks subsequent vaccine doses after a modeled prior reaction', () => {
    const state = input(
      42,
      0,
      { profile: 'healthy', historyDays: 365, allergyCodes: ['HK-CALG-004'] },
      '2026-10-01',
    );
    state.allergies[0]!.onsetDate = '2026-10-15';
    state.allergies[0]!.recordedDate = '2026-10-15';
    const plan = generateClinicalPlan(new RandomGenerator(42), state);
    const vaccines = plan.visits.flatMap((visit) => visit.immunizations);
    const hepatitis = vaccines.filter((vaccine) => vaccine.code === 'hepatitis-b');
    assert.deepEqual(hepatitis, [{ code: 'hepatitis-b', date: '2026-10-01', doseNumber: 1 }]);
  });

  it('generates paired blood pressure and correlated lab analytes within modeled targets', () => {
    const plan = generateClinicalPlan(
      new RandomGenerator(42),
      input(42, 70, {
        conditionCodes: ['HK-CON-001', 'HK-CON-002', 'HK-CON-007', 'HK-CON-006', 'HK-CCON-002'],
        historyDays: 730,
      }),
    );
    const random = new RandomGenerator(7);
    const panels = new Set<string>();
    for (const visit of plan.visits) {
      for (const measurement of visit.measurements) {
        const values = sampleClinicalVitalValues(random, measurement.targets);
        assert.ok(values.systolic > values.diastolic);
        for (const key of Object.keys(values) as (keyof typeof values)[]) {
          assert.ok(
            values[key] >= measurement.targets[key][0] &&
              values[key] <= measurement.targets[key][1],
          );
        }
      }
      for (const panel of visit.labPanels) {
        panels.add(panel.code);
        const values = sampleClinicalLabValues(random, panel);
        assert.equal(Object.keys(values).length, LAB_PANELS[panel.code].analytes.length);
        for (const analyte of panel.analytes) {
          const value = values[analyte.code]!;
          assert.ok(value >= analyte.generationRange[0] && value <= analyte.generationRange[1]);
        }
        if (panel.code === 'cbc') {
          assert.equal(values.hematocrit, roundClinical((values.rbc! * values.mcv!) / 10));
          assert.equal(values.hemoglobin, roundClinical((values.hematocrit! * values.mchc!) / 100));
        }
        if (panel.code === 'lipids')
          assert.equal(
            values['total-cholesterol'],
            roundClinical(values.hdl! + values.ldl! + values.triglycerides! / 2.2, 2),
          );
        if (panel.code === 'iron')
          assert.equal(
            values['transferrin-saturation'],
            roundClinical((values['serum-iron']! / values.tibc!) * 100, 0),
          );
      }
    }
    assert.equal(panels.size, 6);
  });

  it('constructs a chronologically sorted timeline with real record references', () => {
    const state = input(
      42,
      0,
      { profile: 'healthy', historyDays: 0, includeImmunizations: false },
      REFERENCE_DATE,
    );
    const plan = generateClinicalPlan(new RandomGenerator(42), state);
    const { address, contact } = state.patient;
    if (address === undefined || contact === undefined) {
      throw new Error('Expected patient address and contact information.');
    }
    const patient: SyntheticPatientRecord = {
      ...state.patient,
      address,
      contact,
    };
    const record: Omit<ClinicalPatientRecord, 'timeline'> = {
      patient,
      ruleVersion: plan.ruleVersion,
      profile: plan.profile,
      physicalProfile: plan.physicalProfile,
      conditions: plan.conditions,
      encounters: plan.visits.map((visit) => visit.encounter),
      allergies: Array.from(state.allergies),
      medications: [],
      observations: [],
      laboratoryPanels: [],
      procedures: [],
      immunizations: [],
      familyHistory: state.familyHistory,
      socialHistory: state.socialHistory,
      clinicalNotes: [],
      synthetic: true,
    };
    const timeline = buildClinicalTimeline(record);
    assert.deepEqual(timeline, plan.timeline);
    assert.equal(timeline.startDate, REFERENCE_DATE);
    const actualIds = new Set([
      record.physicalProfile.id,
      record.familyHistory.id,
      record.socialHistory.id,
      ...record.encounters.map((encounter) => encounter.id),
    ]);
    assert.ok(timeline.events.every((event) => actualIds.has(event.recordId)));
    for (let index = 1; index < timeline.events.length; index++)
      assert.ok(timeline.events[index]!.date >= timeline.events[index - 1]!.date);
  });
});
