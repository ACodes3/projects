import { isValidDate } from '@healthkitos/core';
import {
  createFhirFullUrl,
  createFhirIdentity,
  createFhirReference,
  createSyntheticMeta,
  FHIR_SYNTHETIC_BASE,
  isFhirResourceType,
} from '../references/index.js';
import type { FhirIdentity, FhirReference, FhirResource } from '../types/resource.js';
import type { FhirReferenceMode } from '../references/index.js';
import type {
  FhirBundle,
  FhirBundleEntry,
  FhirBundleOptions,
  FhirBundleSearch,
  FhirBundleLink,
  FhirSearchsetBundleOptions,
  FhirComposition,
  FhirCompositionOptions,
  FhirCreateDocumentBundleOptions,
  FhirNarrative,
} from '../types/bundle.js';

const AUTHOR_TYPES = new Set(['Practitioner', 'PractitionerRole', 'Organization', 'Patient']);
const BUNDLE_TYPES = ['collection', 'transaction', 'batch', 'searchset', 'document'] as const;
const PREFIX = `${FHIR_SYNTHETIC_BASE}/`;
const key = (identity: FhirIdentity): string => `${identity.resourceType}/${identity.id}`;

function nonempty(value: unknown, label: string): asserts value is string {
  if (typeof value !== 'string' || value.trim().length === 0)
    throw new RangeError(`Invalid ${label}.`);
  for (const character of value) {
    const code = character.codePointAt(0) ?? 0;
    if (
      (code < 32 && code !== 9 && code !== 10 && code !== 13) ||
      (code >= 0xd800 && code <= 0xdfff) ||
      code === 0xfffe ||
      code === 0xffff
    )
      throw new RangeError(`Invalid ${label}.`);
  }
}

/** A deliberately narrow UTC instant contract, avoiding system-clock defaults. */
function instant(value: unknown, label: string): asserts value is string {
  if (
    typeof value !== 'string' ||
    value.trim() !== value ||
    !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?Z$/.test(value) ||
    !isValidDate(value.slice(0, 10)) ||
    !Number.isFinite(Date.parse(value))
  )
    throw new RangeError(`Invalid UTC ${label}.`);
}

function parseReference(value: unknown, type?: unknown): FhirIdentity {
  if (typeof value !== 'string') throw new RangeError('Invalid Bundle reference.');
  const relative = value.startsWith(PREFIX) ? value.slice(PREFIX.length) : value;
  const parts = relative.split('/');
  const [resourceType, id] = parts;
  if (
    parts.length !== 2 ||
    !isFhirResourceType(resourceType) ||
    id === undefined ||
    (type !== undefined && type !== resourceType)
  )
    throw new RangeError(`Unsupported or mismatched Bundle reference: ${value}`);
  return createFhirIdentity(resourceType, id);
}

function identityOf(resource: FhirResource): FhirIdentity {
  if (resource === null || typeof resource !== 'object' || resource.resourceType === 'Bundle')
    throw new RangeError('Nested Bundles are not supported.');
  return createFhirIdentity(resource.resourceType, resource.id);
}

function requireMode(mode: FhirReferenceMode): FhirReferenceMode {
  if (mode !== 'relative' && mode !== 'absolute')
    throw new RangeError('Invalid Bundle reference mode.');
  return mode;
}

/** Clone JSON values and rewrite Reference.reference only; strings in attachments remain untouched. */
function copyJson(
  value: unknown,
  onReference: (target: FhirIdentity) => string,
  ancestors = new Set<object>(),
): unknown {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value !== 'object') throw new RangeError('Bundle resources must contain JSON values.');
  if (ancestors.has(value)) throw new RangeError('Cyclic Bundle resource.');
  ancestors.add(value);
  let result: unknown;
  if (Array.isArray(value)) {
    if (Array.from(value).some((entry) => entry === undefined))
      throw new RangeError('Sparse or undefined Bundle array.');
    result = value.map((child: unknown) => copyJson(child, onReference, ancestors));
  } else {
    if (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)
      throw new RangeError('Bundle resources must be plain JSON objects.');
    const record = value as Record<string, unknown>;
    const rewritten = Object.hasOwn(record, 'reference')
      ? onReference(parseReference(record.reference, record.type))
      : undefined;
    result = Object.fromEntries(
      Object.entries(record).map(([field, child]) => [
        field,
        field === 'reference' && rewritten !== undefined
          ? rewritten
          : copyJson(child, onReference, ancestors),
      ]),
    );
  }
  ancestors.delete(value);
  return result;
}

