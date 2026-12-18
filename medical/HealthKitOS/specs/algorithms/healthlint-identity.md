# HealthLint identity and duplicate detection rules

Version 1.0.0 — Phase 4.7. Target input contracts: generic JSON/CSV/NDJSON and
in-memory data, HealthKitOS MedMock, and selected HL7 FHIR R4 (4.0.1) identity
properties. This is a deterministic offline data-quality check, not an official
FHIR validator, master patient index, entity-resolution system or identity
matching service.

## 1. Public catalog and execution

The package exports the immutable `HEALTHLINT_IDENTITY_RULES` array containing
six immutable rule definitions, all in category `identity`, default severity
`error`, in the following registration order:

| Rule ID                        | Applicable format |
| ------------------------------ | ----------------- |
| `identity.generic-keys`        | generic           |
| `identity.medmock-id`          | medmock           |
| `identity.medmock-duplicate`   | medmock           |
| `identity.fhir-logical-id`     | fhir-r4           |
| `identity.fhir-duplicate`      | fhir-r4           |
| `identity.fhir-bundle-fullurl` | fhir-r4           |

`createHealthLint(additionalRules?)` registers six structural rules, five
completeness rules, six identity rules and then any additional custom rules.
`new HealthLint()` still starts with no rules; `new HealthLint(HEALTHLINT_IDENTITY_RULES)`
selects only this catalog. There are no dependency, input-adapter, execution
engine, generation, lockfile or global configuration changes.

The rules reuse the frozen prepared input and visit only appropriate resource
or entity locations. For malformed containers, nonobject children are skipped;
structural rules diagnose those containers separately. Input preparation still
rejects unsupported JSON values, malformed encodings and ambiguous automatic
format detection. For damaged data missing distinguishing markers, pass an
explicit format. No source mutation, regeneration, repair, clock or network
access is performed. Scores are null by default; optional scoring is defined in `healthlint-scoring.md`.

## 2. Generic key contracts

The generic rule is a no-op when no `keyFields` option is supplied. It does not
infer an identifier merely from an `id` property. The caller may configure a
nonempty array of unique nonblank strings, interpreted as exact, literal,
case-sensitive own property names, not JSON Pointer, dotted or nested paths.
For example:

```typescript
const options = {
  rules: {
    'identity.generic-keys': {
      options: { keyFields: ['hospital', 'recordId'] },
    },
  },
};
```

An explicitly configured identity requires every component to be a nonblank
string or safe integer. Zero is valid, including the numeric equivalence of
negative zero and zero. Null, absent, blank, boolean, object, array, fractional
or unsafe integer components generate one finding per invalid component at
its original field path. Scalar or array record members are skipped. The
record is not indexed if any component is invalid. With no configured keys,
repeated or missing `id` fields in arbitrary generic records are not findings.

A valid composite key is the JSON encoding of the ordered component tuple.
The representation preserves type, leading zeros, case, and nonblank string
whitespace; it cannot collide merely because delimiters appear in values.
Do not parse or normalize CSV values. Within a single analysis, first occurrence
wins as the comparison anchor, and each later equal tuple produces one finding
at the first configured component's field path. The identity map is not shared
between analyses. This does not detect similar people or identical record
content without an explicitly configured identity contract.

`keyFields: []`, duplicate/blank field names, non-string field names,
non-array keyFields, or other unknown rule-specific options are invalid.
The existing engine captures that rule failure atomically. Configuration for
the other five identity rules must not contain rule-specific properties.
Use the existing `enabled` or `severity` settings instead.

## 3. MedMock entity identity

The MedMock rules inspect the same recognized dataset positions as the input
and completeness adapters. Scenario collections are traversed in the fixed
adapter order: patients, encounters, conditions, allergies, medications,
observations. A clinical dataset wrapper visits `records` in array order;
standalone clinical records and arrays of records use the same local traversal.

For a clinical record, entity traversal is patient, physicalProfile,
encounters, conditions, allergies, medications, observations, laboratoryPanels,
procedures, immunizations, clinicalNotes, familyHistory, socialHistory, timeline.
Collection members are visited in their original order. Independent entities
are checked at the record root. Wrapper objects are not assigned an inferred
entity identity. Present nonobject children are skipped rather than synthesized.

A supplied entity ID must be a nonempty string without whitespace. Missing
IDs on recognized models are left to completeness. This is intentionally a
lexical identity check, not the stricter synthetic-generator prefix/length
contract or catalog validation. Valid ID strings are compared exactly in one
dataset-wide namespace, across entity categories and clinical patient graphs.
Every later occurrence produces one finding on its own `id` field. No
case folding, normalization, prefix rewriting or automatic merge is performed.

Only entity IDs are indexed. Foreign keys (`patientId`, `encounterId`, etc.),
measurementSetId, timeline event recordId, family entry attributes, laboratory
analyte codes and physical snapshot values are not separate entity IDs.
Repeated references or repeated measurement-set aliases therefore do not create
duplicate identity findings. Cross-patient reference ownership, resolution,
reference-list duplication and semantic equality remain separate work.

## 4. FHIR resource and version identities

The R4 logical ID datatype permits 1–64 ASCII letters, digits, hyphens and
periods. The same lexical domain applies to `meta.versionId`. A supplied value
of the wrong type or outside that domain is reported at its own path. Missing
logical IDs and version IDs are not automatically errors, including resource
creation bodies. No assumption of the narrower HealthKitOS synthetic ID
contract is made. The checks do not impose an official resource type catalog.

Traversal starts at the input root object or array of resource objects; it
visits the resource, its actual `contained` resources and each Bundle's
`entry.resource` objects recursively. A nested object in an arbitrary field
is not treated as an independent resource solely because it has `id` or
`resourceType`. Business identifiers, element IDs, coding values, reference
strings, attachments and metadata other than versionId are not resource IDs.

