// Run from the repository root after building all workspace packages.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { referenceCases } from '../test-vectors/fhir-reference-cases.mjs';

const root = process.cwd();
const output = resolve(root, 'output/fhir-faker/phase-3.18');
mkdirSync(output, { recursive: true });
const report = {
  version: '1.0.0',
  passed: false,
  failures: [],
  standardPatients: 0,
  extendedPatients: 0,
  populationPatients: 0,
  resources: 0,
  references: 0,
  attachments: 0,
  datasets: 0,
  bundles: {},
  invalidFixtures: 0,
  vectorComparisons: 0,
  diskRoundTrips: 0,
  groupedFiles: 0,
  resourceTypes: [],
  referenceModes: {},
};
const config = { seed: 42, locale: 'sl', referenceDate: '2026-12-09' };
const types = new Set();
let stage = 'initialization';
const save = (name, value) => {
  const path = resolve(output, name);
  writeFileSync(path, value, 'utf8');
  const actual = readFileSync(path, 'utf8');
  assert.equal(actual, value);
  report.diskRoundTrips++;
  return actual;
};
const parseLines = (value) =>
  value === ''
    ? []
    : value
        .trimEnd()
        .split('\n')
        .map((line) => JSON.parse(line));
const valid = (validation) => {
  assert.equal(validation.valid, true, JSON.stringify(validation.issues));
  assert.equal(validation.errorCount, 0);
};
try {
  const manifest = JSON.parse(
    readFileSync(resolve(root, 'packages/fhir-faker/package.json'), 'utf8'),
  );
  assert.equal(manifest.name, '@healthkitos/fhir-faker');
  assert.equal(manifest.private, true);
  const api = await import(
    pathToFileURL(resolve(root, 'packages/fhir-faker', manifest.exports['.'].import)).href
  );
  const med = await import(pathToFileURL(resolve(root, 'packages/medmock/dist/index.js')).href);
  assert.equal(api.FHIR_R4_VERSION, '4.0.1');
  function dataset(resources, write = false) {
    const before = JSON.stringify(resources);
    const validation = api.validateFHIRDataset(resources);
    valid(validation);
    const json = api.exportFHIRJSON(resources);
    const ndjson = api.exportFHIRNDJSON(resources);
    assert.equal(json, before);
    assert.deepEqual(JSON.parse(write ? save('clinical.json', json) : json), resources);
    assert.deepEqual(parseLines(write ? save('clinical.ndjson', ndjson) : ndjson), resources);
    const grouped = api.exportFHIRNDJSONByType(resources);
    let records = 0;
    for (const [type, text] of Object.entries(grouped)) {
      assert.ok(text.endsWith('\r\n'));
      assert.equal(text.replaceAll('\r\n', '').includes('\n'), false);
      const decoded = parseLines(write ? save(`${type}.ndjson`, text) : text);
      assert.deepEqual(
        decoded,
        resources.filter((resource) => resource.resourceType === type),
      );
      records += decoded.length;
      report.groupedFiles++;
    }
    assert.equal(records, resources.length);
    for (const resource of resources) {
      types.add(resource.resourceType);
      if (resource.resourceType === 'DocumentReference') {
        for (const { attachment } of resource.content) {
          assert.equal(Buffer.from(attachment.data, 'base64').length, attachment.size);
          report.attachments++;
        }
      }
    }
    assert.equal(JSON.stringify(resources), before);
    report.datasets++;
    report.resources += resources.length;
    report.references += validation.referenceCount;
  }
  function clinical(options, request) {
    const source = new med.MedMock(options).clinicalPatient(request);
    const before = JSON.stringify(source);
    const converted = api.convertClinicalPatient(source, { referenceMode: request.referenceMode });
    const generated = new api.FhirFaker(options).clinicalPatient(request);
    assert.equal(converted.source, source);
    assert.deepEqual(converted.resources, generated.resources);
    assert.deepEqual(converted.coverage, generated.coverage);
    assert.deepEqual(converted.timeline, generated.timeline);
    assert.deepEqual(converted.registry.sourceEntries(), generated.registry.sourceEntries());
    assert.equal(converted.synthetic, true);
    dataset(converted.resources);
    assert.equal(JSON.stringify(source), before);
    report.referenceModes[request.referenceMode] =
      (report.referenceModes[request.referenceMode] ?? 0) + 1;
    return converted;
  }
  function bundle(value, options = {}, write = false) {
    const original = JSON.stringify(value);
    valid(api.validateFHIRBundle(value, options));
    const json = api.exportFHIRJSON(value, options);
    const decoded = JSON.parse(write ? save(`${value.id}.json`, json) : json);
    assert.deepEqual(decoded, value);
    valid(api.validateFHIRBundle(decoded, options));
    assert.deepEqual(parseLines(api.exportFHIRNDJSON(value, options)), [value]);
    assert.deepEqual(
      parseLines(api.exportFHIRNDJSON(value, { ...options, bundleMode: 'entries' })),
      (value.entry ?? []).map((entry) => entry.resource),
    );
    assert.equal(JSON.stringify(value), original);
    report.bundles[value.type] = (report.bundles[value.type] ?? 0) + 1;
  }
  stage = 'standard clinical matrix';
  for (const locale of ['en', 'sl']) {
    for (const profile of ['general', 'healthy', 'chronic-care', 'acute-care']) {
      for (let seed = 1; seed <= 20; seed++) {
        const result = clinical(
          { ...config, seed, locale },
          { profile, referenceMode: seed % 2 ? 'relative' : 'absolute' },
        );
        bundle(api.createBundle(result.resources, { id: 'collection', type: 'collection' }));
        report.standardPatients++;
      }
      console.log(`Accepted ${locale} ${profile}: ${report.standardPatients}/160`);
    }
  }
  assert.equal(types.size, 12);
  stage = 'extended clinical matrix';
  for (const locale of ['en', 'sl']) {
    for (const age of [0, 4, 11, 70]) {
      clinical(
        { ...config, locale },
        {
          profile: 'healthy',
          minAge: age,
          maxAge: age,
          historyDays: 3650,
          referenceMode: 'absolute',
        },
      );
      report.extendedPatients++;
    }
  }
  stage = 'population matrix';
  for (const locale of ['en', 'sl']) {
    for (const profile of ['general', 'healthy', 'chronic-care', 'acute-care']) {
      const population = new api.FhirFaker({ ...config, locale }).clinicalPopulation(5, {
        profile,
      });
      assert.equal(population.patients.length, 5);
      assert.equal(new Set(population.patients.map((item) => item.patient.id)).size, 5);
      dataset(population.resources);
      bundle(
        api.createBundle(
          population.patients.map((item) => item.patient),
          { id: 'population-batch', type: 'batch', method: 'POST' },
        ),
      );
      report.populationPatients += 5;
    }
  }
  stage = 'fixed reference vectors';
  const vectorPath = resolve(root, 'specs/test-vectors/fhir-reference-vectors.json');
  const vectorText = readFileSync(vectorPath, 'utf8');
  const vectors = JSON.parse(vectorText);
  assert.equal(vectors.version, '1.0.0');
  assert.equal(vectors.fhirVersion, api.FHIR_R4_VERSION);
  const cases = referenceCases(api);
  assert.deepEqual(
    cases.map(({ id, inputs }) => ({ id, inputs })),
    vectors.cases.map(({ id, inputs }) => ({ id, inputs })),
  );
  for (const [index, item] of cases.entries()) {
    assert.deepEqual(item.run(), vectors.cases[index].expected, item.id);
    report.vectorComparisons++;
  }
  assert.equal(readFileSync(vectorPath, 'utf8'), vectorText);
  stage = 'persisted workflows and negative fixtures';
  const sample = new api.FhirFaker(config).clinicalPatient();
  dataset(sample.resources, true);
  const author = {
    resourceType: 'Organization',
    id: 'ORG-acceptance',
    name: 'Synthetic author',
    meta: api.createSyntheticMeta(),
  };
  const timestamp = '2026-12-09T23:59:59Z';
  const document = api.createDocumentBundle([...sample.resources, author], {
    id: 'document',
    timestamp,
    identifier: { system: 'urn:test', value: 'document' },
    composition: {
      id: 'composition',
      status: 'final',
      type: 'Synthetic summary',
      title: 'Synthetic record',
      date: timestamp,
      subject: api.createFhirReference(sample.patient),
      author: [api.createFhirReference(author)],
      sections: [
        {
          title: 'Clinical data',
          text: 'Ž & <synthetic>',
          entries: sample.resources
            .filter((resource) => resource.resourceType !== 'Patient')
            .map((resource) => api.createFhirReference(resource)),
        },
      ],
    },
  });
  const post = api.createBundle(sample.resources, {
    id: 'transaction-post',
    type: 'transaction',
    method: 'POST',
  });
  const search = api.createBundle(
    sample.resources.filter((resource) => resource.resourceType === 'Observation').slice(0, 5),
    {
      id: 'search',
      type: 'searchset',
      self: 'https://healthkitos.invalid/fhir/Observation',
      total: 5,
    },
  );
  for (const value of [
    api.createBundle(sample.resources, { id: 'collection', type: 'collection' }),
    api.createBundle(sample.resources, {
      id: 'transaction-put',
      type: 'transaction',
      method: 'PUT',
    }),
    post,
    search,
    document,
  ])
    bundle(value, {}, true);
  const encounter = {
    ...sample.resources.find((resource) => resource.resourceType === 'Encounter'),
  };
  delete encounter.reasonReference;
  const existingTargets = [{ resourceType: 'Patient', id: sample.patient.id }];
  const batch = api.createBundle([encounter], {
    id: 'batch',
    type: 'batch',
    method: 'PUT',
    existingTargets,
  });
  bundle(batch, { existingTargets }, true);
  assert.throws(() => api.exportFHIRJSON(batch), api.FhirExportError);
  const negatives = [
    api.createInvalidFHIRResource(sample.patient, 'invalid-birth-date'),
    api.createInvalidFHIRDataset(sample.resources, 'broken-reference'),
    api.createInvalidFHIRDataset(sample.resources, 'duplicate-resource'),
    api.createInvalidFHIRDataset(sample.resources, 'corrupt-soap-attachment'),
    api.createInvalidFHIRBundle(post, 'missing-bundle-request'),
    api.createInvalidFHIRBundle(search, 'invalid-search-total'),
    api.createInvalidFHIRBundle(document, 'missing-document-identifier'),
  ];
  for (const result of negatives) {
    assert.equal(result.baseline.valid, true);
    assert.equal(result.validation.valid, false);
    assert.throws(() => api.exportFHIRJSON(result.fixture), api.FhirExportError);
    assert.throws(() => api.exportFHIRNDJSON(result.fixture), api.FhirExportError);
    const decoded = JSON.parse(
      save(
        `invalid-${result.manifest.defect}.json`,
        api.exportFHIRJSON(result.fixture, { allowInvalid: true }),
      ),
    );
    assert.deepEqual(decoded, result.fixture);
    const validate = {
      resource: api.validateFHIRResource,
      dataset: api.validateFHIRDataset,
      bundle: api.validateFHIRBundle,
    }[result.manifest.scope];
    assert.deepEqual(validate(decoded), result.validation);
    assert.ok(
      result.validation.issues.some(
        (issue) =>
          issue.code === result.manifest.expected.code &&
          issue.path === result.manifest.expected.path &&
          issue.severity === 'error',
      ),
    );
    save(
      `invalid-${result.manifest.defect}.manifest.json`,
      JSON.stringify(result.manifest, null, 2),
    );
    report.invalidFixtures++;
  }
  assert.equal(report.standardPatients, 160);
  assert.equal(report.extendedPatients, 8);
  assert.equal(report.populationPatients, 40);
  assert.equal(report.vectorComparisons, 24);
  assert.equal(report.invalidFixtures, 7);
  assert.equal(Object.keys(report.bundles).length, 5);
  report.passed = true;
} catch (error) {
  report.failures.push({ stage, message: error instanceof Error ? error.message : String(error) });
  console.error(error);
  process.exitCode = 1;
} finally {
  report.resourceTypes = [...types].sort();
  writeFileSync(
    resolve(output, 'verification.json'),
    `${JSON.stringify(report, null, 2)}\n`,
    'utf8',
  );
  console.log(JSON.stringify(report, null, 2));
}
if (report.passed) console.log('FHIR end-to-end functional acceptance: PASS');
