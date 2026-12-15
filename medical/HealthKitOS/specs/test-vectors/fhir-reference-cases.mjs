// Reference harness only; never imported by the production packages.
export function referenceCases(api) {
  const config = { seed: 42, locale: 'sl', referenceDate: '2026-12-09' };
  const cases = [];
  const add = (id, inputs, run) => cases.push({ id, inputs, run });
  const basic = (options = config) => {
    const faker = new api.FhirFaker(options);
    const patient = faker.patient();
    const encounter = faker.encounter(patient, { status: 'finished' });
    const observation = faker.observation(patient, { encounter, code: 'HK-OBS-001', value: 80 });
    return { faker, patient, encounter, observation, resources: [patient, encounter, observation] };
  };
  const clinical = (result) => ({
    synthetic: result.synthetic,
    referenceMode: result.referenceMode,
    patient: result.patient,
    resources: result.resources,
    source: result.source,
    coverage: result.coverage,
    timeline: result.timeline,
    identities: result.registry.entries(),
    sourceAliases: result.registry.sourceEntries(),
    validation: api.validateFHIRDataset(result.resources),
  });
  for (const locale of ['en', 'sl']) {
    for (const profile of ['general', 'healthy', 'chronic-care', 'acute-care']) {
      const options = { ...config, seed: 1, locale };
      const request = { profile, referenceMode: locale === 'en' ? 'relative' : 'absolute' };
      add(`clinical-${locale}-${profile}`, { options, request }, () =>
        clinical(new api.FhirFaker(options).clinicalPatient(request)),
      );
    }
  }
  const pediatric = { minAge: 4, maxAge: 4, profile: 'healthy', referenceMode: 'relative' };
  add('clinical-pediatric', { options: config, request: pediatric }, () =>
    clinical(new api.FhirFaker(config).clinicalPatient(pediatric)),
  );
  add('clinical-seed42', { options: config, request: {} }, () =>
    clinical(new api.FhirFaker(config).clinicalPatient()),
  );
  add(
    'population',
    { options: config, count: 2, request: { profile: 'healthy', referenceMode: 'absolute' } },
    () => {
      const result = new api.FhirFaker(config).clinicalPopulation(2, {
        profile: 'healthy',
        referenceMode: 'absolute',
      });
      return {
        synthetic: result.synthetic,
        referenceMode: result.referenceMode,
        patients: result.patients.map(clinical),
        identities: result.registry.entries(),
        sourceAliases: result.registry.sourceEntries(),
        validation: api.validateFHIRDataset(result.resources),
        resourceOrder: result.resources.map(({ resourceType, id }) => ({ resourceType, id })),
      };
    },
  );
  add(
    'basic-reset',
    {
      options: config,
      encounter: { status: 'finished' },
      observation: { code: 'HK-OBS-001', value: 80 },
    },
    () => {
      const { faker, resources } = basic();
      faker.reset();
      const patient = faker.patient();
      const encounter = faker.encounter(patient, { status: 'finished' });
      const observation = faker.observation(patient, { encounter, code: 'HK-OBS-001', value: 80 });
      return {
        resources,
        afterReset: [patient, encounter, observation],
        validation: api.validateFHIRDataset(resources),
      };
    },
  );
  for (const type of ['collection', 'transaction', 'batch', 'searchset', 'document']) {
    const id = `vector-${type}`;
    add(`bundle-${type}`, { options: config, type, id }, () => {
      const { resources, patient, encounter, observation } = basic();
      const existingTargets = [{ resourceType: patient.resourceType, id: patient.id }];
      let bundle;
      let options = {};
      if (type === 'collection') bundle = api.createBundle(resources, { type, id });
      else if (type === 'transaction')
        bundle = api.createBundle(resources, { type, id, method: 'POST' });
      else if (type === 'batch') {
        options = { existingTargets };
        bundle = api.createBundle([encounter], { type, id, method: 'PUT', existingTargets });
      } else if (type === 'searchset')
        bundle = api.createBundle([observation], {
          type,
          id,
          self: 'https://healthkitos.invalid/fhir/Observation',
          total: 5,
        });
      else {
        const author = {
          resourceType: 'Organization',
          id: 'ORG-vector',
          meta: api.createSyntheticMeta(),
          name: 'Synthetic author',
        };
        const timestamp = '2026-12-09T23:59:59Z';
        bundle = api.createDocumentBundle([...resources, author], {
          id,
          timestamp,
          identifier: { system: 'urn:test', value: id },
          composition: {
            id: 'COMP-vector',
            status: 'final',
            type: 'Synthetic summary',
            title: 'Vector document',
            date: timestamp,
            subject: api.createFhirReference(patient),
            author: [api.createFhirReference(author)],
            sections: [
              {
                title: 'Clinical data',
                text: 'Ž & <synthetic>',
                entries: [api.createFhirReference(encounter), api.createFhirReference(observation)],
              },
            ],
          },
        });
      }
      return {
        bundle,
        validationOptions: options,
        validation: api.validateFHIRBundle(bundle, options),
        compact: api.exportFHIRJSON(bundle, options),
        pretty: api.exportFHIRJSON(bundle, { ...options, pretty: true }),
        preserved: api.exportFHIRNDJSON(bundle, options),
        entries: api.exportFHIRNDJSON(bundle, { ...options, bundleMode: 'entries' }),
        grouped: api.exportFHIRNDJSONByType(bundle, { ...options, bundleMode: 'entries' }),
      };
    });
  }
  add('exports-unicode', { options: config, family: 'Korošec 🩺\nŽ' }, () => {
    const { patient, encounter, observation } = basic();
    const changed = { ...patient, name: [{ ...patient.name[0], family: 'Korošec 🩺\nŽ' }] };
    const resources = [changed, encounter, observation];
    return {
      resources,
      compact: api.exportFHIRJSON(resources),
      pretty: api.exportFHIRJSON(resources, { pretty: true }),
      ndjson: api.exportFHIRNDJSON(resources),
      grouped: api.exportFHIRNDJSONByType(resources),
      empty: [api.exportFHIRJSON([]), api.exportFHIRNDJSON([]), api.exportFHIRNDJSONByType([])],
    };
  });
  for (const [scope, defects] of [
    ['resource', ['missing-id', 'invalid-birth-date']],
    ['dataset', ['broken-reference', 'duplicate-resource']],
    ['bundle', ['invalid-bundle-request', 'invalid-bundle-full-url']],
  ]) {
    for (const defect of defects) {
      add(`negative-${defect}`, { options: config, scope, defect }, () => {
        const { patient, resources } = basic();
        const result =
          scope === 'resource'
            ? api.createInvalidFHIRResource(patient, defect)
            : scope === 'dataset'
              ? api.createInvalidFHIRDataset(resources, defect)
              : api.createInvalidFHIRBundle(
                  api.createBundle(resources, { type: 'transaction', id: 'vector-invalid' }),
                  defect,
                );
        let rejection;
        try {
          api.exportFHIRJSON(result.fixture);
        } catch (error) {
          if (!(error instanceof api.FhirExportError)) throw error;
          rejection = error.report;
        }
        if (!rejection) throw new Error('Invalid fixture was accepted by default export.');
        return {
          result,
          rejection,
          explicitExport: api.exportFHIRJSON(result.fixture, { allowInvalid: true }),
        };
      });
    }
  }
  return cases;
}
