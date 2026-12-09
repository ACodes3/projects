import type {
  ClinicalCondition,
  ClinicalImmunization,
  ClinicalLabPanel,
  ClinicalMedication,
  ClinicalNote,
  ClinicalProcedure,
  ClinicalVital,
  EncounterReason,
  PlannedClinicalVisit,
} from '../models/clinical.js';

export interface ClinicalNoteVisit {
  plan: PlannedClinicalVisit;
  conditions: readonly ClinicalCondition[];
  medications: readonly ClinicalMedication[];
  procedures: readonly ClinicalProcedure[];
  immunizations: readonly ClinicalImmunization[];
}

const REASON_TEXT: Readonly<Record<EncounterReason, string>> = {
  'routine-review': 'Routine health review',
  'new-diagnosis': 'Assessment of newly recorded diagnosis',
  'condition-follow-up': 'Follow-up of existing medical conditions',
  'acute-illness': 'Assessment of acute illness',
  'recovery-review': 'Review of recovery following acute illness',
  vaccination: 'Scheduled immunization visit',
};

function conditionStatusAt(condition: ClinicalCondition, date: string): string {
  if (condition.resolvedDate !== undefined && condition.resolvedDate <= date) {
    return `resolved on ${condition.resolvedDate}`;
  }

  return 'active';
}

function summarizeVitals(vitals: readonly ClinicalVital[]): string {
  const sets = new Map<string, ClinicalVital[]>();

  for (const vital of vitals) {
    const existing = sets.get(vital.measurementSetId);

    if (existing === undefined) {
      sets.set(vital.measurementSetId, [vital]);
    } else {
      existing.push(vital);
    }
  }

  return Array.from(sets.values(), (measurements) => {
    const measuredAt = measurements[0]!.measuredAt;

    const values = measurements.map((vital) => `${vital.display}: ${vital.value} ${vital.unit}`);

    return `${measuredAt.slice(0, 10)} ${measuredAt.slice(11, 16)} UTC — ${values.join('; ')}.`;
  }).join('\n');
}

function summarizeLabs(panels: readonly ClinicalLabPanel[]): string {
  return panels
    .map((panel) => {
      const results = panel.results.map(
        (result) =>
          `${result.display}: ${result.value} ${result.unit} (${result.interpretation}; modeled interval ${result.reference.low}–${result.reference.high} ${result.reference.unit})`,
      );

      return `${panel.collectedAt.slice(0, 10)} — ${panel.code.toUpperCase()} panel, ${panel.specimen}${panel.fasting ? ', fasting specimen' : ''}. ${results.join('; ')}.`;
    })
    .join('\n');
}

function medicationSummary(medication: ClinicalMedication, endDate: string): string {
  const { dose } = medication;

  const status =
    medication.endDate !== undefined && medication.endDate <= endDate
      ? `course completed on ${medication.endDate}`
      : medication.authoredDate === endDate
        ? 'initiated today'
        : 'recorded treatment';

  const duration =
    medication.intendedDurationDays === null
      ? 'No fixed course length recorded.'
      : `Intended course: ${medication.intendedDurationDays} days.`;

  let review = '';

  if (medication.reviewDate !== null) {
    if (medication.reviewDate < endDate) {
      const ongoingMaintenance =
        medication.intendedDurationDays === null &&
        (medication.endDate === undefined || medication.endDate > endDate);

      review = ongoingMaintenance
        ? ` Ongoing maintenance therapy; review completed on ${medication.reviewDate}.`
        : ` Review completed on ${medication.reviewDate}.`;
    } else {
      review = ` Review scheduled for ${medication.reviewDate}.`;
    }
  }

  return `${medication.display} — ${dose.amount} ${dose.unit}, ${dose.route}, ${dose.frequency}; ${dose.formulation}. ${dose.administration}. Maximum recorded administrations per day: ${dose.maxAdministrationsPerDay}. Indication: ${medication.indication}. ${status}. ${duration}${review}`;
}

