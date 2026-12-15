import { assert, describe, it } from 'vitest';
import { MedMock } from '@healthkitos/medmock';
import {
  convertClinicalPatient,
  FhirFaker,
  createBundle,
  createDocumentBundle,
  createFhirReference,
  createSyntheticMeta,
  FHIR_SYNTHETIC_BASE,
  resolveBundleReference,
} from '../src/index.js';
import type { FhirBundle, FhirResource, FhirReference } from '../src/index.js';

function* references(value: unknown): Generator<FhirReference> {
  if (value === null || typeof value !== 'object') return;
  if ('reference' in value && typeof value.reference === 'string') {
    assert.ok('type' in value);
    yield value as FhirReference;
    return;
  }
  for (const child of Object.values(value)) yield* references(child);
}
function verifyClosed(bundle: FhirBundle, absolute: boolean): number {
  const entries = bundle.entry ?? [];
  const identities = new Map(
    entries.map((entry) => [`${entry.resource.resourceType}/${entry.resource.id}`, entry.resource]),
  );
  assert.equal(identities.size, entries.length);
  let checks = 0;
  for (const entry of entries) {
    assert.equal(
      entry.fullUrl,
      `${FHIR_SYNTHETIC_BASE}/${entry.resource.resourceType}/${entry.resource.id}`,
    );
    for (const link of references(entry.resource)) {
      const prefix = absolute ? `${FHIR_SYNTHETIC_BASE}/` : '';
      if (absolute) assert.ok(link.reference.startsWith(prefix));
      const target = identities.get(link.reference.slice(prefix.length));
      assert.ok(target);
      assert.equal(target.resourceType, link.type);
      checks++;
    }
  }
  return checks;
}

describe('Clinical Bundle integration', () => {
  it('preserves complete clinical graphs, all attachments and stable identities across locales and profiles', () => {
    let patients = 0;
    let checks = 0;
    for (const locale of ['en', 'sl'] as const)
      for (const profile of ['general', 'healthy', 'chronic-care', 'acute-care'] as const)
        for (let seed = 1; seed <= 3; seed++) {
          const source = new MedMock({ seed, locale, referenceDate: '2026-12-09' }).clinicalPatient(
            { profile },
          );
          const converted = convertClinicalPatient(source, { referenceMode: 'absolute' });
          const before = JSON.stringify(converted.resources);
          const collection = createBundle(converted.resources, {
            type: 'collection',
            id: 'collection',
          });
          const put = createBundle(converted.resources, {
            type: 'transaction',
            id: 'transaction-put',
          });
          const post = createBundle(converted.resources, {
            type: 'transaction',
            id: 'transaction-post',
            method: 'POST',
          });
          assert.equal(collection.entry?.length, converted.resources.length);
          assert.deepEqual(
            put.entry?.map((entry) => entry.resource),
            collection.entry?.map((entry) => entry.resource),
          );
          assert.deepEqual(
            post.entry?.map((entry) => entry.resource),
            converted.resources,
          );
          checks +=
            verifyClosed(collection, false) + verifyClosed(put, false) + verifyClosed(post, true);
          const documents = converted.resources.filter(
            (resource) => resource.resourceType === 'DocumentReference',
          );
          for (const original of documents) {
            const mapped = resolveBundleReference(collection, createFhirReference(original));
            assert.ok(mapped?.resourceType === 'DocumentReference');
            assert.deepEqual(mapped.content, original.content);
          }
          assert.equal(JSON.stringify(converted.resources), before);
          patients++;
        }
    assert.equal(patients, 24);
    assert.ok(checks > 10000);
  }, 60000);

  it('supports complete clinical documents and independent population batch and search pages', () => {
    const generator = new FhirFaker({ seed: 42, locale: 'sl', referenceDate: '2026-12-09' });
    const patient = generator.clinicalPatient();
    const author = {
      resourceType: 'Organization' as const,
      id: 'ORG-explicit-test-author',
      meta: createSyntheticMeta(),
      name: 'Synthetic test document author',
    };
    const narrative = patient.source.clinicalNotes
      .map(
        (note) =>
          `Author role: ${note.authorRole}\nS: ${note.subjective}\nO: ${note.objective}\nA: ${note.assessment}\nP: ${note.plan}`,
      )
      .join('\n\n');
    const input: FhirResource[] = [...patient.resources, author];
    const document = createDocumentBundle(input, {
      id: 'document',
      timestamp: '2026-12-09T23:59:59Z',
      identifier: {
        system: 'https://healthkitos.invalid/document-id',
        value: 'synthetic-document-42',
      },
      composition: {
        id: 'composition',
        status: 'preliminary',
        type: 'Synthetic longitudinal note collection',
        title: 'Synthetic SOAP note collection',
        date: '2026-12-09T23:59:59Z',
        subject: createFhirReference(patient.patient),
        author: [createFhirReference(author)],
        sections: [
          {
            title: 'Original clinical notes',
            text: narrative,
            entries: patient.resources
              .filter((resource) => resource.resourceType !== 'Patient')
              .map((resource) => createFhirReference(resource)),
          },
        ],
      },
    });
    assert.equal(document.entry?.length, patient.resources.length + 2);
    assert.ok(verifyClosed(document, true) > 0);
    const population = generator.clinicalPopulation(4);
    const patients = population.resources.filter((resource) => resource.resourceType === 'Patient');
    const batch = createBundle(patients, { type: 'batch', id: 'population-patient-batch' });
    assert.equal(batch.entry?.length, 4);
    const observations = population.resources.filter(
      (resource) => resource.resourceType === 'Observation',
    );
    const page = observations.slice(0, 10);
    const searchset = createBundle(page, {
      type: 'searchset',
      id: 'population-search',
      self: `${FHIR_SYNTHETIC_BASE}/Observation?_count=10`,
      total: observations.length,
    });
    assert.equal(searchset.total, observations.length);
    assert.equal(searchset.entry?.length, 10);
  }, 60000);
});
