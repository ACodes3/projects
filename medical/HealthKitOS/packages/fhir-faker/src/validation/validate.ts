import { FHIR_SYNTHETIC_BASE } from '../references/index.js';
import { bundleShape, checkResource, checkSynthetic } from './resource.js';
import { checkGraph, locate } from './graph.js';
import type { LocatedResource } from './graph.js';
import {
  checkJson,
  emitter,
  finite,
  identity,
  key,
  obj,
  ordered,
  parseReference,
  record,
  rows,
} from './structure.js';
import type {
  FhirBundleValidationOptions,
  FhirValidationIssue,
  FhirValidationReport,
} from '../types/validation.js';

function report(
  scope: FhirValidationReport['scope'],
  issues: FhirValidationIssue[],
  resourceCount: number,
  referenceCount: number,
): FhirValidationReport {
  const errorCount = issues.filter((issue) => issue.severity === 'error').length;
  return {
    valid: errorCount === 0,
    scope,
    issues,
    errorCount,
    warningCount: issues.length - errorCount,
    resourceCount,
    referenceCount,
  };
}
function guarded(
  scope: FhirValidationReport['scope'],
  run: (issues: FhirValidationIssue[]) => FhirValidationReport,
): FhirValidationReport {
  const issues: FhirValidationIssue[] = [];
  try {
    return run(issues);
  } catch {
    emitter(issues)(
      'INVALID_JSON',
      '$',
      'Input could not be traversed as the supported JSON subset.',
    );
    return report(scope, issues, 0, 0);
  }
}

/** Validate an individual resource without requiring its referenced targets. */
export function validateFHIRResource(input: unknown): FhirValidationReport {
  return guarded('resource', (issues) => {
    if (!checkJson(input, '$', emitter(issues))) return report('resource', issues, 0, 0);
    if (record(input) && input.resourceType === 'Bundle') return validateFHIRBundle(input);
    const note = checkResource(input, '$', issues);
    const item = locate(input, '$', note);
    const graph = checkGraph(item ? [item] : [], issues, { mode: 'resource' });
    return report('resource', issues, record(input) ? 1 : 0, graph.referenceCount);
  });
}

/** Validate a closed resource graph. The input is an array, not a MedMock or Bundle wrapper. */
export function validateFHIRDataset(input: unknown): FhirValidationReport {
  return guarded('dataset', (issues) => {
    const emit = emitter(issues);
    if (!Array.isArray(input)) {
      emit('TYPE', '$', 'Expected a FHIR resource array.');
      return report('dataset', issues, 0, 0);
    }
    if (!checkJson(input, '$', emit)) return report('dataset', issues, input.length, 0);
    const resources: LocatedResource[] = [];
    for (const [i, resource] of input.entries()) {
      const path = `$[${i}]`;
      const note = checkResource(resource, path, issues);
      const item = locate(resource, path, note);
      if (item) resources.push(item);
    }
    const graph = checkGraph(resources, issues, { mode: 'closed' });
    return report('dataset', issues, input.length, graph.referenceCount);
  });
}

