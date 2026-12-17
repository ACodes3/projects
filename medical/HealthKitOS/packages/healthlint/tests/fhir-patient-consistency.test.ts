import { assert, describe, it } from 'vitest';
import { HealthLint, HEALTHLINT_REFERENCE_RULES } from '../src/index.js';

const lint = new HealthLint(HEALTHLINT_REFERENCE_RULES);
const patient = (id: string) => ({ resourceType: 'Patient', id });
const ref = (reference: string) => ({ reference });
const encounter = (subject = 'Patient/A') => ({
  resourceType: 'Encounter',
  id: 'E',
  subject: ref(subject),
});
const clinical = (subject = 'Patient/B', link = 'Encounter/E', resourceType = 'Observation') => ({
  resourceType,
  id: 'O',
  subject: ref(subject),
  encounter: ref(link),
});
const graph = (subject = 'Patient/B', link = 'Encounter/E', resourceType = 'Observation') => [
  patient('A'),
  patient('B'),
  encounter(),
  clinical(subject, link, resourceType),
];
const issues = (value: unknown) =>
  lint
    .analyze(value)
    .issues.filter(
      (issue) => issue.message === 'Encounter and clinical resource reference different patients.',
    );
const bundle = (resources: readonly object[]) => ({
  resourceType: 'Bundle',
  type: 'collection',
  entry: resources.map((resource) => ({ resource })),
});

describe('FHIR encounter patient consistency', () => {
  for (const resourceType of [
    'Observation',
    'Condition',
    'Procedure',
    'MedicationRequest',
    'DiagnosticReport',
  ]) {
    it(`detects a mismatch for ${resourceType}`, () => {
      const findings = issues(graph('Patient/B', 'Encounter/E', resourceType));
      assert.equal(findings.length, 1);
      assert.equal(findings[0]?.ruleId, 'reference.fhir-type');
      assert.equal(findings[0]?.path, '/3/encounter/reference');
      assert.equal(findings[0]?.recordIndex, 3);
    });
  }
  it('accepts matching patients', () => assert.deepEqual(issues(graph('Patient/A')), []));
  it('accepts mixed relative and synthetic absolute aliases', () =>
    assert.deepEqual(issues(graph('https://healthkitos.invalid/fhir/Patient/A')), []));
  it('skips missing patients', () => assert.deepEqual(issues(graph('Patient/C')), []));
  it('skips missing encounters', () =>
    assert.deepEqual(issues(graph('Patient/B', 'Encounter/X')), []));
  it('skips ambiguous patients', () => assert.deepEqual(issues([...graph(), patient('B')]), []));
  it('skips ambiguous encounters', () => assert.deepEqual(issues([...graph(), encounter()]), []));
  it('skips identifier-only subjects', () =>
    assert.deepEqual(
      issues([...graph().slice(0, 3), { ...clinical(), subject: { identifier: { value: 'B' } } }]),
      [],
    ));
  it('skips non-patient subjects', () =>
    assert.deepEqual(issues([...graph('Group/G'), { resourceType: 'Group', id: 'G' }]), []));
  it('skips unsupported resource types', () =>
    assert.deepEqual(issues(graph('Patient/B', 'Encounter/E', 'Basic')), []));
  it('skips conflicting declared reference types', () =>
    assert.deepEqual(
      issues([
        ...graph().slice(0, 3),
        { ...clinical(), subject: { reference: 'Patient/B', type: 'Group' } },
      ]),
      [],
    ));
  it('accepts historical versions of the same patient', () =>
    assert.deepEqual(
      issues([
        { ...patient('A'), meta: { versionId: '1' } },
        { ...patient('A'), meta: { versionId: '2' } },
        encounter('Patient/A/_history/1'),
        clinical('Patient/A/_history/2'),
      ]),
      [],
    ));
  it('reports Bundle entry paths', () =>
    assert.equal(issues(bundle(graph()))[0]?.path, '/entry/3/resource/encounter/reference'));
  it('preserves independent Bundle scopes', () =>
    assert.deepEqual(
      issues([bundle([patient('A'), encounter()]), bundle([patient('B'), clinical()])]),
      [],
    ));
  it('resolves Bundle URNs', () => {
    const value = {
      resourceType: 'Bundle',
      type: 'transaction',
      entry: [
        patient('A'),
        patient('B'),
        encounter('urn:uuid:A'),
        clinical('urn:uuid:B', 'urn:uuid:E'),
      ].map((resource, index) => ({
        resource,
        fullUrl: `urn:uuid:${['A', 'B', 'E', 'O'][index]}`,
      })),
    };
    assert.equal(issues(value).length, 1);
  });
  it('resolves contained encounter and patients', () => {
    const value = {
      ...clinical('#B', '#E'),
      contained: [patient('A'), patient('B'), encounter('#A')],
    };
    assert.equal(issues(value).length, 1);
  });
  it('does not equate contained patients with identical local IDs in different owners', () => {
    const value = [
      { ...encounter('#A'), contained: [patient('A')] },
      { ...clinical('#A'), contained: [patient('A')] },
    ];
    assert.equal(issues(value).length, 1);
  });
  it('preserves source and deterministic diagnostics', () => {
    const value = graph();
    const before = JSON.stringify(value);
    assert.deepEqual(issues(value), issues(value));
    assert.equal(JSON.stringify(value), before);
  });
  it('respects rule disabling', () =>
    assert.deepEqual(
      lint.analyze(graph(), { rules: { 'reference.fhir-type': { enabled: false } } }).issues,
      [],
    ));
});
