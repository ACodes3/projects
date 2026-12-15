import { assert, describe, it } from 'vitest';
import {
  FhirFaker,
  createBundle,
  createDocumentBundle,
  createFhirReference,
  createSyntheticMeta,
  FHIR_SYNTHETIC_BASE,
  validateFHIRResource,
  validateFHIRDataset,
  validateFHIRBundle,
  mapClinicalNote,
} from '../src/index.js';
import type { FhirValidationCode, FhirValidationReport } from '../src/index.js';

const options = { seed: 42, locale: 'sl', referenceDate: '2026-12-09' } as const;
const faker = () => new FhirFaker(options);
const clinical = () => faker().clinicalPatient();
function fixture() {
  const generator = faker();
  const patient = generator.patient();
  const encounter = generator.encounter(patient, { status: 'finished' });
  const observation = generator.observation(patient, { encounter, code: 'HK-OBS-001', value: 80 });
  return {
    generator,
    patient,
    encounter,
    observation,
    resources: [patient, encounter, observation],
  };
}
function valid(result: FhirValidationReport): void {
  assert.equal(result.valid, true, JSON.stringify(result.issues));
  assert.equal(result.errorCount, 0);
}
function invalid(result: FhirValidationReport, code: FhirValidationCode, suffix?: string): void {
  assert.equal(result.valid, false);
  assert.ok(
    result.issues.some(
      (issue) =>
        issue.severity === 'error' &&
        issue.code === code &&
        (suffix === undefined || issue.path.endsWith(suffix)),
    ),
    JSON.stringify(result.issues),
  );
  assert.equal(
    result.errorCount,
    result.issues.filter((issue) => issue.severity === 'error').length,
  );
}
function documentFixture() {
  const { patient, observation, encounter, resources } = fixture();
  const author = {
    resourceType: 'Organization' as const,
    id: 'ORG-explicit-test-author',
    meta: createSyntheticMeta(),
    name: 'Explicit synthetic author',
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
          text: 'Č, š, ž and <escaped> & text',
          entries: [createFhirReference(observation), createFhirReference(encounter)],
        },
      ],
    },
  });
}

