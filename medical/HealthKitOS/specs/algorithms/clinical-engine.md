# Clinical planning engine

- Rule version: 1.0.0
- Purpose: deterministic, correlated synthetic healthcare fixtures for software testing.
- Calendar: proleptic Gregorian; UTC dates and timestamps.
- Dependency: the existing HealthKitOS Core seeded random generator.

## Data contract

`packages/medmock/src/models/clinical.ts` defines the clinical record, patient state,
configuration, plan, validation-report and export contracts. The clinical record is
separate from the existing `ScenarioDataset` contract. Its patient has required address
and contact records. The remaining domains have explicit models and record references.
Absence of an indicated clinical event is represented by an empty collection, not an
invented diagnosis, prescription or procedure.

The planning engine is internal in this phase. The existing public `MedMock`,
`scenario()`, exporters and validators remain unchanged. `generateClinicalPlan()`
accepts a `RandomGenerator` and `ClinicalPlanningInput`, and returns concrete
conditions, physical snapshots, non-overlapping encounters, treatment decisions,
prescription plans, laboratory and measurement targets, indicated procedures and
vaccination dates. The plan's timeline contains the concrete entities already created.
`buildClinicalTimeline()` assembles the complete timeline from materialized domain
records, using their actual identifiers rather than hypothetical record references.

## Configuration

| Option                   | Default                            | Constraint                                 |
| ------------------------ | ---------------------------------- | ------------------------------------------ |
| profile                  | general                            | general, healthy, chronic-care, acute-care |
| minAge                   | 0                                  | Whole years, 0–120                         |
| maxAge                   | 100, or a greater explicit minimum | Whole years, minAge–120                    |
| historyDays              | 365                                | 0–3650                                     |
| conditionCodes           | Seeded selection                   | Unique modeled condition codes             |
| maxConditions            | 3, or explicit condition count     | 0–12                                       |
| allergyCodes             | Unspecified                        | Unique modeled allergy codes               |
| routineVisitIntervalDays | 180                                | 30–365                                     |
| includeImmunizations     | true                               | Boolean                                    |

Explicit conditions and allergies raise the effective minimum age when necessary.
The healthy profile has no diagnosed conditions. The chronic-care profile selects
non-acute conditions; acute-care includes at least one acute condition. An explicit
inpatient diagnosis must fit in the requested history window. Pediatric and adult
age ranges are separate. A healthy record may have documented allergies.

## Deterministic planning

1. Validate patient identity, age, baseline BMI, owned allergy and history records,
   smoking chronology and configuration before selecting conditions.
2. Select eligible phenotypes from the versioned catalog. Selection weights may
   depend on age, adult BMI, smoking, environmental allergy and family history.
   These weights are fixture parameters, not population risk probabilities.
3. Draw each diagnosis and onset within the modeled history and minimum eligible
   age. For acute phenotypes draw an episode duration from the catalog. Only a
   resolution occurring by the reference date is recorded.
4. Schedule routine reviews, new diagnoses, chronic follow-ups, acute recovery
   reviews and eligible vaccination dates. Merge dates inside the same admission.
5. Resolve medication regimens at diagnosis. Filter complete regimens for age,
   body weight, known medication allergy/intolerance exclusions, selected
   comorbidities and overlapping prescriptions. Do not prescribe an isolated
   asthma reliever if the modeled controller-containing regimen is blocked.
   Short courses end no later than their modeled resolution date. A deferred
   decision is an actual decision, not a medication record with missing fields.
6. Produce daily physical snapshots during visits from the same reference-date
   baseline. Adult height is constant; pediatric heights and weights use smooth
   synthetic age anchors. Adult weight has a seeded annual drift of at most
   2.5%, bounded to 12% over the modeled history. BMI is recomputed from each
   snapshot. A single physical snapshot is used per calendar date.
7. Select tests and procedures from encounter reasons and active diagnoses.
   Adult preventive panels occur no more than once per 365 days. Recovery visits
   do not repeat surgical procedures. Laboratory targets account for concurrent
   conditions, and modeled treatment exposure attenuates selected abnormalities.
8. Create age-dependent vital target ranges. Adult BMI influences pressure;
   smoking and condition modifiers influence appropriate measurement targets.
   Systolic and diastolic measurements form a pair with a positive separation.
   Sampling shares pressure and temperature/respiratory variation.
