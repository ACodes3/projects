import type { FhirIdentity, FhirReference, FhirResourceType } from '../types/resource.js';
import { createFhirIdentity, FHIR_SYNTHETIC_BASE } from './identity.js';
import { createFhirReference } from './reference.js';
import type { FhirReferenceMode } from './reference.js';

/** Source keys are opaque, case-sensitive strings scoped to one dataset. */
export class FhirIdentityRegistry {
  private readonly identities = new Map<string, FhirIdentity>();
  private readonly sources = new Map<string, FhirIdentity[]>();

  get size(): number {
    return this.identities.size;
  }

  register<T extends FhirResourceType>(
    resourceType: T,
    id: string,
    sourceKeys: readonly string[] = [],
  ): FhirIdentity<T> {
    const identity = createFhirIdentity(resourceType, id);
    const key = `${resourceType}/${id}`;
    if (this.identities.has(key)) {
      throw new RangeError(`Duplicate FHIR resource identity: ${key}`);
    }
    if (
      !Array.isArray(sourceKeys) ||
      !Array.from(sourceKeys).every(
        (source) => typeof source === 'string' && source.trim().length > 0,
      ) ||
      new Set(sourceKeys).size !== sourceKeys.length
    ) {
      throw new RangeError('Source keys must be distinct nonempty strings.');
    }

    this.identities.set(key, identity);
    for (const source of sourceKeys) {
      const existing = this.sources.get(source);
      if (existing === undefined) {
        this.sources.set(source, [identity]);
      } else {
        existing.push(identity);
      }
    }
    return identity;
  }

  resolve(reference: string): FhirIdentity | undefined {
    if (typeof reference !== 'string') {
      return undefined;
    }
    const prefix = `${FHIR_SYNTHETIC_BASE}/`;
    const key = reference.startsWith(prefix) ? reference.slice(prefix.length) : reference;
    return this.identities.get(key);
  }

  targets(sourceKey: string): readonly FhirIdentity[] {
    return [...(this.sources.get(sourceKey) ?? [])];
  }

  entries(): readonly FhirIdentity[] {
    return [...this.identities.values()];
  }

  /** Snapshot of all source aliases, including one-to-many mappings. */
  sourceEntries(): readonly (readonly [string, readonly FhirIdentity[]])[] {
    return Array.from(this.sources, ([key, targets]) => [key, [...targets]] as const);
  }

  reference(
    resourceType: FhirResourceType,
    id: string,
    mode: FhirReferenceMode = 'relative',
  ): FhirReference {
    const identity = createFhirIdentity(resourceType, id);
    if (!this.identities.has(`${resourceType}/${id}`)) {
      throw new RangeError(`Unregistered FHIR resource identity: ${resourceType}/${id}`);
    }
    return createFhirReference(identity, mode);
  }

  /** Reject ambiguous source mappings rather than selecting an arbitrary target. */
  referenceForSource(
    sourceKey: string,
    resourceType?: FhirResourceType,
    mode: FhirReferenceMode = 'relative',
  ): FhirReference {
    const targets = this.targets(sourceKey).filter(
      (target) => resourceType === undefined || target.resourceType === resourceType,
    );
    const target = targets[0];
    if (targets.length !== 1 || target === undefined) {
      throw new RangeError(`Expected exactly one FHIR target for source: ${sourceKey}`);
    }
    return createFhirReference(target, mode);
  }
}