function identifier(value: unknown): asserts value is { system: string; value: string } {
  if (value === null || typeof value !== 'object' || !('system' in value) || !('value' in value))
    throw new RangeError('Invalid Bundle identifier.');
  nonempty(value.system, 'identifier system');
  nonempty(value.value, 'identifier value');
  if (!/^[A-Za-z][A-Za-z0-9+.-]*:[^\s]+$/.test(value.system))
    throw new RangeError('Bundle identifier system must be an absolute URI.');
}

function httpUrl(value: unknown): asserts value is string {
  if (
    typeof value !== 'string' ||
    value.trim() !== value ||
    !/^https?:\/\/[^\s/?#]+(?:[/?][^\s#]*)?$/.test(value)
  )
    throw new RangeError('Search links must be absolute HTTP(S) URLs without fragments.');
}

function searchMetadata(
  options: FhirSearchsetBundleOptions,
  identities: ReadonlySet<string>,
): { metadata: Map<string, FhirBundleSearch>; links: FhirBundleLink[]; total?: number } {
  httpUrl(options.self);
  const links: FhirBundleLink[] = [{ relation: 'self', url: options.self }];
  const relations = new Set<string>(['self']);
  for (const link of options.links ?? []) {
    if (
      !['first', 'previous', 'next', 'last'].includes(link.relation) ||
      relations.has(link.relation)
    )
      throw new RangeError('Invalid or duplicate search link relation.');
    httpUrl(link.url);
    relations.add(link.relation);
    links.push({ relation: link.relation, url: link.url });
  }
  const metadata = new Map<string, FhirBundleSearch>();
  for (const item of options.search ?? []) {
    const target = key(createFhirIdentity(item.target.resourceType, item.target.id));
    if (
      !identities.has(target) ||
      metadata.has(target) ||
      (item.mode !== 'match' && item.mode !== 'include')
    )
      throw new RangeError('Invalid or duplicate search entry metadata.');
    if (
      item.score !== undefined &&
      (item.mode !== 'match' || !Number.isFinite(item.score) || item.score < 0 || item.score > 1)
    )
      throw new RangeError('Invalid search score.');
    metadata.set(target, {
      mode: item.mode,
      ...(item.score === undefined ? {} : { score: item.score }),
    });
  }
  const matches = [...identities].filter(
    (target) => metadata.get(target)?.mode !== 'include',
  ).length;
  if (
    options.total !== undefined &&
    (!Number.isInteger(options.total) || options.total < matches || options.total > 2147483647)
  )
    throw new RangeError(
      'Search total must be an unsigned integer at least as large as the page match count.',
    );
  return { metadata, links, ...(options.total === undefined ? {} : { total: options.total }) };
}

function escapeXml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[character] ??
      character,
  );
}
function narrative(value: string, status: FhirNarrative['status'] = 'generated'): FhirNarrative {
  nonempty(value, 'narrative text');
  return {
    status,
    div: `<div xmlns="http://www.w3.org/1999/xhtml">${value
      .split(/\r\n|\r|\n/)
      .map((line) => `<p>${escapeXml(line)}</p>`)
      .join('')}</div>`,
  };
}
function typedReference(reference: FhirReference, allowed?: ReadonlySet<string>): FhirReference {
  const target = parseReference(reference.reference, reference.type);
  if (
    reference.type !== target.resourceType ||
    (allowed !== undefined && !allowed.has(target.resourceType))
  )
    throw new RangeError('Invalid Composition reference type.');
  return createFhirReference(
    target,
    reference.reference.startsWith(PREFIX) ? 'absolute' : 'relative',
  );
}
function distinctReferences(
  values: readonly FhirReference[],
  allowed?: ReadonlySet<string>,
): FhirReference[] {
  if (!Array.isArray(values)) throw new RangeError('Expected Composition references.');
  const seen = new Set<string>();
  return values.map((value) => {
    const reference = typedReference(value, allowed);
    const target = key(parseReference(reference.reference, reference.type));
    if (seen.has(target)) throw new RangeError('Duplicate Composition reference.');
    seen.add(target);
    return reference;
  });
}