9. Derive hematocrit, hemoglobin and MCH from correlated blood-count quantities,
   total cholesterol from lipid components, and transferrin saturation from
   serum iron and binding capacity. Reject sampled combinations outside the
   planned ranges; attempts are bounded. Failure is explicit.
10. Sort timeline events by date and deterministic event-kind/identifier order.
    Date-only event order is not a representation of intra-day clock times.
    All recorded events must fall within the patient's life through referenceDate.

`earliestClinicalAllergyDay()` supplies the minimum age/date for allergy onset.
`physicalGenerationBounds()` supplies the baseline generation envelope for the
patient's age. Both are intended for the domain generators, so the state they
create satisfies the same planning constraints.

## Clinical catalog scope

The catalog contains twelve selected conditions, eleven prescription drug codes,
fourteen allergy/intolerance/reaction definitions, nine vital measurement types,
six laboratory panel types with 34 analytes, twelve procedure codes, and six vaccine
types. The appendicitis phenotype includes a short admission and a single
laparoscopic appendectomy. Perioperative medication administration, anesthesia
pharmacology, pregnancy, renal-dose adjustment, comprehensive drug interactions,
and complex multimorbidity management are not represented by this prescription
catalog. It is not a clinical decision support system.

Allergy exclusions are deliberately conservative for prescriptions: any modeled
historical medication reaction blocks the implicated prescription for the entire
modeled record. Vaccine exclusions apply from reaction onset. The vaccination
history is a selected synthetic schedule, not a claim of national immunization
compliance. Pediatric primary series and periodic boosters are recorded only
within the requested history window and the catalog's modern recording boundary
(2006-01-01). Moderate or severe acute illness delays modeled vaccinations.

Lab intervals, growth anchors, risk weights, dose templates and treatment-response
functions are curated fixture parameters, not validated clinical decision thresholds,
growth percentiles, population distributions, dosing recommendations or a disease
progression simulator. The catalog uses HealthKitOS internal codes; it does not
assert ICD, LOINC, SNOMED CT or FHIR conformance. Clinical rules are limited to the
modeled phenotypes. Realistic testing fixtures must not be used for patient care.

## Clinical reference material

The following public references informed the broad relationships, not the numerical
fixture ranges or validation of individual generated prescriptions:

- NHS: [Amlodipine](https://www.nhs.uk/medicines/amlodipine/), [Metformin](https://www.nhs.uk/medicines/metformin/), [Levothyroxine](https://www.nhs.uk/medicines/levothyroxine/), [Cetirizine](https://www.nhs.uk/medicines/cetirizine/), [Atorvastatin](https://www.nhs.uk/medicines/atorvastatin/), [Ferrous sulfate](https://www.nhs.uk/medicines/ferrous-sulfate/).
- NHS: [Acid reflux](https://www.nhs.uk/conditions/heartburn-and-acid-reflux/), [Migraine](https://www.nhs.uk/conditions/migraine/), [Osteoarthritis treatment](https://www.nhs.uk/conditions/osteoarthritis/treatment/), [Common cold](https://www.nhs.uk/conditions/common-cold/), [Appendicitis](https://www.nhs.uk/conditions/appendicitis/).
- GINA: [Asthma frequently asked questions](https://ginasthma.org/faq/).
- Royal Children's Hospital Melbourne: [Physiological variables](https://www.rch.org.au/clinicalguide/guideline_index/Normal_Ranges_for_Physiological_Variables/).
- MedlinePlus: [Complete blood count](https://medlineplus.gov/lab-tests/complete-blood-count-cbc/), [Understanding laboratory results](https://medlineplus.gov/lab-tests/how-to-understand-your-lab-results/).
- CDC: [Childhood immunization schedule](https://www.cdc.gov/vaccines/hcp/imz-schedules/child-adolescent-age.html), [Adult immunization schedule](https://www.cdc.gov/vaccines/hcp/imz-schedules/adult-age.html), [Timing and spacing](https://www.cdc.gov/vaccines/hcp/imz-best-practices/timing-spacing-immunobiologics.html), [Influenza vaccine considerations](https://www.cdc.gov/flu/hcp/vax-summary/seasonal-influenza-vaccines.html).
