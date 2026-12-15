import { assert, describe, it } from 'vitest';
import {
  FhirFaker,
  createBundle,
  createDocumentBundle,
  createSyntheticMeta,
  createFhirReference,
  exportFHIRJSON,
  exportFHIRNDJSON,
  exportFHIRNDJSONByType,
  validateFHIRDataset,
  validateFHIRBundle,
} from '../src/index.js';

const config = { seed: 42, locale: 'sl', referenceDate: '2026-12-09' } as const;
function parseLines(text: string): unknown[] {
  return text === ''
    ? []
    : text
        .trimEnd()
        .split('\n')
        .map((line) => JSON.parse(line) as unknown);
}

describe('Clinical export integration', () => {
  it('round-trips complete clinical datasets across locales, profiles and reference modes', () => {
    const types = new Set<string>();
    for (const locale of ['en', 'sl'] as const)
      for (const profile of ['general', 'healthy', 'chronic-care', 'acute-care'] as const)
        for (const referenceMode of ['relative', 'absolute'] as const) {
          const result = new FhirFaker({ ...config, locale, seed: 1 }).clinicalPatient({
            profile,
            referenceMode,
          });
          const before = JSON.stringify(result.resources);
          assert.deepEqual(JSON.parse(exportFHIRJSON(result.resources)), result.resources);
          const decoded = parseLines(exportFHIRNDJSON(result.resources));
          assert.deepEqual(decoded, result.resources);
          assert.equal(validateFHIRDataset(decoded).valid, true);
          for (const resource of result.resources) types.add(resource.resourceType);
          for (const [type, text] of Object.entries(exportFHIRNDJSONByType(result.resources))) {
            assert.deepEqual(
              parseLines(text),
              result.resources.filter((resource) => resource.resourceType === type),
            );
            assert.ok(text.endsWith('\r\n'));
          }
          assert.equal(JSON.stringify(result.resources), before);
        }
    assert.ok(types.size >= 10);
  }, 60000);
  it('round-trips all five Bundle workflows and complete populations', () => {
    const faker = new FhirFaker(config);
    const source = faker.clinicalPatient();
    const author = {
      resourceType: 'Organization' as const,
      id: 'ORG-test-author',
      meta: createSyntheticMeta(),
      name: 'Explicit synthetic author',
    };
    const timestamp = '2026-12-09T23:59:59Z';
    const document = createDocumentBundle([...source.resources, author], {
      id: 'document',
      timestamp,
      identifier: { system: 'urn:test', value: 'document' },
      composition: {
        id: 'composition',
        status: 'preliminary',
        title: 'Synthetic record',
        type: 'Synthetic summary',
        date: timestamp,
        subject: createFhirReference(source.patient),
        author: [createFhirReference(author)],
        sections: [
          {
            title: 'Clinical data',
            text: 'Synthetic data',
            entries: source.resources
              .filter((resource) => resource.resourceType !== 'Patient')
              .map((resource) => createFhirReference(resource)),
          },
        ],
      },
    });
    const population = faker.clinicalPopulation(4);
    assert.deepEqual(parseLines(exportFHIRNDJSON(population.resources)), population.resources);
    const bundles = [
      createBundle(source.resources, { type: 'collection', id: 'collection' }),
      createBundle(source.resources, { type: 'transaction', id: 'transaction', method: 'POST' }),
      createBundle(
        population.patients.map((item) => item.patient),
        { type: 'batch', id: 'batch', method: 'POST' },
      ),
      createBundle(
        source.resources.filter((resource) => resource.resourceType === 'Observation').slice(0, 5),
        { type: 'searchset', id: 'page', self: 'https://healthkitos.invalid/fhir/Observation' },
      ),
      document,
    ];
    for (const bundle of bundles) {
      const before = JSON.stringify(bundle);
      const decoded: unknown = JSON.parse(exportFHIRJSON(bundle, { pretty: true }));
      assert.deepEqual(decoded, bundle);
      assert.equal(validateFHIRBundle(decoded).valid, true);
      assert.deepEqual(parseLines(exportFHIRNDJSON(bundle)), [bundle]);
      assert.deepEqual(
        parseLines(exportFHIRNDJSON(bundle, { bundleMode: 'entries' })),
        bundle.entry?.map((entry) => entry.resource),
      );
      assert.equal(JSON.stringify(bundle), before);
    }
  }, 60000);
});
