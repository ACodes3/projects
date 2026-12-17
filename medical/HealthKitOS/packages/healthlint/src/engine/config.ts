import { isHealthLintSeverity } from '../diagnostics/issue.js';
import { isJsonObject, snapshot } from '../input/value.js';
import type { HealthLintJsonObject } from '../types/input.js';
import type { HealthLintOptions } from '../types/options.js';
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

export function resolveConfig(options: Readonly<HealthLintOptions>, ids: ReadonlySet<string>) {
  const value = object(options);
  keys(value, [
    'format',
    'encoding',
    'referenceDate',
    'rules',
    'includeEvidence',
    'calculateScore',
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
  const rules = new Map<string, ResolvedRuleConfig>();
  if (value.rules !== undefined) {
    for (const [id, raw] of Object.entries(object(value.rules))) {
      if (!ids.has(id)) throw new TypeError('Unknown HealthLint rule configuration.');
      const config = object(raw);
      keys(config, ['enabled', 'severity', 'options']);
      if (config.enabled !== undefined && typeof config.enabled !== 'boolean') {
        throw new TypeError('Invalid HealthLint rule enabled option.');
      }
      if (config.severity !== undefined && !isHealthLintSeverity(config.severity)) {
        throw new TypeError('Invalid HealthLint rule severity override.');
      }
      rules.set(
        id,
        Object.freeze({
          enabled: config.enabled !== false,
          ...(config.severity === undefined ? {} : { severity: config.severity }),
          options: config.options === undefined ? Object.freeze({}) : object(config.options),
        }),
      );
    }
  }
  return { options: value as unknown as Readonly<HealthLintOptions>, rules };
}
