import { assert, describe, it } from 'vitest';
import {
  FhirFaker,
  createBundle,
  createInvalidFHIRDataset,
  createInvalidFHIRResource,
  createInvalidFHIRBundle,
  validateFHIRDataset,
  validateFHIRResource,
  validateFHIRBundle,
} from '../src/index.js';
import type { FhirInvalidFixtureResult } from '../src/index.js';

function check(result: FhirInvalidFixtureResult): void {
  assert.equal(result.baseline.valid, true);
  assert.equal(result.validation.valid, false);
  assert.ok(
    result.manifest.matchedIssues.some(
      (issue) =>
        issue.code === result.manifest.expected.code &&
        issue.path === result.manifest.expected.path &&
        issue.severity === 'error',
    ),
  );
}
describe('Clinical controlled-invalid integration', () => {
  it('injects deterministic defects in clinical records across both locales, profiles and modes without altering valid generation', () => {
    for (const locale of ['en', 'sl'] as const) {
      for (const profile of ['general', 'healthy', 'chronic-care', 'acute-care'] as const) {
        for (const referenceMode of ['relative', 'absolute'] as const) {
          const faker = new FhirFaker({ seed: 42, locale, referenceDate: '2026-12-09' });
          const source = faker.clinicalPatient({ profile, referenceMode });
          const original = JSON.stringify(source.resources);
          const before = JSON.stringify(source.source);
          const patient = createInvalidFHIRResource(source.patient, 'invalid-birth-date');
          check(patient);
          assert.deepEqual(validateFHIRResource(patient.fixture), patient.validation);
          const graph = createInvalidFHIRDataset(source.resources, 'broken-reference');
          check(graph);
          assert.deepEqual(validateFHIRDataset(graph.fixture), graph.validation);
          const bundle = createBundle(source.resources, {
            id: 'clinical-invalid-test',
            type: 'transaction',
            method: 'POST',
          });
          const negative = createInvalidFHIRBundle(bundle, 'invalid-bundle-request');
          check(negative);
          assert.deepEqual(validateFHIRBundle(negative.fixture), negative.validation);
          assert.equal(JSON.stringify(source.resources), original);
          assert.equal(JSON.stringify(source.source), before);
          assert.equal(validateFHIRDataset(source.resources).valid, true);
          faker.reset();
          assert.equal(
            JSON.stringify(faker.clinicalPatient({ profile, referenceMode }).resources),
            original,
          );
        }
      }
    }
  }, 60_000);
  it('detects cross-patient defects in generated populations and preserves all unaffected original graphs', () => {
    const faker = new FhirFaker({ seed: 42, locale: 'sl', referenceDate: '2026-12-09' });
    const population = faker.clinicalPopulation(4, { profile: 'chronic-care' });
    const original = JSON.stringify(population.resources);
    const result = createInvalidFHIRDataset(population.resources, 'cross-patient-reference');
    check(result);
    assert.equal(result.manifest.expected.code, 'PATIENT_MISMATCH');
    assert.deepEqual(validateFHIRDataset(result.fixture), result.validation);
    assert.deepEqual(
      createInvalidFHIRDataset(population.resources, 'cross-patient-reference'),
      result,
    );
    assert.equal(JSON.stringify(population.resources), original);
    assert.equal(validateFHIRDataset(population.resources).valid, true);
  }, 60_000);
});
