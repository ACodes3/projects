import { isHealthLintSeverity } from '../diagnostics/issue.js';
import { isJsonObject, snapshot } from '../input/value.js';
import type { HealthLintJsonObject } from '../types/input.js';
import type { HealthLintConfiguration, HealthLintOptions } from '../types/options.js';
import type { HealthLintSeverity } from '../types/diagnostic.js';

export interface ResolvedRuleConfig {
  readonly enabled: boolean;
  readonly severity?: HealthLintSeverity;
  readonly options: HealthLintJsonObject;
}

function object(value: unknown): HealthLintJsonObject {
  const copy = snapshot(value, 128);
  if (!isJsonObject(copy)) throw new TypeError('Expected an options object.');
  return copy;
}

function keys(value: HealthLintJsonObject, allowed: readonly string[]): void {
  if (Object.keys(value).some((key) => !allowed.includes(key))) {
    throw new TypeError('Unknown HealthLint configuration property.');
  }
}

function validDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  if (value.startsWith('0000')) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

interface ResolvedConfig {
  readonly options: Readonly<Omit<HealthLintOptions, 'rules'>>;
  readonly rules: ReadonlyMap<string, ResolvedRuleConfig>;
}

export function resolveDefaults(
  defaults: Readonly<HealthLintConfiguration>,
  ids: ReadonlySet<string>,
): ResolvedConfig {
  const value = object(defaults);
  keys(value, ['referenceDate', 'rules', 'includeEvidence', 'calculateScore', 'severityWeights']);
  return resolveConfig(value as unknown as HealthLintConfiguration, ids);
}

export function resolveConfig(
  options: Readonly<HealthLintOptions>,
  ids: ReadonlySet<string>,
  defaults?: ResolvedConfig,
): ResolvedConfig {
  const value = object(options);
  keys(value, [
    'format',
    'encoding',
    'referenceDate',
    'rules',
    'includeEvidence',
    'calculateScore',
    'severityWeights',
    'csvDelimiter',
    'medmockCsv',
    'maxDepth',
  ]);
  for (const key of ['includeEvidence', 'calculateScore']) {
    if (value[key] !== undefined && typeof value[key] !== 'boolean') {
      throw new TypeError('Invalid HealthLint boolean option.');
    }
  }
  if (value.referenceDate !== undefined && !validDate(value.referenceDate)) {
    throw new TypeError('Invalid HealthLint reference date.');
  }
  if (value.severityWeights !== undefined) {
    const weights = object(value.severityWeights);
    keys(weights, ['error', 'warning', 'info']);
    for (const weight of Object.values(weights)) {
      if (typeof weight !== 'number' || !Number.isFinite(weight) || weight < 0 || weight > 1) {
        throw new TypeError('Invalid HealthLint severity weight.');
      }
    }
  }
  const { rules: rawRules, ...settings } = value;
  const rules = new Map(defaults?.rules);
  if (rawRules !== undefined) {
    for (const [id, raw] of Object.entries(object(rawRules))) {
      if (!ids.has(id)) throw new TypeError('Unknown HealthLint rule configuration.');
      const config = object(raw);
      keys(config, ['enabled', 'severity', 'options']);
      if (config.enabled !== undefined && typeof config.enabled !== 'boolean') {
        throw new TypeError('Invalid HealthLint rule enabled option.');
      }
      if (config.severity !== undefined && !isHealthLintSeverity(config.severity)) {
        throw new TypeError('Invalid HealthLint rule severity override.');
      }
      const inherited = rules.get(id);
      const severity = config.severity ?? inherited?.severity;
      rules.set(
        id,
        Object.freeze({
          enabled: (config.enabled ?? inherited?.enabled) !== false,
          ...(severity === undefined ? {} : { severity }),
          options:
            config.options === undefined
              ? (inherited?.options ?? Object.freeze({}))
              : object(config.options),
        }),
      );
    }
  }
  return {
    options: Object.freeze({ ...defaults?.options, ...settings }) as Readonly<
      Omit<HealthLintOptions, 'rules'>
    >,
    rules,
  };
}
