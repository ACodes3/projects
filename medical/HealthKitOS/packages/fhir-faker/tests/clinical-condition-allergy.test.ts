import { assert, describe, it } from 'vitest';
import { MedMock, validateClinicalPatient } from '@healthkitos/medmock';
import {
  FhirIdentityRegistry,
  mapPatient,
  mapEncounter,
  mapCondition,
  mapAllergyIntolerance,
} from '../src/index.js';

describe('Clinical Condition and AllergyIntolerance integration', () => {
  it('preserves actual clinical information and resolves all resource references across locales and profiles', () => {
    let conditions = 0;
    let allergies = 0;
    let reactions = 0;
    let resolvedReferences = 0;
    for (const locale of ['en', 'sl'] as const) {
      for (const profile of ['general', 'healthy', 'chronic-care', 'acute-care'] as const) {
        for (let seed = 1; seed <= 20; seed += 1) {
          const source = new MedMock({ seed, locale, referenceDate: '2026-12-09' }).clinicalPatient(
            { profile },
          );
          assert.equal(validateClinicalPatient(source).valid, true);
          const before = JSON.stringify(source);
          const patient = mapPatient(source.patient);
          const encounters = source.encounters.map((entry) => mapEncounter(entry, source.patient));
          const diagnoses = source.conditions.map((entry) => mapCondition(entry, source.patient));
          const intolerances = source.allergies.map((entry) =>
            mapAllergyIntolerance(entry, source.patient),
          );
          const registry = new FhirIdentityRegistry();
          for (const resource of [patient, ...encounters, ...diagnoses, ...intolerances]) {
            registry.register(resource.resourceType, resource.id, [resource.id]);
          }
          for (const encounter of encounters) {
            assert.equal(registry.resolve(encounter.subject.reference)?.id, patient.id);
            for (const reference of encounter.reasonReference ?? []) {
              assert.ok(
                diagnoses.some(
                  (diagnosis) => diagnosis.id === registry.resolve(reference.reference)?.id,
                ),
              );
              resolvedReferences += 1;
            }
          }
          for (const [index, condition] of source.conditions.entries()) {
            const mapped = diagnoses[index]!;
            assert.equal(registry.resolve(mapped.subject.reference)?.id, patient.id);
            if (condition.encounterId !== undefined) {
              assert.equal(
                registry.resolve(mapped.encounter!.reference)?.id,
                condition.encounterId,
              );
            }
            assert.equal(mapped.severity?.text, condition.severity);
            assert.deepEqual(
              mapped.evidence?.flatMap((entry) => entry.code.map((code) => code.text)) ?? [],
              condition.symptoms,
            );
            assert.equal(mapped.abatementDateTime, condition.resolvedDate);
            assert.deepEqual(mapped, mapCondition(condition, source.patient));
            conditions += 1;
          }
          for (const [index, allergy] of source.allergies.entries()) {
            const mapped = intolerances[index]!;
            assert.equal(registry.resolve(mapped.patient.reference)?.id, patient.id);
            assert.deepEqual(
              mapped.reaction?.flatMap((entry) => entry.manifestation.map((item) => item.text)) ??
                [],
              allergy.reactions,
            );
            assert.equal(
              mapped.reaction?.[0]?.severity,
              allergy.reactions.length > 0 ? allergy.severity : undefined,
            );
            assert.equal(mapped.criticality, allergy.criticality);
            assert.deepEqual(mapped, mapAllergyIntolerance(allergy, source.patient));
            allergies += 1;
            reactions += allergy.reactions.length;
          }
          assert.equal(JSON.stringify(source), before);
        }
      }
    }
    assert.ok(conditions > 0 && allergies > 0 && reactions > 0 && resolvedReferences > 0);
  }, 30000);
});
