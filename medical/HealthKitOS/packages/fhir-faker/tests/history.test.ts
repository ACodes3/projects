import { assert, describe, it } from 'vitest';
import { MedMock } from '@healthkitos/medmock';
import type {
  ClinicalFamilyHistory,
  ClinicalSocialHistory,
  GeneratedSocialHistory,
} from '@healthkitos/medmock';
import {
  deriveFhirId,
  FHIR_SYNTHETIC_BASE,
  HEALTHKITOS_CODE_SYSTEMS,
  mapClinicalHistory,
  mapFamilyHistory,
  mapSocialHistory,
} from '../src/index.js';
import type { FhirSocialHistoryObservation } from '../src/index.js';

const options = { seed: 42, locale: 'sl', referenceDate: '2026-12-09' } as const;
const fixture = () => new MedMock(options).clinicalPatient();
function field(
  resources: FhirSocialHistoryObservation[],
  code: string,
): FhirSocialHistoryObservation {
  const value = resources.find((resource) => resource.code.coding[0]?.code === code);
  assert.ok(value);
  return value;
}

describe('FHIR FamilyMemberHistory mapping', () => {
  it('preserves each source entry, its local condition and recorded date', () => {
    const source = fixture();
    const history = source.familyHistory;
    const { resources, registry, coverage } = mapFamilyHistory(history, source.patient);
    assert.equal(resources.length, history.entries.length);
    assert.deepEqual(coverage, {
      sourceId: history.id,
      recordedDate: history.recordedDate,
      resourceCount: history.entries.length,
    });
    history.entries.forEach((entry, index) => {
      const id = deriveFhirId('family', history.id, String(index + 1));
      const resource = resources[index];
      assert.ok(resource);
      assert.equal(resource.id, id);
      assert.equal(resource.identifier[0]?.value, id);
      assert.equal(resource.meta?.tag[0]?.code, 'synthetic');
      assert.equal(resource.status, 'partial');
      assert.equal(resource.date, history.recordedDate);
      assert.deepEqual(resource.patient, {
        type: 'Patient',
        reference: `Patient/${source.patient.id}`,
      });
      assert.deepEqual(resource.relationship, { text: entry.relationship });
      assert.deepEqual(resource.condition, [
        {
          code: {
            coding: [
              {
                system: HEALTHKITOS_CODE_SYSTEMS['healthkitos-condition'],
                code: entry.conditionCode,
                display: entry.conditionDisplay,
              },
            ],
            text: entry.conditionDisplay,
          },
          onsetAge: {
            value: entry.onsetAge,
            unit: 'years',
            system: 'http://unitsofmeasure.org',
            code: 'a',
          },
        },
      ]);
      assert.equal(registry.referenceForSource(id).reference, `FamilyMemberHistory/${id}`);
      for (const key of ['name', 'sex', 'bornDate', 'ageAge', 'deceasedBoolean', 'reasonReference'])
        assert.equal(Object.hasOwn(resource, key), false);
    });
    assert.equal(registry.targets(history.id).length, history.entries.length);
    assert.throws(() => registry.referenceForSource(history.id), RangeError);
  });

  it('preserves repeated relationship labels as separate reports, not invented people', () => {
    const source = fixture();
    const entry = source.familyHistory.entries[0];
    assert.ok(entry);
    const history = { ...source.familyHistory, entries: [entry, { ...entry }] };
    const result = mapFamilyHistory(history, source.patient);
    assert.equal(result.resources.length, 2);
    assert.equal(new Set(result.resources.map((resource) => resource.id)).size, 2);
    assert.deepEqual(
      result.resources.map((resource) => resource.relationship),
      [{ text: entry.relationship }, { text: entry.relationship }],
    );
    assert.equal(result.registry.targets(history.id).length, 2);
  });

  it('retains explicit coverage for empty histories without inventing a healthy relative', () => {
    const source = fixture();
    const history = { ...source.familyHistory, entries: [] };
    const result = mapFamilyHistory(history, source.patient);
    assert.deepEqual(result.resources, []);
    assert.equal(result.registry.size, 0);
    assert.deepEqual(result.coverage, {
      sourceId: history.id,
      recordedDate: history.recordedDate,
      resourceCount: 0,
    });
    assert.deepEqual(result.registry.targets(history.id), []);
  });

  it('preserves zero completed-year onset as text rather than an invalid zero R4 Age', () => {
    const source = fixture();
    const entry = source.familyHistory.entries[0];
    assert.ok(entry);
    const result = mapFamilyHistory(
      { ...source.familyHistory, entries: [{ ...entry, onsetAge: 0 }] },
      source.patient,
    );
    const condition = result.resources[0]?.condition[0];
    assert.ok(condition);
    assert.equal(condition.onsetString, '0 completed years');
    assert.equal(Object.hasOwn(condition, 'onsetAge'), false);
  });

  it('rejects invalid family source identities, dates, conditions and onset ages', () => {
    const source = fixture();
    const history = source.familyHistory;
    const entry = history.entries[0];
    assert.ok(entry);
    const invalid: ClinicalFamilyHistory[] = [
      { ...history, id: 'SOC-000000000001' },
      { ...history, patientId: 'PAT-000000000001' },
      { ...history, recordedDate: '2026-12-10' },
      { ...history, recordedDate: '0001-01-01' },
      { ...history, recordedDate: '2026-02-30' },
      { ...history, entries: [{ ...entry, onsetAge: -1 }] },
      { ...history, entries: [{ ...entry, onsetAge: 121 }] },
      { ...history, entries: [{ ...entry, onsetAge: 1.5 }] },
      { ...history, entries: [{ ...entry, conditionDisplay: 'Wrong condition display' }] },
    ];
    for (const item of invalid)
      assert.throws(() => mapFamilyHistory(item, source.patient), RangeError);
  });
});

