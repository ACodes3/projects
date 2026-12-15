import type { Observation, VitalCode } from '@healthkitos/medmock';
import type { FhirCodeableConcept, FhirQuantity } from '../types/datatypes.js';
import mappings from './mappings.json' with { type: 'json' };
import { createInternalConcept } from './concepts.js';
import { FHIR_CODE_SYSTEMS } from './systems.js';
import { getUcumCode, toFhirQuantity } from './units.js';

export const FHIR_TERMINOLOGY_MAPPING_VERSION = mappings.mappingVersion;

interface VitalMappingDefinition {
  loincCode: string;
  sourceUnit: string;
  bloodPressureComponent: boolean;
}

export interface VitalMapping extends VitalMappingDefinition {
  ucumCode: string;
}

export type VitalMeasurementInput = Pick<
  Observation,
  'code' | 'codeSystem' | 'display' | 'category' | 'value' | 'unit'
>;

/** Intermediate mapping result, not a FHIR Observation resource. */
export interface MappedVitalMeasurement {
  code: FhirCodeableConcept;
  valueQuantity: FhirQuantity;
  bloodPressureComponent: boolean;
}

// Compile-time coverage of all public MedMock clinical vital codes.
const vitalSigns: Readonly<Record<VitalCode, VitalMappingDefinition>> = mappings.vitalSigns;

export function getVitalMapping(code: string): VitalMapping | undefined {
  if (!Object.hasOwn(vitalSigns, code)) {
    return undefined;
  }

  const definition = vitalSigns[code as VitalCode];
  const ucumCode = getUcumCode(definition.sourceUnit);

  if (ucumCode === undefined) {
    throw new Error(`Missing UCUM mapping for vital sign: ${code}`);
  }

  return { ...definition, ucumCode };
}

/** Map one source measurement without regenerating or rounding its numeric value. */
export function mapVitalMeasurement(input: VitalMeasurementInput): MappedVitalMeasurement {
  if (input.codeSystem !== 'healthkitos-observation' || input.category !== 'vital-signs') {
    throw new RangeError('Expected a HealthKitOS vital-sign observation.');
  }

  const mapping = getVitalMapping(input.code);

  if (mapping === undefined) {
    throw new RangeError(`Unsupported vital sign code: ${input.code}`);
  }

  if (input.unit !== mapping.sourceUnit) {
    throw new RangeError(`Unexpected unit for vital sign ${input.code}: ${input.unit}`);
  }

  const code = createInternalConcept(input.codeSystem, input.code, input.display);

  code.coding.unshift({ system: FHIR_CODE_SYSTEMS.loinc, code: mapping.loincCode });

  return {
    code,
    valueQuantity: toFhirQuantity(input.value, input.unit),
    bloodPressureComponent: mapping.bloodPressureComponent,
  };
}

/** Panel concept for a future grouped blood-pressure Observation. */
export function createBloodPressurePanelConcept(): FhirCodeableConcept {
  return {
    coding: [{ system: FHIR_CODE_SYSTEMS.loinc, code: mappings.bloodPressurePanelCode }],
    text: 'Blood pressure',
  };
}