/** Build a Composition only from explicitly provided document authorship and narrative. */
export function createComposition(options: FhirCompositionOptions): FhirComposition {
  createFhirIdentity('Composition', options.id);
  if (!['preliminary', 'final', 'amended'].includes(options.status))
    throw new RangeError('Invalid Composition status.');
  instant(options.date, 'Composition date');
  nonempty(options.title, 'Composition title');
  nonempty(options.type, 'Composition type');
  const subject = typedReference(options.subject, new Set(['Patient']));
  const author = distinctReferences(options.author, AUTHOR_TYPES);
  if (author.length === 0 || !Array.isArray(options.sections) || options.sections.length === 0)
    throw new RangeError('Composition requires an author and at least one section.');
  const encounter =
    options.encounter === undefined
      ? undefined
      : typedReference(options.encounter, new Set(['Encounter']));
  const section = options.sections.map((entry) => {
    nonempty(entry.title, 'section title');
    const links = distinctReferences(entry.entries ?? []);
    return {
      title: entry.title,
      text: narrative(entry.text, 'additional'),
      ...(links.length === 0 ? {} : { entry: links }),
    };
  });
  return {
    resourceType: 'Composition',
    id: options.id,
    meta: createSyntheticMeta(),
    status: options.status,
    type: { text: options.type },
    subject,
    ...(encounter === undefined ? {} : { encounter }),
    date: options.date,
    author,
    title: options.title,
    text: narrative(
      `${options.title}\n${options.type}\nStatus: ${options.status}\nDate: ${options.date}\nSubject: ${key(parseReference(subject.reference, subject.type))}\nAuthor: ${author.map((reference) => key(parseReference(reference.reference, reference.type))).join(', ')}${encounter === undefined ? '' : `\nEncounter: ${key(parseReference(encounter.reference, encounter.type))}`}\nSections: ${section.map((entry) => entry.title).join(', ')}`,
    ),
    section,
  };
}

function checkDocument(
  resources: readonly FhirResource[],
  graph: ReadonlyMap<string, ReadonlySet<string>>,
  timestamp: string,
): void {
  const first = resources[0];
  if (
    first?.resourceType !== 'Composition' ||
    resources.slice(1).some((resource) => resource.resourceType === 'Composition')
  )
    throw new RangeError('A document Bundle requires exactly one Composition as its first entry.');
  const composition = first as FhirComposition;
  if (!['preliminary', 'final', 'amended'].includes(composition.status))
    throw new RangeError('Invalid document Composition status.');
  instant(composition.date, 'Composition date');
  if (Date.parse(timestamp) < Date.parse(composition.date))
    throw new RangeError('Document timestamp precedes Composition date.');
  nonempty(composition.title, 'Composition title');
  nonempty(composition.type?.text, 'Composition type');
  const subject = typedReference(composition.subject, new Set(['Patient']));
  const subjectKey = key(parseReference(subject.reference, subject.type));
  if (
    distinctReferences(composition.author, AUTHOR_TYPES).length === 0 ||
    !Array.isArray(composition.section) ||
    composition.section.length === 0
  )
    throw new RangeError('Document requires Composition authors and sections.');
  if (composition.encounter !== undefined)
    typedReference(composition.encounter, new Set(['Encounter']));
  const checkNarrative = (value: FhirNarrative) => {
    if (
      (value?.status !== 'generated' && value?.status !== 'additional') ||
      typeof value.div !== 'string' ||
      !/^<div xmlns="http:\/\/www\.w3\.org\/1999\/xhtml">(?:<p>(?:[^<>&]|&(?:amp|lt|gt|quot|apos);)*<\/p>)+<\/div>$/.test(
        value.div,
      )
    )
      throw new RangeError('Document requires the supported plain-text XHTML narrative format.');
    const plain = value.div.replace(/<[^>]+>/g, '');
    nonempty(plain, 'narrative content');
  };
  checkNarrative(composition.text);
  for (const section of composition.section) {
    nonempty(section.title, 'section title');
    checkNarrative(section.text);
    distinctReferences(section.entry ?? []);
  }
  // Documents include exactly the resources reachable from their Composition in this subset.
  const visited = new Set<string>();
  const pending = [key(composition)];
  while (pending.length > 0) {
    const current = pending.pop();
    if (current === undefined || visited.has(current)) continue;
    visited.add(current);
    for (const target of graph.get(current) ?? []) pending.push(target);
  }
  if (visited.size !== resources.length)
    throw new RangeError('Document contains resources not reachable from Composition.');
  for (const resource of resources) {
    if (resource.resourceType === 'Patient' && key(resource) !== subjectKey)
      throw new RangeError('Document must concern one patient.');
    const record = resource as FhirResource & { subject?: FhirReference; patient?: FhirReference };
    const owner = record.subject ?? record.patient;
    if (
      owner?.type === 'Patient' &&
      key(parseReference(owner.reference, owner.type)) !== subjectKey
    )
      throw new RangeError('Document includes a different patient.');
  }
}