describe('FHIR social history Observation mapping', () => {
  it('preserves actual former-smoker values, historical intensity, dates and pack-years', () => {
    const source = fixture();
    const social = source.socialHistory;
    assert.equal(social.smokingStatus, 'former');
    const result = mapSocialHistory(social, source.patient);
    const resources = result.resources;
    assert.equal(resources.length, 11);
    assert.equal(
      field(resources, 'smoking-status').valueCodeableConcept?.coding[0]?.code,
      social.smokingStatus,
    );
    assert.equal(field(resources, 'cigarettes-per-day').valueQuantity?.value, 0);
    assert.equal(
      field(resources, 'historical-cigarettes-per-day').valueQuantity?.value,
      social.historicalCigarettesPerDay,
    );
    assert.equal(field(resources, 'smoking-years').valueQuantity?.value, social.smokingYears);
    assert.equal(field(resources, 'pack-years').valueQuantity?.value, social.packYears);
    assert.equal(field(resources, 'smoking-started-date').valueDateTime, social.smokingStartedDate);
    assert.equal(field(resources, 'smoking-stopped-date').valueDateTime, social.smokingStoppedDate);
    assert.equal(
      field(resources, 'alcohol-units-per-week').valueQuantity?.value,
      social.alcoholUnitsPerWeek,
    );
    assert.equal(
      field(resources, 'activity-minutes-per-week').valueQuantity?.value,
      social.activityMinutesPerWeek,
    );
    assert.equal(field(resources, 'occupation').valueString, social.occupation);
    assert.equal(
      field(resources, 'living-arrangement').valueCodeableConcept?.coding[0]?.code,
      social.livingArrangement,
    );
    assert.equal(result.registry.targets(social.id).length, 11);
    assert.throws(() => result.registry.referenceForSource(social.id, 'Observation'), RangeError);
  });

  it('uses exactly one R4 value choice, date-only precision and no invented encounter', () => {
    const source = fixture();
    const { resources, registry } = mapSocialHistory(
      source.socialHistory,
      source.patient,
      'absolute',
    );
    for (const resource of resources) {
      const code = resource.code.coding[0]?.code;
      assert.ok(code);
      assert.equal(resource.id, deriveFhirId('social', source.socialHistory.id, code));
      assert.equal(resource.identifier[0]?.value, resource.id);
      assert.equal(resource.status, 'final');
      assert.equal(resource.meta?.tag[0]?.code, 'synthetic');
      assert.deepEqual(resource.category, [
        {
          coding: [
            {
              system: 'http://terminology.hl7.org/CodeSystem/observation-category',
              code: 'social-history',
            },
          ],
        },
      ]);
      assert.equal(
        resource.code.coding[0]?.system,
        HEALTHKITOS_CODE_SYSTEMS['healthkitos-social-history'],
      );
      assert.equal(
        resource.subject.reference,
        `${FHIR_SYNTHETIC_BASE}/Patient/${source.patient.id}`,
      );
      assert.equal(resource.effectiveDateTime, source.socialHistory.recordedDate);
      assert.equal(Object.keys(resource).filter((key) => key.startsWith('value')).length, 1);
      assert.equal(Object.hasOwn(resource, 'encounter'), false);
      assert.equal(Object.hasOwn(resource, 'performer'), false);
      assert.equal(Object.hasOwn(resource, 'interpretation'), false);
      assert.equal(
        registry.referenceForSource(resource.id, 'Observation', 'absolute').reference,
        `${FHIR_SYNTHETIC_BASE}/Observation/${resource.id}`,
      );
    }
  });

  it('preserves unambiguous UCUM time units and leaves source-dependent units uncoded', () => {
    const source = fixture();
    const { resources } = mapSocialHistory(source.socialHistory, source.patient);
    assert.deepEqual(field(resources, 'smoking-years').valueQuantity, {
      value: source.socialHistory.smokingYears,
      unit: 'years',
      system: 'http://unitsofmeasure.org',
      code: 'a',
    });
    assert.deepEqual(field(resources, 'activity-minutes-per-week').valueQuantity, {
      value: source.socialHistory.activityMinutesPerWeek,
      unit: 'minutes/week',
      system: 'http://unitsofmeasure.org',
      code: 'min/wk',
    });
    assert.deepEqual(field(resources, 'pack-years').valueQuantity, {
      value: source.socialHistory.packYears,
      unit: 'pack-years',
    });
    assert.deepEqual(field(resources, 'alcohol-units-per-week').valueQuantity, {
      value: source.socialHistory.alcoholUnitsPerWeek,
      unit: 'alcohol units/week',
    });
  });

  it('preserves known zero exposures and omits inapplicable smoking dates', () => {
    const source = new MedMock(options).clinicalPatient({
      profile: 'healthy',
      minAge: 4,
      maxAge: 4,
    });
    const { resources } = mapSocialHistory(source.socialHistory, source.patient);
    assert.equal(resources.length, 9);
    assert.equal(field(resources, 'smoking-status').valueCodeableConcept?.coding[0]?.code, 'never');
    for (const code of [
      'cigarettes-per-day',
      'historical-cigarettes-per-day',
      'pack-years',
      'smoking-years',
      'alcohol-units-per-week',
    ]) {
      assert.equal(field(resources, code).valueQuantity?.value, 0);
    }
    assert.equal(
      resources.some((resource) => resource.code.coding[0]?.code === 'smoking-started-date'),
      false,
    );
    assert.equal(
      resources.some((resource) => resource.code.coding[0]?.code === 'smoking-stopped-date'),
      false,
    );
  });

  it('preserves an actual current smoking history without a fabricated cessation date', () => {
    let source = fixture();
    for (let seed = 1; seed <= 20 && source.socialHistory.smokingStatus !== 'current'; seed++) {
      source = new MedMock({ ...options, seed }).clinicalPatient();
    }
    assert.equal(source.socialHistory.smokingStatus, 'current');
    const { resources } = mapSocialHistory(source.socialHistory, source.patient);
    assert.equal(resources.length, 10);
    assert.ok(source.socialHistory.cigarettesPerDay > 0);
    assert.equal(
      field(resources, 'cigarettes-per-day').valueQuantity?.value,
      source.socialHistory.historicalCigarettesPerDay,
    );
    assert.equal(
      resources.some((resource) => resource.code.coding[0]?.code === 'smoking-stopped-date'),
      false,
    );
  });

  it('does not fabricate missing historical intensity or pack-years in the legacy source contract', () => {
    const source = fixture();
    const { historicalCigarettesPerDay, packYears, ...legacy } = source.socialHistory;
    assert.ok(historicalCigarettesPerDay > 0);
    assert.ok(packYears > 0);
    const result = mapSocialHistory(legacy, source.patient);
    assert.equal(result.resources.length, 9);
    assert.equal(
      result.resources.some((resource) => resource.code.coding[0]?.code === 'pack-years'),
      false,
    );
    assert.equal(
      result.resources.some(
        (resource) => resource.code.coding[0]?.code === 'historical-cigarettes-per-day',
      ),
      false,
    );
    const partial = mapSocialHistory({ ...legacy, packYears }, source.patient);
    assert.equal(field(partial.resources, 'pack-years').valueQuantity?.value, packYears);
    assert.equal(partial.resources.length, 10);
  });

  it('rejects contradictory smoking chronology, exposure and current/former status', () => {
    const source = fixture();
    const social = source.socialHistory;
    const invalid: GeneratedSocialHistory[] = [
      { ...social, smokingStoppedDate: null },
      { ...social, smokingStartedDate: null },
      { ...social, smokingStoppedDate: '2026-12-10' },
      { ...social, smokingStartedDate: '1992-01-01' },
      { ...social, smokingStartedDate: source.patient.birthDate },
      { ...social, smokingYears: social.smokingYears + 1 },
      { ...social, packYears: social.packYears + 1 },
      { ...social, cigarettesPerDay: 8 },
      { ...social, historicalCigarettesPerDay: 0 },
      { ...social, historicalCigarettesPerDay: -1 },
      { ...social, smokingStatus: 'current' },
      { ...social, smokingStatus: 'never' },
    ];
    for (const item of invalid)
      assert.throws(() => mapSocialHistory(item, source.patient), RangeError);
  });

  it('rejects invalid ownership, measurement bounds, occupation and pediatric exposures', () => {
    const source = fixture();
    const social = source.socialHistory;
    const invalid: ClinicalSocialHistory[] = [
      { ...social, patientId: 'PAT-000000000001' },
      { ...social, id: 'FAM-000000000001' },
      { ...social, recordedDate: '2026-12-10' },
      { ...social, activityMinutesPerWeek: -1 },
      { ...social, activityMinutesPerWeek: 1261 },
      { ...social, alcoholUnitsPerWeek: Number.NaN },
      { ...social, alcoholUnitsPerWeek: 81 },
      { ...social, occupation: ' ' },
    ];
    for (const item of invalid)
      assert.throws(() => mapSocialHistory(item, source.patient), RangeError);
    const child = new MedMock(options).clinicalPatient({
      profile: 'healthy',
      minAge: 4,
      maxAge: 4,
    });
    assert.throws(
      () => mapSocialHistory({ ...child.socialHistory, alcoholUnitsPerWeek: 1 }, child.patient),
      RangeError,
    );
  });
});

