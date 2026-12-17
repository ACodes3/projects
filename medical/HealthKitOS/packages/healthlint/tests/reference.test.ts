import { assert, describe, it } from 'vitest';
import { HealthLint, HEALTHLINT_REFERENCE_RULES, createHealthLint } from '../src/index.js';
const lint = new HealthLint(HEALTHLINT_REFERENCE_RULES);
const patient = { resourceType: 'Patient', id: 'A' };
const observation = (reference: string, type = 'Patient') => ({
  resourceType: 'Observation',
  id: 'O',
  subject: { reference, type },
});
describe('Reference rules', () => {
  it('registers seven new rules', () => {
    assert.equal(createHealthLint().analyze({}).ruleResults.length, 31);
  });
  it('resolves a local target', () => {
    assert.deepEqual(lint.analyze([patient, observation('Patient/A')]).issues, []);
  });
  it('allows an open dataset', () => {
    assert.deepEqual(lint.analyze(observation('Patient/B')).issues, []);
  });
  it('checks a closed dataset', () => {
    assert.equal(
      lint.analyze(observation('Patient/B'), {
        rules: { 'reference.fhir-targets': { options: { closed: true } } },
      }).issues[0]?.path,
      '/subject/reference',
    );
  });
  it('checks a resolved type', () => {
    assert.equal(
      lint.analyze([patient, observation('Patient/A', 'Encounter')]).issues[0]?.ruleId,
      'reference.fhir-type',
    );
  });
  it('checks missing contained resources', () => {
    assert.equal(lint.analyze(observation('#A')).issues[0]?.ruleId, 'reference.fhir-contained');
  });
  it('resolves contained resources', () => {
    assert.deepEqual(lint.analyze({ ...observation('#A'), contained: [patient] }).issues, []);
  });
  it('resolves URN references', () => {
    assert.deepEqual(
      lint.analyze({
        resourceType: 'Bundle',
        type: 'transaction',
        entry: [
          { fullUrl: 'urn:uuid:A', resource: patient },
          { resource: observation('urn:uuid:A') },
        ],
      }).issues,
      [],
    );
  });
  it('detects an unresolved URN', () => {
    assert.equal(
      lint.analyze({
        resourceType: 'Bundle',
        type: 'transaction',
        entry: [{ resource: observation('urn:uuid:A') }],
      }).issues[0]?.ruleId,
      'reference.fhir-bundle',
    );
  });
  it('checks configured generic keys', () => {
    assert.equal(
      lint.analyze([{ id: 'A', parent: 'B' }], {
        rules: {
          'reference.generic-keys': {
            options: { references: [{ field: 'parent', targetField: 'id' }] },
          },
        },
      }).issues[0]?.path,
      '/0/parent',
    );
  });
  it('checks missing MedMock patients', () => {
    assert.equal(
      lint.analyze({
        synthetic: true,
        patients: [{ id: 'A' }],
        encounters: [{ id: 'E', patientId: 'B' }],
      }).issues[0]?.ruleId,
      'reference.medmock-targets',
    );
  });
  it('checks cross-patient references', () => {
    assert.equal(
      lint.analyze({
        synthetic: true,
        patients: [{ id: 'A' }, { id: 'B' }],
        encounters: [{ id: 'E', patientId: 'A' }],
        observations: [{ id: 'O', patientId: 'B', encounterId: 'E' }],
      }).issues[0]?.ruleId,
      'reference.medmock-ownership',
    );
  });
});

