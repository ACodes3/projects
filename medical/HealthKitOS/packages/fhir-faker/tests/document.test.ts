import { assert, describe, it } from 'vitest';
import { Buffer } from 'node:buffer';
import { MedMock } from '@healthkitos/medmock';
import type { ClinicalNote } from '@healthkitos/medmock';
import {
  FHIR_CLINICAL_NOTE_ATTACHMENT_VERSION,
  FHIR_SYNTHETIC_BASE,
  mapClinicalDocuments,
  mapClinicalNote,
  mapClinicalObservations,
} from '../src/index.js';
import type { FhirDocumentReference } from '../src/index.js';

const options = { seed: 42, locale: 'sl', referenceDate: '2026-12-09' } as const;
const fixture = () => new MedMock(options).clinicalPatient();
function firstNote(source: ReturnType<typeof fixture>): ClinicalNote {
  const note = source.clinicalNotes[0];
  assert.ok(note);
  return note;
}
function decode(resource: FhirDocumentReference, index: number): string {
  const entry = resource.content[index]?.attachment;
  assert.ok(entry);
  const bytes = Buffer.from(entry.data, 'base64');
  assert.equal(bytes.length, entry.size);
  assert.equal(bytes.toString('base64'), entry.data);
  return bytes.toString('utf8');
}

