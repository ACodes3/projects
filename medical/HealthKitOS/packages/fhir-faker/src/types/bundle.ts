import type { FhirReferenceMode } from '../references/index.js';
import type {
  FhirIdentifier,
  FhirIdentity,
  FhirMeta,
  FhirReference,
  FhirResource,
} from './resource.js';
import type { FhirTextConcept } from './condition.js';

export type FhirBundleType = 'collection' | 'transaction' | 'batch' | 'searchset' | 'document';
export type FhirBundleMethod = 'PUT' | 'POST';
export type FhirSearchEntryMode = 'match' | 'include';
export interface FhirBundleRequest {
  method: FhirBundleMethod;
  url: string;
}
export interface FhirBundleSearch {
  mode: FhirSearchEntryMode;
  score?: number;
}
export interface FhirBundleLink {
  relation: 'self' | 'first' | 'previous' | 'next' | 'last';
  url: string;
}
export interface FhirBundleEntry<T extends FhirResource = FhirResource> {
  fullUrl: string;
  resource: T;
  request?: FhirBundleRequest;
  search?: FhirBundleSearch;
}
/** Generated R4 subset; empty collections omit entry rather than emitting []. */
export interface FhirBundle<T extends FhirResource = FhirResource> extends FhirResource<'Bundle'> {
  type: FhirBundleType;
  meta: FhirMeta & { lastUpdated?: string };
  identifier?: FhirIdentifier;
  timestamp?: string;
  total?: number;
  link?: FhirBundleLink[];
  entry?: FhirBundleEntry<T>[];
}
interface BundleBase {
  /** Caller-controlled identity; no clock or unseeded ID generation. */
  id: string;
  timestamp?: string;
  identifier?: FhirIdentifier;
}
export interface FhirCollectionBundleOptions extends BundleBase {
  type: 'collection';
  referenceMode?: FhirReferenceMode;
}
export interface FhirTransactionBundleOptions extends BundleBase {
  type: 'transaction';
  method?: FhirBundleMethod;
}
export interface FhirBatchBundleOptions extends BundleBase {
  type: 'batch';
  method?: FhirBundleMethod;
  /** References outside the batch must be declared as already existing at the destination. */
  existingTargets?: readonly FhirIdentity[];
}
export interface FhirSearchEntryOptions extends FhirBundleSearch {
  target: FhirIdentity;
}
export interface FhirSearchsetBundleOptions extends BundleBase {
  type: 'searchset';
  referenceMode?: FhirReferenceMode;
  self: string;
  /** Full result count, not the current page size. Omit when unknown. */
  total?: number;
  links?: readonly FhirBundleLink[];
  /** Unlisted entries default to match. */
  search?: readonly FhirSearchEntryOptions[];
}
export interface FhirDocumentBundleOptions extends BundleBase {
  type: 'document';
  timestamp: string;
  identifier: FhirIdentifier;
  referenceMode?: FhirReferenceMode;
}
export type FhirBundleOptions =
  | FhirCollectionBundleOptions
  | FhirTransactionBundleOptions
  | FhirBatchBundleOptions
  | FhirSearchsetBundleOptions
  | FhirDocumentBundleOptions;
export interface FhirNarrative {
  status: 'generated' | 'additional';
  div: string;
}
export interface FhirCompositionSection {
  title: string;
  text: FhirNarrative;
  entry?: FhirReference[];
}
export interface FhirComposition extends FhirResource<'Composition'> {
  status: 'preliminary' | 'final' | 'amended';
  type: FhirTextConcept;
  subject: FhirReference;
  encounter?: FhirReference;
  date: string;
  author: FhirReference[];
  title: string;
  text: FhirNarrative;
  section: FhirCompositionSection[];
}
export interface FhirCompositionSectionOptions {
  title: string;
  /** Plain text, escaped into an XHTML narrative; no raw HTML input. */
  text: string;
  entries?: readonly FhirReference[];
}
export interface FhirCompositionOptions {
  id: string;
  status: FhirComposition['status'];
  type: string;
  title: string;
  date: string;
  subject: FhirReference;
  encounter?: FhirReference;
  author: readonly FhirReference[];
  sections: readonly FhirCompositionSectionOptions[];
}
export interface FhirCreateDocumentBundleOptions extends Omit<FhirDocumentBundleOptions, 'type'> {
  composition: FhirCompositionOptions;
}
