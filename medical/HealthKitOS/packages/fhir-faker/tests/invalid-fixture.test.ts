import { assert, describe, it } from 'vitest';
import {
  FhirFaker,
  FHIR_DEFECT_CODES,
  createBundle,
  createDocumentBundle,
  createFhirReference,
  createSyntheticMeta,
  createInvalidFHIRResource,
  createInvalidFHIRDataset,
  createInvalidFHIRBundle,
  validateFHIRResource,
  validateFHIRDataset,
  validateFHIRBundle,
} from '../src/index.js';
import type {
  FhirDefectCode,
  FhirInvalidFixtureResult,
  FhirValidationCode,
  FhirValidationReport,
} from '../src/index.js';

const options = { seed: 42, locale: 'sl', referenceDate: '2026-12-09' } as const;
function basic() {
  const faker = new FhirFaker(options);
  const patient = faker.patient();
  const encounter = faker.encounter(patient, { status: 'finished' });
  const observation = faker.observation(patient, { encounter, code: 'HK-OBS-001', value: 80 });
  return { patient, encounter, observation, resources: [patient, encounter, observation] };
}
function rich() {
  const faker = new FhirFaker(options);
  const first = faker.clinicalPatient();
  const second = faker.clinicalPatient();
  return { first, second, resources: [...first.resources, ...second.resources] };
}
function document() {
  const { patient, encounter, observation, resources } = basic();
  const author = {
    resourceType: 'Organization' as const,
    id: 'ORG-explicit-test-author',
    meta: createSyntheticMeta(),
    name: 'Explicit test author',
  };
  const timestamp = '2026-12-09T23:59:59Z';
  return createDocumentBundle([...resources, author], {
    id: 'document-test',
    timestamp,
    identifier: { system: 'urn:test', value: 'document-test' },
    composition: {
      id: 'composition-test',
      status: 'preliminary',
      title: 'Synthetic note',
      type: 'Synthetic summary',
      date: timestamp,
      subject: createFhirReference(patient),
      author: [createFhirReference(author)],
      sections: [
        {
          title: 'Measurements',
          text: 'Synthetic source',
          entries: [createFhirReference(observation), createFhirReference(encounter)],
        },
      ],
    },
  });
}
function confirm(
  result: FhirInvalidFixtureResult,
  code: FhirValidationCode,
  report: FhirValidationReport,
): void {
  assert.equal(result.baseline.valid, true);
  assert.equal(result.baseline.errorCount, 0);
  assert.equal(result.validation.valid, false);
  assert.ok(result.validation.errorCount > 0);
  assert.equal(result.manifest.expected.code, code);
  assert.ok(result.manifest.matchedIssues.length > 0);
  assert.ok(
    result.manifest.matchedIssues.every(
      (issue) =>
        issue.severity === 'error' &&
        issue.code === code &&
        issue.path === result.manifest.expected.path,
    ),
  );
  assert.deepEqual(result.validation, report);
}
const cases: readonly [FhirDefectCode, FhirValidationCode][] = [
  ['missing-id', 'REQUIRED'],
  ['invalid-id', 'INVALID_ID'],
  ['unknown-field', 'UNSUPPORTED_FIELD'],
  ['missing-patient-name', 'REQUIRED'],
  ['invalid-birth-date', 'INVALID_DATE'],
  ['invalid-status', 'INVALID_CODE'],
  ['invalid-observation-code', 'INVALID_CODE'],
  ['invalid-quantity', 'INVALID_QUANTITY'],
  ['conflicting-observation-value', 'INVALID_CHOICE'],
  ['reversed-encounter-period', 'CHRONOLOGY'],
  ['reversed-lab-range', 'LAB_RANGE'],
  ['invalid-vaccine-dose', 'TYPE'],
  ['corrupt-soap-attachment', 'ATTACHMENT'],
  ['broken-reference', 'UNRESOLVED_REFERENCE'],
  ['mismatched-reference-type', 'INVALID_REFERENCE'],
  ['wrong-reference-target', 'REFERENCE_TYPE'],
  ['cross-patient-reference', 'PATIENT_MISMATCH'],
  ['duplicate-resource', 'DUPLICATE_ID'],
  ['missing-target', 'UNRESOLVED_REFERENCE'],
  ['invalid-bundle-full-url', 'BUNDLE_FULL_URL'],
  ['missing-bundle-request', 'BUNDLE_REQUEST'],
  ['invalid-bundle-request', 'BUNDLE_REQUEST'],
  ['invalid-search-total', 'BUNDLE_SEARCH'],
  ['missing-document-identifier', 'REQUIRED'],
  ['invalid-document-narrative', 'NARRATIVE'],
];

