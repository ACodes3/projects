import { assert, describe, it } from 'vitest';
import {
  countHealthLintIssues,
  createHealthLintIssue,
  HEALTHLINT_CATEGORIES,
  HEALTHLINT_SEVERITIES,
  HEALTHLINT_VERSION,
  HEALTHLINT_DIAGNOSTIC_VERSION,
  isHealthLintCategory,
  isHealthLintPath,
  isHealthLintRuleId,
  isHealthLintSeverity,
} from '../src/index.js';
import type { HealthLintCategory, HealthLintIssue, HealthLintSeverity } from '../src/index.js';

const base: HealthLintIssue = {
  ruleId: 'identity.duplicate',
  severity: 'error',
  category: 'identity',
  message: 'Duplicate identity.',
  path: '/records/0/id',
};

describe('HealthLint diagnostic foundation', () => {
  it('exposes stable versions', () => {
    assert.equal(HEALTHLINT_VERSION, '0.0.1');
    assert.equal(HEALTHLINT_DIAGNOSTIC_VERSION, '1.0.0');
  });

  it('defines exactly three severities', () => {
    assert.deepEqual(HEALTHLINT_SEVERITIES, ['error', 'warning', 'info']);
    assert.equal(Object.isFrozen(HEALTHLINT_SEVERITIES), true);
    for (const severity of HEALTHLINT_SEVERITIES)
      assert.equal(isHealthLintSeverity(severity), true);
    for (const value of ['ERROR', '', null, undefined, 0]) {
      assert.equal(isHealthLintSeverity(value), false);
    }
  });

  it('defines all eight categories', () => {
    assert.equal(HEALTHLINT_CATEGORIES.length, 8);
    assert.equal(Object.isFrozen(HEALTHLINT_CATEGORIES), true);
    for (const category of HEALTHLINT_CATEGORIES)
      assert.equal(isHealthLintCategory(category), true);
    assert.equal(isHealthLintCategory('unknown'), false);
  });

  it('accepts stable namespaced rule IDs', () => {
    for (const id of ['identity.duplicate', 'custom.lab.range-2']) {
      assert.equal(isHealthLintRuleId(id), true);
    }
  });

  it('rejects malformed or oversized rule IDs', () => {
    for (const id of ['identity', 'a..b', 'A.b', 'a.b\n', 'a.2', 'a.' + 'b'.repeat(127), null]) {
      assert.equal(isHealthLintRuleId(id), false);
    }
  });

  it('accepts root and escaped JSON Pointers', () => {
    for (const path of ['', '/', '/records/0/id', '/a~1b/~0', '/Ž']) {
      assert.equal(isHealthLintPath(path), true);
    }
  });

  it('rejects malformed JSON Pointers', () => {
    for (const path of ['records.0.id', '#/id', '/a~2', '/a~', null]) {
      assert.equal(isHealthLintPath(path), false);
    }
  });

  it('constructs a fresh diagnostic without modifying frozen input', () => {
    const input = Object.freeze({ ...base });
    const issue = createHealthLintIssue(input);
    assert.deepEqual(issue, base);
    assert.notEqual(issue, input);
  });

  it('preserves location and optional metadata', () => {
    const input = {
      ...base,
      recordIndex: 0,
      recordId: 'P1',
      resourceType: 'Patient',
      suggestion: 'Review identity.',
    };
    assert.deepEqual(createHealthLintIssue(input), input);
  });

  it('omits evidence by default and when explicitly disabled', () => {
    const input = Object.freeze({ ...base, actual: 'sensitive', expected: 'unique' });
    assert.deepEqual(createHealthLintIssue(input), base);
    assert.deepEqual(createHealthLintIssue(input, { includeEvidence: false }), base);
    assert.equal(input.actual, 'sensitive');
  });

  it('preserves explicit evidence including falsy values', () => {
    for (const value of [false, 0, '', null]) {
      const input = { ...base, actual: value, expected: value };
      assert.deepEqual(createHealthLintIssue(input, { includeEvidence: true }), input);
    }
  });

  it('rejects invalid diagnostic identity, severity and category', () => {
    assert.throws(() => createHealthLintIssue({ ...base, ruleId: 'bad' }), TypeError);
    assert.throws(
      () => createHealthLintIssue({ ...base, severity: 'bad' as HealthLintSeverity }),
      TypeError,
    );
    assert.throws(
      () => createHealthLintIssue({ ...base, category: 'bad' as HealthLintCategory }),
      TypeError,
    );
  });

  it('rejects empty message and invalid path', () => {
    assert.throws(() => createHealthLintIssue({ ...base, message: ' ' }), TypeError);
    assert.throws(() => createHealthLintIssue({ ...base, path: 'id' }), TypeError);
  });

  it('rejects invalid record indices', () => {
    for (const recordIndex of [-1, 0.1, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
      assert.throws(() => createHealthLintIssue({ ...base, recordIndex }), TypeError);
    }
  });

  it('rejects empty optional text', () => {
    assert.throws(() => createHealthLintIssue({ ...base, recordId: '' }), TypeError);
    assert.throws(() => createHealthLintIssue({ ...base, resourceType: ' ' }), TypeError);
    assert.throws(() => createHealthLintIssue({ ...base, suggestion: '' }), TypeError);
  });

  it('counts all severities without mutating input', () => {
    const issues = Object.freeze([
      Object.freeze({ ...base }),
      Object.freeze({ ...base }),
      Object.freeze({ ...base, severity: 'warning' as const }),
      Object.freeze({ ...base, severity: 'info' as const }),
    ]);
    assert.deepEqual(countHealthLintIssues(issues), { errors: 2, warnings: 1, information: 1 });
  });

  it('counts an empty list without inventing findings', () => {
    assert.deepEqual(countHealthLintIssues([]), { errors: 0, warnings: 0, information: 0 });
  });

  it('rejects unknown severity during aggregation', () => {
    assert.throws(
      () => countHealthLintIssues([{ ...base, severity: 'bad' as HealthLintSeverity }]),
      TypeError,
    );
  });
});