describe('Reference boundaries', () => {
  const closed = { rules: { 'reference.fhir-targets': { options: { closed: true } } } };
  it('does not coerce generic key types', () => {
    assert.equal(
      lint.analyze([{ id: 1 }, { id: 2, parent: '1' }], {
        rules: {
          'reference.generic-keys': {
            options: { references: [{ field: 'parent', targetField: 'id' }] },
          },
        },
      }).issues.length,
      1,
    );
  });
  it('accepts a generic zero key', () => {
    assert.deepEqual(
      lint.analyze([{ id: 0 }, { parent: 0 }], {
        rules: {
          'reference.generic-keys': {
            options: { references: [{ field: 'parent', targetField: 'id' }] },
          },
        },
      }).issues,
      [],
    );
  });
  it('ignores null optional foreign keys', () => {
    assert.deepEqual(
      lint.analyze([{ parent: null }], {
        rules: {
          'reference.generic-keys': {
            options: { references: [{ field: 'parent', targetField: 'id' }] },
          },
        },
      }).issues,
      [],
    );
  });
  it('escapes generic JSON pointer tokens', () => {
    assert.equal(
      lint.analyze([{ 'a/b~c': 'X' }], {
        rules: {
          'reference.generic-keys': {
            options: { references: [{ field: 'a/b~c', targetField: 'id' }] },
          },
        },
      }).issues[0]?.path,
      '/0/a~1b~0c',
    );
  });
  it('rejects malformed configuration through rule isolation', () => {
    assert.equal(
      lint.analyze({}, { rules: { 'reference.generic-keys': { options: { references: true } } } })
        .summary.rulesFailed,
      1,
    );
  });
  it('checks type-sensitive MedMock targets', () => {
    assert.equal(
      lint.analyze({
        synthetic: true,
        patients: [{ id: 'A' }],
        encounters: [{ id: 'E', patientId: 'A' }],
        medications: [{ patientId: 'A', conditionId: 'E' }],
      }).issues[0]?.path,
      '/medications/0/conditionId',
    );
  });
  it('checks timeline target kind', () => {
    assert.equal(
      lint.analyze({
        synthetic: true,
        ruleVersion: '1',
        patient: { id: 'A' },
        timeline: { events: [{ kind: 'encounter', recordId: 'A' }] },
      }).issues[0]?.path,
      '/timeline/events/0/recordId',
    );
  });
  it('does not require missing targets in independent MedMock fixtures', () => {
    assert.deepEqual(lint.analyze({ id: 'E', patientId: 'A' }, { format: 'medmock' }).issues, []);
  });
  it('accepts identifier-only FHIR references', () => {
    assert.deepEqual(
      lint.analyze({ resourceType: 'Observation', subject: { identifier: { value: 'A' } } }, closed)
        .issues,
      [],
    );
  });
  it('leaves arbitrary external URLs unresolved', () => {
    assert.deepEqual(
      lint.analyze(observation('https://elsewhere.invalid/Patient/A'), closed).issues,
      [],
    );
  });
  it('checks synthetic absolute references in closed scope', () => {
    assert.equal(
      lint.analyze(observation('https://healthkitos.invalid/fhir/Patient/A'), closed).issues.length,
      1,
    );
  });
  it('resolves synthetic absolute references in flat data', () => {
    assert.deepEqual(
      lint.analyze([patient, observation('https://healthkitos.invalid/fhir/Patient/A')], closed)
        .issues,
      [],
    );
  });
  it('accepts conditional references without treating them as logical IDs', () => {
    assert.deepEqual(lint.analyze(observation('Patient?identifier=123'), closed).issues, []);
  });
  it('resolves specific historical versions', () => {
    assert.deepEqual(
      lint.analyze(
        [
          { ...patient, meta: { versionId: '1' } },
          { ...patient, meta: { versionId: '2' } },
          observation('Patient/A/_history/2'),
        ],
        closed,
      ).issues,
      [],
    );
  });
  it('reports an ambiguous unversioned reference', () => {
    assert.equal(
      lint.analyze([
        { ...patient, meta: { versionId: '1' } },
        { ...patient, meta: { versionId: '2' } },
        observation('Patient/A'),
      ]).issues.length,
      1,
    );
  });
  it('detects an absent historical version in closed scope', () => {
    assert.equal(
      lint.analyze(
        [{ ...patient, meta: { versionId: '1' } }, observation('Patient/A/_history/2')],
        closed,
      ).issues.length,
      1,
    );
  });
  it('accepts canonical type URLs', () => {
    assert.deepEqual(
      lint.analyze([
        patient,
        observation('Patient/A', 'http://hl7.org/fhir/StructureDefinition/Patient'),
      ]).issues,
      [],
    );
  });
  it('does not resolve contained IDs across resources', () => {
    assert.equal(
      lint.analyze([{ resourceType: 'Patient', contained: [patient] }, observation('#A')]).issues[0]
        ?.path,
      '/1/subject/reference',
    );
  });
  it('checks nested Composition section entries', () => {
    assert.equal(
      lint.analyze({
        resourceType: 'Composition',
        section: [{ entry: [{ reference: '#missing' }] }],
      }).issues[0]?.path,
      '/section/0/entry/0/reference',
    );
  });
  it('preserves evidence privacy and source immutability', () => {
    const source = observation('#sensitive');
    const before = JSON.stringify(source);
    const report = lint.analyze(source, { includeEvidence: true });
    assert.equal(JSON.stringify(source), before);
    assert.equal(JSON.stringify(report).includes('sensitive'), false);
    assert.deepEqual(report, lint.analyze(source, { includeEvidence: true }));
  });
  it('allows disabling and severity overrides', () => {
    const source = observation('#missing');
    assert.equal(
      lint.analyze(source, { rules: { 'reference.fhir-contained': { enabled: false } } }).issues
        .length,
      0,
    );
    assert.equal(
      lint.analyze(source, { rules: { 'reference.fhir-contained': { severity: 'warning' } } })
        .issues[0]?.severity,
      'warning',
    );
  });
});