For top-level resources, the identity key is the tuple
`(resourceType, id, valid meta.versionId or null)`. A flat resource dataset is
assumed to use one logical resource namespace. Valid IDs with different
resource types, case or explicit versions are distinct. Invalid IDs are not
indexed. A missing or invalid version is represented by the null key component;
invalid supplied versions are separately diagnosed. An unversioned record
and an explicitly versioned record are not presumed to be the same version.
No external source is queried to infer which versions are equivalent.

Each resource also has its own contained ID namespace. Direct contained
children are compared by valid `id` alone, regardless of type/version. Different
containers have separate indexes, and the containing resource's own ID is not
part of its contained index. Nested malformed contained structures are traversed
locally but not certified as conformant.

## 5. Bundle URL and local identity scopes

Each Bundle has a separate identity index. For a non-history Bundle, an entry
with no own `fullUrl` property may be indexed by the same logical resource
key as a flat resource. Repeated logical keys among those unqualified entries
produce findings on the later `entry.resource.id`. Entries with an explicit
`fullUrl` property are excluded from that fallback. This avoids conflating
resources from separate servers or independent URN namespaces.

The URL rule checks supplied nonblank string `entry.fullUrl` values for a
basic absolute scheme (`letter`, then zero or more letters/digits/`+`/`-`/`.` ,
then colon and a nonempty remainder), no whitespace, and no `/_history/`
substring. Wrong types and blank strings are left to existing structural
checks. Missing fullUrl is not an identity finding. This is a basic lexical
check, not a complete URI parser, scheme validation, URL normalization,
version-specific reference resolver, or verification of correspondence between
a RESTful URL and resource ID. No network request is performed.

For a non-history Bundle, the URL duplicate key is the exact tuple
`(fullUrl, valid entry.resource.meta.versionId or null)`. This applies to
resource-free entries as well, using the null version if there is no resource.
Equal explicit URL/version tuples produce a finding on the later fullUrl;
explicit distinct versions and distinct URLs are not conflated. The R4
Bundle invariant bdl-7 exempts history Bundles; both entry duplicate checks
are skipped for history Bundles, but logical ID and supplied URL syntax checks
still run. Contained resource checks remain local. Nested Bundles and different
root Bundles do not share entry indexes.

The rules do not assert that a Bundle with omitted URLs, different URLs for
one identity, or a mixture of qualified and unqualified entries is valid under
the full FHIR specification. Ambiguous reference resolution, RESTful base
matching, versioned references and destination-server policies are outside
this milestone. FHIR business identifiers are not globally unique by default.
No cross-system patient identity inference is attempted.

## 6. Findings, privacy and ordering

All paths are original RFC 6901 JSON Pointers, with escaped field names and
zero-based array positions. A finding inside a prepared record is associated
with its closest prepared-record path; a fullUrl finding is associated with
that entry's prepared resource or resource-free entry. A root Bundle ID need
not have a prepared-record index. Findings are emitted in catalog order,
then deterministic traversal order; the flat root duplicate pass precedes
contained/unqualified Bundle duplicate checks. For each scope, the first
matching valid key is the anchor, and each later occurrence is reported once.

Messages describe the problem without interpolating identifiers. By default
there is no expected/actual evidence. With includeEvidence true, invalid
component findings include the expected lexical/type description and the
actual value type or absence description. Duplicate findings have expected
`unique identity` and actual `{ firstPath: string }`. The raw identifier is
not copied into the finding, even with evidence enabled. Paths and caller-defined
field names may still be sensitive; do not treat diagnostic reports as
anonymized or safe for public disclosure. Custom rules retain their existing
trusted-code behavior and may include other information.

The implementation uses maps scoped to one analysis, Bundle or resource as
appropriate. Duplicate checks require storage proportional to distinct keys
and do not compare every pair of records. Traversal respects the existing
input depth limit. The current report flags reflect the supplied checks,
not full clinical validity, actual data lineage, or official conformance.

## 7. Verification

55 additional tests cover exact and composite keys, malformed options, safe
integers, case/whitespace/CSV preservation, escaped paths, missing fields,
MedMock collection and cross-patient duplicates, repeated aliases, R4 ID
boundaries, version-aware flat identities, contained scopes, explicit and
unqualified Bundle identities, history exemption, nested Bundle paths,
request/response-only entries, deterministic reports, source immutability,
severity/disable overrides and opt-in evidence. The previous completeness
suite selects its original 11-rule baseline; its registration-order assertion
also checks the expanded factory. No previous test is removed.

The cumulative smoke script uses the actual generated MedMock/FHIR data matrix
from Phase 4.6 (16 clinical patients, two clinical datasets, two scenarios,
32 FHIR datasets containing 6,552 resources and 37 Bundles across five workflows).
It additionally inserts deliberately invalid IDs and duplicate identities,
verifies exact findings and original paths, and tests external-shaped and generic
identity boundaries. Existing structural and completeness regression checks
remain in the same smoke script. Full local acceptance requires `pnpm check`
and the separate Phase 4.7 smoke script. The expected cumulative test baseline
is 802 tests in 61 files, including 220 HealthLint tests.

## References

- HL7 FHIR R4 id datatype: https://hl7.org/fhir/R4/datatypes.html#id
- HL7 FHIR R4 Bundle, identity and uniqueness: https://hl7.org/fhir/R4/bundle.html
- HL7 FHIR R4 Bundle definitions (bdl-7, bdl-8): https://hl7.org/fhir/R4/bundle-definitions.html
- HL7 FHIR R4 contained resources: https://hl7.org/fhir/R4/references.html#contained
