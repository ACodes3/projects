import { assert, describe, it } from 'vitest';
import { HealthLint, createHealthLint } from '../src/index.js';
import type { HealthLintRule, HealthLintSeverity, HealthLintOptions } from '../src/index.js';

function rule(
  id: string,
  severity: HealthLintSeverity,
  count = 0,
  category: HealthLintRule['category'] = 'structure',
): HealthLintRule {
  return {
    id,
    severity,
    category,
    description: 'Scoring fixture.',
    formats: ['generic'],
    evaluate: () =>
      Array.from({ length: count }, () => ({
        ruleId: id,
        severity,
        category,
        message: 'Finding.',
        path: '',
      })),
  };
}
const options = { calculateScore: true } as const;

describe('HealthLint quality scoring', () => {
  for (const [severity, expected] of [
    ['error', 0],
    ['warning', 50],
    ['info', 100],
  ] as const) {
    it(`weights ${severity} findings`, () => {
      const report = new HealthLint([rule('test.one', severity, 1)]).analyze({}, options);
      assert.equal(report.score, expected);
      assert.deepEqual(report.metrics.structure, {
        applicableChecks: 1,
        passedChecks: 0,
        score: expected,
      });
    });
  }
  it('counts rules rather than finding multiplicity', () => {
    const engine = new HealthLint([rule('test.one', 'error', 100), rule('test.two', 'error')]);
    assert.equal(engine.analyze({}, options).score, 50);
  });
  it('aggregates categories by executed rule count', () => {
    const engine = new HealthLint([
      rule('test.one', 'error', 1),
      rule('test.two', 'warning'),
      rule('test.three', 'error', 0, 'clinical'),
    ]);
    const report = engine.analyze({}, options);
    assert.equal(report.score, 66.67);
    assert.equal(report.metrics.structure?.score, 50);
    assert.equal(report.metrics.clinical?.score, 100);
  });
  it('excludes disabled and incompatible rules', () => {
    const engine = new HealthLint([
      rule('test.one', 'error'),
      rule('test.two', 'error', 1),
      { ...rule('test.three', 'error'), formats: ['fhir-r4'] },
    ]);
    const report = engine.analyze({}, { ...options, rules: { 'test.two': { enabled: false } } });
    assert.equal(report.score, 100);
    assert.equal(report.metrics.structure?.applicableChecks, 1);
  });
  it('does not score an empty execution', () => {
    const report = new HealthLint().analyze({}, options);
    assert.equal(report.score, null);
    assert.deepEqual(report.metrics, {});
  });
  it('withholds overall and affected category scores on failure', () => {
    const engine = new HealthLint([
      rule('test.one', 'error'),
      {
        ...rule('test.two', 'error'),
        evaluate: () => {
          throw new Error('failure');
        },
      },
      rule('test.three', 'error', 0, 'clinical'),
    ]);
    const report = engine.analyze({}, options);
    assert.equal(report.score, null);
    assert.equal(report.metrics.structure?.score, null);
    assert.equal(report.metrics.clinical?.score, 100);
    assert.equal(report.complete, false);
  });
  it('uses effective severity and preserves validity independently', () => {
    const engine = new HealthLint([rule('test.one', 'warning', 1)]);
    const report = engine.analyze(
      {},
      { ...options, severityWeights: { error: 0 }, rules: { 'test.one': { severity: 'error' } } },
    );
    assert.equal(report.score, 100);
    assert.equal(report.valid, false);
  });
  it('snapshots policy and replaces weights per analysis', () => {
    const weights = { warning: 0.25 };
    const engine = new HealthLint([rule('test.one', 'warning', 1)], {
      ...options,
      severityWeights: weights,
    });
    weights.warning = 1;
    assert.equal(engine.analyze({}).score, 75);
    assert.equal(engine.analyze({}, { severityWeights: {} }).score, 50);
    assert.equal(engine.analyze({}, { calculateScore: false }).score, null);
    assert.equal(engine.analyze({}).score, 75);
  });
  for (const weights of [
    { error: -1 },
    { warning: 1.1 },
    { info: '0' },
    { unknown: 0 },
    null,
    [],
    { error: Infinity },
    { error: NaN },
  ]) {
    it(`rejects invalid weights ${JSON.stringify(weights)}`, () => {
      assert.throws(() =>
        new HealthLint().analyze({}, { severityWeights: weights } as HealthLintOptions),
      );
    });
  }
  it('preserves findings and deterministic reports for built-in rules', () => {
    const engine = createHealthLint();
    const source = [{ resourceType: 'Patient', id: 'p' }];
    const before = JSON.stringify(source);
    const baseline = engine.analyze(source);
    const scored = engine.analyze(source, options);
    assert.deepEqual(scored.issues, baseline.issues);
    assert.deepEqual(scored.ruleResults, baseline.ruleResults);
    assert.equal(scored.valid, baseline.valid);
    assert.deepEqual(scored, engine.analyze(source, options));
    assert.equal(JSON.stringify(source), before);
    assert.equal(engine.listRules().length, 46);
  });
});
