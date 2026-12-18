import { assert, describe, it } from 'vitest';
import { createHealthLint, HealthLint, HEALTHLINT_TEMPORAL_RULES } from '../src/index.js';
import type { HealthLintOptions } from '../src/index.js';

const lint = new HealthLint(HEALTHLINT_TEMPORAL_RULES);
const generic = (kind = 'day', field = 'date'): HealthLintOptions => ({
  rules: { 'temporal.generic-fields': { options: { fields: [{ field, kind }] } } },
});
const order: HealthLintOptions = {
  rules: { 'temporal.generic-order': { options: { pairs: [{ start: 'start', end: 'end' }] } } },
};
const observation = (value: unknown) => ({ resourceType: 'Observation', effectiveDateTime: value });
const period = (start: unknown, end: unknown) => ({
  resourceType: 'Encounter',
  period: { start, end },
});
const med = (source: object) => ({ ...source, synthetic: true });
const clinical = (source: object) =>
  med({
    patient: { id: 'P', birthDate: '2000-01-01', referenceDate: '2024-12-31' },
    ruleVersion: '1',
    ...source,
  });
function findings(source: unknown, options?: HealthLintOptions): string[] {
  const report = lint.analyze(source, options);
  assert.equal(report.summary.rulesFailed, 0);
  return report.issues.map((issue) => `${issue.ruleId}:${issue.path}`);
}
describe('Temporal validation', () => {
  it('registers the seven immutable temporal rules before custom rules', () => {
    assert.equal(HEALTHLINT_TEMPORAL_RULES.length, 7);
    assert.ok(Object.isFrozen(HEALTHLINT_TEMPORAL_RULES));
    const ids = createHealthLint()
      .analyze({})
      .ruleResults.map((result) => result.ruleId);
    assert.equal(ids.length, 46);
    assert.deepEqual(
      ids.slice(-22, -15),
      HEALTHLINT_TEMPORAL_RULES.map((rule) => rule.id),
    );
  });
  for (const date of [
    '0001-01-01',
    '0099-12-31',
    '1600-02-29',
    '2000-02-29',
    '2024-02-29',
    '9999-12-31',
  ]) {
    it(`accepts Gregorian date ${date}`, () => assert.deepEqual(findings({ date }, generic()), []));
  }
  for (const date of [
    '0000-01-01',
    '1900-02-29',
    '2023-02-29',
    '2024-04-31',
    '2024-00-01',
    '2024-13-01',
    '2024-01-00',
    '2024-01-32',
    '2024-2-01',
    '2024',
    '2024-01',
    '2024-01-01\n',
    ' 2024-01-01',
    '',
  ]) {
    it(`rejects invalid full date ${JSON.stringify(date)}`, () =>
      assert.deepEqual(findings({ date }, generic()), ['temporal.generic-fields:/date']));
  }
  it('does not infer generic field semantics', () =>
    assert.deepEqual(findings({ date: 'not a date' }), []));
  it('ignores absent and null values for completeness rules', () =>
    assert.deepEqual(findings([{}, { date: null }], generic()), []));
  it('checks CSV values without coercion', () =>
    assert.deepEqual(findings('date,label\n2024-02-29,A\n2023-02-29,B', generic()), [
      'temporal.generic-fields:/1/date',
    ]));
  it('reports escaped JSON pointers and record indices', () => {
    const result = lint.analyze([{ 'a/b~c': 'bad' }], generic('day', 'a/b~c'));
    assert.equal(result.issues[0]?.path, '/0/a~1b~0c');
    assert.equal(result.issues[0]?.recordIndex, 0);
  });
  it('rejects invalid field configuration atomically', () => {
    const report = lint.analyze(
      { date: 'bad' },
      {
        rules: {
          'temporal.generic-fields': {
            options: {
              fields: [
                { field: 'date', kind: 'day' },
                { field: 'date', kind: 'day' },
              ],
            },
          },
        },
      },
    );
    assert.equal(report.summary.rulesFailed, 1);
    assert.deepEqual(report.issues, []);
  });
  it('rejects an invalid order contract', () =>
    assert.equal(
      lint.analyze(
        {},
        { rules: { 'temporal.generic-order': { options: { pairs: [{ start: 'x', end: 'x' }] } } } },
      ).summary.rulesFailed,
      1,
    ));
  it('detects reversed configured dates', () =>
    assert.deepEqual(findings({ start: '2025-01-01', end: '2024-12-31' }, order), [
      'temporal.generic-order:/end',
    ]));
  it('permits equal and open endpoints', () =>
    assert.deepEqual(
      findings([{ start: '2024-01-01', end: '2024-01-01' }, { start: '2024-01-01' }], order),
      [],
    ));
  it('does not order invalid values', () =>
    assert.deepEqual(findings({ start: 'invalid', end: '2024-01-01' }, order), []));
  for (const date of [
    '2024',
    '2024-02',
    '2024-02-29',
    '2024-02-29T00:00:00Z',
    '2024-02-29T00:00:00.123456789+14:00',
    '2024-02-29T00:00:00-14:00',
    '2016-12-31T23:59:60Z',
  ]) {
    it(`accepts FHIR dateTime ${date}`, () => assert.deepEqual(findings(observation(date)), []));
  }
  for (const date of [
    '2024-02-30',
    '2024-02-29T24:00:00Z',
    '2024-02-29T00:60:00Z',
    '2024-02-29T00:00:61Z',
    '2024-02-29T00:00Z',
    '2024-02-29T00:00:00',
    '2024-02-29T00:00:00+14:01',
    '2024-02-29T00:00:00+02:60',
    '2024-02-29T00:00:00+15:00',
  ]) {
    it(`rejects FHIR dateTime ${date}`, () =>
      assert.deepEqual(findings(observation(date)), ['temporal.fhir-values:/effectiveDateTime']));
  }
  it('requires an instant for meta.lastUpdated', () =>
    assert.deepEqual(findings({ resourceType: 'Patient', meta: { lastUpdated: '2024-01-01' } }), [
      'temporal.fhir-values:/meta/lastUpdated',
    ]));
  it('permits partial birthDate but rejects a timestamp', () => {
    assert.deepEqual(findings({ resourceType: 'Patient', birthDate: '1980' }), []);
    assert.deepEqual(findings({ resourceType: 'Patient', birthDate: '1980-01-01T00:00:00Z' }), [
      'temporal.fhir-values:/birthDate',
    ]);
  });
  it('does not validate arbitrary narrative date-like strings', () =>
    assert.deepEqual(
      findings({
        resourceType: 'Patient',
        text: { div: '2024-99-99' },
        extension: [{ valueString: 'bad' }],
      }),
      [],
    ));
  it('allows extension-only primitive values', () =>
    assert.deepEqual(
      findings({
        resourceType: 'Patient',
        _birthDate: { extension: [{ url: 'urn:x', valueString: 'unknown' }] },
      }),
      [],
    ));
  it('allows an open Period', () =>
    assert.deepEqual(findings({ resourceType: 'Encounter', period: { start: '2024-01' } }), []));
  it('flags definitely reversed partial periods', () =>
    assert.deepEqual(findings(period('2025', '2024-12')), ['temporal.fhir-periods:/period/end']));
  it('permits overlapping partial precision', () =>
    assert.deepEqual(findings(period('2024-12-31', '2024')), []));
  it('does not invent a timezone for calendar-only endpoints', () =>
    assert.deepEqual(findings(period('2025-01-01T12:00:00Z', '2024-01-01')), []));
  it('normalizes offsets before ordering', () =>
    assert.deepEqual(findings(period('2024-01-01T12:00:00+02:00', '2024-01-01T10:00:00Z')), []));
  it('detects offset-induced reversal', () =>
    assert.deepEqual(findings(period('2024-01-01T09:00:00-03:00', '2024-01-01T11:00:00Z')), [
      'temporal.fhir-periods:/period/end',
    ]));
  it('compares arbitrary fractional precision without floating point loss', () =>
    assert.deepEqual(
      findings(period('2024-01-01T00:00:00.1234567892Z', '2024-01-01T00:00:00.1234567891Z')),
      ['temporal.fhir-periods:/period/end'],
    ));
  it('does not order leap seconds without a leap-second table', () =>
    assert.deepEqual(findings(period('2016-12-31T23:59:60Z', '2016-12-31T23:59:59Z')), []));
  it('checks nested Bundle and contained paths', () =>
    assert.deepEqual(
      findings({
        resourceType: 'Bundle',
        entry: [
          {
            resource: {
              resourceType: 'Patient',
              contained: [{ resourceType: 'Observation', effectiveDateTime: 'bad' }],
            },
          },
        ],
      }),
      ['temporal.fhir-values:/entry/0/resource/contained/0/effectiveDateTime'],
    ));
  it('checks nested Period choice values', () =>
    assert.deepEqual(
      findings({
        resourceType: 'Patient',
        extension: [{ valuePeriod: { start: '2024-03', end: '2024-02' } }],
      }),
      ['temporal.fhir-periods:/extension/0/valuePeriod/end'],
    ));
  it('checks MedMock birth/reference ordering', () =>
    assert.deepEqual(
      findings(med({ birthDate: '2025-01-01', referenceDate: '2024-01-01' }), {
        format: 'medmock',
      }),
      ['temporal.medmock-order:/referenceDate'],
    ));
  it('checks MedMock scenario encounter dates', () =>
    assert.deepEqual(
      findings(
        med({ patients: [], encounters: [{ startDate: '2024-03-01', endDate: '2024-02-29' }] }),
      ),
      ['temporal.medmock-order:/encounters/0/endDate'],
    ));
  it('checks MedMock invalid UTC offsets', () =>
    assert.deepEqual(
      findings(clinical({ observations: [{ measuredAt: '2024-01-01T00:00:00.000+00:00' }] })),
      ['temporal.medmock-values:/observations/0/measuredAt'],
    ));
  it('checks collection and release chronology', () =>
    assert.deepEqual(
      findings(
        clinical({
          laboratoryPanels: [
            { collectedAt: '2024-01-01T12:00:00.000Z', reportedAt: '2024-01-01T11:00:00.000Z' },
          ],
        }),
      ),
      ['temporal.medmock-order:/laboratoryPanels/0/reportedAt'],
    ));
  it('checks measurement effective day', () =>
    assert.deepEqual(
      findings(
        clinical({
          observations: [{ effectiveDate: '2024-01-01', measuredAt: '2024-01-02T00:00:00.000Z' }],
        }),
      ),
      ['temporal.medmock-order:/observations/0/measuredAt'],
    ));
  it('checks patient history bounds', () =>
    assert.deepEqual(
      findings(clinical({ conditions: [{ onsetDate: '1999-12-31', recordedDate: '2000-01-01' }] })),
      ['temporal.medmock-bounds:/conditions/0/onsetDate'],
    ));
  it('uses explicit reference date as the clinical history cutoff', () =>
    assert.deepEqual(
      findings(clinical({ conditions: [{ recordedDate: '2024-12-01' }] }), {
        referenceDate: '2024-11-30',
      }),
      ['temporal.medmock-bounds:/conditions/0/recordedDate'],
    ));
  it('checks a linked encounter date without requiring unrelated fields', () =>
    assert.deepEqual(
      findings(
        clinical({
          encounters: [{ id: 'E', startDate: '2024-01-01', endDate: '2024-01-01' }],
          clinicalNotes: [{ encounterId: 'E', authoredAt: '2024-01-02T00:00:00.000Z' }],
        }),
      ),
      ['temporal.medmock-bounds:/clinicalNotes/0/authoredAt'],
    ));
  it('checks note availability against actual referenced release time', () =>
    assert.deepEqual(
      findings(
        clinical({
          laboratoryPanels: [{ id: 'L', reportedAt: '2024-01-01T12:00:00.000Z' }],
          clinicalNotes: [{ authoredAt: '2024-01-01T11:00:00.000Z', laboratoryPanelIds: ['L'] }],
        }),
      ),
      ['temporal.medmock-bounds:/clinicalNotes/0/laboratoryPanelIds/0'],
    ));
  it('leaves missing and ambiguous target handling to reference and identity rules', () =>
    assert.deepEqual(
      findings(
        clinical({
          laboratoryPanels: [
            { id: 'L', reportedAt: '2024-01-01T12:00:00.000Z' },
            { id: 'L', reportedAt: '2024-01-01T13:00:00.000Z' },
          ],
          clinicalNotes: [
            { authoredAt: '2024-01-01T11:00:00.000Z', laboratoryPanelIds: ['L', 'UNKNOWN'] },
          ],
        }),
      ),
      [],
    ));
  it('checks timeline order and bounds', () =>
    assert.deepEqual(
      findings(
        clinical({
          timeline: {
            startDate: '2024-01-01',
            endDate: '2024-01-31',
            events: [{ date: '2024-02-01' }, { date: '2024-01-01' }],
          },
        }),
      ),
      [
        'temporal.medmock-order:/timeline/events/0/date',
        'temporal.medmock-order:/timeline/events/1/date',
      ],
    ));
  it('requires canonical three-digit MedMock UTC timestamps', () => {
    assert.deepEqual(
      findings(
        clinical({
          observations: [
            { measuredAt: '2024-01-01T00:00:00Z' },
            { measuredAt: '2024-01-01T00:00:00.1Z' },
            { measuredAt: '2024-01-01T00:00:00.123Z' },
          ],
        }),
      ),
      [
        'temporal.medmock-values:/observations/0/measuredAt',
        'temporal.medmock-values:/observations/1/measuredAt',
      ],
    );
  });
  it('requires medication review strictly after authorship', () =>
    assert.deepEqual(
      findings(
        clinical({ medications: [{ authoredDate: '2024-01-01', reviewDate: '2024-01-01' }] }),
      ),
      ['temporal.medmock-order:/medications/0/reviewDate'],
    ));
  it('flags a cutoff before patient birth', () =>
    assert.deepEqual(findings(clinical({}), { referenceDate: '1999-12-31' }), [
      'temporal.medmock-bounds:/patient/birthDate',
    ]));
  it('checks additional selected FHIR instant and dateTime choices', () => {
    assert.deepEqual(findings({ resourceType: 'Observation', effectiveInstant: '2024' }), [
      'temporal.fhir-values:/effectiveInstant',
    ]);
    assert.deepEqual(findings({ resourceType: 'Immunization', recorded: '2024-02' }), []);
    assert.deepEqual(
      findings({ resourceType: 'Appointment', start: '2024-01-01', end: '2024-01-01T01:00:00Z' }),
      ['temporal.fhir-values:/start'],
    );
  });
  it('supports disabling and severity overrides', () => {
    assert.deepEqual(
      findings(observation('bad'), { rules: { 'temporal.fhir-values': { enabled: false } } }),
      [],
    );
    const report = lint.analyze(observation('bad'), {
      rules: { 'temporal.fhir-values': { severity: 'warning' } },
    });
    assert.equal(report.valid, true);
    assert.equal(report.issues[0]?.severity, 'warning');
  });
  it('preserves source and configuration, determinism and evidence privacy', () => {
    const source = observation('private-invalid-value');
    const options = { includeEvidence: true };
    const before = JSON.stringify([source, options]);
    const report = lint.analyze(source, options);
    assert.deepEqual(report, lint.analyze(source, options));
    assert.equal(JSON.stringify([source, options]), before);
    assert.equal(JSON.stringify(report).includes('private-invalid-value'), false);
    assert.ok(report.issues[0]?.expected);
    assert.equal(lint.analyze(source).issues[0]?.actual, undefined);
  });
});