describe('FHIR clinical history identity assembly', () => {
  it('combines both histories without mutating the source or inventing empty family targets', () => {
    const source = fixture();
    const before = JSON.stringify(source);
    const relative = mapClinicalHistory(source);
    const absolute = mapClinicalHistory(source, 'absolute');
    assert.deepEqual(relative.resources, mapClinicalHistory(source).resources);
    assert.deepEqual(relative.registry.entries(), absolute.registry.entries());
    assert.equal(relative.resources.length, relative.registry.size);
    assert.equal(
      relative.registry.targets(source.familyHistory.id).length,
      source.familyHistory.entries.length,
    );
    assert.equal(
      relative.registry.targets(source.socialHistory.id).length,
      relative.socialHistory.resourceCount,
    );
    const empty = mapClinicalHistory({
      ...source,
      familyHistory: { ...source.familyHistory, entries: [] },
    });
    assert.equal(empty.familyHistory.resourceCount, 0);
    assert.equal(empty.resources.length, empty.socialHistory.resourceCount);
    assert.deepEqual(empty.registry.targets(source.familyHistory.id), []);
    assert.equal(JSON.stringify(source), before);
  });

  it('rejects non-synthetic clinical records and unsupported reference modes', () => {
    const source = fixture();
    assert.throws(() => mapClinicalHistory({ ...source, synthetic: false as true }), RangeError);
    assert.throws(
      () =>
        mapFamilyHistory(
          { ...source.familyHistory, entries: [] },
          source.patient,
          'unsupported' as 'relative',
        ),
      RangeError,
    );
  });
});