/** Construct a deterministic R4 Bundle for the HealthKitOS generated resource subset. */
export function createBundle<T extends FhirResource>(
  resources: readonly T[],
  options: FhirBundleOptions,
): FhirBundle<T> {
  createFhirIdentity('Bundle', options.id);
  if (!BUNDLE_TYPES.includes(options.type) || !Array.isArray(resources))
    throw new RangeError('Unsupported Bundle type or resources.');
  const common = ['id', 'type', 'timestamp', 'identifier'];
  const extra =
    options.type === 'searchset'
      ? ['referenceMode', 'self', 'total', 'links', 'search']
      : options.type === 'transaction'
        ? ['method']
        : options.type === 'batch'
          ? ['method', 'existingTargets']
          : ['referenceMode'];
  if (Object.keys(options).some((field) => !common.includes(field) && !extra.includes(field)))
    throw new RangeError('Unsupported option for Bundle type.');
  if (options.timestamp !== undefined) instant(options.timestamp, 'Bundle timestamp');
  if (options.identifier !== undefined) identifier(options.identifier);
  if (options.type === 'document') {
    instant(options.timestamp, 'document timestamp');
    identifier(options.identifier);
  }
  const identities = new Set<string>();
  for (const resource of resources) {
    const identity = key(identityOf(resource));
    if (identities.has(identity)) throw new RangeError(`Duplicate Bundle resource: ${identity}`);
    identities.add(identity);
  }
  const write = options.type === 'transaction' || options.type === 'batch';
  const method = write ? (options.method === undefined ? 'PUT' : options.method) : undefined;
  if (write && method !== 'PUT' && method !== 'POST')
    throw new RangeError('Unsupported Bundle request method.');
  const mode = requireMode(
    write
      ? options.type === 'transaction' && method === 'POST'
        ? 'absolute'
        : 'relative'
      : options.referenceMode === undefined
        ? options.type === 'document'
          ? 'absolute'
          : 'relative'
        : options.referenceMode,
  );
  const existing = new Set<string>();
  if (options.type === 'batch') {
    for (const target of options.existingTargets ?? []) {
      const targetKey = key(createFhirIdentity(target.resourceType, target.id));
      if (existing.has(targetKey) || identities.has(targetKey))
        throw new RangeError('Batch existing targets must be distinct and outside the batch.');
      existing.add(targetKey);
    }
  }
  const search = options.type === 'searchset' ? searchMetadata(options, identities) : undefined;
  const graph = new Map<string, Set<string>>();
  const entries: FhirBundleEntry<T>[] = resources.map((resource: T) => {
    const identity = identityOf(resource);
    const outgoing = new Set<string>();
    graph.set(key(identity), outgoing);
    const cloned = copyJson(resource, (target) => {
      const targetKey = key(target);
      outgoing.add(targetKey);
      if (options.type === 'batch') {
        if (identities.has(targetKey) || !existing.has(targetKey))
          throw new RangeError(
            `Batch reference must identify a declared existing resource outside the batch: ${targetKey}`,
          );
      } else if (options.type !== 'searchset' && !identities.has(targetKey))
        throw new RangeError(`Unresolved Bundle reference: ${targetKey}`);
      return createFhirReference(target, mode).reference;
    }) as T;
    const entry: FhirBundleEntry<T> = { fullUrl: createFhirFullUrl(identity), resource: cloned };
    if (method !== undefined)
      entry.request = { method, url: method === 'POST' ? identity.resourceType : key(identity) };
    if (search !== undefined)
      entry.search = search.metadata.get(key(identity)) ?? { mode: 'match' };
    return entry;
  });
  if (options.type === 'document')
    checkDocument(
      entries.map((entry) => entry.resource),
      graph,
      options.timestamp,
    );
  return {
    resourceType: 'Bundle',
    id: options.id,
    meta: {
      ...createSyntheticMeta(),
      ...(options.type === 'document' ? { lastUpdated: options.timestamp } : {}),
    },
    type: options.type,
    ...(options.identifier === undefined
      ? {}
      : { identifier: { system: options.identifier.system, value: options.identifier.value } }),
    ...(options.timestamp === undefined ? {} : { timestamp: options.timestamp }),
    ...(search === undefined
      ? {}
      : { link: search.links, ...(search.total === undefined ? {} : { total: search.total }) }),
    ...(entries.length === 0 ? {} : { entry: entries }),
  };
}

export function createDocumentBundle<T extends FhirResource>(
  resources: readonly T[],
  options: FhirCreateDocumentBundleOptions,
): FhirBundle<T | FhirComposition> {
  const { composition, ...bundle } = options;
  return createBundle<T | FhirComposition>([createComposition(composition), ...resources], {
    ...bundle,
    type: 'document',
  });
}

/** Resolve only generated relative or synthetic absolute references; no network access. */
export function resolveBundleReference<T extends FhirResource>(
  bundle: FhirBundle<T>,
  reference: string | FhirReference,
): T | undefined {
  const target =
    typeof reference === 'string'
      ? parseReference(reference)
      : parseReference(reference.reference, reference.type);
  const fullUrl = createFhirFullUrl(target);
  const matches = (bundle.entry ?? []).filter(
    (entry) => entry.fullUrl === fullUrl && key(entry.resource) === key(target),
  );
  if (matches.length > 1) throw new RangeError('Ambiguous Bundle reference.');
  return matches[0]?.resource;
}
