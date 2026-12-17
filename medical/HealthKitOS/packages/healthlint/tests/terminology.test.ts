import { assert, describe, it } from 'vitest';
import { createHealthLint, HealthLint, HEALTHLINT_TERMINOLOGY_RULES } from '../src/index.js';
import type { HealthLintOptions } from '../src/index.js';

const lint = new HealthLint(HEALTHLINT_TERMINOLOGY_RULES);
const medmock: HealthLintOptions = { format: 'medmock' };
const genericId = 'terminology.generic-values';
const base = 'https://github.com/ACodes3/HealthKitOS/CodeSystem/';
const ucum = 'http://unitsofmeasure.org';
const med = (source: object) => ({ synthetic: true, ruleVersion: '1.0.0', patient: {}, ...source });
const fhir = (source: object) => ({ resourceType: 'Observation', ...source });
const allowed = (values: (string | number | boolean)[], field = 'code'): HealthLintOptions => ({
  rules: { [genericId]: { options: { fields: [{ field, values }] } } },
});
function findings(source: unknown, options?: HealthLintOptions): string[] {
  const before = JSON.stringify([source, options]);
  const report = lint.analyze(source, options);
  assert.equal(report.summary.rulesFailed, 0);
  assert.deepEqual(lint.analyze(source, options), report);
  assert.equal(JSON.stringify([source, options]), before);
  return report.issues.map((issue) => `${issue.ruleId}:${issue.path}`);
}
const vitalCodes = [
  ['HK-OBS-001', 'Heart rate', 'bpm', '8867-4', '/min'],
  ['HK-OBS-002', 'Systolic blood pressure', 'mmHg', '8480-6', 'mm[Hg]'],
  ['HK-OBS-003', 'Diastolic blood pressure', 'mmHg', '8462-4', 'mm[Hg]'],
  ['HK-OBS-004', 'Body temperature', '°C', '8310-5', 'Cel'],
  ['HK-OBS-005', 'Oxygen saturation', '%', '2708-6', '%'],
  ['HK-OBS-006', 'Respiratory rate', 'breaths/min', '9279-1', '/min'],
  ['HK-OBS-007', 'Body weight', 'kg', '29463-7', 'kg'],
  ['HK-OBS-008', 'Body height', 'cm', '8302-2', 'cm'],
  ['HK-CVIT-001', 'Body mass index', 'kg/m²', '39156-5', 'kg/m2'],
] as const;
const labs = [
  [
    'cbc',
    'whole-blood',
    [
      ['rbc', '10^12/L'],
      ['hemoglobin', 'g/dL'],
      ['hematocrit', '%'],
      ['wbc', '10^9/L'],
      ['platelets', '10^9/L'],
      ['mcv', 'fL'],
      ['mch', 'pg'],
      ['mchc', 'g/dL'],
      ['rdw', '%'],
    ],
  ],
  [
    'metabolic',
    'serum',
    [
      ['glucose', 'mmol/L'],
      ['creatinine', 'µmol/L'],
      ['sodium', 'mmol/L'],
      ['potassium', 'mmol/L'],
      ['chloride', 'mmol/L'],
      ['bicarbonate', 'mmol/L'],
      ['calcium', 'mmol/L'],
      ['urea', 'mmol/L'],
      ['alt', 'U/L'],
      ['ast', 'U/L'],
      ['albumin', 'g/L'],
      ['bilirubin', 'µmol/L'],
      ['alkaline-phosphatase', 'U/L'],
      ['total-protein', 'g/L'],
    ],
  ],
  [
    'lipids',
    'serum',
    [
      ['total-cholesterol', 'mmol/L'],
      ['hdl', 'mmol/L'],
      ['ldl', 'mmol/L'],
      ['triglycerides', 'mmol/L'],
    ],
  ],
  ['glycemic', 'whole-blood', [['hba1c', '%']]],
  [
    'thyroid',
    'serum',
    [
      ['tsh', 'mIU/L'],
      ['free-t4', 'pmol/L'],
    ],
  ],
  [
    'iron',
    'serum',
    [
      ['ferritin', 'µg/L'],
      ['serum-iron', 'µmol/L'],
      ['tibc', 'µmol/L'],
      ['transferrin-saturation', '%'],
    ],
  ],
] as const;

