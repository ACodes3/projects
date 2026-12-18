import { assert, describe, it } from 'vitest';
import { createHealthLint, HealthLint } from '../src/index.js';
import type { HealthLintConfiguration, HealthLintRule } from '../src/index.js';

const id = 'example.minimum-records';

function rule(overrides: Partial<HealthLintRule> = {}): HealthLintRule {
  return {
    id,
    description: 'Require a configured minimum number of records.',
    category: 'completeness',
    severity: 'error',
    formats: ['generic', 'medmock', 'fhir-r4'],
    validateOptions(options) {
      const minimum = options.minimum === undefined ? 1 : options.minimum;
      if (
        Object.keys(options).some((key) => key !== 'minimum') ||
        typeof minimum !== 'number' ||
        !Number.isSafeInteger(minimum) ||
        minimum < 0
      ) {
        throw new TypeError('Invalid minimum.');
      }
    },
    evaluate({ input, options }) {
      const minimum = typeof options.minimum === 'number' ? options.minimum : 1;
      return input.records.length < minimum
        ? [
            {
              ruleId: id,
              category: 'completeness',
              severity: 'error',
              message: 'Too few prepared records.',
              path: '',
              actual: input.records.length,
              expected: minimum,
            },
          ]
        : [];
    },
    ...overrides,
  };
}

