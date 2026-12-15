import { assert, describe, it } from 'vitest';
import { MedMock, validateClinicalPatient } from '@healthkitos/medmock';
import {
  FhirIdentityRegistry,
  HEALTHKITOS_CODE_SYSTEMS,
  mapEncounter,
  mapPatient,
} from '../src/index.js';

describe('Clinical Patient and Encounter integration', () => {
  it('preserves actual patient and encounter information across both locales and all profiles', () => {
    let encounters = 0;
    let reasonReferences = 0;
    for (const locale of ['en', 'sl'] as const) {
      for (const profile of ['general', 'healthy', 'chronic-care', 'acute-care'] as const) {
        for (let seed = 1; seed <= 5; seed += 1) {
          const source = new MedMock({ seed, locale, referenceDate: '2026-12-09' }).clinicalPatient(
            { profile },
          );
          assert.equal(validateClinicalPatient(source).valid, true);
          const before = JSON.stringify(source);
          const registry = new FhirIdentityRegistry();
          const patient = mapPatient(source.patient);
          registry.register('Patient', patient.id, [source.patient.id]);
          for (const condition of source.conditions) {
            registry.register('Condition', condition.id, [condition.id]);
          }
          assert.equal(patient.gender, source.patient.administrativeGender);
          assert.equal(patient.birthDate, source.patient.birthDate);
          assert.deepEqual(patient.address?.[0]?.line, source.patient.address.line);
          assert.deepEqual(patient, mapPatient(source.patient));
          for (const encounter of source.encounters) {
            const result = mapEncounter(encounter, source.patient);
            registry.register('Encounter', result.id, [encounter.id]);
            assert.equal(registry.resolve(result.subject.reference)?.id, patient.id);
            assert.deepEqual(result.period, { start: encounter.startDate, end: encounter.endDate });
            assert.deepEqual(
              result.reasonCode?.map((concept) => concept.coding[0]?.code) ?? [],
              encounter.reasons,
            );
            for (const concept of result.reasonCode ?? []) {
              assert.equal(
                concept.coding[0]?.system,
                HEALTHKITOS_CODE_SYSTEMS['healthkitos-encounter-reason'],
              );
            }
            assert.deepEqual(
              result.reasonReference?.map(
                (reference) => registry.resolve(reference.reference)?.id,
              ) ?? [],
              encounter.reasonConditionIds,
            );
            reasonReferences += result.reasonReference?.length ?? 0;
            assert.deepEqual(result, mapEncounter(encounter, source.patient));
            encounters += 1;
          }
          assert.equal(JSON.stringify(source), before);
        }
      }
    }
    assert.ok(encounters > 0);
    assert.ok(reasonReferences > 0);
  });
});