describe('Terminology and measurement consistency', () => {
  it('registers eight frozen rules after the clinical catalog', () => {
    assert.equal(HEALTHLINT_TERMINOLOGY_RULES.length, 8);
    assert.ok(Object.isFrozen(HEALTHLINT_TERMINOLOGY_RULES));
    const ids = createHealthLint()
      .analyze({})
      .ruleResults.map((result) => result.ruleId);
    assert.equal(ids.length, 46);
    assert.deepEqual(
      ids.slice(-8),
      HEALTHLINT_TERMINOLOGY_RULES.map((item) => item.id),
    );
    assert.ok(HEALTHLINT_TERMINOLOGY_RULES.every((item) => Object.isFrozen(item)));
  });
  it('does not infer generic catalog values', () =>
    assert.deepEqual(findings({ code: 'anything', unit: 'anything' }), []));
  it('preserves scalar types including zero and false', () =>
    assert.deepEqual(
      findings(
        [{ code: 0 }, { code: false }, { code: '0' }, { code: 'false' }],
        allowed([0, false, '0']),
      ),
      [`${genericId}:/3/code`],
    ));
  it('ignores absent and null values for completeness rules', () =>
    assert.deepEqual(findings([{}, { code: null }], allowed(['A'])), []));
  it('checks CSV without coercion', () =>
    assert.deepEqual(findings('code,label\n001,A\n1,B', allowed(['001'])), [
      `${genericId}:/1/code`,
    ]));
  it('escapes JSON Pointer field tokens', () =>
    assert.deepEqual(findings({ 'a/b~c': 'B' }, allowed(['A'], 'a/b~c')), [
      `${genericId}:/a~1b~0c`,
    ]));
  it('ignores inherited property names', () =>
    assert.deepEqual(findings({}, allowed(['A'], 'toString')), []));
  it('supports an own special property', () =>
    assert.deepEqual(findings(JSON.parse('{"__proto__":"B"}'), allowed(['A'], '__proto__')), [
      `${genericId}:/__proto__`,
    ]));
  it('rejects non-scalar supplied values without guessing their meaning', () =>
    assert.deepEqual(findings({ code: { value: 'A' } }, allowed(['A'])), [`${genericId}:/code`]));
  for (const options of [
    { unknown: true },
    { fields: 'bad' },
    { fields: [{ field: '', values: ['A'] }] },
    { fields: [{ field: 'code', values: [] }] },
    { fields: [{ field: 'code', values: [null] }] },
    { fields: [{ field: 'code', values: [{}] }] },
    { fields: [{ field: 'code', values: ['A', 'A'] }] },
    {
      fields: [
        { field: 'code', values: ['A'] },
        { field: 'code', values: ['B'] },
      ],
    },
    { fields: [{ field: 'code', values: ['A'], unknown: true }] },
  ]) {
    it(`rejects invalid generic configuration ${JSON.stringify(options)}`, () => {
      const report = lint.analyze({ code: 'B' }, { rules: { [genericId]: { options } } });
      assert.equal(report.summary.rulesFailed, 1);
      assert.equal(report.issues.length, 0);
    });
  }
  it('preserves severity overrides and evidence privacy', () => {
    const report = lint.analyze(
      { code: 'PRIVATE-CODE' },
      {
        includeEvidence: true,
        rules: {
          [genericId]: {
            severity: 'warning',
            options: { fields: [{ field: 'code', values: ['A'] }] },
          },
        },
      },
    );
    assert.equal(report.valid, true);
    assert.equal(report.issues[0]?.severity, 'warning');
    assert.equal(report.issues[0]?.expected, 'compatible terminology');
    assert.equal(JSON.stringify(report.issues).includes('PRIVATE-CODE'), false);
  });
  it('supports disabling rules', () =>
    assert.deepEqual(
      findings(
        { code: 'B' },
        {
          rules: {
            [genericId]: {
              enabled: false,
              options: { fields: [{ field: 'code', values: ['A'] }] },
            },
          },
        },
      ),
      [],
    ));
  it('rejects unsupported options for built-in terminology rules', () =>
    assert.equal(
      lint.analyze(fhir({}), {
        rules: { 'terminology.fhir-coding': { options: { unknown: true } } },
      }).summary.rulesFailed,
      1,
    ));
  for (const [field, code, display] of [
    ['conditions', 'HK-CON-001', 'Hypertension'],
    ['conditions', 'HK-CCON-001', 'Acute appendicitis'],
    ['allergies', 'HK-ALG-001', 'Penicillin'],
    ['allergies', 'HK-CALG-004', 'Previous hepatitis B vaccine reaction'],
    ['medications', 'HK-MED-004', 'Penicillin'],
    ['medications', 'HK-CMED-001', 'Budesonide'],
    ['procedures', 'appendectomy', 'Laparoscopic appendectomy'],
    ['immunizations', 'hepatitis-b', 'Hepatitis B vaccine'],
  ] as const) {
    it(`accepts modeled code ${code}`, () =>
      assert.deepEqual(findings(med({ [field]: [{ code, display }] })), []));
    it(`rejects incorrect display for ${code}`, () =>
      assert.deepEqual(findings(med({ [field]: [{ code, display: 'wrong' }] })), [
        `terminology.medmock-codes:/${field}/0/display`,
      ]));
    it(`rejects unknown code in ${field}`, () =>
      assert.deepEqual(findings(med({ [field]: [{ code: 'UNKNOWN' }] })), [
        `terminology.medmock-codes:/${field}/0/code`,
      ]));
  }
  it('checks a corrupted code system in a recognized collection', () =>
    assert.deepEqual(findings(med({ conditions: [{ code: 'HK-CON-001', codeSystem: 'other' }] })), [
      'terminology.medmock-codes:/conditions/0/codeSystem',
    ]));
  it('checks independent records in explicit MedMock mode', () =>
    assert.deepEqual(
      findings(
        { patientId: 'P', authoredDate: '2024-01-01', code: 'HK-MED-004', codeSystem: 'other' },
        medmock,
      ),
      ['terminology.medmock-codes:/codeSystem'],
    ));
  it('checks family history condition code and display', () =>
    assert.deepEqual(
      findings(
        med({
          familyHistory: {
            entries: [
              { conditionCode: 'UNKNOWN' },
              { conditionCode: 'HK-CON-001', conditionDisplay: 'wrong' },
            ],
          },
        }),
      ),
      [
        'terminology.medmock-codes:/familyHistory/entries/0/conditionCode',
        'terminology.medmock-codes:/familyHistory/entries/1/conditionDisplay',
      ],
    ));
  it('permits uncoded puff dosage in the source model', () =>
    assert.deepEqual(
      findings(med({ medications: [{ code: 'HK-CMED-001', dose: { unit: 'puff' } }] })),
      [],
    ));
  it('checks modeled dosage units', () =>
    assert.deepEqual(
      findings(med({ medications: [{ code: 'HK-MED-001', dose: { unit: 'kg' } }] })),
      ['terminology.medmock-codes:/medications/0/dose/unit'],
    ));
  it('does not infer terminology from opaque MedMock metadata', () =>
    assert.deepEqual(findings(med({ metadata: { conditions: [{ code: 'UNKNOWN' }] } })), []));
  for (const [code, display, unit, loinc, ucumCode] of vitalCodes) {
    it(`accepts source measurement ${code}`, () =>
      assert.deepEqual(
        findings(med({ observations: [{ code, display, unit, category: 'vital-signs' }] })),
        [],
      ));
    it(`rejects incompatible source unit for ${code}`, () =>
      assert.deepEqual(findings(med({ observations: [{ code, display, unit: 'wrong' }] })), [
        'terminology.medmock-measurements:/observations/0/unit',
      ]));
    const measurement = (codedUnit: string) =>
      fhir({
        code: {
          coding: [
            { system: base + 'observation', code },
            { system: 'http://loinc.org', code: loinc },
          ],
        },
        valueQuantity: { value: 0, system: ucum, code: codedUnit },
      });
    it(`accepts mapped FHIR vital ${loinc}`, () =>
      assert.deepEqual(findings(measurement(ucumCode)), []));
    it(`rejects incompatible mapped FHIR unit for ${loinc}`, () =>
      assert.deepEqual(findings(measurement('mg')), [
        'terminology.fhir-measurements:/valueQuantity/code',
      ]));
  }
  it('preserves independent glucose code', () =>
    assert.deepEqual(
      findings(
        med({
          observations: [
            {
              code: 'HK-OBS-009',
              display: 'Blood glucose',
              unit: 'mmol/L',
              category: 'laboratory',
            },
          ],
        }),
      ),
      [],
    ));
  it('checks observation category against source code', () =>
    assert.deepEqual(
      findings(med({ observations: [{ code: 'HK-OBS-009', category: 'vital-signs' }] })),
      ['terminology.medmock-measurements:/observations/0/category'],
    ));
  it('checks observation display', () =>
    assert.deepEqual(findings(med({ observations: [{ code: 'HK-OBS-001', display: 'wrong' }] })), [
      'terminology.medmock-measurements:/observations/0/display',
    ]));
  it('checks unknown observation code', () =>
    assert.deepEqual(findings(med({ observations: [{ code: 'UNKNOWN' }] })), [
      'terminology.medmock-measurements:/observations/0/code',
    ]));
  it('preserves wrapper path and record index', () => {
    const report = lint.analyze({
      synthetic: true,
      records: [med({}), med({ observations: [{ code: 'HK-OBS-001', unit: 'kg' }] })],
    });
    assert.deepEqual(
      report.issues.map((item) => [item.path, item.recordIndex]),
      [['/records/1/observations/0/unit', 1]],
    );
  });
  for (const [code, specimen, rows] of labs) {
    const results = rows.map(([analyte, unit]) => ({ code: analyte, unit, reference: { unit } }));
    it(`accepts all modeled analytes in ${code}`, () =>
      assert.deepEqual(findings(med({ laboratoryPanels: [{ code, specimen, results }] })), []));
    it(`rejects incorrect specimen in ${code}`, () =>
      assert.deepEqual(
        findings(med({ laboratoryPanels: [{ code, specimen: 'plasma', results }] })),
        ['terminology.medmock-laboratory:/laboratoryPanels/0/specimen'],
      ));
    for (const [analyte] of rows) {
      it(`checks unit of ${code}/${analyte}`, () =>
        assert.deepEqual(
          findings(
            med({
              laboratoryPanels: [{ code, specimen, results: [{ code: analyte, unit: 'wrong' }] }],
            }),
          ),
          ['terminology.medmock-laboratory:/laboratoryPanels/0/results/0/unit'],
        ));
    }
  }
  it('rejects an analyte belonging to a different modeled panel', () =>
    assert.deepEqual(
      findings(med({ laboratoryPanels: [{ code: 'cbc', results: [{ code: 'glucose' }] }] })),
      ['terminology.medmock-laboratory:/laboratoryPanels/0/results/0/code'],
    ));
  it('checks laboratory display and interval unit independently', () =>
    assert.deepEqual(
      findings(
        med({
          laboratoryPanels: [
            {
              code: 'cbc',
              results: [
                { code: 'hemoglobin', display: 'wrong', unit: 'g/dL', reference: { unit: 'kg' } },
              ],
            },
          ],
        }),
      ),
      [
        'terminology.medmock-laboratory:/laboratoryPanels/0/results/0/display',
        'terminology.medmock-laboratory:/laboratoryPanels/0/results/0/reference/unit',
      ],
    ));
  it('checks unknown panel and analyte codes', () =>
    assert.deepEqual(
      findings(med({ laboratoryPanels: [{ code: 'unknown', results: [{ code: 'unknown' }] }] })),
      [
        'terminology.medmock-laboratory:/laboratoryPanels/0/code',
        'terminology.medmock-laboratory:/laboratoryPanels/0/results/0/code',
      ],
    ));
  it('accepts text-only concepts, unrecognized external systems and optional display', () =>
    assert.deepEqual(
      findings([
        fhir({ code: { text: 'unknown' } }),
        fhir({
          code: {
            coding: [{ system: 'urn:external', code: 'external-code', userSelected: false }],
          },
        }),
      ]),
      [],
    ));
  it('accepts valid code with an internal space', () =>
    assert.deepEqual(
      findings(fhir({ code: { coding: [{ system: 'urn:external', code: 'A B' }] } })),
      [],
    ));
  for (const invalid of ['', ' ', ' A', 'A ', 'A  B', 'A\n', 'A\tB', 123]) {
    it(`checks Coding code whitespace and type ${JSON.stringify(invalid)}`, () =>
      assert.deepEqual(findings(fhir({ code: { coding: [{ code: invalid }] } })), [
        'terminology.fhir-coding:/code/coding/0/code',
      ]));
  }
  it('checks Coding string and boolean fields', () =>
    assert.deepEqual(
      findings(
        fhir({
          code: { coding: [{ system: 1, version: false, display: ' ', userSelected: 'false' }] },
        }),
      ),
      [
        'terminology.fhir-coding:/code/coding/0/system',
        'terminology.fhir-coding:/code/coding/0/version',
        'terminology.fhir-coding:/code/coding/0/display',
        'terminology.fhir-coding:/code/coding/0/userSelected',
      ],
    ));
  it('permits extension-only primitive Coding fields', () =>
    assert.deepEqual(
      findings(
        fhir({
          code: {
            coding: [{ _code: { extension: [{ url: 'urn:x', valueString: 'not available' }] } }],
          },
        }),
      ),
      [],
    ));
  it('rejects unknown code in a supported local namespace', () =>
    assert.deepEqual(
      findings(fhir({ code: { coding: [{ system: base + 'observation', code: 'UNKNOWN' }] } })),
      ['terminology.fhir-coding:/code/coding/0/code'],
    ));
  it('permits unknown code in an unsupported namespace', () =>
    assert.deepEqual(
      findings(fhir({ code: { coding: [{ system: base + 'future-catalog', code: 'UNKNOWN' }] } })),
      [],
    ));
  it('checks local social-history and specimen catalogs', () =>
    assert.deepEqual(
      findings([
        {
          resourceType: 'Specimen',
          type: { coding: [{ system: base + 'specimen', code: 'unknown' }] },
        },
        fhir({
          valueCodeableConcept: { coding: [{ system: base + 'social-history', code: 'unknown' }] },
        }),
      ]),
      [
        'terminology.fhir-coding:/0/type/coding/0/code',
        'terminology.fhir-coding:/1/valueCodeableConcept/coding/0/code',
      ],
    ));
  it('checks direct Coding in Encounter.class', () =>
    assert.deepEqual(findings({ resourceType: 'Encounter', class: { code: 42 } }), [
      'terminology.fhir-coding:/class/code',
    ]));
  it('checks Coding array shape and entries', () =>
    assert.deepEqual(
      findings([fhir({ code: { coding: {} } }), fhir({ code: { coding: [null, 1] } })]),
      [
        'terminology.fhir-concepts:/0/code/coding',
        'terminology.fhir-concepts:/1/code/coding/0',
        'terminology.fhir-concepts:/1/code/coding/1',
      ],
    ));
  it('checks malformed text in a selected text-only concept', () =>
    assert.deepEqual(findings(fhir({ code: { text: 42 } })), [
      'terminology.fhir-concepts:/code/text',
    ]));
  it('checks known contradictory local and LOINC vital codings', () =>
    assert.deepEqual(
      findings(
        fhir({
          code: {
            coding: [
              { system: base + 'observation', code: 'HK-OBS-001' },
              { system: 'http://loinc.org', code: '8302-2' },
            ],
          },
        }),
      ),
      ['terminology.fhir-concepts:/code/coding'],
    ));
  it('does not assume unknown external LOINC codes are invalid', () =>
    assert.deepEqual(
      findings(
        fhir({
          code: { coding: [{ system: 'http://loinc.org', code: '99999-9' }] },
          valueQuantity: { value: 1, system: ucum, code: 'kg' },
        }),
      ),
      [],
    ));
  it('checks Quantity system presence when code supplied', () =>
    assert.deepEqual(findings(fhir({ valueQuantity: { value: 0, code: 'kg' } })), [
      'terminology.fhir-quantities:/valueQuantity/system',
    ]));
  it('permits uncoded quantity and system primitive extension', () =>
    assert.deepEqual(
      findings([
        fhir({ valueQuantity: { value: 0, unit: 'puff' } }),
        fhir({
          valueQuantity: {
            value: 1,
            code: 'kg',
            _system: { extension: [{ url: 'urn:x', valueString: 'unknown' }] },
          },
        }),
      ]),
      [],
    ));
  it('checks numeric value and comparator type', () =>
    assert.deepEqual(findings(fhir({ valueQuantity: { value: '1', comparator: '=' } })), [
      'terminology.fhir-quantities:/valueQuantity/value',
      'terminology.fhir-quantities:/valueQuantity/comparator',
    ]));
  for (const sourceUnit of ['bpm', 'mmHg', '°C', 'kg/m²', 'microgram', '10^9/L', 'µmol/L']) {
    it(`checks noncanonical UCUM representation ${sourceUnit}`, () =>
      assert.deepEqual(
        findings(fhir({ valueQuantity: { value: 1, system: ucum, code: sourceUnit } })),
        ['terminology.fhir-quantities:/valueQuantity/code'],
      ));
  }
  it('permits unfamiliar UCUM codes without a known external mapping', () =>
    assert.deepEqual(
      findings(fhir({ valueQuantity: { value: 1, system: ucum, code: '{cells}/uL' } })),
      [],
    ));
  it('permits supported alternative units for standard vital codes', () =>
    assert.deepEqual(
      findings(
        fhir({
          code: { coding: [{ system: 'http://loinc.org', code: '8302-2' }] },
          valueQuantity: { value: 1, system: ucum, code: 'm' },
        }),
      ),
      [],
    ));
  it('does not infer incompatibility of an unfamiliar external UCUM code', () =>
    assert.deepEqual(
      findings(
        fhir({
          code: { coding: [{ system: 'http://loinc.org', code: '8302-2' }] },
          valueQuantity: { value: 1, system: ucum, code: '[yd_i]' },
        }),
      ),
      [],
    ));
  it('detects known incompatible external unit', () =>
    assert.deepEqual(
      findings(
        fhir({
          code: { coding: [{ system: 'http://loinc.org', code: '8302-2' }] },
          valueQuantity: { value: 1, system: ucum, code: 'kg' },
        }),
      ),
      ['terminology.fhir-measurements:/valueQuantity/code'],
    ));
  it('does not treat an alternative terminology system as UCUM', () =>
    assert.deepEqual(
      findings(
        fhir({
          code: { coding: [{ system: 'http://loinc.org', code: '8302-2' }] },
          valueQuantity: { value: 1, system: 'urn:other', code: 'kg' },
        }),
      ),
      [],
    ));
  it('checks a known project-owned laboratory analyte mapping', () =>
    assert.deepEqual(
      findings(
        fhir({
          code: { coding: [{ system: base + 'lab-analyte', code: 'hemoglobin' }] },
          valueQuantity: { value: 1, system: ucum, code: 'kg' },
        }),
      ),
      ['terminology.fhir-measurements:/valueQuantity/code'],
    ));
  it('checks nested Bundle component units with original paths', () =>
    assert.deepEqual(
      findings({
        resourceType: 'Bundle',
        entry: [
          {
            resource: fhir({
              component: [
                {
                  code: { coding: [{ system: 'http://loinc.org', code: '8480-6' }] },
                  valueQuantity: { value: 1, system: ucum, code: 'kg' },
                },
              ],
            }),
          },
        ],
      }),
      ['terminology.fhir-measurements:/entry/0/resource/component/0/valueQuantity/code'],
    ));
  it('checks a contained resource and response outcome', () =>
    assert.deepEqual(
      findings({
        resourceType: 'Bundle',
        entry: [
          {
            resource: {
              resourceType: 'Patient',
              contained: [fhir({ valueQuantity: { code: 'kg' } })],
            },
          },
          { response: { outcome: fhir({ valueQuantity: { code: 'kg' } }) } },
        ],
      }),
      [
        'terminology.fhir-quantities:/entry/0/resource/contained/0/valueQuantity/system',
        'terminology.fhir-quantities:/entry/1/response/outcome/valueQuantity/system',
      ],
    ));
});
