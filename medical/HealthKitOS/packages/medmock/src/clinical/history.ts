// packages/medmock/src/clinical/history.ts

import { ageInYears, fromEpochDay, toEpochDay } from '@healthkitos/core';
import type { RandomGenerator } from '@healthkitos/core';

import { ALLERGY_RULES, CONDITION_RULES } from '../datasets/clinical-rules.js';

import type {
  ClinicalAllergy,
  ClinicalConditionCode,
  ClinicalFamilyHistory,
  ClinicalSocialHistory,
  FamilyHistoryEntry,
  PhysicalSnapshot,
  SmokingStatus,
} from '../models/clinical.js';

import type { Patient } from '../models/patient.js';

import {
  calculateBMI,
  earliestClinicalAllergyDay,
  firstDayAtAge,
  physicalGenerationBounds,
  roundClinical,
} from './rules.js';

export interface GeneratedSocialHistory extends ClinicalSocialHistory {
  historicalCigarettesPerDay: number;
  packYears: number;
}

function historyBounds(patient: Patient, referenceDate: string) {
  const birthDay = toEpochDay(patient.birthDate);
  const referenceDay = toEpochDay(referenceDate);

  if (
    referenceDate !== patient.referenceDate ||
    birthDay > referenceDay ||
    patient.age !== ageInYears(patient.birthDate, referenceDate)
  ) {
    throw new RangeError('Patient history requires the same valid reference date as the patient.');
  }

  return { birthDay, referenceDay };
}

function sampleTenths(random: RandomGenerator, low: number, high: number): number {
  const minimum = Math.ceil(low * 10);
  const maximum = Math.floor(high * 10);

  return roundClinical((random.integer(minimum, maximum) + random.integer(minimum, maximum)) / 20);
}

export function generateBaselinePhysical(
  random: RandomGenerator,
  patient: Patient,
  referenceDate: string,
): PhysicalSnapshot {
  historyBounds(patient, referenceDate);

  const bounds = physicalGenerationBounds(patient);

  const heightCm = sampleTenths(random, bounds.heightCm[0], bounds.heightCm[1]);

  const area = (heightCm / 100) ** 2;

  const weightKg =
    patient.age >= 18
      ? sampleTenths(
          random,
          Math.max(bounds.weightKg[0], 18.5 * area),
          Math.min(bounds.weightKg[1], 38 * area),
        )
      : sampleTenths(random, bounds.weightKg[0], bounds.weightKg[1]);

  return {
    date: referenceDate,
    heightCm,
    weightKg,
    bmi: calculateBMI(heightCm, weightKg),
  };
}

export function generateAllergies(
  random: RandomGenerator,
  patient: Patient,
  referenceDate: string,
  requestedCodes?: readonly string[],
): ClinicalAllergy[] {
  const { referenceDay } = historyBounds(patient, referenceDate);

  const eligible = Object.keys(ALLERGY_RULES).filter((code) => {
    const earliest = earliestClinicalAllergyDay(patient, code);

    return earliest !== null && earliest <= referenceDay;
  });

  let codes: string[];

  if (requestedCodes !== undefined) {
    if (
      new Set(requestedCodes).size !== requestedCodes.length ||
      requestedCodes.some((code) => !eligible.includes(code))
    ) {
      throw new RangeError(
        'Requested allergy is unknown, duplicated or incompatible with the patient age.',
      );
    }

    codes = Array.from(requestedCodes);
  } else {
    // Prior vaccine reactions are explicit scenarios, not invented vaccination histories.
    const pool = eligible.filter((code) => code !== 'HK-CALG-004');

    const chance = patient.age < 1 ? 12 : 65;

    const count =
      random.integer(1, 100) <= chance ? Math.min(pool.length, random.integer(1, 3)) : 0;

    codes = Array.from(
      { length: count },
      () => pool.splice(random.integer(0, pool.length - 1), 1)[0]!,
    );
  }

  const identifiers = new Set<string>();

  return codes.map((code): ClinicalAllergy => {
    const rule = ALLERGY_RULES[code]!;

    const earliest = earliestClinicalAllergyDay(patient, code)!;

    const onsetDay = random.integer(earliest, referenceDay);

    const recordedDay = random.integer(onsetDay, Math.min(referenceDay, onsetDay + 30));

    let id = random.identifier('ALG');

    for (let attempt = 0; identifiers.has(id); attempt++) {
      if (attempt === 32) {
        throw new Error('Unable to allocate a unique allergy identifier.');
      }

      id = random.identifier('ALG');
    }

    identifiers.add(id);

    return {
      id,
      patientId: patient.id,
      code,
      codeSystem: 'healthkitos-allergy',
      display: rule.display,
      type: rule.type,
      category: rule.category,
      clinicalStatus: 'active',
      criticality:
        rule.severity === 'severe' ? 'high' : rule.severity === 'mild' ? 'low' : 'unable-to-assess',
      onsetDate: fromEpochDay(onsetDay),
      recordedDate: fromEpochDay(recordedDay),
      reactions: Array.from(rule.reactions),
      severity: rule.severity,
      excludedMedicationCodes: Array.from(rule.excludedMedicationCodes),
      excludedVaccineCodes: Array.from(rule.excludedVaccineCodes),
      synthetic: true,
    };
  });
}

