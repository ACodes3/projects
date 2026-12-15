import { assert, describe, it } from 'vitest';
import {
  FhirFaker,
  FHIR_SYNTHETIC_BASE,
  createBundle,
  createComposition,
  createDocumentBundle,
  createFhirReference,
  createSyntheticMeta,
  resolveBundleReference,
} from '../src/index.js';
import type { FhirBundleOptions, FhirCompositionOptions, FhirResource } from '../src/index.js';

const date = '2026-12-09T18:00:00Z';
const identifier = { system: 'https://healthkitos.invalid/document-id', value: 'test-document-1' };
const faker = () => new FhirFaker({ seed: 42, locale: 'sl', referenceDate: '2026-12-09' });
function fixture() {
  const generator = faker();
  const patient = generator.patient();
  const observation = generator.observation(patient);
  return { patient, observation, resources: [patient, observation] };
}
function documentFixture() {
  const { patient, observation } = fixture();
  const author = {
    resourceType: 'Organization' as const,
    id: 'ORG-test-author',
    meta: createSyntheticMeta(),
    name: 'Explicit synthetic test author',
  };
  const composition: FhirCompositionOptions = {
    id: 'COMP-test',
    status: 'preliminary',
    type: 'Synthetic test summary',
    title: 'Test <summary> & patient',
    date,
    subject: createFhirReference(patient),
    author: [createFhirReference(author)],
    sections: [
      {
        title: 'Synthetic observations',
        text: 'Original text: Č, š, ž & <test>\nNo actual clinical attestation.',
        entries: [createFhirReference(observation)],
      },
    ],
  };
  return { patient, observation, author, composition, resources: [patient, observation, author] };
}
function freeze(value: unknown): void {
  if (value !== null && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
}

describe('FHIR collection and transaction Bundles', () => {
  it('creates ordered entries with deterministic full URLs and no request or search metadata', () => {
    const { resources } = fixture();
    const bundle = createBundle(resources, { type: 'collection', id: 'B-1' });
    assert.equal(bundle.resourceType, 'Bundle');
    assert.equal(bundle.type, 'collection');
    assert.deepEqual(
      bundle.entry?.map((entry) => entry.fullUrl),
      resources.map((resource) => `${FHIR_SYNTHETIC_BASE}/${resource.resourceType}/${resource.id}`),
    );
    assert.deepEqual(
      bundle.entry?.map((entry) => entry.resource),
      resources,
    );
    assert.equal(bundle.meta.tag[0]?.code, 'synthetic');
    for (const entry of bundle.entry ?? []) {
      assert.equal(Object.hasOwn(entry, 'request'), false);
      assert.equal(Object.hasOwn(entry, 'search'), false);
    }
    assert.equal(Object.hasOwn(bundle, 'timestamp'), false);
    assert.equal(Object.hasOwn(bundle, 'total'), false);
  });

  it('normalizes references in both directions without mutating frozen input', () => {
    const { patient, observation, resources } = fixture();
    freeze(resources);
    const before = JSON.stringify(resources);
    const absolute = createBundle(resources, {
      type: 'collection',
      id: 'B-2',
      referenceMode: 'absolute',
    });
    const mapped = resolveBundleReference(absolute, `Observation/${observation.id}`);
    assert.ok(mapped?.resourceType === 'Observation');
    assert.equal(mapped.subject.reference, `${FHIR_SYNTHETIC_BASE}/Patient/${patient.id}`);
    assert.equal(resolveBundleReference(absolute, mapped.subject)?.id, patient.id);
    assert.notEqual(mapped, observation);
    const relative = createBundle(absolute.entry?.map((entry) => entry.resource) ?? [], {
      type: 'collection',
      id: 'B-3',
    });
    assert.deepEqual(
      relative.entry?.map((entry) => entry.resource),
      resources,
    );
    assert.equal(JSON.stringify(resources), before);
    assert.deepEqual(
      createBundle(resources, { type: 'collection', id: 'B-2', referenceMode: 'absolute' }),
      absolute,
    );
  });

  it('constructs PUT transactions with resource-specific URLs and relative references', () => {
    const { resources, patient, observation } = fixture();
    const bundle = createBundle(resources, { type: 'transaction', id: 'B-put', timestamp: date });
    assert.equal(bundle.timestamp, date);
    assert.deepEqual(
      bundle.entry?.map((entry) => entry.request),
      resources.map((resource) => ({
        method: 'PUT',
        url: `${resource.resourceType}/${resource.id}`,
      })),
    );
    const mapped = resolveBundleReference(bundle, `Observation/${observation.id}`);
    assert.ok(mapped?.resourceType === 'Observation');
    assert.equal(mapped.subject.reference, `Patient/${patient.id}`);
    assert.equal(resolveBundleReference(bundle, mapped.subject)?.id, patient.id);
  });

  it('constructs POST transactions using full URLs for references to server-assigned IDs', () => {
    const { resources, patient, observation } = fixture();
    const bundle = createBundle(resources, { type: 'transaction', id: 'B-post', method: 'POST' });
    assert.deepEqual(
      bundle.entry?.map((entry) => entry.request),
      resources.map((resource) => ({ method: 'POST', url: resource.resourceType })),
    );
    const mapped = resolveBundleReference(bundle, `Observation/${observation.id}`);
    assert.ok(mapped?.resourceType === 'Observation');
    assert.equal(mapped.subject.reference, `${FHIR_SYNTHETIC_BASE}/Patient/${patient.id}`);
    assert.equal(resolveBundleReference(bundle, mapped.subject)?.id, patient.id);
  });

  it('omits empty entry arrays for empty collection, transaction and batch', () => {
    for (const type of ['collection', 'transaction', 'batch'] as const) {
      const bundle = createBundle([], { type, id: `empty-${type}` });
      assert.equal(Object.hasOwn(bundle, 'entry'), false);
    }
  });

  it('rejects duplicate identities and invalid logical IDs', () => {
    const { patient } = fixture();
    assert.throws(
      () => createBundle([patient, patient], { type: 'collection', id: 'duplicate' }),
      /Duplicate Bundle resource/,
    );
    assert.throws(
      () => createBundle([{ ...patient, id: 'a/b' }], { type: 'collection', id: 'bad-resource' }),
      /logical ID/,
    );
    assert.throws(
      () => createBundle([patient], { type: 'collection', id: 'invalid id' }),
      /logical ID/,
    );
  });

  it('rejects unresolved, mismatched and unsupported references', () => {
    const { resources, observation } = fixture();
    assert.throws(
      () => createBundle([observation], { type: 'collection', id: 'missing' }),
      /Unresolved Bundle reference/,
    );
    for (const subject of [
      { reference: observation.subject.reference, type: 'Encounter' as const },
      { reference: '#contained', type: 'Patient' as const },
      { reference: 'https://example.invalid/fhir/Patient/p', type: 'Patient' as const },
      { reference: `${observation.subject.reference}/_history/1`, type: 'Patient' as const },
    ]) {
      const malformed = resources.map((resource) =>
        resource.resourceType === 'Observation' ? { ...resource, subject } : resource,
      );
      assert.throws(
        () => createBundle(malformed, { type: 'transaction', id: 'bad-ref' }),
        /Unsupported or mismatched/,
      );
    }
  });

  it('rejects unsupported types, metadata, methods and timestamps', () => {
    const { patient } = fixture();
    const invalid = [
      { type: 'history', id: 'x' },
      { type: 'collection', id: 'x', total: 1 },
      { type: 'transaction', id: 'x', method: 'DELETE' },
      { type: 'collection', id: 'x', referenceMode: 'urn' },
      { type: 'collection', id: 'x', timestamp: '2026-02-30T12:00:00Z' },
      { type: 'collection', id: 'x', timestamp: '2026-12-09' },
      { type: 'collection', id: 'x', identifier: { system: 'not-uri', value: 'x' } },
    ];
    for (const options of invalid)
      assert.throws(() => createBundle([patient], options as FhirBundleOptions));
  });

  it('rejects nested Bundles, cycles and non-JSON values', () => {
    const { patient } = fixture();
    const nested = createBundle([patient], { type: 'collection', id: 'nested' });
    const cyclic = { ...patient, cycle: {} as Record<string, unknown> };
    cyclic.cycle.self = cyclic;
    const nonfinite = { ...patient, invalid: Infinity };
    assert.throws(
      () => createBundle([nested], { type: 'collection', id: 'outer' }),
      /Nested Bundles/,
    );
    assert.throws(() => createBundle([cyclic], { type: 'collection', id: 'cyclic' }), /Cyclic/);
    assert.throws(
      () => createBundle([nonfinite], { type: 'collection', id: 'nonfinite' }),
      /JSON values/,
    );
  });
});

describe('FHIR batch and searchset Bundles', () => {
  it('supports independent batch writes and preexisting destination references', () => {
    const { patient, observation } = fixture();
    const independent = createBundle([patient], { type: 'batch', id: 'independent' });
    assert.deepEqual(independent.entry?.[0]?.request, {
      method: 'PUT',
      url: `Patient/${patient.id}`,
    });
    const external = createBundle([observation], {
      type: 'batch',
      id: 'external',
      method: 'POST',
      existingTargets: [patient],
    });
    assert.deepEqual(external.entry?.[0]?.request, { method: 'POST', url: 'Observation' });
    assert.equal(external.entry?.[0]?.resource.subject.reference, `Patient/${patient.id}`);
    assert.equal(resolveBundleReference(external, observation.subject), undefined);
  });

  it('rejects batch entry dependencies and undeclared destination references', () => {
    const { patient, observation, resources } = fixture();
    assert.throws(
      () => createBundle(resources, { type: 'batch', id: 'dependent' }),
      /Batch reference/,
    );
    assert.throws(
      () => createBundle([observation], { type: 'batch', id: 'undeclared' }),
      /Batch reference/,
    );
    assert.throws(
      () => createBundle(resources, { type: 'batch', id: 'internal', existingTargets: [patient] }),
      /outside the batch/,
    );
    assert.throws(
      () =>
        createBundle([observation], {
          type: 'batch',
          id: 'duplicate-target',
          existingTargets: [patient, patient],
        }),
      /distinct/,
    );
  });

  it('constructs search matches and includes, preserving page metadata and total semantics', () => {
    const { patient, observation, resources } = fixture();
    const self = `${FHIR_SYNTHETIC_BASE}/Observation?_count=1&_include=Observation:subject`;
    const bundle = createBundle(resources, {
      type: 'searchset',
      id: 'search',
      self,
      total: 12,
      links: [{ relation: 'next', url: `${self}&page=2` }],
      search: [
        { target: patient, mode: 'include' },
        { target: observation, mode: 'match', score: 0.75 },
      ],
    });
    assert.equal(bundle.total, 12);
    assert.deepEqual(bundle.link, [
      { relation: 'self', url: self },
      { relation: 'next', url: `${self}&page=2` },
    ]);
    assert.deepEqual(
      bundle.entry?.map((entry) => entry.search),
      [{ mode: 'include' }, { mode: 'match', score: 0.75 }],
    );
    assert.equal(Object.hasOwn(bundle.entry?.[0] ?? {}, 'request'), false);
  });

  it('allows incomplete search pages and omits unknown totals', () => {
    const { observation } = fixture();
    const bundle = createBundle([observation], {
      type: 'searchset',
      id: 'partial',
      self: `${FHIR_SYNTHETIC_BASE}/Observation`,
      referenceMode: 'absolute',
    });
    assert.equal(bundle.total, undefined);
    assert.deepEqual(bundle.entry?.[0]?.search, { mode: 'match' });
    assert.equal(resolveBundleReference(bundle, observation.subject), undefined);
    const empty = createBundle([], {
      type: 'searchset',
      id: 'empty-search',
      self: `${FHIR_SYNTHETIC_BASE}/Patient`,
      total: 0,
    });
    assert.equal(empty.total, 0);
    assert.equal(Object.hasOwn(empty, 'entry'), false);
  });

  it('rejects invalid search totals, scores, duplicate metadata and page links', () => {
    const { patient, observation, resources } = fixture();
    const base = {
      type: 'searchset' as const,
      id: 'bad-search',
      self: `${FHIR_SYNTHETIC_BASE}/Observation`,
    };
    assert.throws(() => createBundle(resources, { ...base, total: 1 }), /Search total/);
    assert.throws(() => createBundle(resources, { ...base, total: 1.5 }), /Search total/);
    assert.throws(
      () => createBundle(resources, { ...base, self: '/Observation' }),
      /absolute HTTP/,
    );
    assert.throws(
      () =>
        createBundle(resources, {
          ...base,
          search: [{ target: observation, mode: 'match', score: 1.1 }],
        }),
      /score/,
    );
    assert.throws(
      () =>
        createBundle(resources, {
          ...base,
          search: [{ target: patient, mode: 'include', score: 0.2 }],
        }),
      /score/,
    );
    assert.throws(
      () =>
        createBundle(resources, {
          ...base,
          search: [
            { target: patient, mode: 'include' },
            { target: patient, mode: 'match' },
          ],
        }),
      /metadata/,
    );
    assert.throws(
      () =>
        createBundle(resources, {
          ...base,
          search: [{ target: { resourceType: 'Patient', id: 'missing' }, mode: 'include' }],
        }),
      /metadata/,
    );
    assert.throws(
      () => createBundle(resources, { ...base, links: [{ relation: 'self', url: base.self }] }),
      /relation/,
    );
  });
});

describe('FHIR Composition and document Bundles', () => {
  it('generates escaped XHTML from explicit narrative and author metadata', () => {
    const { composition, author, patient, observation } = documentFixture();
    const resource = createComposition(composition);
    assert.equal(resource.status, 'preliminary');
    assert.deepEqual(resource.author, [createFhirReference(author)]);
    assert.deepEqual(resource.subject, createFhirReference(patient));
    assert.ok(resource.text.div.includes('Test &lt;summary&gt; &amp; patient'));
    assert.equal(resource.section[0]?.text.status, 'additional');
    assert.ok(resource.section[0]?.text.div.includes('Č, š, ž &amp; &lt;test&gt;'));
    assert.deepEqual(resource.section[0]?.entry, [createFhirReference(observation)]);
    assert.equal(Object.hasOwn(resource, 'attester'), false);
  });

  it('constructs a document with Composition first, unique identifier and both dates', () => {
    const { resources, composition, author } = documentFixture();
    const options = { id: 'document-test', timestamp: date, identifier, composition };
    const bundle = createDocumentBundle(resources, options);
    assert.equal(bundle.type, 'document');
    assert.equal(bundle.entry?.[0]?.resource.resourceType, 'Composition');
    assert.equal(bundle.entry?.length, 4);
    assert.deepEqual(bundle.identifier, identifier);
    assert.equal(bundle.timestamp, date);
    assert.equal(bundle.meta.lastUpdated, date);
    const first = bundle.entry?.[0]?.resource;
    assert.ok(first?.resourceType === 'Composition');
    const link = first.author[0];
    assert.ok(link);
    assert.equal(link.reference, `${FHIR_SYNTHETIC_BASE}/Organization/${author.id}`);
    assert.equal(resolveBundleReference(bundle, link)?.id, author.id);
    assert.deepEqual(createDocumentBundle(resources, options), bundle);
  });

  it('rejects missing authors, invalid author types, and empty or duplicate section inputs', () => {
    const { composition, observation } = documentFixture();
    assert.throws(() => createComposition({ ...composition, author: [] }), /author/);
    assert.throws(
      () => createComposition({ ...composition, author: [createFhirReference(observation)] }),
      /reference type/,
    );
    assert.throws(() => createComposition({ ...composition, sections: [] }), /section/);
    assert.throws(
      () => createComposition({ ...composition, sections: [{ title: 'Empty', text: ' ' }] }),
      /narrative/,
    );
    assert.throws(
      () =>
        createComposition({
          ...composition,
          sections: [
            {
              title: 'Duplicate',
              text: 'text',
              entries: [
                createFhirReference(observation),
                createFhirReference(observation, 'absolute'),
              ],
            },
          ],
        }),
      /Duplicate Composition/,
    );
  });

  it('rejects missing or misplaced Composition, incomplete closure, unrelated entries and invalid dates', () => {
    const { resources, composition, patient, observation } = documentFixture();
    const root = createComposition(composition);
    const options = {
      type: 'document' as const,
      id: 'document-invalid',
      timestamp: date,
      identifier,
    };
    assert.throws(() => createBundle(resources, options), /Composition/);
    assert.throws(() => createBundle([...resources, root], options), /Composition/);
    assert.throws(
      () => createBundle([root, patient, observation], options),
      /Unresolved Bundle reference/,
    );
    assert.throws(
      () =>
        createBundle(
          [root, ...resources, { resourceType: 'Organization', id: 'unrelated' }],
          options,
        ),
      /not reachable/,
    );
    assert.throws(
      () => createBundle([root, ...resources], { ...options, timestamp: '2026-12-08T18:00:00Z' }),
      /precedes/,
    );
    const invalid = {
      ...root,
      text: {
        status: 'generated' as const,
        div: '<div xmlns="http://www.w3.org/1999/xhtml"><script>alert(1)</script></div>',
      },
    };
    assert.throws(() => createBundle([invalid, ...resources], options), /XHTML/);
  });

  it('rejects a second patient even when reachable from a section', () => {
    const { resources, composition, patient } = documentFixture();
    const other = { ...patient, id: 'other-patient' };
    const root = createComposition({
      ...composition,
      sections: [
        ...composition.sections,
        { title: 'Other', text: 'other', entries: [createFhirReference(other)] },
      ],
    });
    const input: FhirResource[] = [root, ...resources, other];
    assert.throws(
      () =>
        createBundle(input, { type: 'document', id: 'cross-patient', timestamp: date, identifier }),
      /one patient/,
    );
  });
});
