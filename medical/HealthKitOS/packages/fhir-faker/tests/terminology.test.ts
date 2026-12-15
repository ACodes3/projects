import { assert, describe, it } from 'vitest';
import type { VitalCode } from '@healthkitos/medmock';
import {
  FHIR_R4_VERSION,
  FHIR_CODE_SYSTEMS,
  HEALTHKITOS_CODE_SYSTEMS,
  FHIR_TERMINOLOGY_MAPPING_VERSION,
  getInternalCodeSystem,
  createInternalConcept,
  getUcumCode,
  toFhirQuantity,
  getVitalMapping,
  mapVitalMeasurement,
  createBloodPressurePanelConcept,
} from '../src/index.js';
import type { HealthKitOSCodeSystem, VitalMeasurementInput } from '../src/index.js';

const EXPECTED_VITALS = [
  ['HK-OBS-001', '8867-4', 'bpm', '/min', false],
  ['HK-OBS-002', '8480-6', 'mmHg', 'mm[Hg]', true],
  ['HK-OBS-003', '8462-4', 'mmHg', 'mm[Hg]', true],
  ['HK-OBS-004', '8310-5', '°C', 'Cel', false],
  ['HK-OBS-005', '2708-6', '%', '%', false],
  ['HK-OBS-006', '9279-1', 'breaths/min', '/min', false],
  ['HK-OBS-007', '29463-7', 'kg', 'kg', false],
  ['HK-OBS-008', '8302-2', 'cm', 'cm', false],
  ['HK-CVIT-001', '39156-5', 'kg/m²', 'kg/m2', false],
] as const satisfies readonly (readonly [VitalCode, string, string, string, boolean])[];

function heartRate(): VitalMeasurementInput {
  return {
    code: 'HK-OBS-001',
    codeSystem: 'healthkitos-observation',
    display: 'Heart rate',
    category: 'vital-signs',
    unit: 'bpm',
    value: 72,
  };
}