describe('FHIR DocumentReference mapping', () => {
  it('preserves note identity, subject, encounter and known creation timestamp', () => {
    const source = fixture();
    const note = firstNote(source);
    const resource = mapClinicalNote(note, source);
    assert.equal(resource.resourceType, 'DocumentReference');
    assert.equal(resource.id, note.id);
    assert.equal(resource.identifier[0]?.value, note.id);
    assert.equal(resource.meta?.tag[0]?.code, 'synthetic');
    assert.equal(resource.status, 'current');
    assert.deepEqual(resource.type, { text: 'SOAP clinical note' });
    assert.deepEqual(resource.subject, { reference: `Patient/${note.patientId}`, type: 'Patient' });
    assert.deepEqual(resource.context.encounter, [
      { reference: `Encounter/${note.encounterId}`, type: 'Encounter' },
    ]);
    assert.equal(resource.content.length, 2);
    for (const content of resource.content)
      assert.equal(content.attachment.creation, note.authoredAt);
    for (const key of [
      'date',
      'docStatus',
      'author',
      'authenticator',
      'custodian',
      'masterIdentifier',
      'relatesTo',
    ])
      assert.equal(Object.hasOwn(resource, key), false);
  });

  it('embeds exact structured SOAP content and all original source identities', () => {
    const source = fixture();
    const note = firstNote(source);
    const mapped = mapClinicalNote(note, source);
    assert.equal(mapped.content[0]?.attachment.contentType, 'text/plain; charset=utf-8');
    assert.equal(mapped.content[1]?.attachment.contentType, 'application/json');
    assert.deepEqual(JSON.parse(decode(mapped, 1)), {
      version: FHIR_CLINICAL_NOTE_ATTACHMENT_VERSION,
      note,
    });
    const text = decode(mapped, 0);
    assert.ok(text.includes(`Author role: ${note.authorRole}`));
    for (const field of ['subjective', 'objective', 'assessment', 'plan'] as const)
      assert.ok(text.includes(note[field]));
    for (const field of [
      'conditionIds',
      'medicationIds',
      'observationIds',
      'laboratoryPanelIds',
      'procedureIds',
      'immunizationIds',
    ] as const) {
      for (const id of note[field]) assert.ok(text.includes(id));
    }
  });

  it('preserves Unicode, supplementary characters, CRLF and whitespace without byte corruption', () => {
    const source = fixture();
    const note = {
      ...firstNote(source),
      subjective: '  Č š ž – café 患者 🩺\r\n\tTest % + / =\n  ',
    };
    const mapped = mapClinicalNote(note, source);
    assert.deepEqual(JSON.parse(decode(mapped, 1)), { version: '1.0.0', note });
    assert.ok(decode(mapped, 0).includes(note.subjective));
    const bytes = mapped.content[0]?.attachment.size;
    assert.ok(bytes !== undefined && bytes > decode(mapped, 0).length);
  });

  it('preserves physician and nurse roles without fabricating a clinician reference', () => {
    const source = fixture();
    const result = mapClinicalDocuments(source);
    const roles = new Set<string>();
    for (const note of source.clinicalNotes) {
      const resource = result.resources.find((entry) => entry.id === note.id);
      assert.ok(resource);
      assert.ok(decode(resource, 0).includes(`Author role: ${note.authorRole}`));
      assert.equal(Object.hasOwn(resource, 'author'), false);
      roles.add(note.authorRole);
    }
    assert.deepEqual([...roles].sort(), ['nurse', 'physician']);
  });

  it('resolves both blood pressure source IDs to one Observation without losing source IDs', () => {
    const source = fixture();
    const note = firstNote(source);
    const vitalRegistry = mapClinicalObservations(source).registry;
    const expected = note.observationIds.map(
      (id) => vitalRegistry.referenceForSource(id, 'Observation').reference,
    );
    assert.ok(new Set(expected).size < expected.length);
    const resource = mapClinicalNote(note, source);
    assert.deepEqual(
      resource.context.related
        ?.filter((link) => link.type === 'Observation')
        .map((link) => link.reference),
      [...new Set(expected)],
    );
    assert.deepEqual(JSON.parse(decode(resource, 1)).note.observationIds, note.observationIds);
  });

  it('links reports rather than specimen or analyte aliases, and preserves both reference modes', () => {
    const source = fixture();
    const note = firstNote(source);
    assert.ok(note.laboratoryPanelIds.length > 0);
    const relative = mapClinicalNote(note, source);
    const absolute = mapClinicalNote(note, source, 'absolute');
    const related = relative.context.related ?? [];
    assert.deepEqual(
      related.filter((link) => link.type === 'DiagnosticReport').map((link) => link.reference),
      note.laboratoryPanelIds.map((id) => `DiagnosticReport/${id}`),
    );
    assert.deepEqual(
      absolute.context.related,
      related.map((link) => ({ ...link, reference: `${FHIR_SYNTHETIC_BASE}/${link.reference}` })),
    );
    assert.deepEqual(absolute.content, relative.content);
    assert.equal(
      absolute.subject.reference,
      `${FHIR_SYNTHETIC_BASE}/${relative.subject.reference}`,
    );
  });

  it('omits empty related references for explicitly partial standalone notes', () => {
    const source = fixture();
    const note = {
      ...firstNote(source),
      conditionIds: [],
      medicationIds: [],
      observationIds: [],
      laboratoryPanelIds: [],
      procedureIds: [],
      immunizationIds: [],
    };
    const resource = mapClinicalNote(note, source);
    assert.equal(Object.hasOwn(resource.context, 'related'), false);
    assert.deepEqual(JSON.parse(decode(resource, 1)).note, note);
  });

  it('rejects invalid note identity, ownership, dates, roles, and blank SOAP sections', () => {
    const source = fixture();
    const note = firstNote(source);
    const invalid = [
      { ...note, id: 'bad/id' },
      { ...note, patientId: 'PAT-000000000001' },
      { ...note, encounterId: 'ENC-000000000001' },
      { ...note, authoredAt: '2026-02-30T18:00:00.000Z' },
      { ...note, authoredAt: '2027-01-01T18:00:00.000Z' },
      { ...note, authoredAt: '0001-01-01T18:00:00.000Z' },
      { ...note, authorRole: 'administrator' as ClinicalNote['authorRole'] },
      { ...note, subjective: '  ' },
    ];
    for (const entry of invalid) assert.throws(() => mapClinicalNote(entry, source), RangeError);
  });

  it('rejects missing, duplicated and incorrectly typed related source IDs', () => {
    const source = fixture();
    const note = firstNote(source);
    const id = note.observationIds[0];
    assert.ok(id);
    for (const invalid of [
      { ...note, observationIds: ['OBS-000000000001'] },
      { ...note, observationIds: [id, id] },
      { ...note, laboratoryPanelIds: [id] },
      { ...note, conditionIds: ['CON-000000000001'] },
      { ...note, medicationIds: ['MED-000000000001'] },
      { ...note, procedureIds: ['PRC-000000000001'] },
      { ...note, immunizationIds: ['IMM-000000000001'] },
    ])
      assert.throws(() => mapClinicalNote(invalid, source), RangeError);
  });

  it('rejects observations from another encounter and future intra-day records', () => {
    const source = fixture();
    const note = firstNote(source);
    const other = source.observations.find((entry) => entry.encounterId !== note.encounterId);
    assert.ok(other);
    assert.throws(
      () => mapClinicalNote({ ...note, observationIds: [other.id] }, source),
      RangeError,
    );
    assert.throws(
      () =>
        mapClinicalNote(
          { ...note, authoredAt: `${note.authoredAt.slice(0, 10)}T00:00:00.000Z` },
          source,
        ),
      RangeError,
    );
  });

  it('uses the laboratory report release time, not the earlier specimen collection time', () => {
    const source = fixture();
    const panel = source.laboratoryPanels[0];
    assert.ok(panel);
    const original = source.clinicalNotes.find((note) => note.encounterId === panel.encounterId);
    assert.ok(original);
    assert.ok(panel.collectedAt < panel.reportedAt);
    const note = {
      ...original,
      authoredAt: panel.collectedAt,
      conditionIds: [],
      medicationIds: [],
      observationIds: [],
      laboratoryPanelIds: [panel.id],
      procedureIds: [],
      immunizationIds: [],
    };
    assert.throws(() => mapClinicalNote(note, source), RangeError);
    const released = mapClinicalNote({ ...note, authoredAt: panel.reportedAt }, source);
    assert.deepEqual(released.context.related, [
      { reference: `DiagnosticReport/${panel.id}`, type: 'DiagnosticReport' },
    ]);
  });

  it('checks exact procedure and vaccination timestamps for standalone notes', () => {
    const source = fixture();
    const procedure = source.procedures[0];
    const vaccine = source.immunizations[0];
    assert.ok(procedure);
    assert.ok(vaccine);
    for (const [event, timestamp, field] of [
      [procedure, procedure.performedAt, 'procedureIds'],
      [vaccine, vaccine.administeredAt, 'immunizationIds'],
    ] as const) {
      const original = source.clinicalNotes.find((note) => note.encounterId === event.encounterId);
      assert.ok(original);
      const note = {
        ...original,
        authoredAt: `${timestamp.slice(0, 10)}T00:00:00.000Z`,
        conditionIds: [],
        medicationIds: [],
        observationIds: [],
        laboratoryPanelIds: [],
        procedureIds: [],
        immunizationIds: [],
        [field]: [event.id],
      };
      assert.throws(() => mapClinicalNote(note, source), RangeError);
      const available = mapClinicalNote({ ...note, authoredAt: timestamp }, source);
      assert.equal(available.context.related?.length, 1);
    }
  });

  it('rejects future condition and medication records even when their IDs exist', () => {
    const source = fixture();
    const note = firstNote(source);
    const condition = source.conditions.find(
      (entry) => entry.recordedDate > note.authoredAt.slice(0, 10),
    );
    const medication = source.medications.find(
      (entry) => entry.authoredDate > note.authoredAt.slice(0, 10),
    );
    assert.ok(condition);
    assert.ok(medication);
    assert.throws(
      () => mapClinicalNote({ ...note, conditionIds: [condition.id] }, source),
      RangeError,
    );
    assert.throws(
      () => mapClinicalNote({ ...note, medicationIds: [medication.id] }, source),
      RangeError,
    );
  });

  it('rejects duplicate or foreign context records', () => {
    const source = fixture();
    const note = firstNote(source);
    const encounter = source.encounters[0];
    assert.ok(encounter);
    assert.throws(
      () => mapClinicalNote(note, { ...source, encounters: [...source.encounters, encounter] }),
      RangeError,
    );
    assert.throws(
      () =>
        mapClinicalNote(note, {
          ...source,
          encounters: [
            { ...encounter, patientId: 'PAT-000000000001' },
            ...source.encounters.slice(1),
          ],
        }),
      RangeError,
    );
  });

  it('rejects duplicate note identities, duplicate encounter notes and incomplete encounter coverage', () => {
    const source = fixture();
    const note = firstNote(source);
    assert.throws(
      () => mapClinicalDocuments({ ...source, clinicalNotes: [...source.clinicalNotes, note] }),
      RangeError,
    );
    assert.throws(
      () =>
        mapClinicalDocuments({
          ...source,
          clinicalNotes: [...source.clinicalNotes, { ...note, id: 'NOT-000000000001' }],
        }),
      RangeError,
    );
    const next = source.clinicalNotes[1];
    assert.ok(next);
    assert.throws(
      () =>
        mapClinicalDocuments({
          ...source,
          clinicalNotes: [note, { ...next, id: note.id }, ...source.clinicalNotes.slice(2)],
        }),
      RangeError,
    );
    assert.throws(
      () => mapClinicalDocuments({ ...source, clinicalNotes: source.clinicalNotes.slice(1) }),
      RangeError,
    );
    assert.throws(
      () =>
        mapClinicalDocuments({
          ...source,
          clinicalNotes: [
            { ...note, observationIds: note.observationIds.slice(1) },
            ...source.clinicalNotes.slice(1),
          ],
        }),
      RangeError,
    );
  });

  it('is deterministic, leaves source unchanged, and exposes document-only identities', () => {
    const source = fixture();
    const before = JSON.stringify(source);
    const result = mapClinicalDocuments(source);
    assert.deepEqual(mapClinicalDocuments(source).resources, result.resources);
    assert.equal(JSON.stringify(source), before);
    assert.equal(result.resources.length, source.clinicalNotes.length);
    assert.equal(result.registry.size, result.resources.length);
    for (const resource of result.resources)
      assert.equal(
        result.registry.referenceForSource(resource.id, 'DocumentReference').reference,
        `DocumentReference/${resource.id}`,
      );
    assert.equal(result.registry.targets(source.patient.id).length, 0);
  });
});
