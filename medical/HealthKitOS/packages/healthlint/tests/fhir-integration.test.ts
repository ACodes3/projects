import { assert, describe, it } from 'vitest';
import {
  FhirFaker,
  FHIR_DEFECT_CODES,
  createBundle,
  createDocumentBundle,
  createFhirReference,
  createSyntheticMeta,
  createInvalidFHIRBundle,
  createInvalidFHIRDataset,
  exportFHIRJSON,
  exportFHIRNDJSON,
  exportFHIRNDJSONByType,
  validateFHIRBundle,
  validateFHIRDataset,
  validateFHIRResource,
} from '../../fhir-faker/src/index.js';
import type { FhirBundle, FhirDefectCode, FhirResource } from '../../fhir-faker/src/index.js';
import { createHealthLint } from '../src/index.js';
import type { HealthLintOptions, HealthLintReport } from '../src/index.js';

const lint = createHealthLint();
const locales = ['en', 'sl'] as const;
const profiles = ['general', 'healthy', 'chronic-care', 'acute-care'] as const;
const modes = ['relative', 'absolute'] as const;
const closed: HealthLintOptions = {
  rules: {
    'reference.fhir-targets': { options: { closed: true } },
    'reference.fhir-bundle': { options: { closed: true } },
  },
};
const faker = (locale: (typeof locales)[number]) =>
  new FhirFaker({ seed: 42, locale, referenceDate: '2026-12-09' });
