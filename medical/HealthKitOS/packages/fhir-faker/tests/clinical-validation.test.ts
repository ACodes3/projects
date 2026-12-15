import { assert, describe, it } from 'vitest';
import {
  FhirFaker,
  createBundle,
  createDocumentBundle,
  createFhirReference,
  createSyntheticMeta,
  validateFHIRResource,
  validateFHIRDataset,
  validateFHIRBundle,
  FHIR_SYNTHETIC_BASE,
} from '../src/index.js';
import type { FhirValidationReport } from '../src/index.js';

function pass(report: FhirValidationReport): void {
  assert.equal(report.valid, true, JSON.stringify(report.issues));
  assert.equal(report.errorCount, 0);
}

describe('FHIR clinical validation integration', () => {
  it('accepts complete clinical graphs across all profiles, locales, reference modes and pediatric ages', () => {
    const types = new Set<string>();
    let patients = 0;
    let checks = 0;
    for (const locale of ['en', 'sl'] as const)
      for (const profile of ['general', 'healthy', 'chronic-care', 'acute-care'] as const)
        for (let seed = 1; seed <= 3; seed++) {
          for (const referenceMode of ['relative', 'absolute'] as const) {
            const source = new FhirFaker({
              seed,
              locale,
              referenceDate: '2026-12-09',
            }).clinicalPatient({ profile, referenceMode });
            const before = JSON.stringify(source.resources);
            const report = validateFHIRDataset(source.resources);
            pass(report);
            checks += report.referenceCount;
            for (const resource of source.resources) {
              pass(validateFHIRResource(resource));
              types.add(resource.resourceType);
            }
            assert.equal(JSON.stringify(source.resources), before);
            patients++;
          }
        }
    for (const age of [0, 4, 11, 70]) {
      const source = new FhirFaker({
        seed: 42,
        locale: 'sl',
        referenceDate: '2026-12-09',
      }).clinicalPatient({ profile: 'healthy', minAge: age, maxAge: age, historyDays: 3650 });
      pass(validateFHIRDataset(source.resources));
    }
    assert.equal(patients, 48);
    assert.equal(types.size, 12);
    assert.ok(checks > 10000);
  }, 60000);
  it('accepts all five Bundle workflows and an isolated multi-patient population without mutation', () => {
    const faker = new FhirFaker({ seed: 42, locale: 'sl', referenceDate: '2026-12-09' });
    const source = faker.clinicalPatient();
    const author = {
      resourceType: 'Organization' as const,
      id: 'ORG-test-author',
      meta: createSyntheticMeta(),
      name: 'Explicit synthetic author',
    };
    const timestamp = '2026-12-09T23:59:59Z';
    const before = JSON.stringify(source.resources);
    pass(
      validateFHIRBundle(createBundle(source.resources, { type: 'collection', id: 'collection' })),
    );
    pass(
      validateFHIRBundle(
        createBundle(source.resources, { type: 'transaction', id: 'post', method: 'POST' }),
      ),
    );
    pass(
      validateFHIRBundle(
        createDocumentBundle([...source.resources, author], {
          id: 'document',
          timestamp,
          identifier: { system: 'urn:test', value: 'document' },
          composition: {
            id: 'composition',
            status: 'preliminary',
            title: 'Synthetic clinical record',
            type: 'Synthetic test summary',
            date: timestamp,
            subject: createFhirReference(source.patient),
            author: [createFhirReference(author)],
            sections: [
              {
                title: 'Clinical data',
                text: 'Synthetic data',
                entries: source.resources
                  .filter((r) => r.resourceType !== 'Patient')
                  .map((r) => createFhirReference(r)),
              },
            ],
          },
        }),
      ),
    );
    const population = faker.clinicalPopulation(4);
    pass(validateFHIRDataset(population.resources));
    pass(
      validateFHIRBundle(
        createBundle(
          population.patients.map((p) => p.patient),
          { type: 'batch', id: 'batch', method: 'POST' },
        ),
      ),
    );
    const observations = population.resources.filter((r) => r.resourceType === 'Observation');
    const search = validateFHIRBundle(
      createBundle(observations.slice(0, 10), {
        type: 'searchset',
        id: 'page',
        self: `${FHIR_SYNTHETIC_BASE}/Observation?_count=10`,
        total: observations.length,
      }),
    );
    pass(search);
    assert.ok(search.warningCount > 0);
    assert.equal(JSON.stringify(source.resources), before);
  }, 60000);
});