describe('FHIR resource validation', () => {
  it('accepts a generated Patient and independent fixtures without demanding their targets', () => {
    const { generator, patient, encounter, observation } = fixture();
    const condition = generator.condition(patient, { encounter });
    const allergy = generator.allergyIntolerance(patient, { code: 'HK-ALG-001' });
    const medication = generator.medicationRequest(patient, {
      code: 'HK-MED-003',
      encounter,
      condition,
    });
    for (const resource of [patient, encounter, observation, condition, allergy, medication]) {
      const report = validateFHIRResource(resource);
      valid(report);
      assert.equal(report.scope, 'resource');
      assert.equal(report.resourceCount, 1);
    }
  });
  it('returns structured errors for arbitrary invalid inputs, cycles, sparse arrays and accessors', () => {
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    const getter = Object.defineProperty({}, 'resourceType', {
      enumerable: true,
      get() {
        throw new Error('must not execute');
      },
    });
    for (const input of [
      null,
      undefined,
      NaN,
      Infinity,
      Symbol('x'),
      3n,
      new Date(),
      cyclic,
      getter,
      Array(1),
    ])
      invalid(validateFHIRResource(input), 'INVALID_JSON');
    invalid(validateFHIRResource(42), 'TYPE');
    invalid(
      validateFHIRResource({ resourceType: 'MedicationStatement', id: 'reserved' }),
      'UNSUPPORTED_RESOURCE',
    );
    invalid(validateFHIRDataset({}), 'TYPE');
  });
  it('reports missing fields, invalid IDs, invalid calendar dates and unknown fields with paths', () => {
    const { patient } = fixture();
    const { name, ...withoutName } = patient;
    assert.ok(name.length > 0);
    const result = validateFHIRResource({
      ...withoutName,
      id: 'bad/id',
      birthDate: '2026-02-30',
      bogus: 1,
    });
    invalid(result, 'REQUIRED', '.name');
    invalid(result, 'INVALID_ID', '.id');
    invalid(result, 'INVALID_DATE', '.birthDate');
    invalid(result, 'UNSUPPORTED_FIELD', '.bogus');
  });
  it('requires synthetic markers, valid business identities and nonempty generated arrays', () => {
    const { patient } = fixture();
    invalid(
      validateFHIRResource({
        ...patient,
        meta: { tag: [{ system: 'urn:test', code: 'not-synthetic' }] },
      }),
      'INVALID_CODE',
      '.meta.tag',
    );
    invalid(
      validateFHIRResource({
        ...patient,
        identifier: [{ system: patient.identifier[0]?.system, value: 'unrelated' }],
      }),
      'INVALID_ID',
      '.identifier',
    );
    invalid(validateFHIRResource({ ...patient, name: [] }), 'CARDINALITY', '.name');
  });
  it('checks resource reference syntax and field-specific target types', () => {
    const { observation, encounter, patient } = fixture();
    invalid(
      validateFHIRResource({
        ...observation,
        subject: { reference: `Patient/${patient.id}`, type: 'Encounter' },
      }),
      'INVALID_REFERENCE',
      '.subject',
    );
    invalid(
      validateFHIRResource({ ...observation, subject: createFhirReference(encounter) }),
      'REFERENCE_TYPE',
      '.subject',
    );
    invalid(
      validateFHIRResource({
        ...observation,
        subject: { reference: 'https://external.invalid/Patient/1', type: 'Patient' },
      }),
      'INVALID_REFERENCE',
      '.subject',
    );
  });
  it('checks required code membership and quantity system and code consistency', () => {
    const { observation } = fixture();
    invalid(
      validateFHIRResource({
        ...observation,
        code: { coding: [{ system: 'http://loinc.org', code: 'wrong' }] },
      }),
      'INVALID_CODE',
      '.code',
    );
    invalid(
      validateFHIRResource({
        ...observation,
        valueQuantity: { value: 80, unit: 'bpm', system: 'http://unitsofmeasure.org', code: 'kg' },
      }),
      'INVALID_QUANTITY',
      '.valueQuantity',
    );
  });
  it('checks mutually exclusive observation value choices', () => {
    const { observation } = fixture();
    invalid(
      validateFHIRResource({ ...observation, valueString: 'conflicting value' }),
      'INVALID_CHOICE',
    );
    invalid(
      validateFHIRResource({ ...observation, dataAbsentReason: { text: 'missing' } }),
      'INVALID_CHOICE',
    );
  });
  it('checks independent and paired blood pressure components', () => {
    const generator = faker();
    const patient = generator.patient();
    const independent = generator.observation(patient, { code: 'HK-OBS-002' });
    valid(validateFHIRResource(independent));
    const pair = clinical().resources.find(
      (r) => r.resourceType === 'Observation' && 'component' in r && r.component !== undefined,
    );
    assert.ok(
      pair?.resourceType === 'Observation' && 'component' in pair && pair.component !== undefined,
    );
    const first = pair.component[0],
      second = pair.component[1];
    assert.ok(first && second);
    valid(validateFHIRResource(pair));
    invalid(
      validateFHIRResource({ ...pair, component: [second, first] }),
      'BLOOD_PRESSURE',
      '.component',
    );
    invalid(
      validateFHIRResource({
        ...pair,
        component: [
          {
            ...first,
            valueQuantity: {
              value: 20,
              unit: 'mmHg',
              system: 'http://unitsofmeasure.org',
              code: 'mm[Hg]',
            },
          },
          second,
        ],
      }),
      'BLOOD_PRESSURE',
      '.component',
    );
    invalid(
      validateFHIRResource({
        ...pair,
        component: [
          {
            ...first,
            dataAbsentReason: {
              coding: [
                {
                  system: 'http://terminology.hl7.org/CodeSystem/data-absent-reason',
                  code: 'unknown',
                },
              ],
            },
          },
          second,
        ],
      }),
      'INVALID_CHOICE',
    );
  });
  it('checks encounter and condition chronology and modeled status consistency', () => {
    const { generator, patient, encounter } = fixture();
    invalid(
      validateFHIRResource({ ...encounter, period: { start: '2026-01-02', end: '2026-01-01' } }),
      'CHRONOLOGY',
      '.period',
    );
    invalid(validateFHIRResource({ ...encounter, status: 'in-progress' }), 'CHRONOLOGY', '.period');
    const condition = generator.condition(patient);
    invalid(
      validateFHIRResource({
        ...condition,
        onsetDateTime: '2026-12-09',
        recordedDate: '2026-12-08',
      }),
      'CHRONOLOGY',
      '.recordedDate',
    );
    invalid(
      validateFHIRResource({ ...condition, abatementDateTime: '2026-12-09' }),
      'CHRONOLOGY',
      '.abatementDateTime',
    );
  });
  it('checks laboratory interval order, interpretation and report time', () => {
    const lab = clinical().resources.find(
      (r) => r.resourceType === 'Observation' && 'referenceRange' in r,
    );
    assert.ok(lab?.resourceType === 'Observation' && 'referenceRange' in lab);
    const range = lab.referenceRange[0];
    assert.ok(range);
    invalid(
      validateFHIRResource({
        ...lab,
        referenceRange: [{ ...range, low: { ...range.low, value: range.high.value + 1 } }],
      }),
      'LAB_RANGE',
      '.referenceRange',
    );
    const expected =
      lab.valueQuantity.value < range.low.value
        ? 'L'
        : lab.valueQuantity.value > range.high.value
          ? 'H'
          : 'N';
    invalid(
      validateFHIRResource({
        ...lab,
        interpretation: [
          {
            coding: [
              {
                system: 'http://terminology.hl7.org/CodeSystem/v3-ObservationInterpretation',
                code: expected === 'H' ? 'L' : 'H',
              },
            ],
          },
        ],
      }),
      'LAB_INTERPRETATION',
      '.interpretation',
    );
    invalid(
      validateFHIRResource({ ...lab, issued: '1900-01-01T00:00:00Z' }),
      'CHRONOLOGY',
      '.issued',
    );
  });
  it('checks modeled medication dosage and positive vaccine dose number', () => {
    const source = clinical();
    const medication = source.resources.find((r) => r.resourceType === 'MedicationRequest');
    const immunization = source.resources.find((r) => r.resourceType === 'Immunization');
    assert.ok(
      medication?.resourceType === 'MedicationRequest' &&
        immunization?.resourceType === 'Immunization',
    );
    const dosage = medication.dosageInstruction?.[0];
    assert.ok(dosage);
    const dose = dosage.doseAndRate[0];
    assert.ok(dose);
    invalid(
      validateFHIRResource({
        ...medication,
        dosageInstruction: [
          { ...dosage, doseAndRate: [{ doseQuantity: { ...dose.doseQuantity, value: 0 } }] },
        ],
      }),
      'INVALID_QUANTITY',
    );
    invalid(
      validateFHIRResource({ ...immunization, protocolApplied: [{ doseNumberPositiveInt: 0 }] }),
      'TYPE',
      '.doseNumberPositiveInt',
    );
  });
  it('checks family onset choices and social-history value types', () => {
    const source = clinical();
    const family = source.resources.find((r) => r.resourceType === 'FamilyMemberHistory');
    const social = source.resources.find(
      (r) => r.resourceType === 'Observation' && 'valueString' in r,
    );
    assert.ok(
      family?.resourceType === 'FamilyMemberHistory' && social?.resourceType === 'Observation',
    );
    const entry = family.condition[0];
    assert.ok(entry);
    invalid(
      validateFHIRResource({
        ...family,
        condition: [
          {
            code: entry.code,
            onsetAge: { value: 0, unit: 'years', system: 'http://unitsofmeasure.org', code: 'a' },
          },
        ],
      }),
      'INVALID_QUANTITY',
    );
    const { valueString: old, ...rest } = social as typeof social & { valueString: string };
    assert.ok(old);
    invalid(
      validateFHIRResource({ ...rest, valueQuantity: { value: 10, unit: 'puff' } }),
      'INVALID_CHOICE',
    );
  });
  it('checks attachment base64, UTF-8 byte size, SOAP correspondence and note metadata', () => {
    const document = clinical().resources.find((r) => r.resourceType === 'DocumentReference');
    assert.ok(document?.resourceType === 'DocumentReference');
    const first = document.content[0],
      second = document.content[1];
    assert.ok(first && second);
    valid(validateFHIRResource(document));
    invalid(
      validateFHIRResource({
        ...document,
        content: [{ attachment: { ...first.attachment, data: '***=' } }, second],
      }),
      'ATTACHMENT',
    );
    invalid(
      validateFHIRResource({
        ...document,
        content: [{ attachment: { ...first.attachment, size: first.attachment.size + 1 } }, second],
      }),
      'ATTACHMENT',
    );
    const altered = Buffer.from('Altered SOAP text Č', 'utf8');
    invalid(
      validateFHIRResource({
        ...document,
        content: [
          {
            attachment: {
              ...first.attachment,
              data: altered.toString('base64'),
              size: altered.length,
            },
          },
          second,
        ],
      }),
      'ATTACHMENT',
    );
    invalid(validateFHIRResource({ ...document, description: 'Unspecified author' }), 'ATTACHMENT');
  });
});