describe('Reusable HealthLint configuration', () => {
  it('retains the empty engine and all 46 built-ins in registration order', () => {
    assert.deepEqual(new HealthLint().listRules(), []);
    const baseline = createHealthLint();
    const custom = createHealthLint([rule()]);
    const ids = baseline.listRules().map((entry) => entry.id);
    assert.equal(ids.length, 46);
    assert.equal(new Set(ids).size, 46);
    assert.deepEqual(
      custom.listRules().map((entry) => entry.id),
      [...ids, id],
    );
    assert.deepEqual(
      baseline.analyze({ id: 'A' }).ruleResults.map((result) => result.ruleId),
      ids,
    );
    assert.deepEqual(baseline.analyze({ id: 'A' }), createHealthLint([], {}).analyze({ id: 'A' }));
  });

  it('exposes frozen metadata without callbacks or policy overrides', () => {
    const engine = new HealthLint([rule()], { rules: { [id]: { severity: 'info' } } });
    const metadata = engine.listRules();
    assert.equal(Object.isFrozen(metadata), true);
    assert.equal(Object.isFrozen(metadata[0]), true);
    assert.equal(Object.isFrozen(metadata[0]?.formats), true);
    assert.deepEqual(metadata, [
      {
        id,
        description: 'Require a configured minimum number of records.',
        category: 'completeness',
        severity: 'error',
        formats: ['generic', 'medmock', 'fhir-r4'],
      },
    ]);
    engine.registerRule(rule({ id: 'example.later', evaluate: () => [] }));
    assert.equal(metadata.length, 1);
    assert.equal(engine.listRules().length, 2);
  });

  it('applies engine policy and restores it after a one-off override', () => {
    const engine = new HealthLint([rule()], {
      rules: { [id]: { severity: 'warning', options: { minimum: 2 } } },
      includeEvidence: true,
    });
    const initial = engine.analyze([{}]);
    assert.equal(initial.valid, true);
    assert.equal(initial.issues[0]?.severity, 'warning');
    assert.equal(initial.issues[0]?.expected, 2);
    const changed = engine.analyze([{}], {
      includeEvidence: false,
      rules: { [id]: { severity: 'error' } },
    });
    assert.equal(changed.valid, false);
    assert.equal(changed.issues[0]?.expected, undefined);
    assert.deepEqual(engine.analyze([{}]), initial);
  });

  it('replaces rule option objects rather than recursively merging them', () => {
    const engine = new HealthLint([rule()], { rules: { [id]: { options: { minimum: 2 } } } });
    assert.equal(engine.analyze([{}]).valid, false);
    assert.equal(engine.analyze([{}], { rules: { [id]: { options: {} } } }).valid, true);
    assert.equal(engine.analyze([{}], { rules: {} }).valid, false);
    assert.equal(engine.analyze([{}], { rules: { [id]: {} } }).valid, false);
  });

  it('inherits disabled flags until explicitly re-enabled', () => {
    const engine = new HealthLint([rule()], { rules: { [id]: { enabled: false } } });
    assert.equal(engine.analyze([]).ruleResults[0]?.reason, 'disabled');
    assert.equal(engine.analyze([], { rules: { [id]: { severity: 'info' } } }).complete, false);
    assert.equal(engine.analyze([], { rules: { [id]: { enabled: true } } }).summary.errors, 1);
    assert.equal(engine.analyze([]).complete, false);
  });

  it('merges different rule IDs independently', () => {
    const other = 'example.other';
    const engine = new HealthLint([rule(), rule({ id: other, evaluate: () => [] })], {
      rules: { [id]: { enabled: false }, [other]: { enabled: false } },
    });
    const report = engine.analyze([], { rules: { [id]: { enabled: true } } });
    assert.equal(report.summary.rulesExecuted, 1);
    assert.equal(report.summary.rulesSkipped, 1);
    assert.equal(report.summary.errors, 1);
  });

  it('snapshots policy at construction without freezing caller objects', () => {
    const defaults: HealthLintConfiguration = {
      rules: { [id]: { options: { minimum: 2 } } },
      includeEvidence: true,
    };
    const engine = new HealthLint([rule()], defaults);
    const baseline = engine.analyze([{}]);
    const options = defaults.rules?.[id]?.options;
    assert.ok(options);
    options.minimum = 0;
    defaults.includeEvidence = false;
    assert.equal(Object.isFrozen(options), false);
    assert.deepEqual(engine.analyze([{}]), baseline);
    assert.equal(new HealthLint([rule()], defaults).analyze([{}]).valid, true);
  });

  it('inherits reference dates, allows explicit replacement, and inherits scoring', () => {
    const dates: (string | undefined)[] = [];
    const engine = new HealthLint(
      [
        rule({
          evaluate: (context) => {
            dates.push(context.referenceDate);
            return [];
          },
        }),
      ],
      { referenceDate: '2024-02-29', calculateScore: true },
    );
    const report = engine.analyze({});
    engine.analyze({}, { referenceDate: '2025-01-01', calculateScore: false });
    engine.analyze({});
    assert.deepEqual(dates, ['2024-02-29', '2025-01-01', '2024-02-29']);
    assert.equal(report.score, 100);
    assert.deepEqual(report.metrics, {
      completeness: { applicableChecks: 1, passedChecks: 1, score: 100 },
    });
  });

  it('supports independent per-call input adapters with the same policy', () => {
    const engine = new HealthLint([rule()], { rules: { [id]: { options: { minimum: 2 } } } });
    for (const [source, options] of [
      [[{ id: 'A' }], { format: 'generic' }],
      ['id\nA', { encoding: 'csv' }],
      ['{"id":"A"}', { encoding: 'json' }],
      ['{"id":"A"}\n', { encoding: 'ndjson' }],
      [{ resourceType: 'Patient', id: 'A' }, { format: 'fhir-r4' }],
      [{ id: 'A' }, { format: 'medmock' }],
    ] as const) {
      const report = engine.analyze(source, options);
      assert.equal(report.summary.errors, 1);
      assert.equal(report.summary.records, 1);
    }
  });

  it('applies built-in and custom policy together without altering other engines', () => {
    const options = {
      rules: { 'structure.record-object': { severity: 'info' }, [id]: { enabled: false } },
    } as const;
    const engine = createHealthLint([rule()], options);
    const baseline = createHealthLint([rule()]);
    const report = engine.analyze([42], { format: 'generic' });
    assert.equal(
      report.issues.find((issue) => issue.ruleId === 'structure.record-object')?.severity,
      'info',
    );
    assert.equal(report.ruleResults.find((result) => result.ruleId === id)?.reason, 'disabled');
    assert.equal(
      baseline
        .analyze([42], { format: 'generic' })
        .issues.find((issue) => issue.ruleId === 'structure.record-object')?.severity,
      'error',
    );
  });

  it('rejects malformed defaults before any evaluation', () => {
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    for (const defaults of [
      null,
      [],
      { format: 'generic' },
      { encoding: 'json' },
      { includeEvidence: 1 },
      { calculateScore: null },
      { referenceDate: '2023-02-29' },
      { rules: null },
      { rules: { 'example.unknown': {} } },
      { rules: { [id]: { enabled: 1 } } },
      { rules: { [id]: { severity: 'fatal' } } },
      { rules: { [id]: { typo: true } } },
      { rules: { [id]: { options: [] } } },
      { rules: { [id]: { options: { minimum: Infinity } } } },
      { rules: { [id]: { options: cyclic } } },
    ]) {
      assert.throws(() => new HealthLint([rule()], defaults as never));
    }
  });

  it('rejects malformed overrides even when defaults are valid', () => {
    const engine = new HealthLint([rule()], { rules: { [id]: { enabled: false } } });
    for (const options of [
      { rules: { [id]: { enabled: null } } },
      { rules: { [id]: { severity: null } } },
      { rules: { [id]: { options: null } } },
      { rules: { 'example.unknown': {} } },
      { typo: true },
    ]) {
      assert.throws(() => engine.analyze({}, options as never));
    }
  });

  it('does not invoke getters in default policy', () => {
    let calls = 0;
    const defaults = {
      get includeEvidence() {
        calls++;
        return true;
      },
    };
    assert.throws(() => new HealthLint([rule()], defaults));
    assert.equal(calls, 0);
  });

  it('rejects configuration for future registrations but accepts later per-call policy', () => {
    assert.throws(() => new HealthLint([], { rules: { [id]: {} } }));
    const engine = new HealthLint().registerRule(rule());
    assert.equal(engine.analyze([], { rules: { [id]: { severity: 'info' } } }).valid, true);
    assert.equal(engine.analyze([]).valid, false);
  });
});

