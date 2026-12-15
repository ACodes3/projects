import { assert, describe, it } from 'vitest';
import {
  FhirFaker,
  createBundle,
  createInvalidFHIRResource,
  createInvalidFHIRDataset,
  createInvalidFHIRBundle,
  exportFHIRJSON,
  exportFHIRNDJSON,
  exportFHIRNDJSONByType,
  FhirExportError,
  validateFHIRDataset,
  validateFHIRBundle,
} from '../src/index.js';

const config = { seed: 42, locale: 'sl', referenceDate: '2026-12-09' } as const;
function basic() {
  const faker = new FhirFaker(config);
  const patient = faker.patient();
  const encounter = faker.encounter(patient, { status: 'finished' });
  const observation = faker.observation(patient, { encounter, code: 'HK-OBS-001', value: 80 });
  return { patient, encounter, observation, resources: [patient, encounter, observation] };
}
function parseLines(text: string): unknown[] {
  return text === ''
    ? []
    : text
        .trimEnd()
        .split('\n')
        .map((line) => JSON.parse(line) as unknown);
}

describe('FHIR JSON and NDJSON exports', () => {
  it('preserves a single resource in compact and formatted JSON', () => {
    const { patient } = basic();
    assert.equal(exportFHIRJSON(patient), JSON.stringify(patient));
    assert.equal(exportFHIRJSON(patient, { pretty: true }), JSON.stringify(patient, null, 2));
    assert.deepEqual(JSON.parse(exportFHIRJSON(patient)), patient);
  });
  it('preserves a resource array, order and all references', () => {
    const { resources } = basic();
    const encoded = exportFHIRJSON(resources);
    assert.deepEqual(JSON.parse(encoded), resources);
    assert.equal(validateFHIRDataset(JSON.parse(encoded)).valid, true);
  });
  it('exports one compact JSON object per LF-terminated line', () => {
    const { resources } = basic();
    const encoded = exportFHIRNDJSON(resources);
    assert.equal(encoded, resources.map((item) => `${JSON.stringify(item)}\n`).join(''));
    assert.deepEqual(parseLines(encoded), resources);
    assert.equal(encoded.includes('\r'), false);
  });
  it('exports a single resource without array wrapping', () => {
    const { patient } = basic();
    assert.equal(exportFHIRNDJSON(patient), `${JSON.stringify(patient)}\n`);
  });
  it('handles empty datasets in all formats', () => {
    assert.equal(exportFHIRJSON([]), '[]');
    assert.equal(exportFHIRNDJSON([]), '');
    assert.deepEqual(exportFHIRNDJSONByType([]), {});
  });
  it('preserves all Bundle metadata by default', () => {
    const bundle = createBundle(basic().resources, {
      type: 'transaction',
      id: 'tx',
      method: 'POST',
    });
    assert.deepEqual(JSON.parse(exportFHIRJSON(bundle)), bundle);
    assert.deepEqual(parseLines(exportFHIRNDJSON(bundle)), [bundle]);
    assert.equal(validateFHIRBundle(JSON.parse(exportFHIRJSON(bundle))).valid, true);
  });
  it('extracts Bundle entries only on explicit request, without rewriting references', () => {
    const bundle = createBundle(basic().resources, {
      type: 'transaction',
      id: 'tx',
      method: 'POST',
    });
    const original = JSON.stringify(bundle);
    assert.deepEqual(
      parseLines(exportFHIRNDJSON(bundle, { bundleMode: 'entries' })),
      bundle.entry?.map((entry) => entry.resource),
    );
    assert.equal(JSON.stringify(bundle), original);
  });
  it('extracts no records from an empty collection Bundle', () => {
    const bundle = createBundle([], { type: 'collection', id: 'empty' });
    assert.equal(exportFHIRNDJSON(bundle, { bundleMode: 'entries' }), '');
    assert.deepEqual(exportFHIRNDJSONByType(bundle, { bundleMode: 'entries' }), {});
  });
  it('groups resources deterministically by type with CRLF delimiters', () => {
    const { resources, patient, encounter, observation } = basic();
    const grouped = exportFHIRNDJSONByType(resources);
    assert.deepEqual(Object.keys(grouped), ['Encounter', 'Observation', 'Patient']);
    assert.equal(grouped.Patient, `${JSON.stringify(patient)}\r\n`);
    assert.equal(grouped.Encounter, `${JSON.stringify(encounter)}\r\n`);
    assert.equal(grouped.Observation, `${JSON.stringify(observation)}\r\n`);
    assert.deepEqual(exportFHIRNDJSONByType(resources), grouped);
  });
  it('retains the relative order within grouped types', () => {
    const faker = new FhirFaker(config);
    const first = faker.patient();
    const second = faker.patient();
    const grouped = exportFHIRNDJSONByType([second, first]);
    assert.deepEqual(parseLines(grouped.Patient ?? ''), [second, first]);
  });
  it('accepts a partial search page without rewriting unresolved references', () => {
    const { observation } = basic();
    const bundle = createBundle([observation], {
      type: 'searchset',
      id: 'search',
      self: 'https://healthkitos.invalid/fhir/Observation',
      total: 5,
    });
    assert.ok(validateFHIRBundle(bundle).warningCount > 0);
    assert.deepEqual(parseLines(exportFHIRNDJSON(bundle, { bundleMode: 'entries' })), [
      observation,
    ]);
  });
  it('requires explicit declarations for existing batch targets', () => {
    const { patient, encounter } = basic();
    const existingTargets = [{ resourceType: patient.resourceType, id: patient.id }];
    const bundle = createBundle([encounter], { type: 'batch', id: 'batch', existingTargets });
    assert.throws(() => exportFHIRJSON(bundle), FhirExportError);
    assert.deepEqual(JSON.parse(exportFHIRJSON(bundle, { existingTargets })), bundle);
    assert.deepEqual(
      parseLines(exportFHIRNDJSON(bundle, { existingTargets, bundleMode: 'entries' })),
      bundle.entry?.map((entry) => entry.resource),
    );
  });
  it('rejects invalid resources and exposes their structured reports', () => {
    const fixture = createInvalidFHIRResource(basic().patient, 'invalid-birth-date');
    let caughtError: unknown;

    try {
      exportFHIRJSON(fixture.fixture);
    } catch (error) {
      caughtError = error;
    }

    if (!(caughtError instanceof FhirExportError)) {
      throw new Error('Expected FhirExportError.');
    }

    assert.isTrue(caughtError.report.issues.some((issue) => issue.code === 'INVALID_DATE'));
    assert.throws(() => exportFHIRNDJSON(fixture.fixture), FhirExportError);
    assert.deepEqual(
      JSON.parse(exportFHIRJSON(fixture.fixture, { allowInvalid: true })),
      fixture.fixture,
    );
    assert.deepEqual(parseLines(exportFHIRNDJSON(fixture.fixture, { allowInvalid: true })), [
      fixture.fixture,
    ]);
  });
  it('requires explicit opt-in for invalid datasets and Bundles', () => {
    const { resources } = basic();
    const dataset = createInvalidFHIRDataset(resources, 'duplicate-resource');
    const bundle = createInvalidFHIRBundle(
      createBundle(resources, { type: 'transaction', id: 'tx' }),
      'missing-bundle-request',
    );
    assert.throws(() => exportFHIRNDJSON(dataset.fixture), FhirExportError);
    assert.throws(() => exportFHIRJSON(bundle.fixture), FhirExportError);
    assert.deepEqual(
      parseLines(exportFHIRNDJSON(dataset.fixture, { allowInvalid: true })),
      dataset.fixture,
    );
    assert.deepEqual(
      JSON.parse(exportFHIRJSON(bundle.fixture, { allowInvalid: true })),
      bundle.fixture,
    );
  });
  it('rejects result wrappers, nested Bundles in datasets and non-resource arrays', () => {
    const { patient } = basic();
    const invalid = createInvalidFHIRResource(patient, 'missing-id');
    for (const value of [
      invalid,
      { resources: [patient] },
      [patient, {}],
      [createBundle([patient], { type: 'collection', id: 'b' })],
    ]) {
      assert.throws(() => exportFHIRJSON(value, { allowInvalid: true }), TypeError);
    }
  });
  it('never silently serializes non-JSON data even when invalid fixtures are permitted', () => {
    const { patient } = basic();
    const cycle = { ...patient, extra: {} as Record<string, unknown> };
    cycle.extra.self = cycle;
    const sparse = new Array<unknown>(3);
    sparse[0] = patient;
    sparse[2] = patient;
    for (const value of [NaN, Infinity, undefined, null, 1n, () => 1, new Date(0), cycle, sparse]) {
      assert.throws(
        () => exportFHIRJSON({ ...patient, extra: value }, { allowInvalid: true }),
        TypeError,
      );
    }
  });
  it('rejects accessor, hidden and symbol fields and custom array properties', () => {
    const { patient } = basic();
    let accessed = false;
    const accessor = Object.defineProperty({ ...patient }, 'extra', {
      enumerable: true,
      get() {
        accessed = true;
        return 1;
      },
    });
    const hidden = Object.defineProperty({ ...patient }, 'extra', { value: 1 });
    const symbol = { ...patient, [Symbol('extra')]: 1 };
    const array = Object.assign([patient], { extra: 1 });
    for (const value of [accessor, hidden, symbol, array])
      assert.throws(() => exportFHIRJSON(value, { allowInvalid: true }), TypeError);
    assert.equal(accessed, false);
  });
  it('rejects invalid options and inappropriate entry extraction', () => {
    const { patient } = basic();
    assert.throws(
      () => exportFHIRJSON(patient, { pretty: 'yes' } as unknown as { pretty: boolean }),
      TypeError,
    );
    assert.throws(() => exportFHIRNDJSON(patient, { bundleMode: 'entries' }), TypeError);
    assert.throws(() => exportFHIRJSON(patient, { existingTargets: [] }), TypeError);
    assert.throws(
      () =>
        exportFHIRNDJSON(patient, { allowInvalid: 'yes' } as unknown as { allowInvalid: boolean }),
      TypeError,
    );
  });
  it('preserves Unicode and escaped line breaks and leaves frozen input unchanged', () => {
    const { patient } = basic();
    const changed = Object.freeze({
      ...patient,
      name: [{ ...patient.name[0], family: 'Korošec 🩺\nŽ' }],
    });
    const before = JSON.stringify(changed);
    const encoded = exportFHIRNDJSON(changed);
    assert.equal(encoded.split('\n').length, 2);
    assert.deepEqual(parseLines(encoded), [changed]);
    assert.equal(JSON.stringify(changed), before);
  });
});