describe('FHIR R4 terminology foundation', () => {
  it('pins the FHIR specification and mapping version independently', () => {
    assert.equal(FHIR_R4_VERSION, '4.0.1');
    assert.equal(FHIR_TERMINOLOGY_MAPPING_VERSION, '1.0.0');
    assert.equal(FHIR_CODE_SYSTEMS.loinc, 'http://loinc.org');
    assert.equal(FHIR_CODE_SYSTEMS.ucum, 'http://unitsofmeasure.org');
    assert.equal(FHIR_CODE_SYSTEMS.snomedCt, 'http://snomed.info/sct');
    assert.equal(FHIR_CODE_SYSTEMS.rxNorm, 'http://www.nlm.nih.gov/research/umls/rxnorm');
  });

  it('assigns unique stable URI identifiers to internal terminology domains', () => {
    const systems = Object.values(HEALTHKITOS_CODE_SYSTEMS);
    assert.equal(new Set(systems).size, systems.length);
    assert.ok(Object.isFrozen(HEALTHKITOS_CODE_SYSTEMS));
    assert.ok(Object.isFrozen(FHIR_CODE_SYSTEMS));
    assert.equal(
      getInternalCodeSystem('healthkitos-condition'),
      'https://github.com/ACodes3/HealthKitOS/CodeSystem/condition',
    );
    assert.throws(() => getInternalCodeSystem('constructor' as HealthKitOSCodeSystem), RangeError);
  });

  it('preserves unmapped concepts without inventing standard codes', () => {
    const result = createInternalConcept('healthkitos-condition', 'HK-CON-001', 'Hypertension');
    assert.deepEqual(result, {
      coding: [
        {
          system: 'https://github.com/ACodes3/HealthKitOS/CodeSystem/condition',
          code: 'HK-CON-001',
          display: 'Hypertension',
        },
      ],
      text: 'Hypertension',
    });
  });

  it('omits absent optional display fields and preserves non-ASCII text', () => {
    assert.deepEqual(createInternalConcept('healthkitos-procedure', 'blood-draw'), {
      coding: [
        {
          system: 'https://github.com/ACodes3/HealthKitOS/CodeSystem/procedure',
          code: 'blood-draw',
        },
      ],
    });
    const concept = createInternalConcept('healthkitos-social-history', 'occupation', 'Učitelj');
    assert.equal(concept.text, 'Učitelj');
    assert.equal(concept.coding[0]?.display, 'Učitelj');
  });

  it('rejects empty or malformed concept codes and empty displays', () => {
    for (const code of ['', ' ', ' HK-CON-001', 'HK-CON-001 ', 'a  b', 'a\tb', 'a\n', 'a\nb']) {
      assert.throws(() => createInternalConcept('healthkitos-condition', code), RangeError);
    }
    assert.throws(
      () => createInternalConcept('healthkitos-condition', 'HK-CON-001', ' '),
      RangeError,
    );
  });

  it('maps every supported clinical vital code to the required R4 LOINC and UCUM codes', () => {
    for (const [
      sourceCode,
      loincCode,
      sourceUnit,
      ucumCode,
      bloodPressureComponent,
    ] of EXPECTED_VITALS) {
      assert.deepEqual(getVitalMapping(sourceCode), {
        loincCode,
        sourceUnit,
        bloodPressureComponent,
        ucumCode,
      });

      const source: VitalMeasurementInput = {
        ...heartRate(),
        code: sourceCode,
        unit: sourceUnit,
        value: 12.345,
      };
      const mapped = mapVitalMeasurement(source);
      assert.equal(mapped.code.coding[0]?.code, loincCode);
      assert.equal(mapped.code.coding[0]?.system, FHIR_CODE_SYSTEMS.loinc);
      assert.equal(mapped.code.coding[1]?.code, sourceCode);
      assert.equal(
        mapped.code.coding[1]?.system,
        HEALTHKITOS_CODE_SYSTEMS['healthkitos-observation'],
      );
      assert.deepEqual(mapped.valueQuantity, {
        value: 12.345,
        unit: sourceUnit,
        system: FHIR_CODE_SYSTEMS.ucum,
        code: ucumCode,
      });
      assert.equal(mapped.bloodPressureComponent, bloodPressureComponent);
    }
  });

  it('preserves original source display and exact value without modifying the input', () => {
    const input = Object.freeze({ ...heartRate(), value: 72.25 });
    const before = JSON.stringify(input);
    const result = mapVitalMeasurement(input);
    assert.equal(result.code.text, input.display);
    assert.equal(result.code.coding[1]?.display, input.display);
    assert.equal(result.valueQuantity.value, 72.25);
    assert.equal(JSON.stringify(input), before);
    assert.deepEqual(mapVitalMeasurement(input), result);
  });

  it('provides a blood pressure panel concept without inventing a source panel code', () => {
    assert.deepEqual(createBloodPressurePanelConcept(), {
      coding: [{ system: FHIR_CODE_SYSTEMS.loinc, code: '85354-9' }],
      text: 'Blood pressure',
    });
    assert.equal(getVitalMapping('HK-OBS-002')?.bloodPressureComponent, true);
    assert.equal(getVitalMapping('HK-OBS-003')?.bloodPressureComponent, true);
  });

  it('rejects unsupported observations and unit mismatches instead of guessing', () => {
    assert.equal(getVitalMapping('HK-OBS-009'), undefined);
    assert.equal(getVitalMapping('__proto__'), undefined);
    assert.equal(getVitalMapping('constructor'), undefined);
    assert.throws(() => mapVitalMeasurement({ ...heartRate(), code: 'HK-OBS-009' }), RangeError);
    assert.throws(
      () => mapVitalMeasurement({ ...heartRate(), category: 'laboratory' }),
      RangeError,
    );
    assert.throws(() => mapVitalMeasurement({ ...heartRate(), unit: 'kg' }), RangeError);
  });

  it('normalizes known measurement units without numerical conversion', () => {
    const units = [
      ['10^12/L', '10*12/L'],
      ['10^9/L', '10*9/L'],
      ['g/dL', 'g/dL'],
      ['fL', 'fL'],
      ['pg', 'pg'],
      ['mmol/L', 'mmol/L'],
      ['µmol/L', 'umol/L'],
      ['U/L', 'U/L'],
      ['g/L', 'g/L'],
      ['mIU/L', 'm[IU]/L'],
      ['pmol/L', 'pmol/L'],
      ['µg/L', 'ug/L'],
      ['mg', 'mg'],
      ['microgram', 'ug'],
    ] as const;

    for (const [unit, code] of units) {
      assert.equal(getUcumCode(unit), code);
      assert.deepEqual(toFhirQuantity(1.25, unit), {
        value: 1.25,
        unit,
        system: FHIR_CODE_SYSTEMS.ucum,
        code,
      });
    }
  });

  it('keeps unsupported units as text without assigning UCUM semantics', () => {
    for (const unit of ['puff', 'unknown', 'KG', 'constructor', '__proto__']) {
      assert.equal(getUcumCode(unit), undefined);
      assert.deepEqual(toFhirQuantity(2, unit), { value: 2, unit });
    }
  });

  it('rejects non-finite quantities and empty units but preserves finite fixture values', () => {
    for (const value of [NaN, Infinity, -Infinity]) {
      assert.throws(() => toFhirQuantity(value, 'kg'), RangeError);
      assert.throws(() => mapVitalMeasurement({ ...heartRate(), value }), RangeError);
    }
    assert.throws(() => toFhirQuantity(1, ''), RangeError);
    assert.throws(() => toFhirQuantity(1, ' '), RangeError);
    assert.equal(toFhirQuantity(-1.25, 'kg').value, -1.25);
    assert.equal(toFhirQuantity(0, 'kg').value, 0);
  });

  it('returns independent results that cannot mutate the mapping catalog', () => {
    const first = getVitalMapping('HK-OBS-001');
    assert.ok(first !== undefined);
    if (first === undefined) {
      throw new Error('Expected heart rate mapping.');
    }
    first.loincCode = 'changed';
    assert.equal(getVitalMapping('HK-OBS-001')?.loincCode, '8867-4');

    const result = mapVitalMeasurement(heartRate());
    result.code.coding.length = 0;
    result.valueQuantity.value = 999;
    const repeated = mapVitalMeasurement(heartRate());
    assert.equal(repeated.code.coding.length, 2);
    assert.equal(repeated.valueQuantity.value, 72);
  });
});
