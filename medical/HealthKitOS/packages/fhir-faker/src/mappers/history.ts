import { ageInYears, toEpochDay } from '@healthkitos/core';
import type {
  ClinicalFamilyHistory,
  ClinicalPatientRecord,
  ClinicalSocialHistory,
  GeneratedSocialHistory,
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
import { createInternalConcept, FHIR_CODE_SYSTEMS, toFhirQuantity } from '../terminology/index.js';
import {
  FAMILY_CONDITION_DISPLAYS,
  FAMILY_RELATIONSHIPS,
  SOCIAL_HISTORY_DISPLAYS,
} from '../terminology/history.js';
import type { SocialHistoryCode } from '../terminology/history.js';
import type {
  FhirFamilyMemberHistory,
  FhirHistoryCoverage,
  FhirHistoryResource,
  FhirSocialHistoryObservation,
  FhirSocialHistoryValue,
} from '../types/history.js';
import { FHIR_OBSERVATION_CATEGORY_SYSTEM } from './observation.js';
import { mapPatient } from './patient.js';

export interface FhirFamilyHistoryResult {
  resources: FhirFamilyMemberHistory[];
  registry: FhirIdentityRegistry;
  coverage: FhirHistoryCoverage;
}

export interface FhirSocialHistoryResult {
  resources: FhirSocialHistoryObservation[];
  registry: FhirIdentityRegistry;
  coverage: FhirHistoryCoverage;
}

export interface FhirClinicalHistoryResult {
  resources: FhirHistoryResource[];
  registry: FhirIdentityRegistry;
  familyHistory: FhirHistoryCoverage;
  socialHistory: FhirHistoryCoverage;
}

// Older source contracts may omit either optional exposure field. Do not invent it.
type SocialHistorySource = ClinicalSocialHistory &
  Partial<Pick<GeneratedSocialHistory, 'historicalCigarettesPerDay' | 'packYears'>>;

function validateHistory(
  source: ClinicalFamilyHistory | ClinicalSocialHistory,
  patient: Patient,
  prefix: 'FAM' | 'SOC',
): void {
  mapPatient(patient);
  if (
    source.synthetic !== true ||
    source.patientId !== patient.id ||
    !(prefix === 'FAM' ? /^FAM-[0-9A-F]{12}$/ : /^SOC-[0-9A-F]{12}$/).test(source.id) ||
    toEpochDay(source.recordedDate) < toEpochDay(patient.birthDate) ||
    toEpochDay(source.recordedDate) > toEpochDay(patient.referenceDate)
  ) {
    throw new RangeError('Invalid synthetic history, patient ownership or recorded date.');
  }
}

function coverage(
  source: ClinicalFamilyHistory | ClinicalSocialHistory,
  resourceCount: number,
): FhirHistoryCoverage {
  return { sourceId: source.id, recordedDate: source.recordedDate, resourceCount };
}

/** One resource per source entry. The ordinal is an entry key, not a relative identity. */
export function mapFamilyHistory(
  source: ClinicalFamilyHistory,
  patient: Patient,
  mode: FhirReferenceMode = 'relative',
): FhirFamilyHistoryResult {
  validateHistory(source, patient, 'FAM');
  const subject = createFhirReference(createFhirIdentity('Patient', patient.id), mode);
  if (!Array.isArray(source.entries)) throw new RangeError('Invalid family history entries.');
  const registry = new FhirIdentityRegistry();
  const resources = Array.from(source.entries, (entry, index): FhirFamilyMemberHistory => {
    if (
      !entry ||
      !FAMILY_RELATIONSHIPS.includes(entry.relationship) ||
      !Object.hasOwn(FAMILY_CONDITION_DISPLAYS, entry.conditionCode) ||
      entry.conditionDisplay !== FAMILY_CONDITION_DISPLAYS[entry.conditionCode] ||
      !Number.isSafeInteger(entry.onsetAge) ||
      entry.onsetAge < 0 ||
      entry.onsetAge > 120
    ) {
      throw new RangeError('Invalid family history entry.');
    }
    const id = deriveFhirId('family', source.id, String(index + 1));
    registry.register('FamilyMemberHistory', id, [source.id, id]);
    return {
      ...createFhirIdentity('FamilyMemberHistory', id),
      meta: createSyntheticMeta(),
      identifier: [createBusinessIdentifier(id)],
      status: 'partial',
      patient: { ...subject },
      date: source.recordedDate,
      relationship: { text: entry.relationship },
      condition: [
        {
          code: createInternalConcept(
            'healthkitos-condition',
            entry.conditionCode,
            entry.conditionDisplay,
          ),
          // R4 Age requires a positive value. A zero completed-year source age is text, not a fabricated birth date.
          ...(entry.onsetAge === 0
            ? { onsetString: '0 completed years' as const }
            : {
                onsetAge: {
                  value: entry.onsetAge,
                  unit: 'years',
                  system: FHIR_CODE_SYSTEMS.ucum,
                  code: 'a',
                },
              }),
        },
      ],
      note: [
        {
          text: 'Reported source entry; individual relative identity and complete health history are not specified.',
        },
      ],
    };
  });
  return { resources, registry, coverage: coverage(source, resources.length) };
}

const roundExposure = (value: number): number => Math.round((value + Number.EPSILON) * 10) / 10;
const inRange = (value: number, max: number): boolean =>
  Number.isFinite(value) && value >= 0 && value <= max;

function validateSocialHistory(source: SocialHistorySource, patient: Patient): void {
  validateHistory(source, patient, 'SOC');
  const age = ageInYears(patient.birthDate, source.recordedDate);
  if (
    !['never', 'current', 'former'].includes(source.smokingStatus) ||
    !Number.isSafeInteger(source.cigarettesPerDay) ||
    !inRange(source.cigarettesPerDay, 60) ||
    !inRange(source.smokingYears, age) ||
    !inRange(source.alcoholUnitsPerWeek, 80) ||
    !Number.isSafeInteger(source.activityMinutesPerWeek) ||
    !inRange(source.activityMinutesPerWeek, 1260) ||
    typeof source.occupation !== 'string' ||
    source.occupation.trim().length === 0 ||
    !['with-family', 'alone', 'shared-household', 'assisted-living'].includes(
      source.livingArrangement,
    ) ||
    (age < 18 && (source.smokingStatus !== 'never' || source.alcoholUnitsPerWeek !== 0))
  )
    throw new RangeError('Invalid modeled social history values.');
  const historical = source.historicalCigarettesPerDay;
  const packYears = source.packYears;
  if (
    (historical !== undefined && (!Number.isSafeInteger(historical) || !inRange(historical, 60))) ||
    (packYears !== undefined && (!Number.isFinite(packYears) || packYears < 0))
  )
    throw new RangeError('Invalid historical smoking exposure.');
  if (source.smokingStatus === 'never') {
    if (
      source.cigarettesPerDay !== 0 ||
      source.smokingYears !== 0 ||
      source.smokingStartedDate !== null ||
      source.smokingStoppedDate !== null ||
      (historical !== undefined && historical !== 0) ||
      (packYears !== undefined && packYears !== 0)
    )
      throw new RangeError('Invalid never-smoker history.');
    return;
  }
  if (typeof source.smokingStartedDate !== 'string')
    throw new RangeError('Missing smoking start date.');
  const start = toEpochDay(source.smokingStartedDate);
  const recorded = toEpochDay(source.recordedDate);
  if (start > recorded || ageInYears(patient.birthDate, source.smokingStartedDate) < 18) {
    throw new RangeError('Invalid smoking start date.');
  }
  if (source.smokingStatus === 'current') {
    if (
      source.smokingStoppedDate !== null ||
      source.cigarettesPerDay === 0 ||
      (historical !== undefined && historical !== source.cigarettesPerDay)
    ) {
      throw new RangeError('Invalid current smoking history.');
    }
  } else if (
    typeof source.smokingStoppedDate !== 'string' ||
    source.cigarettesPerDay !== 0 ||
    historical === 0
  ) {
    throw new RangeError('Invalid former smoking history.');
  }
  const end = source.smokingStoppedDate === null ? recorded : toEpochDay(source.smokingStoppedDate);
  const years = (end - start) / 365.2425;
  if (end < start || end > recorded || source.smokingYears !== roundExposure(years)) {
    throw new RangeError('Invalid smoking chronology or duration.');
  }
  // Use the unrounded elapsed years, matching the source generator.
  const intensity =
    historical ?? (source.smokingStatus === 'current' ? source.cigarettesPerDay : undefined);
  if (
    packYears !== undefined &&
    intensity !== undefined &&
    packYears !== roundExposure((years * intensity) / 20)
  ) {
    throw new RangeError('Pack-years disagree with source exposure.');
  }
}

/** Convert independently recorded social history facts, preserving optional source values. */
export function mapSocialHistory(
  source: SocialHistorySource,
  patient: Patient,
  mode: FhirReferenceMode = 'relative',
): FhirSocialHistoryResult {
  validateSocialHistory(source, patient);
  const subject = createFhirReference(createFhirIdentity('Patient', patient.id), mode);
  const registry = new FhirIdentityRegistry();
  const resources: FhirSocialHistoryObservation[] = [];
  const add = (code: SocialHistoryCode, value: FhirSocialHistoryValue): void => {
    const id = deriveFhirId('social', source.id, code);
    registry.register('Observation', id, [source.id, id]);
    resources.push({
      ...createFhirIdentity('Observation', id),
      meta: createSyntheticMeta(),
      identifier: [createBusinessIdentifier(id)],
      status: 'final',
      category: [
        { coding: [{ system: FHIR_OBSERVATION_CATEGORY_SYSTEM, code: 'social-history' }] },
      ],
      code: createInternalConcept(
        'healthkitos-social-history',
        code,
        SOCIAL_HISTORY_DISPLAYS[code],
      ),
      subject: { ...subject },
      effectiveDateTime: source.recordedDate,
      ...value,
    });
  };
  add('smoking-status', {
    valueCodeableConcept: createInternalConcept('healthkitos-social-history', source.smokingStatus),
  });
  add('cigarettes-per-day', {
    valueQuantity: toFhirQuantity(source.cigarettesPerDay, 'cigarettes/day'),
  });
  if (source.historicalCigarettesPerDay !== undefined) {
    add('historical-cigarettes-per-day', {
      valueQuantity: toFhirQuantity(source.historicalCigarettesPerDay, 'cigarettes/day'),
    });
  }
  add('smoking-years', {
    valueQuantity: {
      value: source.smokingYears,
      unit: 'years',
      system: FHIR_CODE_SYSTEMS.ucum,
      code: 'a',
    },
  });
  if (source.packYears !== undefined)
    add('pack-years', { valueQuantity: toFhirQuantity(source.packYears, 'pack-years') });
  if (source.smokingStartedDate !== null)
    add('smoking-started-date', { valueDateTime: source.smokingStartedDate });
  if (source.smokingStoppedDate !== null)
    add('smoking-stopped-date', { valueDateTime: source.smokingStoppedDate });
  add('alcohol-units-per-week', {
    valueQuantity: toFhirQuantity(source.alcoholUnitsPerWeek, 'alcohol units/week'),
  });
  add('activity-minutes-per-week', {
    valueQuantity: {
      value: source.activityMinutesPerWeek,
      unit: 'minutes/week',
      system: FHIR_CODE_SYSTEMS.ucum,
      code: 'min/wk',
    },
  });
  add('occupation', { valueString: source.occupation });
  add('living-arrangement', {
    valueCodeableConcept: createInternalConcept(
      'healthkitos-social-history',
      source.livingArrangement,
    ),
  });
  return { resources, registry, coverage: coverage(source, resources.length) };
}

/** History-only conversion; full clinical assembly and validation are separate stages. */
export function mapClinicalHistory(
  source: ClinicalPatientRecord,
  mode: FhirReferenceMode = 'relative',
): FhirClinicalHistoryResult {
  if (source.synthetic !== true) throw new RangeError('Expected a synthetic clinical record.');
  const family = mapFamilyHistory(source.familyHistory, source.patient, mode);
  const social = mapSocialHistory(source.socialHistory, source.patient, mode);
  const resources = [...family.resources, ...social.resources];
  const registry = new FhirIdentityRegistry();
  for (const resource of family.resources)
    registry.register(resource.resourceType, resource.id, [source.familyHistory.id, resource.id]);
  for (const resource of social.resources)
    registry.register(resource.resourceType, resource.id, [source.socialHistory.id, resource.id]);
  return { resources, registry, familyHistory: family.coverage, socialHistory: social.coverage };
}
