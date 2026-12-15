import type { FhirQuantity } from '../types/datatypes.js';
import mappings from './mappings.json' with { type: 'json' };
import { FHIR_CODE_SYSTEMS } from './systems.js';

const units: Readonly<Record<string, string>> = mappings.units;

/** Look up an explicitly supported source unit without guessing or converting values. */
export function getUcumCode(unit: string): string | undefined {
  return Object.hasOwn(units, unit) ? units[unit] : undefined;
}

/** Unknown units retain their original human-readable text, without a UCUM claim. */
export function toFhirQuantity(value: number, unit: string): FhirQuantity {
  if (!Number.isFinite(value)) {
    throw new RangeError('Quantity value must be finite.');
  }

  if (typeof unit !== 'string' || unit.trim().length === 0) {
    throw new RangeError('Quantity unit must be a nonempty string.');
  }

  const code = getUcumCode(unit);

  if (code === undefined) {
    return { value, unit };
  }

  return { value, unit, system: FHIR_CODE_SYSTEMS.ucum, code };
}
