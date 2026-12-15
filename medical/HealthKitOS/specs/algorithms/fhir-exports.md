# FHIR export contracts — Phase 3.16

## Scope

Pure, deterministic serialization of the HealthKitOS-generated R4 subset. The input is one FHIR resource, a flat array of non-Bundle resources, or a supported Bundle. A clinical or population result wrapper, identity registry, source record, coverage metadata, and invalid-fixture result wrapper are not FHIR payloads. Select `.resources` or `.fixture` explicitly. No generated resource, registry, reference, attachment or source record is modified.

## Public API

- `exportFHIRJSON(input, options?)`: string, compact JSON by default; `pretty: true` selects two-space indentation. No trailing newline. Preserves an object or array exactly as supplied in JSON semantics.
- `exportFHIRNDJSON(input, options?)`: string, one compact JSON object per line, LF-terminated, allowing mixed resource types for synthetic test fixtures. An empty array yields an empty string.
- `exportFHIRNDJSONByType(input, options?)`: `Record<string, string>`, deterministic lexically sorted type keys, one resource type per group, CRLF after each resource, original order within a group. Empty input yields `{}`. Callers are responsible for writing files, choosing safe paths, and setting UTF-8 encoding without a BOM.
- `FhirExportError`: structured validation failure, with the original `FhirValidationReport` available as `.report`.

JSON serialization preserves the JavaScript JSON property enumeration order, array order, Unicode strings, escaped line breaks, numeric values (not original lexical decimal spellings), and embedded attachment bytes. This is not a canonical signature format. JavaScript normalizes negative zero to zero in JSON. No key sorting is performed inside resources.

## Validation

The Phase 3.14 validator is selected by input scope. Individual resources receive individual structural validation, flat resource arrays receive closed-graph validation, and Bundles receive their type-specific validation. Dataset arrays containing a Bundle are not accepted. Warnings do not prevent export. Invalid data raises `FhirExportError` unless `allowInvalid: true` is explicitly supplied. This is intended for negative test payloads only; no repairs or random corruption occur. `existingTargets` is accepted for a batch Bundle only, using the existing validator's declaration contract. Unsupported options, missing resource type, wrapper objects, and unrepresentable JSON cause `TypeError` (or an error from input traversal). Invalid validation options and invalid JSON diagnostics cannot be bypassed.

The supported JSON subset excludes null, undefined, nonfinite numbers, bigint, functions, symbols, cyclic data, sparse arrays, accessors, custom prototypes, hidden fields, and extra own array fields. Non-enumerable or symbolic fields are rejected to prevent silent loss. Input nesting follows the validator's 100-level limit. This restriction deliberately follows the existing generated subset, not every legal JSON document or FHIR extension representation. Callers must provide ordinary data objects, not hostile proxies or objects with externally modified prototypes.

## Bundle envelope and entry extraction

Default NDJSON `bundleMode: 'preserve'` writes a Bundle object on one line (in the `Bundle` group when grouped). `bundleMode: 'entries'` is explicit and valid only with a Bundle input. The original Bundle is validated before extraction. It yields the `entry.resource` values in their original order, without changing internal references or attachments. Empty entry lists yield empty output. Malformed or nested entries cannot be extracted. The envelope's identifiers, timestamp, total, links, full URLs, request metadata and search metadata are lost deliberately; use JSON or preserved NDJSON if these matter. Extracted search pages and batches can be incomplete resource graphs and are not independently validated as closed datasets. Grouping a complete graph does not imply each separate type file is reference-closed.

## R4 interoperability

FHIR R4 JSON: https://hl7.org/fhir/R4/json.html

FHIR R4 ND-JSON: https://hl7.org/fhir/R4/nd-json.html

The R4 ND-JSON representation describes single-type documents using CRLF, with the media type `application/fhir+ndjson`. Grouped output follows that layout for valid generated resources. Mixed-resource LF fixture output is a convenient generic NDJSON format, not a claim of full R4 ND-JSON conformance. The JSON array output is a test dataset container, not itself a FHIR Resource. No Bulk Data asynchronous HTTP workflow, authorization, manifest protocol, import endpoint or official HL7 conformance testing is implemented here.

## Acceptance

Round-trip compact/formatted JSON and NDJSON; preserve all original resource identities, relative/absolute references, SOAP content and encoded attachment bytes. Cover every generated clinical resource category, minimal supporting resources, all five Bundle workflows, empty inputs, mixed populations, grouped type files, Unicode, newline escaping, malformed inputs and intentionally invalid fixtures. No dependencies or changes to existing mappers, validation engine or generation logic.
