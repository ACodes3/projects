# FHIR R4 Bundle construction

## Scope

Phase 3.13 adds deterministic Bundle construction for the HealthKitOS generated resource subset
(R4 4.0.1). It does not change Core, MedMock, resource mappings, clinical assembly or existing
identity semantics. Bundle creation is an explicit serialization and packaging operation; it does
not consume random state, use a clock, contact a server or perform clinical validation.

Public functions:

- `createBundle<T extends FhirResource>(resources: readonly T[], options: FhirBundleOptions): FhirBundle<T>`
- `createComposition(options: FhirCompositionOptions): FhirComposition`
- `createDocumentBundle<T extends FhirResource>(resources: readonly T[], options: FhirCreateDocumentBundleOptions): FhirBundle<T | FhirComposition>`
- `resolveBundleReference<T extends FhirResource>(bundle: FhirBundle<T>, reference: string | FhirReference): T | undefined`

## Identity, JSON and reproducibility

1. The caller supplies a valid Bundle logical ID. No random ID or wall-clock default is generated.
2. Optional explicit timestamps use validated UTC `YYYY-MM-DDTHH:mm:ss[.sss]Z` syntax with 1–3
   fractional digits if present, valid Gregorian dates and supported hours/minutes/seconds. Leap
   seconds and non-UTC offsets are outside this subset. A supplied identifier must contain an
   absolute URI system and a nonempty value.
3. Each input resource must have a supported resource type and valid logical ID under the existing
   `createFhirIdentity` contract. Duplicate `Type/id` identities are rejected; equal IDs in
   different resource types remain distinct.
4. Entry order follows the supplied array exactly. The document helper prepends the Composition.
5. Every entry receives `createFhirFullUrl(identity)` using the existing synthetic base
   `https://healthkitos.invalid/fhir`. URLs are non-version-specific and unique within the Bundle.
6. Resources are deep-copied as plain JSON values. Cycles, undefined/sparse array members,
   non-finite numbers and non-JSON object prototypes are rejected. Input objects, source registries,
   source coverage and timeline metadata remain unchanged. The returned Bundle is mutable.
7. Reference normalization operates on `Reference.reference` objects, not arbitrary strings,
   attachment payloads or business identifiers. No source aliases are collapsed or regenerated.
8. The Bundle includes the existing synthetic metadata tag. Empty non-document Bundles omit
   `entry`; request, search, pagination, total, identifier and timestamps are emitted only where
   appropriate. Unknown or type-inapplicable option names are rejected.

## Bundle type contract

| Type        | Entry resource | Reference policy                                           | Entry metadata            | Additional fields                                                   |
| ----------- | -------------- | ---------------------------------------------------------- | ------------------------- | ------------------------------------------------------------------- |
| collection  | Required       | Closed, relative default; absolute optional                | No request/search         | Optional timestamp and identifier                                   |
| transaction | Required       | Closed; PUT relative, POST absolute                        | `request` for every entry | Optional timestamp and identifier                                   |
| batch       | Required       | Relative, declared existing targets outside the batch only | `request` for every entry | Optional timestamp and identifier                                   |
| searchset   | Required       | Partial pages allowed; relative default; absolute optional | `search` for every entry  | `link` self, optional page links and total                          |
| document    | Required       | Closed, absolute default; relative optional                | No request/search         | Required identifier, timestamp, meta.lastUpdated; first Composition |

Relative references are `Type/id`. Absolute references are the corresponding synthetic full URL.
The incoming resource may use either mode; the constructor checks identity and normalizes it.
The `type`, when present on a reference, must match the generated short resource type. A full
canonical StructureDefinition URL in `Reference.type` is outside the generated subset. Arbitrary
external URLs, contained references, version-specific references, conditional references and
URN references are rejected, not silently redirected. The supported reference shape is the
existing generated reference contract; absent `type` on an externally supplied reference is
permitted but not invented by cloning.

## Transaction and batch writes

Transactions and batches support homogeneous `PUT` (default) or `POST` requests:

- `PUT` entry request URL is `Type/id`; body keeps the original logical ID.
- `POST` entry request URL is `Type`; body retains its source ID as fixture metadata. A target
  server may ignore that ID and assign its own. In a POST transaction, all local references are
  normalized to the exact source full URL of the corresponding entry so that a conforming
  transaction processor can remap IDs. The generated full URL is not a real clinical endpoint.
- All transaction references resolve inside the transaction. External/conditional references,
  mixed method transactions, read/delete/patch operations and response bundles are not supported.
- Batch requests are independent. If a body references another entry, construction fails even
  for PUT. References to already-existing destination resources must be explicitly enumerated
  by `existingTargets`; they cannot also be entries in the batch. Each declared identity must be
  valid and unique. No server lookup is performed. This conservative policy prevents generating
  batches whose successful execution depends on another batch entry.