describe('Explicit invalid fixture catalog', () => {
  it('exposes an immutable ordered catalog with no duplicate defect names', () => {
    assert.deepEqual(
      FHIR_DEFECT_CODES,
      cases.map(([defect]) => defect),
    );
    assert.equal(new Set(FHIR_DEFECT_CODES).size, cases.length);
    assert.ok(Object.isFrozen(FHIR_DEFECT_CODES));
  });
  for (const [defect, code] of cases) {
    it(`injects ${defect} and independently verifies its expected diagnostic`, () => {
      if (defect === 'invalid-search-total') {
        const { patient } = basic();
        const bundle = createBundle([patient], {
          id: 'search-test',
          type: 'searchset',
          self: 'https://healthkitos.invalid/fhir/Patient',
          total: 1,
        });
        const result = createInvalidFHIRBundle(bundle, defect);
        confirm(result, code, validateFHIRBundle(result.fixture));
        assert.deepEqual(result.manifest.target, { resourceType: 'Bundle', id: bundle.id });
        return;
      }
      if (defect === 'missing-document-identifier' || defect === 'invalid-document-narrative') {
        const bundle = document();
        const before = JSON.stringify(bundle);
        const result = createInvalidFHIRBundle(bundle, defect);
        confirm(result, code, validateFHIRBundle(result.fixture));
        assert.equal(JSON.stringify(bundle), before);
        return;
      }
      if (
        defect === 'invalid-bundle-full-url' ||
        defect === 'missing-bundle-request' ||
        defect === 'invalid-bundle-request'
      ) {
        const { resources } = basic();
        const bundle = createBundle(resources, {
          id: 'transaction-test',
          type: 'transaction',
          method: 'POST',
        });
        const before = JSON.stringify(bundle);
        const result = createInvalidFHIRBundle(bundle, defect);
        confirm(result, code, validateFHIRBundle(result.fixture));
        assert.equal(JSON.stringify(bundle), before);
        return;
      }
      const resources = [
        'reversed-lab-range',
        'invalid-vaccine-dose',
        'corrupt-soap-attachment',
        'cross-patient-reference',
      ].includes(defect)
        ? rich().resources
        : basic().resources;
      const before = JSON.stringify(resources);
      const result = createInvalidFHIRDataset(resources, defect);
      confirm(result, code, validateFHIRDataset(result.fixture));
      assert.equal(JSON.stringify(resources), before);
      assert.equal(result.manifest.defect, defect);
      assert.notEqual(JSON.stringify(result.fixture), before);
    });
  }
});

