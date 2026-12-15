import { validateClinicalPatient } from '@healthkitos/medmock';
import type { ClinicalPatientRecord } from '@healthkitos/medmock';
import { createFhirReference, FhirIdentityRegistry } from '../references/index.js';
import type { FhirReferenceMode } from '../references/index.js';
import type { FhirIdentity, FhirReference } from '../types/resource.js';
import type {
  FhirClinicalConversionOptions,
  FhirClinicalPatientResult,
  FhirClinicalPopulationResult,
  FhirClinicalResource,
  FhirClinicalSourceCollection,
  FhirClinicalSourceCoverage,
} from '../types/clinical.js';
import { mapPatient } from './patient.js';
import { mapEncounter } from './encounter.js';
import { mapCondition } from './condition.js';
import { mapAllergyIntolerance } from './allergy-intolerance.js';
import { mapMedicationRequest } from './medication-request.js';
import { mapClinicalObservations } from './observation.js';
import { mapClinicalLaboratories } from './laboratory.js';
import { mapClinicalInterventions } from './intervention.js';
import { mapClinicalHistory } from './history.js';
import { mapClinicalDocuments } from './document.js';

export const MAX_CLINICAL_POPULATION_SIZE = 1000;

export function clinicalReferenceMode(options: FhirClinicalConversionOptions): FhirReferenceMode {
  const mode = options.referenceMode === undefined ? 'relative' : options.referenceMode;
  if (mode !== 'relative' && mode !== 'absolute')
    throw new RangeError('Invalid clinical reference mode.');
  return mode;
}

export function requireClinicalPopulationCount(count: number): void {
  if (!Number.isSafeInteger(count) || count < 0 || count > MAX_CLINICAL_POPULATION_SIZE)
    throw new RangeError(
      `Clinical population count must be an integer between 0 and ${MAX_CLINICAL_POPULATION_SIZE}.`,
    );
}

function key(identity: FhirIdentity): string {
  return `${identity.resourceType}/${identity.id}`;
}

/** Merge into a new dataset registry without losing aliases from individual mappers. */
function appendRegistry(destination: FhirIdentityRegistry, source: FhirIdentityRegistry): void {
  const aliases = new Map<string, string[]>();
  for (const [sourceKey, targets] of source.sourceEntries()) {
    for (const target of targets) {
      const targetKey = key(target);
      const existing = aliases.get(targetKey);
      if (existing === undefined) aliases.set(targetKey, [sourceKey]);
      else existing.push(sourceKey);
    }
  }
  for (const target of source.entries())
    destination.register(target.resourceType, target.id, aliases.get(key(target)) ?? []);
}

function* references(value: unknown): Generator<FhirReference> {
  if (value === null || typeof value !== 'object') return;
  if ('reference' in value) {
    if (typeof value.reference !== 'string' || !('type' in value) || typeof value.type !== 'string')
      throw new RangeError('Invalid generated reference.');
    yield value as FhirReference;
    return;
  }
  for (const child of Object.values(value)) yield* references(child);
}

function assertClosedGraph(
  resources: readonly FhirClinicalResource[],
  registry: FhirIdentityRegistry,
  mode: FhirReferenceMode,
  patientId: string,
): void {
  if (resources.length !== registry.size) throw new RangeError('Clinical registry size mismatch.');
  const identities = new Set(resources.map(key));
  if (identities.size !== resources.length) throw new RangeError('Duplicate clinical resource.');
  for (const resource of resources) {
    if (!registry.resolve(key(resource))) throw new RangeError('Unregistered clinical resource.');
    for (const link of references(resource)) {
      const target = registry.resolve(link.reference);
      if (
        !target ||
        !identities.has(key(target)) ||
        target.resourceType !== link.type ||
        createFhirReference(target, mode).reference !== link.reference ||
        (target.resourceType === 'Patient' && target.id !== patientId)
      )
        throw new RangeError(`Invalid clinical resource reference: ${link.reference}`);
    }
  }
}