describe('Custom rule option validation', () => {
  it('validates effective frozen rule options once before evaluation', () => {
    const order: string[] = [];
    const engine = new HealthLint(
      [
        rule({
          validateOptions(options) {
            assert.equal(Object.isFrozen(options), true);
            assert.equal(Object.isFrozen(options.nested), true);
            order.push('validate');
          },
          evaluate({ options }) {
            assert.deepEqual(options, { nested: { threshold: 2 } });
            order.push('evaluate');
            return [];
          },
        }),
      ],
      { rules: { [id]: { options: { nested: { threshold: 2 } } } } },
    );
    assert.equal(engine.analyze({}).complete, true);
    assert.deepEqual(order, ['validate', 'evaluate']);
  });

  it('isolates option validation failures and never evaluates the failing rule', () => {
    let calls = 0;
    const engine = new HealthLint([
      rule({
        validateOptions() {
          throw new Error('private configuration');
        },
        evaluate() {
          calls++;
          return [];
        },
      }),
      rule({ id: 'example.later', evaluate: () => [] }),
    ]);
    const report = engine.analyze({});
    assert.equal(calls, 0);
    assert.equal(report.summary.rulesFailed, 1);
    assert.equal(report.summary.rulesExecuted, 1);
    assert.equal(report.complete, false);
    assert.equal(report.valid, false);
    assert.deepEqual(report.issues, []);
    assert.equal(JSON.stringify(report).includes('private configuration'), false);
  });

  it('does not validate disabled or format-inapplicable rules', () => {
    let calls = 0;
    const engine = new HealthLint([
      rule({
        formats: ['generic'],
        validateOptions() {
          calls++;
        },
      }),
    ]);
    assert.equal(
      engine.analyze({}, { rules: { [id]: { enabled: false } } }).summary.rulesSkipped,
      1,
    );
    assert.equal(engine.analyze({ resourceType: 'Patient' }).summary.rulesSkipped, 1);
    assert.equal(calls, 0);
  });

  it('rejects malformed hook definitions', () => {
    assert.throws(() => new HealthLint([rule({ validateOptions: 42 as never })]));
  });

  it('rejects asynchronous and non-void validation results', () => {
    for (const validateOptions of [
      () => Promise.resolve(),
      () => Promise.reject(new Error('unsupported')),
      () => false,
    ]) {
      const engine = new HealthLint([rule({ validateOptions })]);
      assert.equal(engine.analyze({}).summary.rulesFailed, 1);
    }
  });

  it('validates custom schemas without leaking policy or affecting other calls', () => {
    const engine = new HealthLint([rule()]);
    for (const minimum of [-1, 1.5, '2', null]) {
      const report = engine.analyze({}, { rules: { [id]: { options: { minimum } } } });
      assert.equal(report.summary.rulesFailed, 1);
    }
    assert.equal(engine.analyze({}).valid, true);
  });

  it('retains registered hook identity even if the original definition changes', () => {
    const definition = rule();
    const engine = new HealthLint([definition]);
    definition.validateOptions = () => {
      throw new Error('changed');
    };
    assert.equal(engine.analyze({}).valid, true);
  });
});
