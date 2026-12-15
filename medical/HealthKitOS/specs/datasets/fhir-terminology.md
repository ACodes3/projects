# FHIR R4 terminology mapping contract

Mapping version: **1.0.0**. Target standard: **HL7 FHIR R4 (4.0.1)**.

## Source of truth

The portable JSON dataset is maintained at
[`packages/fhir-faker/src/terminology/mappings.json`](../../packages/fhir-faker/src/terminology/mappings.json).
It is the single runtime mapping table, copied into the compiled TypeScript package by the compiler.
Other language implementations should consume the same data or a verified compatible representation.
The mapping version is a HealthKitOS version, not a LOINC or UCUM release number.

Sources:

- https://hl7.org/fhir/R4/observation-vitalsigns.html
- https://hl7.org/fhir/R4/valueset-ucum-units.html
- https://hl7.org/fhir/R4/terminologies-systems.html

## Internal code systems

The four original MedMock system labels (`healthkitos-condition`, `healthkitos-allergy`,
`healthkitos-medication`, `healthkitos-observation`) map to project-local absolute URI identifiers.
The project reserves additional local domain identifiers for laboratory panels, laboratory analytes,
procedures, vaccines, social history, encounter reasons and specimen types. Those additional domain
keys are mapping-layer identifiers, not claims that MedMock already contains those `codeSystem`
fields.

Each system URI is constructed from the fixed base
`https://github.com/ACodes3/HealthKitOS/CodeSystem/` followed by the domain key without its
`healthkitos-` prefix. These identifiers do not require network access and are not currently published
CodeSystem resources. They are part of the compatibility contract and must not be changed silently.
An unsupported system key is rejected. The original source code is preserved; no standardized code
is assigned unless an explicit mapping exists.

Local CodeableConcept construction returns a single Coding with the system URI and original code.
If a source display is supplied, it appears in both Coding.display and CodeableConcept.text.
Missing display fields are omitted. Empty codes, leading/trailing whitespace, repeated internal
spaces, tabs and line breaks in codes are rejected. An optional display must be nonempty.

## Vital sign mappings

| Source code | R4 LOINC code | Source unit | UCUM code | BP component |
| ----------- | ------------- | ----------- | --------- | ------------ |
| HK-OBS-001  | 8867-4        | bpm         | /min      | No           |
| HK-OBS-002  | 8480-6        | mmHg        | mm[Hg]    | Yes          |
| HK-OBS-003  | 8462-4        | mmHg        | mm[Hg]    | Yes          |
| HK-OBS-004  | 8310-5        | °C          | Cel       | No           |
| HK-OBS-005  | 2708-6        | %           | %         | No           |
| HK-OBS-006  | 9279-1        | breaths/min | /min      | No           |
| HK-OBS-007  | 29463-7       | kg          | kg        | No           |
| HK-OBS-008  | 8302-2        | cm          | cm        | No           |
| HK-CVIT-001 | 39156-5       | kg/m²       | kg/m2     | No           |

The blood pressure panel code is `85354-9`. It is not a source MedMock code. A later resource mapper
must group both components from the same clinical measurement set. This mapping layer does not
construct Observation resources or declare profile conformance.

These are R4 vital-sign profile mappings, not claims of measured-method equivalence. In particular,
the MedMock oxygen-saturation concept does not specify the measurement method. The mapper must not
invent a pulse-oximetry method or add a method-specific LOINC code without source evidence.

For a supported vital measurement:

1. Require the source system `healthkitos-observation` and category `vital-signs`.
2. Look up the exact source code. Reject unrecognized codes.
3. Require the exact unit from the mapping table. Reject mismatches rather than convert values.
4. Construct the local CodeableConcept, preserving source code and display.
5. Insert the verified LOINC coding before the local coding, using system `http://loinc.org`.
6. Construct a quantity using the unchanged finite numeric value and the unit rule below.
7. Return the code, valueQuantity and blood-pressure-component flag as intermediate mapping data.

The output order is deterministic. Neither the source object nor the mapping catalog is mutated.

## Unit mapping

The JSON `units` object defines the explicit case-sensitive unit aliases. Known aliases produce
`{ value, unit, system, code }` with `system` equal to `http://unitsofmeasure.org`, the original
human-readable source `unit`, and the corresponding UCUM `code`. Numeric values are never scaled,
rounded or regenerated. Non-finite values and empty unit labels are rejected.

Unknown units produce only `{ value, unit }`. In particular, `puff` remains an uncoded source unit.
An unsupported unit is not silently assigned a UCUM code. This layer is not a general-purpose UCUM
parser, unit-conversion engine or clinical value validator.

## Unmapped clinical concepts

No standardized clinical diagnosis, allergy, medication, laboratory analyte, procedure or vaccine
concept mapping is asserted in this version. Use the local coding system until a concept mapping is
verified against its meaning, context, terminology release and licensing requirements.

## Determinism and licensing

Mapping is pure, requires no seed or clock and performs no network calls. Unknown lookup keys return
no result, and returned mapping objects do not expose mutable catalog entries. Any mapping change
that affects serialized results must update the mapping version and corresponding regression tests.

See [third-party notices](../../packages/fhir-faker/THIRD-PARTY-NOTICES.md) for attribution and
licensing information. This contract does not certify FHIR conformance or clinical correctness.
