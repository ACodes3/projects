import type { FhirCodeableConcept } from '../types/datatypes.js';
import { getInternalCodeSystem } from './systems.js';
import type { HealthKitOSCodeSystem } from './systems.js';

/** Preserve a local concept without asserting a standardized terminology mapping. */
export function createInternalConcept(
  sourceSystem: HealthKitOSCodeSystem,
  code: string,
  display?: string,
): FhirCodeableConcept {
  if (typeof code !== 'string' || code.trim() !== code || !/^\S+(?: \S+)*$/u.test(code)) {
    throw new RangeError('Code must be nonempty and contain no invalid whitespace.');
  }

  if (display !== undefined && (typeof display !== 'string' || display.trim().length === 0)) {
    throw new RangeError('Display must be a nonempty string when supplied.');
  }

  const coding = { system: getInternalCodeSystem(sourceSystem), code };

  if (display === undefined) {
    return { coding: [coding] };
  }

  return { coding: [{ ...coding, display }], text: display };
}