describe('Invalid fixture isolation and target policies', () => {
  it('supports independent resource fixtures with exact paths and deletion manifests', () => {
    const { patient } = basic();
    const result = createInvalidFHIRResource(patient, 'missing-patient-name');
    confirm(result, 'REQUIRED', validateFHIRResource(result.fixture));
    assert.equal(result.manifest.path, '$.name');
    assert.equal(result.manifest.operation, 'remove');
    assert.deepEqual(result.manifest.before, patient.name);
    assert.equal(Object.hasOwn(result.manifest, 'after'), false);
  });
  it('selects an explicitly identified resource instead of the default eligible resource', () => {
    const { first, second, resources } = rich();
    const result = createInvalidFHIRDataset(resources, 'invalid-birth-date', {
      target: second.patient,
    });
    assert.deepEqual(result.manifest.target, { resourceType: 'Patient', id: second.patient.id });
    assert.equal(result.manifest.path, `$[${first.resources.length}].birthDate`);
    assert.equal(result.manifest.after, '2026-02-30');
    confirm(result, 'INVALID_DATE', validateFHIRDataset(result.fixture));
  });
  it('uses stable selection and returns byte-equivalent fixtures and diagnostics on repeated calls', () => {
    const { resources } = basic();
    assert.deepEqual(
      createInvalidFHIRDataset(resources, 'broken-reference'),
      createInvalidFHIRDataset(resources, 'broken-reference'),
    );
  });
  it('does not mutate frozen source objects or share source children with the fixture or manifest', () => {
    const { patient } = basic();
    Object.freeze(patient.name[0]);
    Object.freeze(patient.name);
    Object.freeze(patient);
    const before = JSON.stringify(patient);
    const result = createInvalidFHIRResource(patient, 'invalid-birth-date');
    assert.ok(
      result.fixture && typeof result.fixture === 'object' && !Array.isArray(result.fixture),
    );
    result.fixture.name = ['changed fixture only'];
    assert.equal(JSON.stringify(patient), before);
    const removed = createInvalidFHIRResource(patient, 'missing-patient-name');
    assert.ok(Array.isArray(removed.manifest.before));
    removed.manifest.before.push('detached manifest');
    assert.equal(JSON.stringify(patient), before);
  });
  it('does not let invalid input masquerade as an intentionally injected defect', () => {
    const { patient } = basic();
    assert.throws(
      () => createInvalidFHIRResource({ ...patient, birthDate: '2026-02-30' }, 'missing-id'),
      /Invalid fixture baseline/,
    );
    assert.throws(() => createInvalidFHIRResource(null, 'missing-id'), /Invalid fixture baseline/);
    assert.throws(() => createInvalidFHIRDataset({}, 'missing-id'), /Invalid fixture baseline/);
  });
  it('rejects unknown defect names, invalid identities and inapplicable scope or target choices', () => {
    const { patient, observation, resources } = basic();
    assert.throws(
      () => createInvalidFHIRResource(patient, 'not-a-defect' as FhirDefectCode),
      /Unknown fixture defect/,
    );
    assert.throws(
      () =>
        createInvalidFHIRResource(patient, 'missing-id', {
          target: { resourceType: 'Patient', id: 'bad/id' },
        }),
      /Invalid fixture target/,
    );
    assert.throws(
      () => createInvalidFHIRDataset(resources, 'missing-patient-name', { target: observation }),
      /no eligible target/,
    );
    assert.throws(
      () => createInvalidFHIRResource(observation, 'broken-reference'),
      /no eligible target/,
    );
    assert.throws(() => createInvalidFHIRDataset([], 'duplicate-resource'), /no eligible target/);
    assert.throws(
      () => createInvalidFHIRDataset(resources, 'missing-bundle-request'),
      /no eligible target/,
    );
  });
  it('does not mutate a Bundle through the single resource API', () => {
    const { resources } = basic();
    const bundle = createBundle(resources, { id: 'collection-test', type: 'collection' });
    assert.throws(() => createInvalidFHIRResource(bundle, 'missing-id'), /createInvalidFHIRBundle/);
    confirm(
      createInvalidFHIRBundle(bundle, 'missing-id'),
      'REQUIRED',
      validateFHIRBundle(createInvalidFHIRBundle(bundle, 'missing-id').fixture),
    );
  });
  it('maintains absolute reference representation for POST transactions and selects an unused target ID', () => {
    const { resources, encounter } = basic();
    const bundle = createBundle(resources, {
      id: 'post-test',
      type: 'transaction',
      method: 'POST',
    });
    const result = createInvalidFHIRBundle(bundle, 'broken-reference', { target: encounter });
    confirm(result, 'UNRESOLVED_REFERENCE', validateFHIRBundle(result.fixture));
    assert.ok(
      JSON.stringify(result.manifest.after).includes(
        'https://healthkitos.invalid/fhir/Patient/missing-test-target-0',
      ),
    );
    assert.equal(result.manifest.path, '$.entry[1].resource.subject');
  });
  it('requires declared existing targets for batch baselines and preserves them during validation', () => {
    const { patient, encounter } = basic();
    const existingTargets = [{ resourceType: patient.resourceType, id: patient.id }];
    const bundle = createBundle([encounter], {
      id: 'batch-test',
      type: 'batch',
      method: 'PUT',
      existingTargets,
    });
    assert.throws(
      () => createInvalidFHIRBundle(bundle, 'broken-reference'),
      /Invalid fixture baseline/,
    );
    const result = createInvalidFHIRBundle(bundle, 'broken-reference', { existingTargets });
    confirm(
      result,
      'UNRESOLVED_REFERENCE',
      validateFHIRBundle(result.fixture, { existingTargets }),
    );
    assert.throws(
      () => createInvalidFHIRResource(patient, 'missing-id', { existingTargets }),
      /only to Bundles/,
    );
  });
  it('does not turn a legitimate partial search-page warning into a supposed broken-reference error', () => {
    const { observation } = basic();
    const bundle = createBundle([observation], {
      id: 'partial-search',
      type: 'searchset',
      self: 'https://healthkitos.invalid/fhir/Observation',
      total: 1,
    });
    const report = validateFHIRBundle(bundle);
    assert.equal(report.valid, true);
    assert.ok(report.warningCount > 0);
    assert.throws(() => createInvalidFHIRBundle(bundle, 'broken-reference'), /no eligible target/);
    const result = createInvalidFHIRBundle(bundle, 'invalid-search-total', { target: bundle });
    assert.equal(result.baseline.warningCount, report.warningCount);
    confirm(result, 'BUNDLE_SEARCH', validateFHIRBundle(result.fixture));
  });
  it('rejects accessor input without evaluating the accessor', () => {
    let accessed = false;
    const input = Object.defineProperty({}, 'resourceType', {
      enumerable: true,
      get() {
        accessed = true;
        return 'Patient';
      },
    });
    assert.throws(() => createInvalidFHIRResource(input, 'missing-id'), /Invalid fixture baseline/);
    assert.equal(accessed, false);
  });
  it('uses a request URL that cannot match a valid PUT or POST resource identity', () => {
    const { patient } = basic();
    const resource = {
      ...patient,
      id: 'invalid-request-target',
      identifier: patient.identifier.map((item) => ({ ...item, value: 'invalid-request-target' })),
    };
    const bundle = createBundle([resource], {
      id: 'write-test',
      type: 'transaction',
      method: 'PUT',
    });
    const result = createInvalidFHIRBundle(bundle, 'invalid-bundle-request');
    confirm(result, 'BUNDLE_REQUEST', validateFHIRBundle(result.fixture));
    assert.notEqual(result.manifest.before, result.manifest.after);
  });
  it('uses a collision-free dangling reference instead of accidentally selecting a real target', () => {
    const { patient, encounter, resources } = basic();
    const collision = {
      ...patient,
      id: 'missing-test-target-0',
      identifier: patient.identifier.map((item) => ({ ...item, value: 'missing-test-target-0' })),
    };
    const result = createInvalidFHIRDataset([...resources, collision], 'broken-reference', {
      target: encounter,
    });
    confirm(result, 'UNRESOLVED_REFERENCE', validateFHIRDataset(result.fixture));
    assert.ok(JSON.stringify(result.manifest.after).includes('missing-test-target-1'));
  });
});
