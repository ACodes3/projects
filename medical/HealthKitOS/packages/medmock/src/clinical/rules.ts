import { ageInYears, fromEpochDay, isValidDate, toEpochDay } from '@healthkitos/core';
import type { RandomGenerator } from '@healthkitos/core';

import {
  ALLERGY_RULES,
  CONDITION_RULES,
  LAB_ANALYTES,
  LAB_DERIVED_ANALYTES,
  MEDICATION_DISPLAYS,
  LAB_PANELS,
  VACCINE_RULES,
} from '../datasets/clinical-rules.js';
import type { ConditionRule, TreatmentRule } from '../datasets/clinical-rules.js';
import type {
  ClinicalAllergy,
  ClinicalCondition,
  ClinicalConditionCode,
  ClinicalPlanningInput,
  ClinicalProfile,
  ClinicalRecordOptions,
  ClinicalSocialHistory,
  LabAnalyteCode,
  LabPanelCode,
  NumericRange,
  PhysicalSnapshot,
  PlannedLabPanel,
  PlannedTreatment,
  TreatmentDecision,
  VaccineCode,
  VitalTargets,
} from '../models/clinical.js';
import type { Patient } from '../models/patient.js';
import { validatePatientReference } from '../validators/references.js';

const MAX_AGE = 120;
const MAX_HISTORY_DAYS = 3650;
const MAX_CONDITIONS = Object.keys(CONDITION_RULES).length;
const PROFILES: readonly ClinicalProfile[] = ['general', 'healthy', 'chronic-care', 'acute-care'];
const DAYS_PER_YEAR = 365.2425;

export interface ResolvedClinicalOptions {
  profile: ClinicalProfile;
  minAge: number;
  maxAge: number;
  historyDays: number;
  maxConditions: number;
  routineVisitIntervalDays: number;
  includeImmunizations: boolean;
  conditionCodes: readonly ClinicalConditionCode[] | undefined;
  allergyCodes: readonly string[] | undefined;
}

function integerOption(value: number, label: string, min: number, max: number): number {
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new RangeError(`${label} must be an integer between ${min} and ${max}.`);
  }
  return value;
}

export function resolveClinicalOptions(
  options: ClinicalRecordOptions = {},
): ResolvedClinicalOptions {
  if (options === null || typeof options !== 'object' || Array.isArray(options)) {
    throw new TypeError('Clinical options must be an object.');
  }

  const profile = options.profile === undefined ? 'general' : options.profile;
  if (!PROFILES.includes(profile)) {
    throw new RangeError('Unknown clinical profile.');
  }
  const requestedMinAge = integerOption(
    options.minAge === undefined ? 0 : options.minAge,
    'minAge',
    0,
    MAX_AGE,
  );
  const maxAge = integerOption(
    options.maxAge === undefined ? Math.max(100, requestedMinAge) : options.maxAge,
    'maxAge',
    requestedMinAge,
    MAX_AGE,
  );
  const historyDays = integerOption(
    options.historyDays === undefined ? 365 : options.historyDays,
    'historyDays',
    0,
    MAX_HISTORY_DAYS,
  );
  const maxConditions = integerOption(
    options.maxConditions === undefined
      ? Array.isArray(options.conditionCodes)
        ? options.conditionCodes.length
        : 3
      : options.maxConditions,
    'maxConditions',
    0,
    MAX_CONDITIONS,
  );
  const routineVisitIntervalDays = integerOption(
    options.routineVisitIntervalDays === undefined ? 180 : options.routineVisitIntervalDays,
    'routineVisitIntervalDays',
    30,
    365,
  );
  const includeImmunizations =
    options.includeImmunizations === undefined ? true : options.includeImmunizations;
  if (typeof includeImmunizations !== 'boolean') {
    throw new TypeError('includeImmunizations must be a boolean.');
  }

  const conditionCodes = options.conditionCodes;
  if (conditionCodes !== undefined) {
    if (
      !Array.isArray(conditionCodes) ||
      conditionCodes.length > maxConditions ||
      new Set(conditionCodes).size !== conditionCodes.length
    ) {
      throw new RangeError('conditionCodes must be a unique array within maxConditions.');
    }
    for (const code of conditionCodes) {
      if (!Object.hasOwn(CONDITION_RULES, code)) {
        throw new RangeError(`Unknown clinical condition: ${code}.`);
      }
    }
    if (profile === 'healthy' && conditionCodes.length > 0) {
      throw new RangeError('A healthy profile cannot specify diagnosed conditions.');
    }
    if (
      profile === 'chronic-care' &&
      (!conditionCodes.length ||
        conditionCodes.some(
          (code: ClinicalConditionCode) => CONDITION_RULES[code].course === 'acute',
        ))
    ) {
      throw new RangeError('A chronic-care profile requires non-acute conditions.');
    }
    if (
      profile === 'acute-care' &&
      !conditionCodes.some(
        (code: ClinicalConditionCode) => CONDITION_RULES[code].course === 'acute',
      )
    ) {
      throw new RangeError('An acute-care profile requires an acute condition.');
    }
  }
  if ((profile === 'chronic-care' || profile === 'acute-care') && maxConditions === 0) {
    throw new RangeError('The selected profile requires at least one condition.');
  }

  const allergyCodes = options.allergyCodes;
  if (allergyCodes !== undefined) {
    if (!Array.isArray(allergyCodes) || new Set(allergyCodes).size !== allergyCodes.length) {
      throw new RangeError('allergyCodes must be a unique array.');
    }
    for (const code of allergyCodes) {
      if (!Object.hasOwn(ALLERGY_RULES, code)) {
        throw new RangeError(`Unknown clinical allergy: ${code}.`);
      }
    }
  }
  const conditionMinimum =
    conditionCodes === undefined
      ? profile === 'chronic-care'
        ? 6
        : profile === 'acute-care'
          ? 1
          : 0
      : Math.max(
          0,
          ...conditionCodes.map((code: ClinicalConditionCode) => CONDITION_RULES[code].minimumAge),
        );
  const allergyMinimum =
    allergyCodes === undefined
      ? 0
      : Math.max(0, ...allergyCodes.map((code: string) => ALLERGY_RULES[code]!.minimumAge));
  const minAge = Math.max(requestedMinAge, conditionMinimum, allergyMinimum);
  if (minAge > maxAge)
    throw new RangeError(
      'The selected clinical profile cannot fit within the requested age range.',
    );
  if (
    conditionCodes?.some(
      (code: ClinicalConditionCode) => CONDITION_RULES[code].inpatientDays > historyDays,
    )
  )
    throw new RangeError('The requested inpatient condition cannot fit within historyDays.');
  return {
    profile,
    minAge,
    maxAge,
    historyDays,
    maxConditions,
    routineVisitIntervalDays,
    includeImmunizations,
    conditionCodes: conditionCodes === undefined ? undefined : Array.from(conditionCodes),
    allergyCodes: allergyCodes === undefined ? undefined : Array.from(allergyCodes),
  };
}