describe('FHIR dataset validation', () => {
  it('validates a closed graph and preserves frozen input and deterministic reports', () => {
    const { resources } = fixture();
    const before = JSON.stringify(resources);
    const freeze = (value: unknown): void => {
      if (value !== null && typeof value === 'object') {
        for (const child of Object.values(value)) freeze(child);
        Object.freeze(value);
      }
    };
    freeze(resources);
    const first = validateFHIRDataset(resources);
    valid(first);
    assert.equal(first.scope, 'dataset');
    assert.equal(first.resourceCount, 3);
    assert.equal(first.referenceCount, 3);
    assert.deepEqual(validateFHIRDataset(resources), first);
    assert.equal(JSON.stringify(resources), before);
    valid(validateFHIRDataset([]));
  });
  it('rejects duplicate logical identities and unresolved references with resource paths', () => {
    const { patient, observation, resources } = fixture();
    invalid(validateFHIRDataset([...resources, patient]), 'DUPLICATE_ID', '$[3].id');
    const result = validateFHIRDataset([observation]);
    invalid(result, 'UNRESOLVED_REFERENCE', '.subject');
    assert.deepEqual(
      result.issues.find((issue) => issue.code === 'UNRESOLVED_REFERENCE')?.resource,
      { resourceType: 'Observation', id: observation.id },
    );
  });
  it('rejects cross-patient references even when all referenced identities resolve', () => {
    const { generator, patient, encounter, observation } = fixture();
    const other = generator.patient();
    const result = validateFHIRDataset([
      patient,
      encounter,
      other,
      { ...observation, subject: createFhirReference(other, 'absolute') },
    ]);
    invalid(result, 'PATIENT_MISMATCH', '.encounter');
  });
  it('rejects clinical events outside encounter and patient dates', () => {
    const { patient, encounter, observation } = fixture();
    invalid(
      validateFHIRDataset([
        patient,
        encounter,
        { ...observation, effectiveDateTime: '0001-01-01' },
      ]),
      'CHRONOLOGY',
    );
    invalid(
      validateFHIRDataset([
        patient,
        { ...encounter, status: 'planned', period: { start: encounter.period.start } },
        observation,
      ]),
      'ENCOUNTER_MISMATCH',
    );
  });
  it('checks laboratory report panel membership and linked specimen identity', () => {
    const source = clinical();
    const report = source.resources.find((r) => r.resourceType === 'DiagnosticReport');
    assert.ok(report?.resourceType === 'DiagnosticReport');
    const changed = { ...report, result: report.result.slice(1) };
    invalid(
      validateFHIRDataset(source.resources.map((r) => (r.id === report.id ? changed : r))),
      'LAB_RELATIONSHIP',
      '.result',
    );
  });
  it('checks BMI derivation and duplicate reference aliases', () => {
    const source = clinical();
    const bmi = source.resources.find(
      (r) => r.resourceType === 'Observation' && 'derivedFrom' in r && r.derivedFrom !== undefined,
    );
    assert.ok(
      bmi?.resourceType === 'Observation' &&
        'derivedFrom' in bmi &&
        bmi.derivedFrom !== undefined &&
        bmi.valueQuantity !== undefined,
    );
    invalid(
      validateFHIRDataset(
        source.resources.map((r) =>
          r.id === bmi.id ? { ...bmi, valueQuantity: { ...bmi.valueQuantity, value: 500 } } : r,
        ),
      ),
      'INVALID_QUANTITY',
      '.derivedFrom',
    );
    const first = bmi.derivedFrom[0];
    assert.ok(first);
    const [resourceType, id] = first.reference.split('/');
    invalid(
      validateFHIRResource({
        ...bmi,
        derivedFrom: [
          first,
          { type: resourceType, reference: `${FHIR_SYNTHETIC_BASE}/${resourceType}/${id}` },
        ],
      }),
      'DUPLICATE_REFERENCE',
    );
  });
  it('accepts a standalone partial SOAP note referencing one source pressure component', () => {
    const result = clinical();
    const note = result.source.clinicalNotes.find((entry) =>
      entry.observationIds.some((id) =>
        result.source.observations.some(
          (measurement) => measurement.id === id && measurement.code === 'HK-OBS-002',
        ),
      ),
    );
    assert.ok(note);
    const pressure = result.source.observations.find(
      (measurement) =>
        note.observationIds.includes(measurement.id) && measurement.code === 'HK-OBS-002',
    );
    assert.ok(pressure);
    const partial = mapClinicalNote({ ...note, observationIds: [pressure.id] }, result.source);
    valid(validateFHIRResource(partial));
    valid(
      validateFHIRDataset(
        result.resources.map((resource) => (resource.id === partial.id ? partial : resource)),
      ),
    );
  });
  it('rejects loss of source SOAP observation links even when other links resolve', () => {
    const source = clinical();
    const document = source.resources.find((r) => r.resourceType === 'DocumentReference');
    assert.ok(document?.resourceType === 'DocumentReference');
    const related = document.context.related;
    assert.ok(related);
    const index = related.findIndex((link) => link.type === 'Observation');
    assert.ok(index >= 0);
    const changed = {
      ...document,
      context: { ...document.context, related: related.filter((_, i) => i !== index) },
    };
    invalid(
      validateFHIRDataset(source.resources.map((r) => (r.id === document.id ? changed : r))),
      'ATTACHMENT',
      '.context.related',
    );
  });
});

