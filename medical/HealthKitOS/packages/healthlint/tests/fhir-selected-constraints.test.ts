import { assert, describe, it } from 'vitest';
import { createHealthLint } from '../src/index.js';

const lint = createHealthLint();
function findings(value: object): string[] {
  return lint
    .analyze(value)
    .issues.filter((issue) =>
      ['structure.fhir-containers', 'clinical.fhir-observation'].includes(issue.ruleId),
    )
    .map((issue) => issue.path);
}
const observation = (range: object) => ({
  resourceType: 'Observation',
  status: 'final',
  code: { text: 'Example' },
  referenceRange: [range],
});
const immunization = (dose: unknown) => ({
  resourceType: 'Immunization',
  protocolApplied: [{ doseNumberPositiveInt: dose }],
});
const document = (data: unknown) => ({
  resourceType: 'DocumentReference',
  content: [{ attachment: { data } }],
});
const narrative = (div: string) => ({
  resourceType: 'Composition',
  text: { status: 'generated', div },
});

describe('Selected R4 field constraints', () => {
  for (const [resourceType, status] of Object.entries({
    Encounter: 'triaged',
    MedicationRequest: 'draft',
    Observation: 'corrected',
    DiagnosticReport: 'appended',
    Specimen: 'unsatisfactory',
    Procedure: 'not-done',
    Immunization: 'not-done',
    FamilyMemberHistory: 'health-unknown',
    DocumentReference: 'superseded',
    Composition: 'amended',
  })) {
    it(`accepts ${resourceType} ${status} and rejects invalid status`, () => {
      assert.deepEqual(findings({ resourceType, status }), []);
      assert.deepEqual(findings({ resourceType, status: 'invalid-status' }), ['/status']);
    });
  }
  it('does not close unmodeled status sets or require missing status', () => {
    assert.deepEqual(findings({ resourceType: 'CarePlan', status: 'active' }), []);
    assert.deepEqual(findings({ resourceType: 'Observation' }), []);
  });
  for (const dose of [0, -1, 1.5, 2147483648, '1', null])
    it(`rejects positiveInt ${dose}`, () =>
      assert.deepEqual(findings(immunization(dose)), ['/protocolApplied/0/doseNumberPositiveInt']));
  it('accepts positiveInt boundaries and string choice', () => {
    assert.deepEqual(findings(immunization(1)), []);
    assert.deepEqual(findings(immunization(2147483647)), []);
    assert.deepEqual(
      findings({
        resourceType: 'Immunization',
        protocolApplied: [{ doseNumberString: 'booster' }],
      }),
      [],
    );
  });
  it('checks series dose positiveInt', () =>
    assert.deepEqual(
      findings({ resourceType: 'Immunization', protocolApplied: [{ seriesDosesPositiveInt: 0 }] }),
      ['/protocolApplied/0/seriesDosesPositiveInt'],
    ));
  for (const data of ['not-base64!', 'a', 'AAAA=', '====', '', 1])
    it(`rejects attachment ${data}`, () =>
      assert.deepEqual(findings(document(data)), ['/content/0/attachment/data']));
  for (const data of ['AA==', 'AAA=', 'AAAA', 'AA\n==', '/w=='])
    it(`accepts binary attachment ${data}`, () => assert.deepEqual(findings(document(data)), []));
  it('accepts URL-only attachment', () =>
    assert.deepEqual(
      findings({
        resourceType: 'DocumentReference',
        content: [{ attachment: { url: 'https://example.invalid/a' } }],
      }),
      [],
    ));
  it('accepts XHTML namespace and prefixed root', () => {
    assert.deepEqual(
      findings(narrative('<div xmlns="http://www.w3.org/1999/xhtml"><p>Text</p></div>')),
      [],
    );
    assert.deepEqual(
      findings(narrative('<x:div xmlns:x="http://www.w3.org/1999/xhtml">Text</x:div>')),
      [],
    );
  });
  for (const div of [
    '<div>text</div>',
    '<p xmlns="http://www.w3.org/1999/xhtml">text</p>',
    '<div xmlns="http://www.w3.org/1999/xhtml">text',
  ])
    it(`rejects envelope ${div}`, () => assert.deepEqual(findings(narrative(div)), ['/text/div']));
  it('checks nested Composition sections', () =>
    assert.deepEqual(
      findings({
        resourceType: 'Composition',
        section: [{ section: [{ text: { status: 'generated', div: 'bad' } }] }],
      }),
      ['/section/0/section/0/text/div'],
    ));
  it('checks reversed comparable ranges', () =>
    assert.deepEqual(
      findings(observation({ low: { value: 2, unit: 'mg' }, high: { value: 1, unit: 'mg' } })),
      ['/referenceRange/0/low/value'],
    ));
  it('accepts equal, one-sided and differently coded bounds', () => {
    for (const range of [
      { low: { value: 1 }, high: { value: 1 } },
      { low: { value: 2 } },
      { low: { value: 2, unit: 'mg' }, high: { value: 1, unit: 'g' } },
      {
        low: { value: 2, system: 'http://unitsofmeasure.org', code: 'mg' },
        high: { value: 1, system: 'http://unitsofmeasure.org', code: 'g' },
      },
    ])
      assert.deepEqual(findings(observation(range)), []);
  });
  it('checks component ranges', () =>
    assert.deepEqual(
      findings({
        resourceType: 'Observation',
        component: [{ referenceRange: [{ low: { value: 2 }, high: { value: 1 } }] }],
      }),
      ['/component/0/referenceRange/0/low/value'],
    ));
  it('preserves Bundle representation parity and record index', () => {
    const bundle = {
      resourceType: 'Bundle',
      type: 'collection',
      entry: [{ resource: immunization(0) }],
    };
    const report = lint.analyze(bundle);
    assert.deepEqual(lint.analyze(JSON.stringify(bundle), { encoding: 'ndjson' }), report);
    assert.equal(
      report.issues.find((issue) => issue.path.endsWith('/doseNumberPositiveInt'))?.recordIndex,
      0,
    );
  });
});
