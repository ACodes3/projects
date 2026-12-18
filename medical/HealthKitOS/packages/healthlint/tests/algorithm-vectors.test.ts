import { assert, describe, it } from 'vitest';
import { createHealthLint, exportHealthLintJSON, exportHealthLintCSV } from '../src/index.js';
import type { HealthLintOptions } from '../src/index.js';

interface Vector {
  name: string;
  input: unknown;
  options: HealthLintOptions;
  score: number | null;
  valid: boolean;
  executed: number;
  issues: readonly (readonly [string, string, string])[];
}

// Fixed, JSON-compatible expectations; never derived from the report under test.
const vectors: readonly Vector[] = [
  {
    name: 'minimal-patient',
    input: { resourceType: 'Patient', id: 'p' },
    options: {},
    score: 100,
    valid: true,
    executed: 21,
    issues: [],
  },
  {
    name: 'invalid-logical-id',
    input: { resourceType: 'Patient', id: 'bad id' },
    options: {},
    score: 95.24,
    valid: false,
    executed: 21,
    issues: [['identity.fhir-logical-id', '/id', 'error']],
  },
  {
    name: 'invalid-calendar-date',
    input: { resourceType: 'Patient', id: 'p', birthDate: '2020-02-30' },
    options: {},
    score: 95.24,
    valid: false,
    executed: 21,
    issues: [['temporal.fhir-values', '/birthDate', 'error']],
  },
  {
    name: 'partial-date',
    input: { resourceType: 'Patient', id: 'p', birthDate: '2020-02' },
    options: {},
    score: 100,
    valid: true,
    executed: 21,
    issues: [],
  },
  {
    name: 'duplicate-generic-key',
    input: [{ id: 'a' }, { id: 'a' }],
    options: {
      format: 'generic',
      rules: { 'identity.generic-keys': { options: { keyFields: ['id'] } } },
    },
    score: 85.71,
    valid: false,
    executed: 7,
    issues: [['identity.generic-keys', '/1/id', 'error']],
  },
  {
    name: 'missing-generic-field',
    input: {},
    options: {
      format: 'generic',
      rules: { 'completeness.generic-fields': { options: { requiredFields: ['name'] } } },
    },
    score: 85.71,
    valid: false,
    executed: 7,
    issues: [['completeness.generic-fields', '/name', 'error']],
  },
  {
    name: 'severity-override',
    input: { resourceType: 'Patient', id: 'bad id' },
    options: { rules: { 'identity.fhir-logical-id': { severity: 'warning' } } },
    score: 97.62,
    valid: true,
    executed: 21,
    issues: [['identity.fhir-logical-id', '/id', 'warning']],
  },
  {
    name: 'disabled-rule',
    input: { resourceType: 'Patient', id: 'bad id' },
    options: { rules: { 'identity.fhir-logical-id': { enabled: false } } },
    score: 100,
    valid: true,
    executed: 20,
    issues: [],
  },
  {
    name: 'scoring-disabled',
    input: { resourceType: 'Patient', id: 'p' },
    options: { calculateScore: false },
    score: null,
    valid: true,
    executed: 21,
    issues: [],
  },
];

describe('HealthLint algorithm reference vectors', () => {
  for (const vector of vectors) {
    it(vector.name, () => {
      const engine = createHealthLint();
      const options = { calculateScore: true, referenceDate: '2026-12-09', ...vector.options };
      const before = JSON.stringify([vector.input, options]);
      const report = engine.analyze(vector.input, options);
      assert.equal(engine.listRules().length, 46);
      assert.equal(report.complete, true);
      assert.equal(report.valid, vector.valid);
      assert.equal(report.score, vector.score);
      assert.equal(report.summary.rulesExecuted, vector.executed);
      assert.equal(report.summary.rulesSkipped, 46 - vector.executed);
      assert.equal(report.summary.rulesFailed, 0);
      assert.deepEqual(
        report.issues.map((issue) => [issue.ruleId, issue.path, issue.severity]),
        vector.issues,
      );
      assert.deepEqual(
        engine.analyze(JSON.stringify(vector.input), { ...options, encoding: 'json' }),
        report,
      );
      assert.deepEqual(JSON.parse(exportHealthLintJSON(report)), report);
      assert.equal(exportHealthLintCSV(report).split('\r\n').length, vector.issues.length + 2);
      assert.equal(JSON.stringify([vector.input, options]), before);
    });
  }
});