export function generateClinicalNotes(
  visit: ClinicalNoteVisit,
  sampledVitals: readonly ClinicalVital[],
  sampledLabs: readonly ClinicalLabPanel[],
): ClinicalNote {
  const { encounter } = visit.plan;

  const { id: encounterId, patientId, endDate } = encounter;

  const authoredAt = `${endDate}T18:00:00.000Z`;

  const conditionById = new Map(visit.conditions.map((condition) => [condition.id, condition]));

  const encounterRecords = Array.from<
    readonly {
      patientId: string;
      encounterId: string;
    }[]
  >([sampledVitals, sampledLabs, visit.procedures, visit.immunizations]).flat();

  if (
    encounterRecords.some(
      (record) => record.patientId !== patientId || record.encounterId !== encounterId,
    ) ||
    visit.medications.some(
      (record) => record.patientId !== patientId || record.authoredDate > endDate,
    ) ||
    sampledVitals.some((record) => record.measuredAt > authoredAt) ||
    sampledLabs.some((record) => record.reportedAt > authoredAt)
  ) {
    throw new RangeError('Clinical note input contains an unrelated or future record.');
  }

  const ids = new Set(encounter.reasonConditionIds.concat(encounter.activeConditionIds));

  for (const decision of visit.plan.treatmentDecisions) {
    ids.add(decision.conditionId);
  }

  for (const medication of visit.medications) {
    ids.add(medication.conditionId);
  }

  for (const panel of sampledLabs) {
    for (const id of panel.conditionIds) {
      ids.add(id);
    }
  }

  for (const procedure of visit.procedures) {
    for (const id of procedure.conditionIds) {
      ids.add(id);
    }
  }

  const conditions = Array.from(ids, (id) => {
    const condition = conditionById.get(id);

    if (
      condition === undefined ||
      condition.patientId !== patientId ||
      condition.recordedDate > endDate
    ) {
      throw new RangeError(`Clinical note references an unavailable condition: ${id}.`);
    }

    return condition;
  });

  const reasons = encounter.reasons.map((reason) => REASON_TEXT[reason]).join('; ');

  const symptoms =
    encounter.symptoms.length === 0
      ? 'No specific presenting symptoms documented.'
      : `Presenting symptoms: ${encounter.symptoms.join(', ')}.`;

  const presentingConditions = encounter.reasonConditionIds.map(
    (id) => conditionById.get(id)!.display,
  );

  const subjective = `${reasons}.${presentingConditions.length === 0 ? '' : ` Conditions addressed: ${presentingConditions.join('; ')}.`} ${symptoms}`;

  const objectiveSections = [
    `Encounter interval: ${encounter.startDate} to ${endDate}.`,

    sampledVitals.length === 0
      ? 'No vital measurements recorded.'
      : `Vital measurements:\n${summarizeVitals(sampledVitals)}`,

    sampledLabs.length === 0
      ? 'No laboratory panels recorded for this encounter.'
      : `Laboratory results:\n${summarizeLabs(sampledLabs)}`,
  ];

  if (visit.procedures.length > 0) {
    objectiveSections.push(
      `Procedures:\n${visit.procedures
        .map(
          (procedure) =>
            `${procedure.display} on ${procedure.performedAt.slice(0, 10)}. ${procedure.outcome}${procedure.complications.length > 0 ? ` Complications: ${procedure.complications.join('; ')}.` : ' No complications recorded.'}`,
        )
        .join('\n')}`,
    );
  }

  if (visit.immunizations.length > 0) {
    objectiveSections.push(
      `Immunizations:\n${visit.immunizations
        .map(
          (immunization) =>
            `${immunization.display}, dose ${immunization.doseNumber}, ${immunization.route}, ${immunization.site}, administered ${immunization.administeredAt.slice(0, 10)}.`,
        )
        .join('\n')}`,
    );
  }

  const assessmentSections = conditions.map(
    (condition) =>
      `${condition.display} (${condition.course}; ${condition.severity} severity): ${conditionStatusAt(condition, endDate)}. Recorded ${condition.recordedDate}.`,
  );

  if (assessmentSections.length === 0) {
    assessmentSections.push('No diagnosed condition linked to this encounter.');
  }

  const abnormalCount = sampledLabs.reduce(
    (total, panel) =>
      total + panel.results.filter((result) => result.interpretation !== 'within-range').length,
    0,
  );

  if (sampledLabs.length > 0) {
    const resultLabel = abnormalCount === 1 ? 'result' : 'results';

    assessmentSections.push(
      `${abnormalCount} laboratory ${resultLabel} outside the modeled reference intervals.`,
    );
  }

  assessmentSections.push(`Recorded outcome: ${encounter.outcome.replaceAll('-', ' ')}.`);

  const planSections = visit.plan.treatmentDecisions.map(
    (decision) =>
      `${conditionById.get(decision.conditionId)!.display}: treatment ${decision.status.replaceAll('-', ' ')}. ${decision.reason}`,
  );

  for (const medication of visit.medications) {
    planSections.push(medicationSummary(medication, endDate));
  }

  if (visit.plan.latexPrecautions) {
    planSections.push('Latex exposure precautions applied to the modeled encounter.');
  }

  if (visit.immunizations.length > 0) {
    planSections.push('Administered vaccine doses recorded in the immunization history.');
  }

  if (encounter.reasons.includes('recovery-review')) {
    planSections.push('Recovery status and completed treatment courses reviewed.');
  }

  if (planSections.length === 0) {
    planSections.push('Encounter review completed without a new medication order.');
  }

  return {
    id: `NOT-${encounterId.slice(4)}`,
    patientId,
    encounterId,
    authoredAt,

    authorRole:
      encounter.reasons.length === 1 && encounter.reason === 'vaccination' ? 'nurse' : 'physician',

    subjective,
    objective: objectiveSections.join('\n\n'),
    assessment: assessmentSections.join('\n'),
    plan: planSections.join('\n'),

    conditionIds: Array.from(ids),

    medicationIds: visit.medications.map((medication) => medication.id),

    observationIds: sampledVitals.map((vital) => vital.id),

    laboratoryPanelIds: sampledLabs.map((panel) => panel.id),

    procedureIds: visit.procedures.map((procedure) => procedure.id),

    immunizationIds: visit.immunizations.map((immunization) => immunization.id),

    synthetic: true,
  };
}