function analyze(value: unknown, options: HealthLintOptions = {}): HealthLintReport {
  const before = JSON.stringify([value, options]);
  const report = lint.analyze(value, options);
  assert.equal(report.format, 'fhir-r4');
  assert.equal(report.complete, true);
  assert.equal(report.summary.rulesFailed, 0);
  assert.equal(report.ruleResults.length, 46);
  assert.deepEqual(lint.analyze(value, options), report);
  assert.equal(JSON.stringify([value, options]), before);
  return report;
}
function valid(value: unknown, options: HealthLintOptions = {}): HealthLintReport {
  const report = analyze(value, options);
  assert.equal(report.valid, true, JSON.stringify(report.issues));
  assert.deepEqual(report.issues, []);
  return report;
}
function verifyGraph(graphResources: readonly FhirResource[]): void {
  assert.equal(validateFHIRDataset(graphResources).valid, true);
  const report = valid(graphResources, closed);
  assert.equal(report.summary.records, graphResources.length);
  assert.deepEqual(analyze(exportFHIRJSON(graphResources), closed), report);
  assert.deepEqual(
    analyze(exportFHIRNDJSON(graphResources), { ...closed, encoding: 'ndjson' }),
    report,
  );
  for (const [type, source] of Object.entries(exportFHIRNDJSONByType(graphResources))) {
    const subset = graphResources.filter((resource) => resource.resourceType === type);
    assert.deepEqual(analyze(source, { encoding: 'ndjson' }), valid(subset));
  }
}
function verifyBundle(bundle: FhirBundle, options: HealthLintOptions): void {
  assert.equal(validateFHIRBundle(bundle).valid, true);
  const report = valid(bundle, options);
  assert.equal(report.summary.records, bundle.entry?.length ?? 0);
  assert.deepEqual(analyze(exportFHIRJSON(bundle), options), report);
  assert.deepEqual(analyze(exportFHIRNDJSON(bundle), { ...options, encoding: 'ndjson' }), report);
  const entries = bundle.entry?.map((entry) => entry.resource) ?? [];
  if (entries.length) {
    assert.deepEqual(
      analyze(exportFHIRNDJSON(bundle, { bundleMode: 'entries' }), { encoding: 'ndjson' }),
      valid(entries),
    );
  }
}
const example = faker('en').clinicalPatient({ profile: 'chronic-care', referenceMode: 'relative' });
const population = faker('en').clinicalPopulation(2, { profile: 'chronic-care' });
const { resources, patient } = example;
const timestamp = '2026-12-09T23:59:59Z';
const author = {
  resourceType: 'Organization' as const,
  id: 'ORG-discovery',
  name: 'Synthetic author',
  meta: createSyntheticMeta(),
};
const transaction = createBundle(resources, {
  id: 'discovery-transaction',
  type: 'transaction',
  method: 'POST',
});
const put = createBundle(resources, { id: 'discovery-put', type: 'transaction', method: 'PUT' });
const batch = createBundle([patient], { id: 'discovery-batch', type: 'batch', method: 'POST' });
const search = createBundle(
  resources.filter((resource) => resource.resourceType === 'Observation').slice(0, 5),
  {
    id: 'discovery-search',
    type: 'searchset',
    self: 'https://healthkitos.invalid/fhir/Observation',
    total: 5,
  },
);
const document = createDocumentBundle([...resources, author], {
  id: 'discovery-document',
  timestamp,
  identifier: { system: 'urn:test', value: 'discovery' },
  composition: {
    id: 'composition',
    status: 'final',
    type: 'Synthetic summary',
    title: 'Synthetic record',
    date: timestamp,
    subject: createFhirReference(patient),
    author: [createFhirReference(author)],
    sections: [
      {
        title: 'Clinical data',
        text: 'Ž & <synthetic>',
        entries: resources
          .filter((resource) => resource.resourceType !== 'Patient')
          .map((resource) => createFhirReference(resource)),
      },
    ],
  },
});
const bundleDefects = new Set<FhirDefectCode>([
  'invalid-bundle-full-url',
  'missing-bundle-request',
  'invalid-bundle-request',
  'invalid-search-total',
  'missing-document-identifier',
  'invalid-document-narrative',
]);
const compatibility = new Set<FhirDefectCode>([
  'missing-id',
  'unknown-field',
  'missing-patient-name',
  'invalid-observation-code',
  'invalid-quantity',
]);
const selectedRules: Partial<Record<FhirDefectCode, string>> = {
  'invalid-bundle-request': 'structure.fhir-bundle',
  'invalid-search-total': 'structure.fhir-bundle',
  'missing-document-identifier': 'completeness.fhir-bundle',
  'cross-patient-reference': 'reference.fhir-type',
  'invalid-status': 'structure.fhir-containers',
  'reversed-lab-range': 'clinical.fhir-observation',
  'invalid-vaccine-dose': 'structure.fhir-containers',
  'corrupt-soap-attachment': 'structure.fhir-containers',
  'invalid-document-narrative': 'structure.fhir-containers',
};
const pointer = (path: string) =>
  path
    .replace(/^\$/, '')
    .replace(/\[(\d+)\]/g, '/$1')
    .replace(/\./g, '/');
function verifyDefect(defect: FhirDefectCode): void {
  const isBundle = bundleDefects.has(defect);
  const source = isBundle
    ? defect === 'invalid-search-total'
      ? search
      : defect.includes('document')
        ? document
        : transaction
    : population.resources;
  const inject = isBundle ? createInvalidFHIRBundle : createInvalidFHIRDataset;
  const before = JSON.stringify(source);
  const result = inject(source, defect);
  assert.equal(result.baseline.valid, true);
  assert.equal(result.validation.valid, false);
  assert.deepEqual(
    isBundle ? validateFHIRBundle(result.fixture) : validateFHIRDataset(result.fixture),
    result.validation,
  );
  assert.deepEqual(inject(source, defect), result);
  assert.equal(JSON.stringify(source), before);
  const options = defect === 'invalid-search-total' ? {} : closed;
  const report = analyze(result.fixture, options);
  const paths = [pointer(result.manifest.path), pointer(result.manifest.expected.path)];
  const related = report.issues.filter(
    (issue) =>
      issue.severity === 'error' &&
      paths.some(
        (path) =>
          path !== '' &&
          (issue.path === path ||
            issue.path.startsWith(path + '/') ||
            (issue.path !== '' && path.startsWith(issue.path + '/'))),
      ),
  );
  assert.equal(related.length > 0, !compatibility.has(defect), defect);
  assert.equal(report.valid, compatibility.has(defect) && defect !== 'missing-id', defect);
  const rule = selectedRules[defect];
  if (rule)
    assert.ok(
      related.some((issue) => issue.ruleId === rule),
      defect,
    );
  assert.deepEqual(
    analyze(exportFHIRJSON(result.fixture, { allowInvalid: true }), options),
    report,
  );
  if (isBundle)
    assert.deepEqual(
      analyze(exportFHIRNDJSON(result.fixture, { allowInvalid: true }), {
        ...options,
        encoding: 'ndjson',
      }),
      report,
    );
}

