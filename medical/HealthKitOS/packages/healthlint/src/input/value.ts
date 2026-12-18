import type { HealthLintJsonObject, HealthLintJsonValue } from '../types/input.js';
import { HealthLintInputError } from './error.js';

export function isJsonObject(value: HealthLintJsonValue): value is HealthLintJsonObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function pointer(base: string, key: string | number): string {
  return `${base}/${String(key).replace(/~/g, '~0').replace(/\//g, '~1')}`;
}

// Snapshot only JSON-compatible data, without invoking getters or toJSON methods.
export function snapshot(input: unknown, maxDepth: number): HealthLintJsonValue {
  const active = new Set<object>();
  function visit(value: unknown, path: string, depth: number): HealthLintJsonValue {
    if (depth > maxDepth) {
      throw new HealthLintInputError('DEPTH_LIMIT', 'Input exceeds the configured depth.', path);
    }
    if (value === null || typeof value === 'boolean' || typeof value === 'string') return value;
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value !== 'object' || value === null || active.has(value)) {
      throw new HealthLintInputError(
        'INVALID_VALUE',
        'Expected acyclic JSON-compatible data.',
        path,
      );
    }
    const array = Array.isArray(value);
    const prototype: unknown = Object.getPrototypeOf(value);
    if (!array && prototype !== Object.prototype && prototype !== null) {
      throw new HealthLintInputError('INVALID_VALUE', 'Expected a plain JSON object.', path);
    }
    active.add(value);
    try {
      const keys = Reflect.ownKeys(value);
      if (array) {
        if (keys.length !== value.length + 1) {
          throw new HealthLintInputError('INVALID_VALUE', 'Expected a dense JSON array.', path);
        }
        const result: HealthLintJsonValue[] = [];
        for (let i = 0; i < value.length; i += 1) {
          result.push(read(value, String(i), path, depth));
        }
        return Object.freeze(result);
      }
      const result: Record<string, HealthLintJsonValue> = {};
      for (const key of keys) {
        if (typeof key !== 'string') {
          throw new HealthLintInputError('INVALID_VALUE', 'Symbol keys are not JSON data.', path);
        }
        Object.defineProperty(result, key, {
          value: read(value, key, path, depth),
          enumerable: true,
          writable: false,
          configurable: false,
        });
      }
      return Object.freeze(result);
    } finally {
      active.delete(value);
    }
  }
  function read(object: object, key: string, path: string, depth: number): HealthLintJsonValue {
    const next = pointer(path, key);
    const descriptor = Object.getOwnPropertyDescriptor(object, key);
    if (!descriptor || !descriptor.enumerable || !('value' in descriptor)) {
      throw new HealthLintInputError(
        'INVALID_VALUE',
        'Expected an enumerable data property.',
        next,
      );
    }
    return visit(descriptor.value, next, depth + 1);
  }
  return visit(input, '', 0);
}
