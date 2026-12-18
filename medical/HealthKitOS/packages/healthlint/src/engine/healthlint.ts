import {
  countHealthLintIssues,
  createHealthLintIssue,
  isHealthLintCategory,
  isHealthLintRuleId,
  isHealthLintSeverity,
} from '../diagnostics/issue.js';
import { medmockCsvLocation } from '../adapters/medmock-csv.js';
import { prepareHealthLintInput } from '../input/prepare.js';
import { snapshot } from '../input/value.js';
import type { HealthLintIssue } from '../types/diagnostic.js';
import type { HealthLintConfiguration, HealthLintOptions } from '../types/options.js';
import type { HealthLintReport, HealthLintRuleResult } from '../types/report.js';
import type { HealthLintContext, HealthLintRule, HealthLintRuleMetadata } from '../types/rule.js';
import { resolveConfig, resolveDefaults } from './config.js';
import { calculateHealthLintMetrics } from './scoring.js';
import { HEALTHLINT_VERSION } from '../version.js';

const formats = ['generic', 'medmock', 'fhir-r4'];
const emptyOptions = Object.freeze({});

export class HealthLint {
  readonly #rules = new Map<string, HealthLintRule>();

  readonly #defaults: ReturnType<typeof resolveDefaults>;

  constructor(
    rules: readonly HealthLintRule[] = [],
    defaults: Readonly<HealthLintConfiguration> = {},
  ) {
    for (const rule of rules) this.registerRule(rule);
    this.#defaults = resolveDefaults(defaults, new Set(this.#rules.keys()));
  }

  /** Return registered metadata in execution order, without executable callbacks. */
  listRules(): readonly HealthLintRuleMetadata[] {
    return Object.freeze(
      [...this.#rules.values()].map((rule) =>
        Object.freeze({
          id: rule.id,
          description: rule.description,
          category: rule.category,
          severity: rule.severity,
          formats: rule.formats,
        }),
      ),
    );
  }

  registerRule(rule: HealthLintRule): this {
    if (
      !rule ||
      !isHealthLintRuleId(rule.id) ||
      !isHealthLintCategory(rule.category) ||
      !isHealthLintSeverity(rule.severity) ||
      typeof rule.description !== 'string' ||
      !rule.description.trim() ||
      typeof rule.evaluate !== 'function' ||
      (rule.validateOptions !== undefined && typeof rule.validateOptions !== 'function') ||
      !Array.isArray(rule.formats) ||
      rule.formats.length === 0 ||
      [...rule.formats].some((format) => !formats.includes(format)) ||
      new Set(rule.formats).size !== rule.formats.length
    ) {
      throw new TypeError('Invalid HealthLint rule definition.');
    }
    if (this.#rules.has(rule.id)) throw new TypeError('Duplicate HealthLint rule identifier.');
    this.#rules.set(
      rule.id,
      Object.freeze({
        id: rule.id,
        description: rule.description,
        category: rule.category,
        severity: rule.severity,
        formats: Object.freeze([...rule.formats]),
        evaluate: rule.evaluate,
        ...(rule.validateOptions === undefined ? {} : { validateOptions: rule.validateOptions }),
      }),
    );
    return this;
  }

  analyze(source: unknown, options: Readonly<HealthLintOptions> = {}): HealthLintReport {
    const rules = [...this.#rules.values()];
    const config = resolveConfig(options, new Set(rules.map((rule) => rule.id)), this.#defaults);
    const settings = config.options;
    const input = prepareHealthLintInput(source, settings);
    const issues: HealthLintIssue[] = [];
    const ruleResults: HealthLintRuleResult[] = [];
    let rulesExecuted = 0;
    let rulesSkipped = 0;
    let rulesFailed = 0;
    for (const rule of rules) {
      const override = config.rules.get(rule.id);
      const reason =
        override?.enabled === false
          ? 'disabled'
          : !rule.formats.includes(input.format)
            ? 'format-not-applicable'
            : undefined;
      if (reason !== undefined) {
        rulesSkipped++;
        ruleResults.push({ ruleId: rule.id, status: 'skipped', issueCount: 0, reason });
        continue;
      }
      const context: HealthLintContext = Object.freeze({
        input,
        options: override?.options ?? emptyOptions,
        includeEvidence: settings.includeEvidence === true,
        ...(settings.referenceDate === undefined ? {} : { referenceDate: settings.referenceDate }),
      });
      try {
        if (rule.validateOptions) {
          const validation: unknown = rule.validateOptions(context.options);
          if (validation instanceof Promise) void validation.catch(() => undefined);
          if (validation !== undefined) {
            throw new TypeError('Expected synchronous rule option validation.');
          }
        }
        const result: unknown = rule.evaluate(context);
        if (result instanceof Promise) {
          // Prevent an unsupported async result from producing an unhandled rejection.
          void result.catch(() => undefined);
          throw new TypeError('Expected synchronous rule findings.');
        }
        if (!Array.isArray(result)) throw new TypeError('Expected synchronous rule findings.');
        const pending: HealthLintIssue[] = [];
        for (const issue of result as readonly HealthLintIssue[]) {
          if (
            issue.ruleId !== rule.id ||
            issue.category !== rule.category ||
            !isHealthLintSeverity(issue.severity) ||
            (issue.recordIndex !== undefined && issue.recordIndex >= input.records.length)
          ) {
            throw new TypeError('Invalid rule finding ownership or record index.');
          }
          const finding = createHealthLintIssue(
            { ...issue, severity: override?.severity ?? rule.severity },
            context,
          );
          const csvLocation = medmockCsvLocation(input, finding.path);
          pending.push({
            ...finding,
            ...(csvLocation ? { csvLocation } : {}),
            ...(finding.actual === undefined ? {} : { actual: snapshot(finding.actual, 128) }),
            ...(finding.expected === undefined
              ? {}
              : { expected: snapshot(finding.expected, 128) }),
          });
        }
        for (const finding of pending) issues.push(finding);
        rulesExecuted++;
        ruleResults.push({ ruleId: rule.id, status: 'executed', issueCount: pending.length });
      } catch {
        rulesFailed++;
        ruleResults.push({
          ruleId: rule.id,
          status: 'failed',
          issueCount: 0,
          reason: 'rule-evaluation-failed',
        });
      }
    }
    const counts = countHealthLintIssues(issues);
    const complete = rulesFailed === 0 && rulesExecuted > 0;
    const scoring =
      settings.calculateScore === true
        ? calculateHealthLintMetrics(rules, ruleResults, issues, complete, settings.severityWeights)
        : { score: null, metrics: {} };
    return {
      version: HEALTHLINT_VERSION,
      format: input.format,
      ...(input.medmockCsv ? { medmockCsv: input.medmockCsv } : {}),
      complete,
      valid: complete && counts.errors === 0,
      score: scoring.score,
      summary: {
        records: input.records.length,
        ...counts,
        rulesExecuted,
        rulesSkipped,
        rulesFailed,
      },
      issues,
      ruleResults,
      metrics: scoring.metrics,
    };
  }
}