const FAMILY_RISK_CODES: readonly ClinicalConditionCode[] = [
  'HK-CON-001',
  'HK-CON-002',
  'HK-CON-003',
  'HK-CON-004',
  'HK-CON-005',
  'HK-CON-006',
  'HK-CON-008',
  'HK-CCON-002',
];

export function generateFamilyHistory(
  random: RandomGenerator,
  patient: Patient,
  referenceDate: string,
): ClinicalFamilyHistory {
  historyBounds(patient, referenceDate);

  const relations: FamilyHistoryEntry['relationship'][] = [
    'mother',
    'father',
    'maternal-grandparent',
    'paternal-grandparent',
  ];

  if (random.boolean(0.7)) {
    relations.push('sibling');
  }

  const entries = relations.flatMap((relationship): FamilyHistoryEntry[] => {
    const estimatedAge =
      relationship === 'sibling'
        ? Math.max(0, patient.age + random.integer(-5, 5))
        : relationship === 'mother' || relationship === 'father'
          ? patient.age + random.integer(20, 38)
          : patient.age + random.integer(40, 70);

    // Relatives may be deceased; cap the age at which a history could be known.
    const relativeAge = Math.min(105, estimatedAge);

    const pool = FAMILY_RISK_CODES.filter(
      (code) => CONDITION_RULES[code].minimumAge <= relativeAge,
    );

    const chance = relativeAge >= 60 ? 0.65 : relativeAge >= 35 ? 0.4 : 0.15;

    const count = random.boolean(chance) ? Math.min(pool.length, random.integer(1, 2)) : 0;

    return Array.from({ length: count }, () => {
      const code = pool.splice(random.integer(0, pool.length - 1), 1)[0]!;

      const rule = CONDITION_RULES[code];

      const preferredAge = rule.ageWeightAfter ?? rule.minimumAge;

      const lower = Math.max(rule.minimumAge, Math.min(relativeAge, preferredAge - 10));

      return {
        relationship,
        conditionCode: code,
        conditionDisplay: rule.display,
        onsetAge: random.integer(lower, relativeAge),
      };
    });
  });

  return {
    id: random.identifier('FAM'),
    patientId: patient.id,
    recordedDate: referenceDate,
    entries,
    synthetic: true,
  };
}

const OCCUPATIONS = [
  'Software developer',
  'Primary school teacher',
  'Retail assistant',
  'Accountant',
  'Electrician',
  'Warehouse operative',
  'Administrative assistant',
  'Graphic designer',
  'Laboratory technician',
  'Bus driver',
  'Cook',
  'Gardener',
  'Civil engineer',
  'Library assistant',
  'Machine operator',
  'Self-employed tailor',
  'Homemaker',
] as const;

