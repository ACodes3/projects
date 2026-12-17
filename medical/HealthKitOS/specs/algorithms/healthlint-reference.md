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
