# HealthLint reference checks

Phase 4.8. Seven rules in the reference category, default error severity.
Generic contracts compare scalar string or safe-integer keys without coercion.
MedMock checks recognized clinical and scenario wrappers, not independent
partial fixtures. FHIR resolution uses local logical IDs, Bundle full URLs,
version IDs and contained-resource scopes. Open scope is the default for
ordinary missing FHIR references; closed scope is explicitly configurable.
Identifier-only references are not resolved. No network access, mutation or
repair occurs. This is a limited JSON-based resolver, not an official R4
validator or a complete schema-aware reference parser.

## Selected encounter patient consistency (Phase 4.13.3)

`reference.fhir-type` additionally checks the direct `subject` and `encounter`
references of Observation, Condition, Procedure, MedicationRequest and
DiagnosticReport. Both patient references and the encounter must resolve
uniquely to the expected resource types using the existing local resolver.
The encounter's subject is resolved from its own context, including contained
resources and Bundle full URLs. Distinct resolved patients produce an error
at the clinical resource's `/encounter/reference` path. Unresolved, ambiguous,
identifier-only and non-Patient references do not establish a mismatch.
Historical versions or aliases sharing a non-contained logical identity are
conservatively treated as insufficient evidence of different patients, even
across service URLs. Contained identities are local to their owner. This is
not a general compartment or cross-resource ownership validator. The existing
rule configuration and severity controls apply; no new rule is registered.
