import { assert, describe, it } from 'vitest';
import { MedMock } from '@healthkitos/medmock';
import type { ClinicalProfile } from '@healthkitos/medmock';
import {
  FhirFaker,
  convertClinicalPatient,
  convertClinicalPopulation,
  FHIR_SYNTHETIC_BASE,
} from '../src/index.js';
import type { FhirClinicalPatientResult, FhirReferenceMode } from '../src/index.js';

function verify(result: FhirClinicalPatientResult): number {
  const prefix = result.referenceMode === 'absolute' ? `${FHIR_SYNTHETIC_BASE}/` : '';
  let references = 0;
  function walk(value: unknown): void {
    if (value === null || typeof value !== 'object') return;
    if ('reference' in value && typeof value.reference === 'string') {
      const target = result.registry.resolve(value.reference);
      assert.ok(target);
      assert.ok('type' in value);
      assert.equal(target.resourceType, value.type);
      assert.equal(value.reference, `${prefix}${target.resourceType}/${target.id}`);
      if (target.resourceType === 'Patient') assert.equal(target.id, result.patient.id);
      references++;
    } else for (const child of Object.values(value)) walk(child);
  }
  assert.equal(result.registry.size, result.resources.length);
  assert.equal(
    new Set(result.resources.map((resource) => `${resource.resourceType}/${resource.id}`)).size,
    result.resources.length,
  );
  for (const resource of result.resources) walk(resource);
  for (const entry of result.coverage) {
    if (entry.disposition === 'mapped') assert.ok(entry.targets.length > 0);
    else assert.equal(entry.targets.length, 0);
    walk(entry.targets);
  }
  for (const event of result.timeline) walk(event.targets);
  return references;
}

describe('Full clinical and population integration', () => {
  it('converts complete clinical graphs across both locales and every modeled profile', () => {
    let patients = 0;
    let references = 0;
    const profiles: ClinicalProfile[] = ['general', 'healthy', 'chronic-care', 'acute-care'];
    for (const locale of ['en', 'sl'] as const)
      for (const profile of profiles)
        for (let seed = 1; seed <= 5; seed++) {
          const source = new MedMock({ seed, locale, referenceDate: '2026-12-09' }).clinicalPatient(
            { profile },
          );
          const original = JSON.stringify(source);
          for (const referenceMode of ['relative', 'absolute'] as const) {
            const result = convertClinicalPatient(source, { referenceMode });
            references += verify(result);
          }
          assert.equal(JSON.stringify(source), original);
          patients++;
        }
    assert.equal(patients, 40);
    assert.ok(references > 10000);
  }, 60000);

  it('assembles sequential mixed-profile records without cross-patient references', () => {
    for (const locale of ['en', 'sl'] as const) {
      const mock = new MedMock({ seed: 42, locale, referenceDate: '2026-12-09' });
      const sources = (['general', 'healthy', 'chronic-care', 'acute-care'] as const).map(
        (profile) => mock.clinicalPatient({ profile }),
      );
      for (const referenceMode of [
        'relative',
        'absolute',
      ] as const satisfies readonly FhirReferenceMode[]) {
        const population = convertClinicalPopulation(sources, { referenceMode });
        assert.equal(population.registry.size, population.resources.length);
        assert.equal(population.patients.length, 4);
        for (const patient of population.patients) {
          verify(patient);
          for (const identity of patient.registry.entries())
            assert.deepEqual(
              population.registry.resolve(`${identity.resourceType}/${identity.id}`),
              identity,
            );
          for (const [id, targets] of patient.registry.sourceEntries())
            assert.deepEqual(population.registry.targets(id), targets);
        }
      }
      const faker = new FhirFaker({ seed: 42, locale, referenceDate: '2026-12-09' });
      const generated = faker.clinicalPopulation(4, {
        profile: 'healthy',
        minAge: 0,
        maxAge: 4,
        historyDays: 3650,
      });
      for (const patient of generated.patients) verify(patient);
    }
  }, 60000);
});
