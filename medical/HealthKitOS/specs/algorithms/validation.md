# Semantic dataset validation

Version: 1.0.0

Input: structurally validated ScenarioDataset. Output: valid boolean and ordered issues with code, collection, recordId, field and message. No mutation or random draws.

Index all six collections in dataset order; report duplicate identifiers and retain the first record per collection for reference resolution. Resolve patient, encounter and condition references within the dataset. Report missing references and cross-patient references. When medication and condition both specify an encounter, require matching identifiers.

Validate calendar dates, patient age and birth/reference boundaries. Planned encounters must start after the patient's reference date. Historical records must fall between birth and reference date. Finished encounters require endDate; completed/stopped medications require endDate; resolved conditions/allergies require resolvedDate. Other statuses omit these fields. Check date ordering and constrain linked recorded/authored/effective dates to finished or in-progress encounter periods. Medication authorship cannot precede linked condition documentation.

Compare medical code, display, code system and relevant category/type/unit against the canonical catalogs. Report non-finite observation values; finite overrides are permitted. Apply explicit medication exclusion rules to all active allergy codes for the same patient, regardless of recorded date. This is a fixture convention, not a medical safety assessment.

Issues are emitted in deterministic collection and record order, duplicate checks first. Multiple issues may be reported for a single record. Valid means no reported issues. Structural validation, clinical validity, actual allergy safety, generation-window conformance and exhaustive runtime malformed-input handling are outside this version's scope. All records must use their patient's reference date for semantic checks.