function occupationFor(random: RandomGenerator, age: number): string {
  if (age < 3) {
    return random.pick(['Home childcare', 'Nursery childcare']);
  }

  if (age < 6) {
    return random.pick(['Preschool child', 'Kindergarten pupil']);
  }

  if (age < 15) {
    return 'Primary school pupil';
  }

  if (age < 18) {
    return random.pick(['Secondary school student', 'Vocational school student']);
  }

  if (age >= 65 && (age >= 75 || random.boolean(0.88))) {
    return 'Retired';
  }

  if (age < 26 && random.boolean(0.35)) {
    return random.pick(['University student', 'Vocational trainee']);
  }

  return random.pick(OCCUPATIONS);
}

function livingArrangementFor(
  random: RandomGenerator,
  age: number,
): ClinicalSocialHistory['livingArrangement'] {
  if (age < 18) {
    return 'with-family';
  }

  if (age >= 80) {
    return random.pick(['with-family', 'alone', 'assisted-living']);
  }

  if (age >= 65) {
    return random.pick(['with-family', 'with-family', 'alone']);
  }

  return random.pick(['with-family', 'with-family', 'alone', 'shared-household']);
}

export function generateSocialHistory(
  random: RandomGenerator,
  patient: Patient,
  referenceDate: string,
): GeneratedSocialHistory {
  const { referenceDay } = historyBounds(patient, referenceDate);

  const age = patient.age;

  let smokingStatus: SmokingStatus = 'never';

  let smokingStartedDate: string | null = null;
  let smokingStoppedDate: string | null = null;

  let historicalCigarettesPerDay = 0;
  let smokingYears = 0;
  let packYears = 0;

  const adultDay = firstDayAtAge(patient.birthDate, 18);

  if (age >= 18 && adultDay !== null && adultDay < referenceDay) {
    const draw = random.integer(1, 100);

    const currentChance = age >= 65 ? 10 : 24;

    const formerChance = age >= 65 ? 35 : age >= 30 ? 23 : 8;

    if (
      draw <= currentChance ||
      (draw <= currentChance + formerChance && referenceDay - adultDay >= 366)
    ) {
      smokingStatus = draw <= currentChance ? 'current' : 'former';

      const latestStart = smokingStatus === 'former' ? referenceDay - 365 : referenceDay - 1;

      const preferredStart = firstDayAtAge(patient.birthDate, 35) ?? latestStart;

      const start = random.integer(adultDay, Math.min(latestStart, preferredStart));

      const stop =
        smokingStatus === 'former' ? random.integer(start + 365, referenceDay) : referenceDay;

      smokingStartedDate = fromEpochDay(start);

      smokingStoppedDate = smokingStatus === 'former' ? fromEpochDay(stop) : null;

      historicalCigarettesPerDay = random.integer(3, 25);

      const exposure = (stop - start) / 365.2425;

      smokingYears = roundClinical(exposure);

      packYears = roundClinical((exposure * historicalCigarettesPerDay) / 20);
    }
  }

  const alcoholUnitsPerWeek =
    age < 18 || random.boolean(age >= 65 ? 0.5 : 0.35) ? 0 : random.integer(1, age >= 65 ? 10 : 18);

  const activityMinutesPerWeek =
    age < 1
      ? 0
      : age < 18
        ? random.integer(90, 630)
        : age >= 75
          ? random.integer(20, 240)
          : random.integer(45, 420);

  return {
    id: random.identifier('SOC'),
    patientId: patient.id,
    recordedDate: referenceDate,
    smokingStatus,
    cigarettesPerDay: smokingStatus === 'current' ? historicalCigarettesPerDay : 0,
    historicalCigarettesPerDay,
    smokingYears,
    packYears,
    smokingStartedDate,
    smokingStoppedDate,
    alcoholUnitsPerWeek,
    activityMinutesPerWeek,
    occupation: occupationFor(random, age),
    livingArrangement: livingArrangementFor(random, age),
    synthetic: true,
  };
}
