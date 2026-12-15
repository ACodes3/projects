# FHIR resource identities and references

Contract version: 1.0.0. Target standard: HL7 FHIR R4 (4.0.1).

## Logical IDs

FHIR IDs are case-sensitive and use ASCII letters, digits, hyphens and periods, with a length of
1–64 characters. This generation contract additionally rejects `.` and `..` because they are
URI path segments with special navigation behavior. UUID-shaped IDs must be lowercase. Invalid
input is rejected, not normalized. Existing valid MedMock IDs can be preserved directly.

Resource identity is the ordered pair `(resourceType, id)`. Equal IDs in different resource
types are distinct identities. Only the resource types in the package's declared generation
scope are accepted; this is not a complete list of all R4 resource types.

## Derived IDs

Some source records map to several resources or several records map to one resource. The
following deterministic derivation uses no randomness or cryptographic hashing:

1. Accept a nonempty namespace and at least one source key part.
2. Validate every segment with the logical ID rules above.
3. For each segment, encode its ASCII character count in base 10, followed by a period and the
   unchanged segment. The namespace is the first segment.
4. Concatenate the encoded segments, preceded by `d.`.
5. Reject the result if it exceeds 64 characters. Never truncate or silently hash it.

Example: namespace `bp` and part `VSET-123` produce `d.2.bp8.VSET-123`.
The length framing distinguishes different input tuples, including tuples containing periods.
The encoding is injective within accepted derived tuples, but is not a global uniqueness
mechanism and can overlap with externally supplied logical IDs. The identity registry rejects
colliding resource type and ID pairs. This is not a security or anonymization algorithm.

Reference vectors: `specs/test-vectors/fhir-identities.json`.

## Business identifiers and metadata

Preserve original source identifiers as business identifier values when the target resource
supports `identifier`. The project system is
`https://github.com/ACodes3/HealthKitOS/identifier`. A business identifier must not be blank or
contain C0 control characters. It is not subject to the logical ID length limit.

Generated resources may use `meta.tag` with system
`https://github.com/ACodes3/HealthKitOS/CodeSystem/resource-tag`, code `synthetic`, and display
`Synthetic test data`. This is a project-specific tag, not a standardized clinical code or a
privacy guarantee. Do not emit unsupported top-level `synthetic` properties on FHIR resources.

## References and full URLs

The default relative reference is `resourceType/id`. The absolute reference and full URL are
`https://healthkitos.invalid/fhir/resourceType/id`. Include the target resource type in the
Reference `type` property. The reserved `.invalid` domain is deliberately non-resolvable and
is not an actual FHIR service. All generated collection entries should use the same base,
allowing relative references to be expanded consistently. No network lookup is performed.

This policy applies to the generated collection representation. Transaction POST and document
Bundle policies are deferred to their own implementation phase. Do not claim that a synthetic
absolute URL is a server-assigned resource identity.

## Registry

A registry has one dataset scope. Register all target identities before resolving their links.
Duplicate type/ID pairs and invalid or duplicate source keys within a registration are rejected
before state changes. Source keys are opaque case-sensitive nonblank strings. Register multiple
source keys for one target or register the same source key for multiple distinct targets.

Lookup by source returns all matching targets in registration order. A single-reference lookup
must identify exactly one target, optionally filtered by resource type; missing or ambiguous
matches are errors. Resolve only exact registered relative references and exact absolute
references under the synthetic base. Unknown, versioned, contained and external references are
not resolved. Registry collections are returned as copies; registered identity objects are frozen.

For paired blood pressure, register one derived Observation identity using the measurement-set
ID and both original observation IDs. For a laboratory panel, register a DiagnosticReport and
one derived Observation per analyte, sharing the panel source key. Give each analyte a separate
source key (the derived ID can serve this purpose). Later resource mappers construct the actual
FHIR fields and links; the registry alone does not generate resources or validate FHIR semantics.

## Standards references

- https://hl7.org/fhir/R4/datatypes.html#id
- https://hl7.org/fhir/R4/references.html
- https://hl7.org/fhir/R4/bundle.html
- https://hl7.org/fhir/R4/resource.html#Meta