/** Validate Bundle entry metadata, resources and type-specific reference policies. */
export function validateFHIRBundle(
  input: unknown,
  options: FhirBundleValidationOptions = {},
): FhirValidationReport {
  return guarded('bundle', (issues) => {
    if (!checkJson(input, '$', emitter(issues))) return report('bundle', issues, 0, 0);
    const emit = emitter(issues, identity(input));
    bundleShape(input, '$', emit);
    if (!record(input)) return report('bundle', issues, 0, 0);
    checkSynthetic(input, '$', emit);
    const type = input.type;
    const write = type === 'transaction' || type === 'batch';
    const searchset = type === 'searchset';
    const entries = rows(input.entry);
    const resources: LocatedResource[] = [];
    const urls = new Set<unknown>();
    const methods = new Set<unknown>();
    let matches = 0;
    for (const [i, entry] of entries.entries()) {
      const path = `$.entry[${i}]`,
        e = obj(entry);
      const note = checkResource(e.resource, `${path}.resource`, issues);
      const resource = locate(e.resource, `${path}.resource`, note);
      if (resource) {
        resources.push(resource);
        if (e.fullUrl !== `${FHIR_SYNTHETIC_BASE}/${key(resource.identity)}`)
          emit(
            'BUNDLE_FULL_URL',
            `${path}.fullUrl`,
            'Full URL does not match the generated resource identity.',
          );
      }
      if (urls.has(e.fullUrl))
        emit('BUNDLE_FULL_URL', `${path}.fullUrl`, 'Duplicate Bundle full URL.');
      urls.add(e.fullUrl);
      const request = obj(e.request);
      if (write) {
        if (e.request === undefined)
          emit(
            'BUNDLE_REQUEST',
            `${path}.request`,
            'Write Bundle entry requires request metadata.',
          );
        else if (
          resource &&
          request.url !==
            (request.method === 'POST' ? resource.identity.resourceType : key(resource.identity))
        )
          emit(
            'BUNDLE_REQUEST',
            `${path}.request.url`,
            'Request URL does not match method and resource identity.',
          );
        if (e.request !== undefined) methods.add(request.method);
      } else if (e.request !== undefined)
        emit(
          'BUNDLE_REQUEST',
          `${path}.request`,
          'Request metadata is forbidden on this Bundle type.',
        );
      if (searchset) {
        if (e.search === undefined)
          emit('BUNDLE_SEARCH', `${path}.search`, 'Searchset entry requires search metadata.');
        const search = obj(e.search);
        if (search.mode === 'match') matches++;
        if (
          search.score !== undefined &&
          (search.mode !== 'match' || !finite(search.score) || search.score < 0 || search.score > 1)
        )
          emit(
            'BUNDLE_SEARCH',
            `${path}.search.score`,
            'Only a match may have a score between zero and one.',
          );
      } else if (e.search !== undefined)
        emit(
          'BUNDLE_SEARCH',
          `${path}.search`,
          'Search metadata is forbidden on this Bundle type.',
        );
    }
    if (methods.size > 1)
      emit('BUNDLE_REQUEST', '$.entry', 'Only homogeneous write methods are supported.');
    if (searchset) {
      const relations = rows(input.link).map((link) => obj(link).relation);
      if (!relations.includes('self') || new Set(relations).size !== relations.length)
        emit(
          'BUNDLE_SEARCH',
          '$.link',
          'Searchset requires one self link and unique pagination relations.',
        );
      if (finite(input.total) && input.total < matches)
        emit('BUNDLE_SEARCH', '$.total', 'Total is below the number of page matches.');
    } else if (input.total !== undefined || input.link !== undefined)
      emit('BUNDLE_SEARCH', '$', 'Total and pagination links are supported only on searchsets.');
    const existing = new Set<string>();
    if (
      !record(options) ||
      Object.keys(options).some((field) => field !== 'existingTargets') ||
      (options.existingTargets !== undefined && !Array.isArray(options.existingTargets))
    )
      emit('TYPE', '$options', 'Invalid Bundle validation options.');
    else if (options.existingTargets !== undefined) {
      if (type !== 'batch')
        emit(
          'BUNDLE_ENTRY',
          '$options.existingTargets',
          'Existing targets may be declared only for batch Bundles.',
        );
      const local = new Set(resources.map((resource) => key(resource.identity)));
      for (const [i, item] of options.existingTargets.entries()) {
        const target = identity(item);
        const k = target === undefined ? undefined : key(target);
        if (k === undefined || existing.has(k) || local.has(k))
          emit(
            'INVALID_REFERENCE',
            `$options.existingTargets[${i}]`,
            'Expected a distinct valid identity outside this batch.',
          );
        else existing.add(k);
      }
    }
    const graph = checkGraph(resources, issues, {
      mode: searchset ? 'searchset' : type === 'batch' ? 'batch' : 'closed',
      existing,
      postTransaction: type === 'transaction' && methods.has('POST'),
    });
    if (type === 'document') {
      if (input.identifier === undefined)
        emit('REQUIRED', '$.identifier', 'Document requires a persistent identifier.');
      if (input.timestamp === undefined)
        emit('REQUIRED', '$.timestamp', 'Document requires an assembly timestamp.');
      if (obj(input.meta).lastUpdated !== input.timestamp)
        emit(
          'CHRONOLOGY',
          '$.meta.lastUpdated',
          'Generated document lastUpdated must equal assembly timestamp.',
        );
      const root = resources[0];
      if (
        !root ||
        root.identity.resourceType !== 'Composition' ||
        root.path !== '$.entry[0].resource'
      )
        emit('DOCUMENT_GRAPH', '$.entry[0]', 'Document must begin with a Composition.');
      else {
        ordered(
          root.value.date,
          input.timestamp,
          '$.timestamp',
          emit,
          'Document timestamp precedes Composition date.',
        );
        const owner = parseReference(root.value.subject);
        const pending = [key(root.identity)],
          visited = new Set<string>();
        while (pending.length > 0) {
          const next = pending.pop();
          if (next === undefined || visited.has(next) || !graph.index.has(next)) continue;
          visited.add(next);
          for (const target of graph.edges.get(next) ?? []) pending.push(target);
        }
        for (const resource of resources) {
          if (!visited.has(key(resource.identity)))
            emit(
              'DOCUMENT_GRAPH',
              resource.path,
              'Resource is not reachable from document Composition.',
            );
          const subject =
            resource.identity.resourceType === 'Patient'
              ? resource.identity
              : parseReference(resource.value.subject ?? resource.value.patient);
          if (
            subject?.resourceType === 'Patient' &&
            owner?.resourceType === 'Patient' &&
            subject.id !== owner.id
          )
            emit('PATIENT_MISMATCH', resource.path, 'Document contains data from another patient.');
        }
      }
    }
    return report('bundle', issues, entries.length, graph.referenceCount);
  });
}