- Request Bundles describe HTTP operations but do not execute them. The destination must support
  the relevant FHIR interaction; update-create permissions and real server ID remapping have not
  been tested. Embedded source SOAP attachments retain original source IDs even if a target server
  later remaps native FHIR references.

## Searchset construction

`self` is an explicit absolute HTTP(S) URL. Optional `links` permit `first`, `previous`, `next`,
and `last` once each, with absolute HTTP(S) URLs and no fragments. URLs are stored, not visited.

Each entry defaults to `search.mode = match`. An explicit `search` descriptor can mark a resource
as `include`, or supply a finite match score in [0, 1]. Descriptors identify a present entry using
its resource identity, may not duplicate a target, and cannot attach a score to an include entry.
`outcome` entries and server search ranking are not generated by this phase.

`total` represents the number of matches across the entire result set, not the current page size
or the count including included resources. It is omitted if unknown. When supplied it must be an
unsigned R4 integer, at least the number of match entries on the page. A partial page can omit
referenced resources; absent local targets are not an error and are never retrieved automatically.
No FHIR search predicate or pagination engine is implemented.

## Composition and document Bundles

`createComposition` takes explicit ID, status (`preliminary`, `final`, `amended`), text-only type,
title, UTC date, one patient subject, optional encounter, one or more authors and one or more
sections. Author target types in this subset are Practitioner, PractitionerRole, Organization and
Patient (the document's single patient). The caller must supply the actual referenced author
resource; a previously recorded physician/nurse role is not a unique author identity. No clinical
practitioners, signatures, attesters, custodians or organizations are automatically fabricated.

Each section has a nonempty title, nonempty plain-text narrative and optional distinct entry
references. Plain text is escaped (`&`, `<`, `>`, quotes and apostrophes) into an XHTML div with
paragraphs and safe entity encodings. Control characters invalid in XML and isolated surrogate
code points are rejected. Header narrative is `generated` from explicitly supplied metadata;
section narrative is `additional` because the caller supplies its content. The supported narrative
subset does not accept raw XHTML, scripts or arbitrary markup.

A document Bundle requires:

- an explicit globally unique document instance identifier (system/value); uniqueness across
  different documents and revisions is a caller responsibility;
- an explicit UTC assembly timestamp in `Bundle.timestamp` and `Bundle.meta.lastUpdated`;
- exactly one Composition as the first entry, with a valid date no later than the assembly time;
- all referenced resources, including patient, authors, encounter and section entries;
- a closed graph of resources reachable from the Composition, with no unrelated entries and no
  second patient in the generated subset.

The constructor walks the reference graph to check closure and reachability. Existing clinical
resources are copied, not re-authored. The original DocumentReference attachments and recorded
note roles stay intact. The helper adds only the Composition, not another clinical note. For a
full clinical graph, the caller can explicitly list supporting resources in sections; for a single
note, supply only its referenced closure and author. The caller must provide clinically complete
narrative (and any subject narrative required for a target implementation guide) and manage
immutable document storage and identifiers. No attestation or official document profile conformance
is claimed. No Binary stylesheet, digital signature, Provenance or nested Bundle generation is
included in this subset.

## Resolution and validation boundaries

`resolveBundleReference` accepts a relative `Type/id`, matching synthetic absolute URL or generated
FHIR Reference object. It returns the matching resource object in the Bundle, not a copy. Invalid
reference syntax/type is rejected; absent entries return `undefined`; ambiguous matches are rejected.
This resolver is for generated Bundles, not a general FHIR resolver. It never uses network access.

Construction verifies the supported structural invariants, identity uniqueness, reference targets,
request/search separation and document composition requirements. It does not verify every resource
field, terminology binding, profile, narrative completeness, server capability, actual destination
existence or cross-document identity uniqueness. The dedicated validation engine is Phase 3.14;
official HL7 validation and real server acceptance remain separate work.

## Verification

The unit suite covers collection/transaction structure, clone and reference modes, duplicate IDs,
malformed references, dates and JSON, independent batches, explicit destination references,
search metadata, document author and narrative rules, closure and single-patient ownership.
The clinical integration suite reuses actual MedMock/FHIR Faker records across both locales and
all four profiles; it compares complete mapped graphs and verifies unchanged SOAP payloads.
The functional smoke script exercises the 160 standard patient records, eight extended age-specific
records, eight five-patient generated populations and a separate seed-42 artifact set. It checks all
five Bundle types, both transaction write methods, both reference modes, entry and reference
integrity, deterministic reconstruction, original source immutability and deliberate rejection cases.

## Normative references

- [FHIR R4 Bundle](https://hl7.org/fhir/R4/bundle.html)
- [FHIR R4 HTTP, batch and transaction](https://hl7.org/fhir/R4/http.html#transaction)
- [FHIR R4 Composition](https://hl7.org/fhir/R4/composition.html)
- [FHIR R4 Documents](https://hl7.org/fhir/R4/documents.html)
- [FHIR R4 Narrative](https://hl7.org/fhir/R4/narrative.html)