describe('FHIR Bundle validation', () => {
  it('accepts collection and both transaction methods; checks request and fullUrl mismatches', () => {
    const { resources } = fixture();
    for (const mode of ['relative', 'absolute'] as const)
      valid(
        validateFHIRBundle(
          createBundle(resources, { type: 'collection', id: 'collection', referenceMode: mode }),
        ),
      );
    for (const method of ['PUT', 'POST'] as const)
      valid(
        validateFHIRBundle(
          createBundle(resources, { type: 'transaction', id: 'transaction', method }),
        ),
      );
    const collection = createBundle(resources, { type: 'collection', id: 'collection' });
    const first = collection.entry?.[0];
    assert.ok(first);
    invalid(
      validateFHIRBundle({
        ...collection,
        entry: [
          { ...first, fullUrl: `${first.fullUrl}/_history/1` },
          ...(collection.entry ?? []).slice(1),
        ],
      }),
      'BUNDLE_FULL_URL',
      '.fullUrl',
    );
    invalid(
      validateFHIRBundle({
        ...collection,
        entry: [
          { ...first, request: { method: 'PUT', url: 'Patient/x' } },
          ...(collection.entry ?? []).slice(1),
        ],
      }),
      'BUNDLE_REQUEST',
      '.request',
    );
    invalid(
      validateFHIRBundle({ ...collection, entry: [first, first] }),
      'BUNDLE_FULL_URL',
      '.fullUrl',
    );
  });
  it('requires transaction request metadata and POST entry fullUrl references', () => {
    const { resources, patient, encounter, observation } = fixture();
    const post = createBundle(resources, { type: 'transaction', id: 'post', method: 'POST' });
    const first = post.entry?.[0],
      last = post.entry?.[2];
    assert.ok(first && last);
    const { request, ...withoutRequest } = first;
    assert.ok(request);
    invalid(
      validateFHIRBundle({ ...post, entry: [withoutRequest, ...(post.entry ?? []).slice(1)] }),
      'BUNDLE_REQUEST',
      '.request',
    );
    invalid(
      validateFHIRBundle({
        ...post,
        entry: [
          ...(post.entry ?? []).slice(0, 2),
          {
            ...last,
            resource: {
              ...observation,
              subject: createFhirReference(patient),
              encounter: createFhirReference(encounter),
            },
          },
        ],
      }),
      'BUNDLE_REQUEST',
      '.subject',
    );
  });
  it('distinguishes declared existing batch targets from missing and interdependent targets', () => {
    const { resources, patient, encounter, observation } = fixture();
    const batch = createBundle([observation], {
      type: 'batch',
      id: 'batch',
      existingTargets: [patient, encounter],
    });
    valid(validateFHIRBundle(batch, { existingTargets: [patient, encounter] }));
    invalid(validateFHIRBundle(batch), 'UNRESOLVED_REFERENCE');
    const transaction = createBundle(resources, { type: 'transaction', id: 'transaction' });
    invalid(validateFHIRBundle({ ...transaction, type: 'batch' }), 'BATCH_DEPENDENCY');
  });
  it('treats omitted search targets as warnings, not errors', () => {
    const { observation, patient } = fixture();
    const bundle = createBundle([observation, patient], {
      type: 'searchset',
      id: 'search',
      self: `${FHIR_SYNTHETIC_BASE}/Observation`,
      total: 3,
      search: [{ target: patient, mode: 'include' }],
    });
    const result = validateFHIRBundle(bundle);
    valid(result);
    assert.equal(result.warningCount, 1);
    assert.equal(result.issues[0]?.code, 'SEARCH_TARGET_NOT_INCLUDED');
    invalid(validateFHIRBundle({ ...bundle, total: 0 }), 'BUNDLE_SEARCH', '.total');
    invalid(validateFHIRBundle({ ...bundle, link: [] }), 'BUNDLE_SEARCH', '.link');
  });
  it('validates Composition, explicit author, timestamp and closed document reachability', () => {
    const bundle = documentFixture();
    valid(validateFHIRBundle(bundle));
    valid(validateFHIRResource(bundle));
    const entries = bundle.entry;
    assert.ok(entries && entries.length > 1);
    const first = entries[0];
    assert.ok(first?.resource.resourceType === 'Composition');
    invalid(
      validateFHIRBundle({ ...bundle, entry: [...entries.slice(1), first] }),
      'DOCUMENT_GRAPH',
    );
    invalid(validateFHIRBundle({ ...bundle, timestamp: '2026-12-08T00:00:00Z' }), 'CHRONOLOGY');
    invalid(validateFHIRResource({ ...first.resource, author: [] }), 'CARDINALITY', '.author');
    const unused = { resourceType: 'Organization', id: 'unused', name: 'Unreferenced' };
    invalid(
      validateFHIRBundle({
        ...bundle,
        entry: [
          ...entries,
          { fullUrl: `${FHIR_SYNTHETIC_BASE}/Organization/unused`, resource: unused },
        ],
      }),
      'DOCUMENT_GRAPH',
    );
    invalid(
      validateFHIRResource({
        ...first.resource,
        text: {
          status: 'generated',
          div: '<div xmlns="http://www.w3.org/1999/xhtml"><script>bad</script></div>',
        },
      }),
      'NARRATIVE',
    );
  });
  it('accepts intentionally empty workflows and rejects explicit empty FHIR arrays', () => {
    for (const type of ['collection', 'transaction', 'batch'] as const)
      valid(validateFHIRBundle(createBundle([], { type, id: 'empty' })));
    valid(
      validateFHIRBundle(
        createBundle([], {
          type: 'searchset',
          id: 'empty-search',
          self: `${FHIR_SYNTHETIC_BASE}/Patient`,
          total: 0,
        }),
      ),
    );
    const bundle = createBundle([], { type: 'collection', id: 'empty' });
    invalid(validateFHIRBundle({ ...bundle, entry: [] }), 'CARDINALITY', '.entry');
  });
});