/** Convert a complete validated synthetic MedMock record into one closed FHIR graph. */
export function convertClinicalPatient<T extends ClinicalPatientRecord>(
  source: T,
  options: FhirClinicalConversionOptions = {},
): FhirClinicalPatientResult<T> {
  const referenceMode = clinicalReferenceMode(options);
  const validation = validateClinicalPatient(source);
  if (!validation.valid) {
    const issue = validation.issues[0];
    throw new RangeError(
      `Invalid MedMock clinical record: ${issue?.code ?? 'UNKNOWN'} ${issue?.collection ?? ''}.${issue?.field ?? ''}: ${issue?.message ?? ''}`,
    );
  }
  const patient = mapPatient(source.patient);
  const direct: FhirClinicalResource[] = [
    patient,
    ...source.encounters.map((entry) => mapEncounter(entry, source.patient, referenceMode)),
    ...source.conditions.map((entry) => mapCondition(entry, source.patient, referenceMode)),
    ...source.allergies.map((entry) => mapAllergyIntolerance(entry, source.patient, referenceMode)),
    ...source.medications.map((entry) =>
      mapMedicationRequest(entry, source.patient, referenceMode),
    ),
  ];
  const registry = new FhirIdentityRegistry();
  for (const resource of direct)
    registry.register(resource.resourceType, resource.id, [resource.id]);
  const resources = [...direct];
  const groups = [
    mapClinicalObservations(source, referenceMode),
    mapClinicalLaboratories(source, referenceMode),
    mapClinicalInterventions(source, referenceMode),
    mapClinicalHistory(source, referenceMode),
    mapClinicalDocuments(source, referenceMode),
  ];
  for (const group of groups) {
    appendRegistry(registry, group.registry);
    resources.push(...group.resources);
  }
  assertClosedGraph(resources, registry, referenceMode, patient.id);
  const targets = (id: string) =>
    registry.targets(id).map((identity) => createFhirReference(identity, referenceMode));
  const coverage: FhirClinicalSourceCoverage[] = [];
  const covered = new Set<string>();
  const cover = (
    collection: FhirClinicalSourceCollection,
    id: string,
    disposition: FhirClinicalSourceCoverage['disposition'] = 'mapped',
  ) => {
    const links = targets(id);
    if (covered.has(id) || (disposition === 'mapped' ? links.length === 0 : links.length !== 0))
      throw new RangeError(`Invalid clinical source coverage: ${id}`);
    covered.add(id);
    coverage.push({ collection, sourceId: id, targets: links, disposition });
  };
  cover('patient', patient.id);
  for (const collection of [
    'encounters',
    'conditions',
    'allergies',
    'medications',
    'observations',
    'laboratoryPanels',
    'procedures',
    'immunizations',
    'clinicalNotes',
  ] as const) {
    for (const entry of source[collection]) cover(collection, entry.id);
  }
  cover('physicalProfile', source.physicalProfile.id);
  cover(
    'familyHistory',
    source.familyHistory.id,
    source.familyHistory.entries.length === 0 ? 'empty-family-history' : 'mapped',
  );
  cover('socialHistory', source.socialHistory.id);
  cover('timeline', source.timeline.id, 'timeline-metadata');
  // Timeline is sidecar metadata, not a fabricated resource. Each physical event
  // links only to measurements on its own date, not the entire physical history.
  const byKey = new Map(resources.map((resource) => [key(resource), resource]));
  const timeline = source.timeline.events.map((event) => {
    let links = targets(event.recordId);
    if (event.kind === 'physical-profile') {
      links = links.filter((link) => {
        const identity = registry.resolve(link.reference);
        const resource = identity && byKey.get(key(identity));
        return (
          resource?.resourceType === 'Observation' &&
          resource.effectiveDateTime.slice(0, 10) === event.date
        );
      });
    } else if (event.kind === 'laboratory-panel' || event.kind === 'laboratory-reported') {
      links = links.filter((link) => link.type === 'DiagnosticReport');
    }
    if (
      links.length === 0 &&
      !(
        event.kind === 'family-history' &&
        source.familyHistory.entries.length === 0 &&
        event.recordId === source.familyHistory.id
      )
    )
      throw new RangeError(`Unrepresented clinical timeline event: ${event.recordId}`);
    return { ...event, targets: links };
  });
  return {
    synthetic: true,
    referenceMode,
    patient,
    source,
    resources,
    registry,
    coverage,
    timeline,
  };
}

/** A population is an ordered set of isolated patient graphs. Reject collisions, never rewrite IDs. */
export function convertClinicalPopulation<T extends ClinicalPatientRecord>(
  sources: readonly T[],
  options: FhirClinicalConversionOptions = {},
): FhirClinicalPopulationResult<T> {
  const referenceMode = clinicalReferenceMode(options);
  if (!Array.isArray(sources)) throw new RangeError('Expected an array of clinical records.');
  requireClinicalPopulationCount(sources.length);
  const registry = new FhirIdentityRegistry();
  const patients: FhirClinicalPatientResult<T>[] = [];
  const resources: FhirClinicalResource[] = [];
  const usedSourceKeys = new Set<string>();
  for (const source of sources) {
    const patient = convertClinicalPatient(source, { referenceMode });
    const sourceKeys = new Set([
      ...patient.coverage.map((entry) => entry.sourceId),
      ...patient.registry.sourceEntries().map(([id]) => id),
    ]);
    for (const id of sourceKeys) {
      if (usedSourceKeys.has(id))
        throw new RangeError(`Duplicate population source identity: ${id}`);
      usedSourceKeys.add(id);
    }
    appendRegistry(registry, patient.registry);
    for (const resource of patient.resources) resources.push(resource);
    patients.push(patient);
  }
  return { synthetic: true, referenceMode, patients, resources, registry };
}
