import { assert, describe, it } from 'vitest';
import { HealthLint, HealthLintInputError } from '../src/index.js';
import type { HealthLintRule, HealthLintIssue, HealthLintContext } from '../src/index.js';

const finding: HealthLintIssue = {
  ruleId: 'test.example',
  category: 'structure',
  severity: 'warning',
  message: 'Example finding.',
  path: '/id',
  actual: { value: 1 },
};
function rule(overrides: Partial<HealthLintRule> = {}): HealthLintRule {
  return {
    id: 'test.example',
    description: 'Example rule.',
    category: 'structure',
    severity: 'warning',
    formats: ['generic'],
    evaluate: () => [finding],
    ...overrides,
  };
}
const clean = () => rule({ evaluate: () => [] });

describe('HealthLint rule execution', () => {
  it('does not claim validity without any executed rules', () => {
    const report = new HealthLint().analyze({ id: 'A' });
    assert.equal(report.valid, false);
    assert.equal(report.complete, false);
    assert.equal(report.score, null);
    assert.deepEqual(report.metrics, {});
  });
  it('returns a complete valid report with a passing rule', () => {
    const report = new HealthLint([clean()]).analyze({ id: 'A' });
    assert.equal(report.valid, true);
    assert.equal(report.complete, true);
    assert.deepEqual(report.summary, {
      records: 1,
      errors: 0,
      warnings: 0,
      information: 0,
      rulesExecuted: 1,
      rulesSkipped: 0,
      rulesFailed: 0,
    });
  });
  it('reports warnings without making a complete report invalid', () => {
    const report = new HealthLint([rule()]).analyze({});
    assert.equal(report.valid, true);
    assert.equal(report.summary.warnings, 1);
    assert.equal(report.ruleResults[0]?.issueCount, 1);
  });
  it('applies default rule severity and explicit override', () => {
    const engine = new HealthLint([rule({ severity: 'error' })]);
    assert.equal(engine.analyze({}).valid, false);
    const report = engine.analyze({}, { rules: { 'test.example': { severity: 'info' } } });
    assert.equal(report.valid, true);
    assert.equal(report.summary.information, 1);
    assert.equal(engine.analyze({}).summary.errors, 1);
  });
  it('skips disabled rules without invoking them', () => {
    let calls = 0;
    const engine = new HealthLint([
      rule({
        evaluate: () => {
          calls++;
          return [];
        },
      }),
    ]);
    const report = engine.analyze({}, { rules: { 'test.example': { enabled: false } } });
    assert.equal(calls, 0);
    assert.equal(report.complete, false);
    assert.deepEqual(report.ruleResults, [
      { ruleId: 'test.example', status: 'skipped', issueCount: 0, reason: 'disabled' },
    ]);
  });
  it('skips inapplicable formats and executes applicable ones', () => {
    const engine = new HealthLint([
      rule(),
      rule({ id: 'test.fhir', formats: ['fhir-r4'], evaluate: () => [] }),
    ]);
    const report = engine.analyze({ resourceType: 'Patient', id: 'A' });
    assert.equal(report.format, 'fhir-r4');
    assert.equal(report.complete, true);
    assert.equal(report.ruleResults[0]?.reason, 'format-not-applicable');
    assert.equal(report.summary.rulesExecuted, 1);
  });
  it('preserves rule registration and finding order', () => {
    const engine = new HealthLint([
      rule({
        id: 'test.second',
        evaluate: () => [
          { ...finding, ruleId: 'test.second', path: '/b' },
          { ...finding, ruleId: 'test.second', path: '/a' },
        ],
      }),
      rule(),
    ]);
    const report = engine.analyze({});
    assert.deepEqual(
      report.issues.map((issue) => issue.path),
      ['/b', '/a', '/id'],
    );
    assert.deepEqual(report, engine.analyze({}));
  });
  it('rejects duplicate registrations and invalid metadata', () => {
    const engine = new HealthLint([rule()]);
    assert.throws(() => engine.registerRule(rule()));
    assert.throws(() => engine.registerRule(rule({ id: 'invalid' })));
    assert.throws(() => engine.registerRule(rule({ id: 'test.empty', formats: [] })));
    assert.throws(() =>
      engine.registerRule(rule({ id: 'test.repeat', formats: ['generic', 'generic'] })),
    );
    assert.throws(() => engine.registerRule(rule({ id: 'test.blank', description: ' ' })));
  });
  it('copies registration metadata and format lists', () => {
    const list: HealthLintRule['formats'][number][] = ['generic'];
    const definition = { ...rule(), formats: list };
    const engine = new HealthLint([definition]);
    list[0] = 'fhir-r4';
    definition.id = 'test.changed';
    assert.equal(engine.analyze({}).ruleResults[0]?.ruleId, 'test.example');
  });
  it('isolates exceptions and continues later rules', () => {
    const engine = new HealthLint([
      rule({
        evaluate: () => {
          throw new Error('private data');
        },
      }),
      rule({ id: 'test.later', evaluate: () => [] }),
    ]);
    const report = engine.analyze({});
    assert.equal(report.valid, false);
    assert.equal(report.complete, false);
    assert.equal(report.summary.rulesFailed, 1);
    assert.equal(report.summary.rulesExecuted, 1);
    assert.equal(JSON.stringify(report).includes('private data'), false);
  });
  it('rejects an entire rule result when one finding is invalid', () => {
    const report = new HealthLint([
      rule({ evaluate: () => [finding, { ...finding, path: 'bad' }] }),
    ]).analyze({});
    assert.deepEqual(report.issues, []);
    assert.equal(report.summary.rulesFailed, 1);
  });
  it('rejects forged rule ownership and category', () => {
    for (const invalid of [
      { ...finding, ruleId: 'test.other' },
      { ...finding, category: 'clinical' as const },
    ]) {
      assert.equal(
        new HealthLint([rule({ evaluate: () => [invalid] })]).analyze({}).summary.rulesFailed,
        1,
      );
    }
  });
  it('rejects out-of-range record indices', () => {
    const report = new HealthLint([
      rule({ evaluate: () => [{ ...finding, recordIndex: 1 }] }),
    ]).analyze({});
    assert.equal(report.summary.rulesFailed, 1);
  });
  it('omits evidence by default and snapshots it when requested', () => {
    const evidence = { value: 3 };
    const engine = new HealthLint([rule({ evaluate: () => [{ ...finding, actual: evidence }] })]);
    assert.equal(engine.analyze({}).issues[0]?.actual, undefined);
    const report = engine.analyze({}, { includeEvidence: true });
    evidence.value = 4;
    assert.deepEqual(report.issues[0]?.actual, { value: 3 });
  });
  it('rejects non-JSON evidence only when included', () => {
    const engine = new HealthLint([
      rule({ evaluate: () => [{ ...finding, actual: new Date(0) }] }),
    ]);
    assert.equal(engine.analyze({}).complete, true);
    assert.equal(engine.analyze({}, { includeEvidence: true }).complete, false);
  });
  it('supplies frozen input and independent rule options', () => {
    const options = { nested: { threshold: 2 } };
    const engine = new HealthLint([
      rule({
        evaluate: (context: HealthLintContext) => {
          assert.equal(Object.isFrozen(context), true);
          assert.equal(Object.isFrozen(context.input.root), true);
          assert.equal(Object.isFrozen(context.options.nested), true);
          assert.deepEqual(context.options, options);
          return [];
        },
      }),
    ]);
    assert.equal(engine.analyze({}, { rules: { 'test.example': { options } } }).complete, true);
    assert.equal(Object.isFrozen(options.nested), false);
  });
  it('supplies explicit reference date and never invents one', () => {
    const dates: (string | undefined)[] = [];
    const engine = new HealthLint([
      rule({
        evaluate: (context) => {
          dates.push(context.referenceDate);
          return [];
        },
      }),
    ]);
    engine.analyze({});
    engine.analyze({}, { referenceDate: '2024-02-29' });
    assert.deepEqual(dates, [undefined, '2024-02-29']);
    assert.throws(() => engine.analyze({}, { referenceDate: '2023-02-29' }));
    assert.throws(() => engine.analyze({}, { referenceDate: '0000-01-01' }));
  });
  it('rejects unknown rule IDs and malformed configuration before evaluation', () => {
    const engine = new HealthLint([clean()]);
    assert.throws(() => engine.analyze({}, { rules: { 'test.unknown': {} } }));
    assert.throws(() =>
      engine.analyze({}, { rules: { 'test.example': { options: { value: Infinity } } } }),
    );
    assert.throws(() =>
      engine.analyze({}, { rules: { 'test.example': { enabled: 'yes' } } } as never),
    );
    assert.throws(() => engine.analyze({}, { includeEvidence: 1 } as never));
    assert.throws(() => engine.analyze({}, { typo: true } as never));
  });
  it('passes input adapter options and retains source locations', () => {
    const engine = new HealthLint([
      rule({
        evaluate: ({ input }) => {
          assert.equal(input.records[0]?.line, 2);
          assert.deepEqual(input.records[0]?.value, { id: '001', age: '42' });
          return [];
        },
      }),
    ]);
    assert.equal(
      engine.analyze('id;age\n001;42', { encoding: 'csv', csvDelimiter: ';' }).complete,
      true,
    );
  });
  it('propagates input preparation failures instead of returning validity', () => {
    assert.throws(
      () => new HealthLint([clean()]).analyze('{broken', { encoding: 'json' }),
      HealthLintInputError,
    );
  });
  it('rejects unsupported asynchronous and non-array rule results', () => {
    for (const value of [null, {}, Promise.reject(new Error('unsupported'))]) {
      const engine = new HealthLint([rule({ evaluate: () => value as never })]);
      const report = engine.analyze({});
      assert.equal(report.summary.rulesFailed, 1);
      assert.equal(report.complete, false);
      assert.deepEqual(report.issues, []);
    }
  });
  it('calculates score only when requested', () => {
    const engine = new HealthLint([clean()]);
    for (const calculateScore of [true, false]) {
      const report = engine.analyze({}, { calculateScore });
      assert.equal(report.score, calculateScore ? 100 : null);
      assert.deepEqual(
        report.metrics,
        calculateScore ? { structure: { applicableChecks: 1, passedChecks: 1, score: 100 } } : {},
      );
    }
  });
});