describe('FHIR Faker integration', () => {
  for (const locale of locales) {
    for (const profile of profiles) {
      for (const referenceMode of modes) {
        it(`preserves graph and collection representations for ${locale}/${profile}/${referenceMode}`, () => {
          const generated = faker(locale).clinicalPatient({ profile, referenceMode });
          verifyGraph(generated.resources);
          verifyBundle(
            createBundle(generated.resources, {
              id: 'discovery-collection',
              type: 'collection',
              referenceMode,
            }),
            closed,
          );
        });
      }
    }
    it(`preserves population representations for ${locale}`, () => {
      verifyGraph(faker(locale).clinicalPopulation(2, { profile: 'chronic-care' }).resources);
    });
  }
  for (const bundle of [transaction, put, batch, search, document]) {
    it(`preserves workflow ${bundle.id}`, () =>
      verifyBundle(bundle, bundle.type === 'searchset' ? {} : closed));
  }
  const standalone = new Map<string, FhirResource>();
  for (const resource of [...resources, ...population.resources]) {
    if (!standalone.has(resource.resourceType)) standalone.set(resource.resourceType, resource);
  }
  it('covers all twelve generated standalone clinical resource types', () => {
    assert.equal(standalone.size, 12);
    for (const resource of standalone.values()) {
      assert.equal(validateFHIRResource(resource).valid, true);
      const report = valid(resource);
      assert.deepEqual(analyze(exportFHIRJSON(resource)), report);
      // A one-resource NDJSON stream is an array, unlike the standalone object.
      assert.deepEqual(
        analyze(exportFHIRNDJSON(resource), { encoding: 'ndjson' }),
        valid([resource]),
      );
    }
  });
  it('covers the complete native defect catalog', () => {
    assert.equal(FHIR_DEFECT_CODES.length, 25);
    assert.equal(new Set(FHIR_DEFECT_CODES).size, 25);
    for (const defect of compatibility) assert.ok(FHIR_DEFECT_CODES.includes(defect));
  });
  for (const defect of FHIR_DEFECT_CODES) {
    it(`preserves the documented outcome for ${defect}`, () => verifyDefect(defect));
  }
  const external: Record<string, unknown> = {
    'idless create': { resourceType: 'Patient', name: [{ family: 'Example' }] },
    'partial birth date': { resourceType: 'Patient', id: 'external', birthDate: '1980' },
    'external code': {
      resourceType: 'Observation',
      id: 'external',
      status: 'final',
      code: { coding: [{ system: 'https://example.invalid/codes', code: 'custom' }] },
      valueString: 'example',
    },
    'unmodeled resource': {
      resourceType: 'CarePlan',
      id: 'external',
      status: 'active',
      intent: 'plan',
      subject: { reference: 'Patient/external' },
    },
    'contained reference': {
      resourceType: 'Observation',
      id: 'external',
      status: 'final',
      code: { text: 'Example' },
      subject: { reference: '#p' },
      contained: [{ resourceType: 'Patient', id: 'p' }],
    },
    'optional patient name': { resourceType: 'Patient', id: 'external' },
  };
  for (const [label, resource] of Object.entries(external)) {
    it(`accepts external R4 boundary: ${label}`, () => {
      valid(resource);
    });
  }
});
