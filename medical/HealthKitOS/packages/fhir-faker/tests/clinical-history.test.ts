import { assert, describe, it } from 'vitest';
import { MedMock, validateClinicalPatient } from '@healthkitos/medmock';
import type { ClinicalProfile, GeneratedClinicalPatientRecord } from '@healthkitos/medmock';
import {
  deriveFhirId,
  FHIR_SYNTHETIC_BASE,
  mapClinicalHistory,
  FhirIdentityRegistry,
} from '../src/index.js';
import type { FhirReferenceMode } from '../src/index.js';

const profiles: ClinicalProfile[] = ['general', 'healthy', 'chronic-care', 'acute-care'];
function verify(source: GeneratedClinicalPatientRecord, mode: FhirReferenceMode) {
  const result = mapClinicalHistory(source, mode);
  const registry = new FhirIdentityRegistry();
  registry.register('Patient', source.patient.id);
  for (const resource of result.resources) registry.register(resource.resourceType, resource.id);
  const prefix = mode === 'absolute' ? `${FHIR_SYNTHETIC_BASE}/` : '';
  const family = result.resources.filter(
    (resource) => resource.resourceType === 'FamilyMemberHistory',
  );
  const social = result.resources.filter((resource) => resource.resourceType === 'Observation');
  assert.equal(family.length, source.familyHistory.entries.length);
  assert.equal(
    social.length,
    9 +
      Number(source.socialHistory.smokingStartedDate !== null) +
      Number(source.socialHistory.smokingStoppedDate !== null),
  );
  assert.equal(result.registry.targets(source.familyHistory.id).length, family.length);
  assert.equal(result.registry.targets(source.socialHistory.id).length, social.length);
  for (const resource of result.resources) {
    const link =
      resource.resourceType === 'FamilyMemberHistory' ? resource.patient : resource.subject;
    assert.equal(link.reference, `${prefix}Patient/${source.patient.id}`);
    assert.equal(registry.resolve(link.reference)?.id, source.patient.id);
    assert.equal(
      result.registry.referenceForSource(resource.id, resource.resourceType, mode).reference,
      `${prefix}${resource.resourceType}/${resource.id}`,
    );
  }
  family.forEach((resource, index) => {
    const entry = source.familyHistory.entries[index];
    assert.ok(entry);
    assert.equal(resource.id, deriveFhirId('family', source.familyHistory.id, String(index + 1)));
    assert.equal(resource.relationship.text, entry.relationship);
    assert.equal(resource.condition[0]?.code.coding[0]?.code, entry.conditionCode);
    assert.equal(resource.condition[0]?.onsetAge?.value, entry.onsetAge);
  });
  const fields = new Map(social.map((resource) => [resource.code.coding[0]?.code, resource]));
  const history = source.socialHistory;
  assert.equal(
    fields.get('smoking-status')?.valueCodeableConcept?.coding[0]?.code,
    history.smokingStatus,
  );
  assert.equal(fields.get('cigarettes-per-day')?.valueQuantity?.value, history.cigarettesPerDay);
  assert.equal(
    fields.get('historical-cigarettes-per-day')?.valueQuantity?.value,
    history.historicalCigarettesPerDay,
  );
  assert.equal(fields.get('smoking-years')?.valueQuantity?.value, history.smokingYears);
  assert.equal(fields.get('pack-years')?.valueQuantity?.value, history.packYears);
  assert.equal(
    fields.get('smoking-started-date')?.valueDateTime ?? null,
    history.smokingStartedDate,
  );
  assert.equal(
    fields.get('smoking-stopped-date')?.valueDateTime ?? null,
    history.smokingStoppedDate,
  );
  assert.equal(
    fields.get('alcohol-units-per-week')?.valueQuantity?.value,
    history.alcoholUnitsPerWeek,
  );
  assert.equal(
    fields.get('activity-minutes-per-week')?.valueQuantity?.value,
    history.activityMinutesPerWeek,
  );
  assert.equal(fields.get('occupation')?.valueString, history.occupation);
  assert.equal(
    fields.get('living-arrangement')?.valueCodeableConcept?.coding[0]?.code,
    history.livingArrangement,
  );
  return result;
}

describe('Clinical family and social history integration', () => {
  it('preserves modeled histories across both locales, all profiles and additional pediatric cases', () => {
    const relationships = new Set<string>();
    const conditions = new Set<string>();
    const smoking = new Set<string>();
    let count = 0;
    const run = (source: GeneratedClinicalPatientRecord) => {
      assert.equal(validateClinicalPatient(source).valid, true);
      const before = JSON.stringify(source);
      const relative = verify(source, 'relative');
      const absolute = verify(source, 'absolute');
      assert.deepEqual(relative.resources, mapClinicalHistory(source).resources);
      assert.deepEqual(relative.registry.entries(), absolute.registry.entries());
      for (const entry of source.familyHistory.entries) {
        relationships.add(entry.relationship);
        conditions.add(entry.conditionCode);
      }
      smoking.add(source.socialHistory.smokingStatus);
      assert.equal(JSON.stringify(source), before);
      count++;
    };
    for (const locale of ['en', 'sl'] as const) {
      for (const profile of profiles) {
        for (let seed = 1; seed <= 20; seed++) {
          run(
            new MedMock({ seed, locale, referenceDate: '2026-12-09' }).clinicalPatient({ profile }),
          );
        }
      }
      for (const age of [0, 4, 11, 70]) {
        run(
          new MedMock({ seed: 42, locale, referenceDate: '2026-12-09' }).clinicalPatient({
            profile: 'healthy',
            minAge: age,
            maxAge: age,
            historyDays: 3650,
            allergyCodes: [],
          }),
        );
      }
    }
    assert.equal(count, 168);
    assert.equal(relationships.size, 5);
    assert.equal(conditions.size, 8);
    assert.equal(smoking.size, 3);
  }, 60000);
});