export function roundClinical(value: number, precision = 1): number {
  const factor = 10 ** precision;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function calculateBMI(heightCm: number, weightKg: number): number {
  if (!Number.isFinite(heightCm) || heightCm <= 0 || !Number.isFinite(weightKg) || weightKg <= 0) {
    throw new RangeError('Height and weight must be finite and positive.');
  }
  return roundClinical(weightKg / (heightCm / 100) ** 2);
}

// Synthetic calendar arithmetic uses end-of-month clamping. The existing Core
// convention for Feb 29 birthdays is preserved by firstDayAtAge().
export function addClinicalMonths(date: string, months: number): string | null {
  toEpochDay(date);
  if (!Number.isSafeInteger(months) || months < 0 || months > MAX_AGE * 12 + 120) {
    throw new RangeError('Invalid calendar month increment.');
  }
  const absoluteMonth = Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1 + months;
  const year = Math.floor(absoluteMonth / 12);
  if (year > 9999) return null;
  const month = (absoluteMonth % 12) + 1;
  const prefix = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
  for (let day = Number(date.slice(8, 10)); day >= 1; day--) {
    const candidate = `${prefix}-${String(day).padStart(2, '0')}`;
    if (isValidDate(candidate)) return candidate;
  }
  throw new Error('Unable to calculate calendar month.');
}

export function ageInMonths(birthDate: string, date: string): number {
  if (toEpochDay(date) < toEpochDay(birthDate)) {
    throw new RangeError('Clinical date precedes birth.');
  }
  let months =
    (Number(date.slice(0, 4)) - Number(birthDate.slice(0, 4))) * 12 +
    Number(date.slice(5, 7)) -
    Number(birthDate.slice(5, 7));
  const anniversary = addClinicalMonths(birthDate, months);
  if (anniversary !== null && anniversary > date) months--;
  return months;
}

export function firstDayAtAge(birthDate: string, age: number): number | null {
  const date = addClinicalMonths(birthDate, age * 12);
  if (date === null) return null;
  const day = toEpochDay(date);
  return ageInYears(birthDate, date) < age ? day + 1 : day;
}

// Deliberately smooth, sex-neutral synthetic growth anchors. They are not
// pediatric percentiles or diagnostic growth standards.
const GROWTH_HEIGHT = [
  50, 75, 87, 96, 103, 110, 116, 122, 128, 134, 140, 146, 153, 159, 164, 168, 170, 171, 172,
] as const;
const GROWTH_WEIGHT = [
  3.4, 9.5, 12, 14, 16, 19, 21, 24, 27, 30, 34, 39, 44, 49, 54, 58, 61, 63, 65,
] as const;

function growthValue(values: readonly number[], patient: Patient, day: number): number {
  const date = fromEpochDay(day);
  if (ageInYears(patient.birthDate, date) >= 18) return values[18]!;
  const fractionalAge = Math.min(18, (day - toEpochDay(patient.birthDate)) / DAYS_PER_YEAR);
  const lower = Math.floor(fractionalAge);
  const upper = Math.min(18, lower + 1);
  return values[lower]! + (values[upper]! - values[lower]!) * (fractionalAge - lower);
}

export function physicalGenerationBounds(patient: Patient): {
  heightCm: NumericRange;
  weightKg: NumericRange;
} {
  const day = toEpochDay(patient.referenceDate);
  if (patient.age >= 18) return { heightCm: [140, 200], weightKg: [40, 160] };
  const height = growthValue(GROWTH_HEIGHT, patient, day);
  const weight = growthValue(GROWTH_WEIGHT, patient, day);
  return {
    heightCm: [roundClinical(height * 0.88), roundClinical(height * 1.12)],
    weightKg: [roundClinical(weight * 0.75), roundClinical(weight * 1.35)],
  };
}

export function physicalSnapshotAt(
  patient: Patient,
  baseline: PhysicalSnapshot,
  day: number,
  annualWeightTrend: number,
): PhysicalSnapshot {
  const referenceDay = toEpochDay(patient.referenceDate);
  const birthDay = toEpochDay(patient.birthDate);
  if (
    !Number.isSafeInteger(day) ||
    day < birthDay ||
    day > referenceDay ||
    !Number.isFinite(annualWeightTrend) ||
    Math.abs(annualWeightTrend) > 0.035
  ) {
    throw new RangeError('Invalid physical snapshot date or weight trend.');
  }
  if (day === referenceDay) return { ...baseline };
  const date = fromEpochDay(day);
  const heightCm = roundClinical(
    (baseline.heightCm * growthValue(GROWTH_HEIGHT, patient, day)) /
      growthValue(GROWTH_HEIGHT, patient, referenceDay),
  );
  const elapsedYears = (referenceDay - day) / DAYS_PER_YEAR;
  const weightFactor = Math.max(0.88, Math.min(1.12, 1 - annualWeightTrend * elapsedYears));
  const weightKg = roundClinical(
    ((baseline.weightKg * growthValue(GROWTH_WEIGHT, patient, day)) /
      growthValue(GROWTH_WEIGHT, patient, referenceDay)) *
      weightFactor,
  );
  return { date, heightCm, weightKg, bmi: calculateBMI(heightCm, weightKg) };
}

function validateOwnedDate(
  patient: Patient,
  patientId: string,
  synthetic: boolean,
  date: string,
  label: string,
): number {
  const day = toEpochDay(date);
  if (
    patientId !== patient.id ||
    synthetic !== true ||
    day < toEpochDay(patient.birthDate) ||
    day > toEpochDay(patient.referenceDate)
  ) {
    throw new RangeError(`Invalid ${label} ownership or date.`);
  }
  return day;
}

export function validatePlanningInput(input: ClinicalPlanningInput): {
  birthDay: number;
  referenceDay: number;
  options: ResolvedClinicalOptions;
} {
  const { patient, baseline, allergies, familyHistory, socialHistory } = input;
  const bounds = validatePatientReference(patient, patient.referenceDate);
  const options = resolveClinicalOptions(input.options);
  const age = ageInYears(patient.birthDate, patient.referenceDate);
  if (patient.age !== age || age < options.minAge || age > options.maxAge) {
    throw new RangeError('Patient age does not match the clinical options and calendar.');
  }
  const physicalBounds = physicalGenerationBounds(patient);
  if (
    baseline.date !== patient.referenceDate ||
    !Number.isFinite(baseline.bmi) ||
    baseline.bmi !== calculateBMI(baseline.heightCm, baseline.weightKg) ||
    baseline.heightCm < physicalBounds.heightCm[0] ||
    baseline.heightCm > physicalBounds.heightCm[1] ||
    baseline.weightKg < physicalBounds.weightKg[0] ||
    baseline.weightKg > physicalBounds.weightKg[1] ||
    (age >= 18 && (baseline.bmi < 15 || baseline.bmi > 50))
  ) {
    throw new RangeError('Invalid age-appropriate physical baseline.');
  }
  if (!Array.isArray(allergies)) throw new TypeError('Clinical allergies must be an array.');
  const allergyIds = new Set<string>();
  const allergyCodes = new Set<string>();
  for (const allergy of allergies as readonly ClinicalAllergy[]) {
    const rule = Object.hasOwn(ALLERGY_RULES, allergy.code)
      ? ALLERGY_RULES[allergy.code]
      : undefined;
    const onsetDay = validateOwnedDate(
      patient,
      allergy.patientId,
      allergy.synthetic,
      allergy.onsetDate,
      'allergy',
    );
    const recordedDay = validateOwnedDate(
      patient,
      allergy.patientId,
      allergy.synthetic,
      allergy.recordedDate,
      'allergy',
    );
    if (
      !rule ||
      allergyIds.has(allergy.id) ||
      allergyCodes.has(allergy.code) ||
      !/^ALG-[0-9A-F]{12}$/.test(allergy.id) ||
      onsetDay > recordedDay ||
      allergy.display !== rule.display ||
      allergy.category !== rule.category ||
      allergy.type !== rule.type ||
      !['active', 'inactive', 'resolved'].includes(allergy.clinicalStatus) ||
      (allergy.clinicalStatus === 'resolved') !== (allergy.resolvedDate !== undefined) ||
      (allergy.resolvedDate !== undefined &&
        (toEpochDay(allergy.resolvedDate) < recordedDay ||
          toEpochDay(allergy.resolvedDate) > bounds.referenceDay)) ||
      allergy.codeSystem !== 'healthkitos-allergy' ||
      ageInYears(patient.birthDate, allergy.onsetDate) < rule.minimumAge ||
      onsetDay - bounds.birthDay < (rule.minimumAgeDays ?? 0) ||
      !Array.isArray(allergy.reactions) ||
      allergy.reactions.length === 0 ||
      allergy.reactions.some(
        (reaction) => typeof reaction !== 'string' || reaction.trim().length === 0,
      ) ||
      allergy.severity !== rule.severity ||
      !['low', 'high', 'unable-to-assess'].includes(allergy.criticality) ||
      !Array.isArray(allergy.excludedMedicationCodes) ||
      !Array.isArray(allergy.excludedVaccineCodes) ||
      allergy.excludedMedicationCodes.some(
        (code) => code !== 'HK-MED-004' && !Object.hasOwn(MEDICATION_DISPLAYS, code),
      ) ||
      allergy.excludedVaccineCodes.some((code) => !Object.hasOwn(VACCINE_RULES, code)) ||
      !rule.excludedMedicationCodes.every((code) =>
        allergy.excludedMedicationCodes.includes(code),
      ) ||
      !rule.excludedVaccineCodes.every((code) => allergy.excludedVaccineCodes.includes(code))
    ) {
      throw new RangeError('Invalid or duplicate clinical allergy.');
    }
    allergyIds.add(allergy.id);
    allergyCodes.add(allergy.code);
  }
  if (
    options.allergyCodes !== undefined &&
    (options.allergyCodes.length !== allergyCodes.size ||
      options.allergyCodes.some((code) => !allergyCodes.has(code)))
  ) {
    throw new RangeError('Generated allergy state does not match requested allergyCodes.');
  }
  validateOwnedDate(
    patient,
    familyHistory.patientId,
    familyHistory.synthetic,
    familyHistory.recordedDate,
    'family history',
  );
  if (
    !/^FAM-[0-9A-F]{12}$/.test(familyHistory.id) ||
    !Array.isArray(familyHistory.entries) ||
    !/^SOC-[0-9A-F]{12}$/.test(socialHistory.id)
  )
    throw new RangeError('Invalid family or social history identifier.');
  for (const entry of familyHistory.entries) {
    if (
      !Object.hasOwn(CONDITION_RULES, entry.conditionCode) ||
      !Number.isSafeInteger(entry.onsetAge) ||
      entry.onsetAge < 0 ||
      entry.onsetAge > MAX_AGE ||
      entry.conditionDisplay !== CONDITION_RULES[entry.conditionCode].display ||
      !['mother', 'father', 'sibling', 'maternal-grandparent', 'paternal-grandparent'].includes(
        entry.relationship,
      )
    ) {
      throw new RangeError('Invalid family history entry.');
    }
  }
  const socialDay = validateOwnedDate(
    patient,
    socialHistory.patientId,
    socialHistory.synthetic,
    socialHistory.recordedDate,
    'social history',
  );
  const socialAge = ageInYears(patient.birthDate, socialHistory.recordedDate);
  if (
    !['never', 'former', 'current'].includes(socialHistory.smokingStatus) ||
    !Number.isSafeInteger(socialHistory.cigarettesPerDay) ||
    socialHistory.cigarettesPerDay < 0 ||
    socialHistory.cigarettesPerDay > 60 ||
    !Number.isFinite(socialHistory.smokingYears) ||
    socialHistory.smokingYears < 0 ||
    socialHistory.smokingYears > socialAge ||
    !Number.isFinite(socialHistory.alcoholUnitsPerWeek) ||
    socialHistory.alcoholUnitsPerWeek < 0 ||
    socialHistory.alcoholUnitsPerWeek > 80 ||
    !Number.isSafeInteger(socialHistory.activityMinutesPerWeek) ||
    socialHistory.activityMinutesPerWeek < 0 ||
    socialHistory.activityMinutesPerWeek > 1260 ||
    typeof socialHistory.occupation !== 'string' ||
    socialHistory.occupation.trim().length === 0 ||
    !['with-family', 'alone', 'shared-household', 'assisted-living'].includes(
      socialHistory.livingArrangement,
    )
  ) {
    throw new RangeError('Invalid social history values.');
  }
  if (
    socialAge < 18 &&
    (socialHistory.smokingStatus !== 'never' || socialHistory.alcoholUnitsPerWeek !== 0)
  ) {
    throw new RangeError('The modeled pediatric social profile excludes tobacco and alcohol.');
  }
  if (socialHistory.smokingStatus === 'never') {
    if (
      socialHistory.smokingStartedDate !== null ||
      socialHistory.smokingStoppedDate !== null ||
      socialHistory.cigarettesPerDay !== 0 ||
      socialHistory.smokingYears !== 0
    )
      throw new RangeError('Invalid never-smoker history.');
  } else {
    if (socialHistory.smokingStartedDate === null)
      throw new RangeError('Smoking history requires a start date.');
    const start = toEpochDay(socialHistory.smokingStartedDate);
    const minimumStart = firstDayAtAge(patient.birthDate, 18);
    if (minimumStart === null || start < minimumStart || start > socialDay)
      throw new RangeError('Invalid smoking start date.');
    if (socialHistory.smokingStatus === 'current') {
      if (socialHistory.smokingStoppedDate !== null || socialHistory.cigarettesPerDay === 0)
        throw new RangeError('Invalid current smoking history.');
    } else {
      if (socialHistory.smokingStoppedDate === null || socialHistory.cigarettesPerDay !== 0)
        throw new RangeError('Invalid former smoking history.');
      const stop = toEpochDay(socialHistory.smokingStoppedDate);
      if (stop < start || stop > socialDay) throw new RangeError('Invalid smoking stop date.');
    }
    const exposureEnd =
      socialHistory.smokingStoppedDate === null
        ? socialDay
        : toEpochDay(socialHistory.smokingStoppedDate);
    if (socialHistory.smokingYears !== roundClinical((exposureEnd - start) / DAYS_PER_YEAR))
      throw new RangeError('Smoking duration disagrees with smoking dates.');
  }
  return { ...bounds, options };
}

export function smokingAt(history: ClinicalSocialHistory, date: string): boolean {
  return (
    history.smokingStartedDate !== null &&
    history.smokingStartedDate <= date &&
    (history.smokingStoppedDate === null || history.smokingStoppedDate > date)
  );
}

export function earliestConditionDay(
  patient: Patient,
  rule: ConditionRule,
  startDay: number,
): number | null {
  const ageDay = firstDayAtAge(patient.birthDate, rule.minimumAge);
  if (ageDay === null) return null;
  return Math.max(startDay, ageDay);
}

export function selectClinicalConditions(
  random: RandomGenerator,
  input: ClinicalPlanningInput,
  options: ResolvedClinicalOptions,
  startDay: number,
  referenceDay: number,
): ClinicalConditionCode[] {
  const eligible = (Object.keys(CONDITION_RULES) as ClinicalConditionCode[]).filter((code) => {
    const rule = CONDITION_RULES[code];
    const earliest = earliestConditionDay(input.patient, rule, startDay);
    return earliest !== null && earliest <= referenceDay - rule.inpatientDays;
  });
  if (options.conditionCodes !== undefined) {
    for (const code of options.conditionCodes) {
      if (!eligible.includes(code))
        throw new RangeError(
          `Clinical condition ${code} is not eligible for this age or history window.`,
        );
    }
    return Array.from(options.conditionCodes);
  }
  if (options.profile === 'healthy' || options.maxConditions === 0) return [];
  const pool =
    options.profile === 'chronic-care'
      ? eligible.filter((code) => CONDITION_RULES[code].course !== 'acute')
      : eligible;
  const acute = pool.filter((code) => CONDITION_RULES[code].course === 'acute');
  if (
    (options.profile === 'acute-care' && !acute.length) ||
    (options.profile === 'chronic-care' && !pool.length)
  ) {
    throw new RangeError('No condition is eligible for the selected clinical profile.');
  }
  const cap = Math.min(
    pool.length,
    options.maxConditions,
    input.patient.age < 18 ? 2 : MAX_CONDITIONS,
  );
  if (cap === 0) return [];
  const minimum =
    options.profile === 'acute-care' ||
    options.profile === 'chronic-care' ||
    input.patient.age >= 18
      ? 1
      : 0;
  const count = random.integer(minimum, cap);
  const result: ClinicalConditionCode[] = [];
  if (options.profile === 'acute-care') result.push(random.pick(acute));
  while (result.length < count) {
    const weighted = pool
      .filter((code) => !result.includes(code))
      .map((code) => {
        const rule = CONDITION_RULES[code];
        const familyWeight = input.familyHistory.entries.some(
          (entry) => entry.conditionCode === code,
        )
          ? 3
          : 0;
        const allergyWeight =
          code === 'HK-CON-008' &&
          input.allergies.some(
            (allergy) => allergy.code === 'HK-ALG-004' && allergy.clinicalStatus === 'active',
          )
            ? 4
            : code === 'HK-CON-003' &&
                input.allergies.some(
                  (allergy) =>
                    allergy.category === 'environment' && allergy.clinicalStatus === 'active',
                )
              ? 2
              : 0;
        const weight =
          rule.baseWeight +
          (rule.ageWeightAfter !== null && input.patient.age >= rule.ageWeightAfter ? 3 : 0) +
          (input.patient.age >= 18 &&
          rule.bmiWeightAfter !== null &&
          input.baseline.bmi >= rule.bmiWeightAfter
            ? 3
            : 0) +
          (smokingAt(input.socialHistory, input.patient.referenceDate) ? rule.smokingWeight : 0) +
          familyWeight +
          allergyWeight;
        return { code, weight };
      });
    let draw = random.integer(
      1,
      weighted.reduce((sum, item) => sum + item.weight, 0),
    );
    for (const item of weighted) {
      draw -= item.weight;
      if (draw <= 0) {
        result.push(item.code);
        break;
      }
    }
  }
  return result;
}

export function earliestClinicalAllergyDay(patient: Patient, code: string): number | null {
  const rule = Object.hasOwn(ALLERGY_RULES, code) ? ALLERGY_RULES[code] : undefined;
  if (!rule) throw new RangeError(`Unknown clinical allergy: ${code}.`);
  const minimumDay = firstDayAtAge(patient.birthDate, rule.minimumAge);
  return minimumDay === null
    ? null
    : Math.max(minimumDay, toEpochDay(patient.birthDate) + (rule.minimumAgeDays ?? 0));
}

export function medicationExclusions(allergies: readonly ClinicalAllergy[]): ReadonlySet<string> {
  const excluded = new Set<string>();
  // Conservative fixtures: a known historical medication reaction is sufficient
  // to exclude the implicated medicine throughout the modeled history.
  for (const allergy of allergies) {
    const rule = Object.hasOwn(ALLERGY_RULES, allergy.code)
      ? ALLERGY_RULES[allergy.code]
      : undefined;
    if (!rule) throw new RangeError(`Unknown clinical allergy: ${allergy.code}.`);
    for (const code of rule.excludedMedicationCodes) excluded.add(code);
    for (const code of allergy.excludedMedicationCodes) excluded.add(code);
  }
  return excluded;
}

export function vaccineExcluded(
  allergies: readonly ClinicalAllergy[],
  code: VaccineCode,
  date: string,
): boolean {
  return allergies.some(
    (allergy) =>
      allergy.onsetDate <= date &&
      (ALLERGY_RULES[allergy.code]?.excludedVaccineCodes.includes(code) === true ||
        allergy.excludedVaccineCodes.includes(code)),
  );
}

function intendedEnd(
  rule: TreatmentRule,
  condition: ClinicalCondition,
  referenceDay: number,
): number | null {
  const start = toEpochDay(condition.recordedDate);
  let end = rule.durationDays === null ? Number.POSITIVE_INFINITY : start + rule.durationDays - 1;
  if (condition.resolvedDate !== undefined) end = Math.min(end, toEpochDay(condition.resolvedDate));
  return end <= referenceDay ? end : null;
}

function overlapsTreatment(
  start: number,
  end: number | null,
  treatment: PlannedTreatment,
): boolean {
  const previousStart = toEpochDay(treatment.startDate);
  const previousEnd =
    treatment.endDate === null ? Number.POSITIVE_INFINITY : toEpochDay(treatment.endDate);
  return previousStart <= (end ?? Number.POSITIVE_INFINITY) && start <= previousEnd;
}

export function planConditionTreatment(
  random: RandomGenerator,
  input: ClinicalPlanningInput,
  condition: ClinicalCondition,
  allConditions: readonly ClinicalCondition[],
  existing: readonly PlannedTreatment[],
  encounterId: string,
  physical: PhysicalSnapshot,
): { treatments: PlannedTreatment[]; decision: TreatmentDecision } {
  const rule = CONDITION_RULES[condition.code];
  const start = toEpochDay(condition.recordedDate);
  const referenceDay = toEpochDay(input.patient.referenceDate);
  const age = ageInYears(input.patient.birthDate, condition.recordedDate);
  const excluded = medicationExclusions(input.allergies);
  const conditionCodes = new Set(allConditions.map((item) => item.code));
  const compatible = rule.regimens.filter((regimen) =>
    regimen.every((candidate) => {
      const end = intendedEnd(candidate, condition, referenceDay);
      return (
        age >= candidate.minimumAge &&
        age <= candidate.maximumAge &&
        physical.weightKg >= candidate.minimumWeightKg &&
        !excluded.has(candidate.medicationCode) &&
        !candidate.excludedConditionCodes.some((code) => conditionCodes.has(code)) &&
        !existing.some(
          (previous) =>
            overlapsTreatment(start, end, previous) &&
            (previous.medicationCode === candidate.medicationCode ||
              candidate.excludedMedicationCodes.includes(previous.medicationCode)),
        )
      );
    }),
  );
  if (compatible.length === 0) {
    return {
      treatments: [],
      decision: {
        conditionId: condition.id,
        status: rule.regimens.length === 0 ? 'not-indicated' : 'deferred',
        reason:
          rule.regimens.length === 0
            ? rule.treatmentRationale
            : 'Medication initiation deferred pending review of age, body weight, allergy history, coexisting conditions and concurrent medicines.',
      },
    };
  }
  const regimen = compatible.length === 1 ? compatible[0]! : random.pick(compatible);
  const treatments = regimen.map((candidate): PlannedTreatment => {
    const end = intendedEnd(candidate, condition, referenceDay);
    return {
      conditionId: condition.id,
      medicationCode: candidate.medicationCode,
      encounterId,
      startDate: condition.recordedDate,
      endDate: end === null ? null : fromEpochDay(end),
      intendedDurationDays: candidate.durationDays,
      dose: { ...candidate.dose },
    };
  });
  return {
    treatments,
    decision: { conditionId: condition.id, status: 'initiated', reason: rule.treatmentRationale },
  };
}

function modeledResponse(
  condition: ClinicalCondition,
  date: string,
  treatments: readonly PlannedTreatment[],
): number {
  const day = toEpochDay(date);
  let longestExposure = 0;
  for (const treatment of treatments) {
    if (treatment.conditionId !== condition.id || treatment.startDate >= date) continue;
    const end = treatment.endDate === null ? day : Math.min(day, toEpochDay(treatment.endDate));
    longestExposure = Math.max(longestExposure, end - toEpochDay(treatment.startDate));
  }
  // Bounded fixture response, not a pharmacokinetic or treatment efficacy model.
  return Math.min(0.55, (longestExposure / 180) * 0.55);
}

function baseVitalTargets(ageMonths: number): VitalTargets {
  const common = { temperature: [36.3, 37.2] as const, oxygenSaturation: [96, 99] as const };
  if (ageMonths < 1)
    return {
      ...common,
      heartRate: [110, 155],
      systolic: [65, 85],
      diastolic: [35, 50],
      respiratoryRate: [30, 48],
    };
  if (ageMonths < 12)
    return {
      ...common,
      heartRate: [100, 145],
      systolic: [75, 100],
      diastolic: [40, 60],
      respiratoryRate: [25, 42],
    };
  if (ageMonths < 36)
    return {
      ...common,
      heartRate: [90, 130],
      systolic: [85, 105],
      diastolic: [45, 65],
      respiratoryRate: [22, 32],
    };
  if (ageMonths < 72)
    return {
      ...common,
      heartRate: [80, 115],
      systolic: [90, 110],
      diastolic: [50, 70],
      respiratoryRate: [18, 28],
    };
  if (ageMonths < 144)
    return {
      ...common,
      heartRate: [70, 105],
      systolic: [95, 115],
      diastolic: [55, 75],
      respiratoryRate: [16, 24],
    };
  if (ageMonths < 216)
    return {
      ...common,
      heartRate: [60, 95],
      systolic: [105, 125],
      diastolic: [60, 78],
      respiratoryRate: [12, 20],
    };
  return {
    ...common,
    heartRate: [60, 86],
    systolic: [110, 126],
    diastolic: [65, 80],
    respiratoryRate: [12, 18],
  };
}

function shiftRange(range: NumericRange, offset: number, precision: number): NumericRange {
  return [roundClinical(range[0] + offset, precision), roundClinical(range[1] + offset, precision)];
}

export function clinicalVitalTargets(
  input: ClinicalPlanningInput,
  physical: PhysicalSnapshot,
  activeConditions: readonly ClinicalCondition[],
  treatments: readonly PlannedTreatment[],
): VitalTargets {
  const age = ageInYears(input.patient.birthDate, physical.date);
  const months =
    age >= 18 ? 216 : Math.min(215, ageInMonths(input.patient.birthDate, physical.date));
  const base = baseVitalTargets(months);
  const offsets: Record<keyof VitalTargets, number> = {
    heartRate: 0,
    systolic: 0,
    diastolic: 0,
    temperature: 0,
    oxygenSaturation: 0,
    respiratoryRate: 0,
  };
  if (months >= 216) {
    offsets.systolic += Math.max(-3, Math.min(10, (physical.bmi - 25) * 0.4));
    offsets.diastolic += Math.max(-2, Math.min(5, (physical.bmi - 25) * 0.2));
    if (smokingAt(input.socialHistory, physical.date)) offsets.heartRate += 3;
  }
  for (const condition of activeConditions) {
    const response = 1 - modeledResponse(condition, physical.date, treatments);
    const modifiers = CONDITION_RULES[condition.code].vitalOffsets;
    for (const key of Object.keys(modifiers) as (keyof VitalTargets)[]) {
      offsets[key] += modifiers[key]! * response;
    }
  }
  const systolic = shiftRange(base.systolic, offsets.systolic, 0);
  const diastolic = shiftRange(base.diastolic, offsets.diastolic, 0);
  const maxDiastolic = Math.min(diastolic[1], systolic[0] - 10);
  return {
    heartRate: shiftRange(base.heartRate, offsets.heartRate, 0),
    systolic,
    diastolic: [Math.min(diastolic[0], maxDiastolic), maxDiastolic],
    temperature: shiftRange(base.temperature, offsets.temperature, 1),
    oxygenSaturation: shiftRange(base.oxygenSaturation, offsets.oxygenSaturation, 0),
    respiratoryRate: shiftRange(base.respiratoryRate, offsets.respiratoryRate, 0),
  };
}

function interiorRange(reference: NumericRange): NumericRange {
  const width = reference[1] - reference[0];
  return [reference[0] + width * 0.2, reference[1] - width * 0.2];
}

function interpolateRange(
  target: NumericRange,
  baseline: NumericRange,
  amount: number,
): NumericRange {
  return [
    target[0] + (baseline[0] - target[0]) * amount,
    target[1] + (baseline[1] - target[1]) * amount,
  ];
}

function quantizeRange(range: NumericRange, precision: number): NumericRange {
  const factor = 10 ** precision;
  const low = Math.ceil(range[0] * factor - 1e-8) / factor;
  const high = Math.floor(range[1] * factor + 1e-8) / factor;
  if (low <= high) return [low, high];
  const midpoint = roundClinical((range[0] + range[1]) / 2, precision);
  return [midpoint, midpoint];
}

export function clinicalLabTargets(
  code: LabPanelCode,
  patient: Patient,
  date: string,
  indicationIds: readonly string[],
  activeConditions: readonly ClinicalCondition[],
  treatments: readonly PlannedTreatment[],
  fasting: boolean,
): PlannedLabPanel {
  const panel = LAB_PANELS[code];
  const age = ageInYears(patient.birthDate, date);
  if (age < panel.minimumAge)
    throw new RangeError('Laboratory panel is outside its modeled age range.');
  const conditionIds = new Set(indicationIds);
  const analytes = panel.analytes.map((analyte) => {
    const definition = LAB_ANALYTES[analyte];
    const reference: NumericRange =
      analyte === 'glucose' && !fasting
        ? [3.9, 7.8]
        : age >= 18
          ? definition.adult
          : definition.pediatric;
    const baseline = interiorRange(reference);
    const affected: NumericRange[] = [];
    for (const condition of activeConditions) {
      const override = CONDITION_RULES[condition.code].labOverrides[analyte];
      if (override === undefined) continue;
      conditionIds.add(condition.id);
      affected.push(
        interpolateRange(override, baseline, modeledResponse(condition, date, treatments)),
      );
    }
    // The catalog has no contradictory directional overrides. If two modeled
    // conditions affect the same analyte, use the union of their target ranges.
    const range: NumericRange =
      affected.length === 0
        ? baseline
        : [
            Math.min(...affected.map((item) => item[0])),
            Math.max(...affected.map((item) => item[1])),
          ];
    return {
      code: analyte,
      display: definition.display,
      unit: definition.unit,
      precision: definition.precision,
      reference: {
        low: reference[0],
        high: reference[1],
        unit: definition.unit,
        population: age >= 18 ? ('synthetic-adult' as const) : ('synthetic-pediatric' as const),
      },
      generationRange: quantizeRange(range, definition.precision),
    };
  });
  return {
    code,
    date,
    specimen: panel.specimen,
    fasting,
    conditionIds: Array.from(conditionIds),
    analytes,
  };
}

export type LabValues = Partial<Record<LabAnalyteCode, number>>;

// Derived quantities are calculated after sampling the independent analytes.
// This prevents internally contradictory blood counts, lipid panels and iron studies.
export function correlateLabValues(panel: LabPanelCode, values: Readonly<LabValues>): LabValues {
  const result: LabValues = { ...values };
  function required(code: LabAnalyteCode): number {
    const value = result[code];
    if (value === undefined || !Number.isFinite(value) || value <= 0)
      throw new RangeError(`Missing or invalid primary laboratory value: ${code}.`);
    return value;
  }
  if (panel === 'cbc') {
    const rbc = required('rbc');
    const mcv = required('mcv');
    const mchc = required('mchc');
    result.hematocrit = roundClinical((rbc * mcv) / 10);
    result.hemoglobin = roundClinical((result.hematocrit * mchc) / 100);
    result.mch = roundClinical((result.hemoglobin * 10) / rbc);
  } else if (panel === 'lipids') {
    result['total-cholesterol'] = roundClinical(
      required('hdl') + required('ldl') + required('triglycerides') / 2.2,
      2,
    );
  } else if (panel === 'iron') {
    result['transferrin-saturation'] = roundClinical(
      (required('serum-iron') / required('tibc')) * 100,
      0,
    );
  }
  return result;
}

// Sample independent analytes and retain only correlated sets satisfying the
// complete planned panel. A finite retry limit makes inconsistent catalogs fail
// explicitly rather than emitting impossible combinations.
export function sampleClinicalLabValues(
  random: RandomGenerator,
  panel: PlannedLabPanel,
): Record<string, number> {
  const derived = new Set(LAB_DERIVED_ANALYTES[panel.code]);
  for (let attempt = 0; attempt < 256; attempt++) {
    const primary: LabValues = {};
    for (const analyte of panel.analytes) {
      if (derived.has(analyte.code)) continue;
      const factor = 10 ** analyte.precision;
      const minimum = Math.round(analyte.generationRange[0] * factor);
      const maximum = Math.round(analyte.generationRange[1] * factor);
      primary[analyte.code] = random.integer(minimum, maximum) / factor;
    }
    const values = correlateLabValues(panel.code, primary);
    const result: Record<string, number> = {};
    let complete = true;
    for (const analyte of panel.analytes) {
      const value = values[analyte.code];
      if (
        value === undefined ||
        !Number.isFinite(value) ||
        value < analyte.generationRange[0] ||
        value > analyte.generationRange[1]
      ) {
        complete = false;
        break;
      }
      result[analyte.code] = value;
    }
    if (complete) return result;
  }
  throw new Error(
    `Unable to generate a correlated ${panel.code} laboratory panel within the modeled ranges.`,
  );
}

function valueAtFraction(range: NumericRange, precision: number, fraction: number): number {
  const factor = 10 ** precision;
  const minimum = Math.round(range[0] * factor);
  const maximum = Math.round(range[1] * factor);
  const index = Math.floor(Math.max(0, Math.min(0.999999999, fraction)) * (maximum - minimum + 1));
  return (minimum + index) / factor;
}

// A measurement set shares pressure and respiratory/temperature variation.
// This is a reproducible fixture correlation, not a physiological simulator.
export function sampleClinicalVitalValues(
  random: RandomGenerator,
  targets: VitalTargets,
): Record<keyof VitalTargets, number> {
  const pressure = random.next();
  const temperature = random.next();
  const oxygen = random.next();
  const systolic = valueAtFraction(targets.systolic, 0, pressure);
  const diastolic = valueAtFraction(targets.diastolic, 0, 0.7 * pressure + 0.3 * random.next());
  if (systolic <= diastolic)
    throw new RangeError('The modeled blood pressure target ranges do not form a valid pair.');
  return {
    heartRate: valueAtFraction(targets.heartRate, 0, 0.55 * temperature + 0.45 * random.next()),
    systolic,
    diastolic,
    temperature: valueAtFraction(targets.temperature, 1, temperature),
    oxygenSaturation: valueAtFraction(targets.oxygenSaturation, 0, oxygen),
    respiratoryRate: valueAtFraction(
      targets.respiratoryRate,
      0,
      0.4 * temperature + 0.3 * (1 - oxygen) + 0.3 * random.next(),
    ),
  };
}
