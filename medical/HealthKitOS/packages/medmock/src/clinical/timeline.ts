import { ageInYears, fromEpochDay, toEpochDay, toUtcTimestamp } from '@healthkitos/core';
import type { RandomGenerator } from '@healthkitos/core';

import {
  CLINICAL_RULE_VERSION,
  CONDITION_RULES,
  LAB_PANELS,
  PROCEDURE_RULES,
  VACCINE_RULES,
} from '../datasets/clinical-rules.js';
import type {
  ClinicalAllergy,
  ClinicalCondition,
  ClinicalConditionCode,
  ClinicalEncounter,
  ClinicalFamilyHistory,
  ClinicalPatientRecord,
  ClinicalPlan,
  ClinicalPlanningInput,
  ClinicalSocialHistory,
  ClinicalTimeline,
  ClinicalTimelineEvent,
  ClinicalTimelineEventKind,
  EncounterReason,
  LabPanelCode,
  PhysicalProfile,
  PhysicalSnapshot,
  PlannedClinicalVisit,
  PlannedImmunization,
  PlannedProcedure,
  PlannedTreatment,
  TreatmentDecision,
  VaccineCode,
} from '../models/clinical.js';
import type { Patient } from '../models/patient.js';
import {
  addClinicalMonths,
  ageInMonths,
  clinicalLabTargets,
  clinicalVitalTargets,
  earliestConditionDay,
  physicalSnapshotAt,
  planConditionTreatment,
  selectClinicalConditions,
  validatePlanningInput,
  vaccineExcluded,
} from './rules.js';

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function uniqueId(random: RandomGenerator, prefix: string, used: Set<string>): string {
  for (let attempt = 0; attempt < 33; attempt++) {
    const id = random.identifier(prefix);
    if (!used.has(id)) {
      used.add(id);
      return id;
    }
  }
  throw new Error('Unable to generate a unique clinical record identifier.');
}

function activeOn(condition: ClinicalCondition, date: string): boolean {
  return (
    condition.onsetDate <= date &&
    (condition.resolvedDate === undefined || condition.resolvedDate > date)
  );
}

function knownActiveOn(condition: ClinicalCondition, date: string): boolean {
  return condition.recordedDate <= date && activeOn(condition, date);
}

function createCondition(
  random: RandomGenerator,
  patient: Patient,
  code: ClinicalConditionCode,
  startDay: number,
  referenceDay: number,
  ids: Set<string>,
): ClinicalCondition {
  const rule = CONDITION_RULES[code];
  const earliest = earliestConditionDay(patient, rule, startDay);
  if (earliest === null || earliest > referenceDay - rule.inpatientDays)
    throw new RangeError('Condition cannot fit within the clinical history.');
  const latest = referenceDay - rule.inpatientDays;
  const diagnosisLimit =
    rule.course === 'acute'
      ? latest
      : Math.min(latest, earliest + Math.max(30, Math.floor((latest - earliest) * 0.4)));
  const minimumLead = Math.min(rule.onsetLeadDays[0], diagnosisLimit - earliest);
  const recordedDay = random.integer(earliest + minimumLead, diagnosisLimit);
  const availableLead = recordedDay - earliest;
  const lead = random.integer(
    Math.min(rule.onsetLeadDays[0], availableLead),
    Math.min(rule.onsetLeadDays[1], availableLead),
  );
  const onsetDay = recordedDay - lead;
  const resolutionDay =
    rule.episodeDays === null
      ? null
      : onsetDay + random.integer(rule.episodeDays[0], rule.episodeDays[1]);
  const resolved = resolutionDay !== null && resolutionDay <= referenceDay;
  const condition: ClinicalCondition = {
    id: uniqueId(random, 'CON', ids),
    patientId: patient.id,
    code,
    codeSystem: 'healthkitos-condition',
    display: rule.display,
    clinicalStatus: resolved ? 'resolved' : 'active',
    onsetDate: fromEpochDay(onsetDay),
    recordedDate: fromEpochDay(recordedDay),
    course: rule.course,
    phenotype: rule.phenotype,
    severity: rule.severity,
    symptoms: Array.from(rule.symptoms),
    synthetic: true,
  };
  if (resolved) condition.resolvedDate = fromEpochDay(resolutionDay);
  return condition;
}

// The dates below describe a selected synthetic vaccination history, not a
// national vaccination schedule or an assessment of vaccination eligibility.
const SERIES_MIN_GAPS: Readonly<Record<VaccineCode, readonly number[]>> = {
  'hepatitis-b': [0, 28, 56],
  dtap: [0, 28, 28, 180, 180],
  ipv: [0, 28, 28, 180],
  mmr: [0, 28],
  tdap: [0, 3650],
  'influenza-inactivated': [0, 28],
};

function deferDuringAcuteIllness(
  day: number,
  referenceDay: number,
  conditions: readonly ClinicalCondition[],
): number {
  let candidate = day;
  while (candidate <= referenceDay) {
    const date = fromEpochDay(candidate);
    const blockers = conditions.filter(
      (condition) =>
        condition.course === 'acute' && condition.severity !== 'mild' && activeOn(condition, date),
    );
    if (blockers.length === 0) return candidate;
    candidate = Math.max(
      ...blockers.map((condition) =>
        condition.resolvedDate === undefined
          ? referenceDay + 1
          : toEpochDay(condition.resolvedDate),
      ),
    );
  }
  return candidate;
}

export function planClinicalImmunizations(
  patient: Patient,
  startDay: number,
  referenceDay: number,
  allergies: readonly ClinicalAllergy[],
  conditions: readonly ClinicalCondition[],
): PlannedImmunization[] {
  const result: PlannedImmunization[] = [];
  for (const code of Object.keys(VACCINE_RULES) as VaccineCode[]) {
    const rule = VACCINE_RULES[code];
    const recordedFrom = toEpochDay(rule.recordedFrom);
    if (code === 'influenza-inactivated') {
      const minimumDate = addClinicalMonths(patient.birthDate, rule.minimumAgeMonths);
      if (minimumDate === null) continue;
      const firstYear = Math.max(
        Number(minimumDate.slice(0, 4)),
        Number(rule.recordedFrom.slice(0, 4)),
      );
      const lastYear = Number(patient.referenceDate.slice(0, 4));
      let previouslyVaccinated = false;
      for (let year = firstYear; year <= lastYear; year++) {
        const yearText = String(year).padStart(4, '0');
        const seasonStart = toEpochDay(`${yearText}-10-01`);
        const seasonEnd = toEpochDay(`${yearText}-12-31`);
        const due = Math.max(seasonStart, toEpochDay(minimumDate), recordedFrom);
        if (due > seasonEnd || due > referenceDay) continue;
        const first = deferDuringAcuteIllness(due, referenceDay, conditions);
        if (first > referenceDay || first > seasonEnd) continue;
        const firstDate = fromEpochDay(first);
        if (vaccineExcluded(allergies, code, firstDate)) break;
        if (first >= startDay) result.push({ code, date: firstDate, doseNumber: 1 });
        if (!previouslyVaccinated && ageInMonths(patient.birthDate, firstDate) < 108) {
          const second = deferDuringAcuteIllness(first + 28, referenceDay, conditions);
          if (
            second <= referenceDay &&
            !vaccineExcluded(allergies, code, fromEpochDay(second)) &&
            second >= startDay
          )
            result.push({ code, date: fromEpochDay(second), doseNumber: 2 });
        }
        previouslyVaccinated = true;
      }
      continue;
    }
    const schedule = Array.from(rule.scheduledMonths);
    if (code === 'tdap') {
      for (let months = 252; months <= 1440; months += 120) schedule.push(months);
    }
    let previousDay: number | null = null;
    let firstDay: number | null = null;
    for (let index = 0; index < schedule.length; index++) {
      const dueDate = addClinicalMonths(patient.birthDate, schedule[index]!);
      if (dueDate === null) break;
      let day = toEpochDay(dueDate);
      const gaps = SERIES_MIN_GAPS[code];
      if (previousDay !== null)
        day = Math.max(day, previousDay + (gaps[index] ?? gaps[gaps.length - 1]!));
      if (code === 'hepatitis-b' && index === 2 && firstDay !== null)
        day = Math.max(day, firstDay + 112, toEpochDay(patient.birthDate) + 168);
      day = deferDuringAcuteIllness(day, referenceDay, conditions);
      if (day > referenceDay) break;
      const date = fromEpochDay(day);
      if (vaccineExcluded(allergies, code, date)) break;
      if (firstDay === null) firstDay = day;
      previousDay = day;
      if (day >= startDay && day >= recordedFrom)
        result.push({ code, date, doseNumber: index + 1 });
    }
  }
  return result.sort(
    (a, b) =>
      compareText(a.date, b.date) || compareText(a.code, b.code) || a.doseNumber - b.doseNumber,
  );
}

interface VisitDraft {
  day: number;
  endDay: number;
  routineDays: Set<number>;
  diagnoses: Set<string>;
  followUps: Map<string, number>;
  recoveries: Map<string, number>;
  immunizations: PlannedImmunization[];
}

function getDraft(drafts: Map<number, VisitDraft>, day: number): VisitDraft {
  const existing = drafts.get(day);
  if (existing !== undefined) return existing;
  const draft: VisitDraft = {
    day,
    endDay: day,
    routineDays: new Set(),
    diagnoses: new Set(),
    followUps: new Map(),
    recoveries: new Map(),
    immunizations: [],
  };
  drafts.set(day, draft);
  return draft;
}

function mergeDraft(target: VisitDraft, source: VisitDraft): void {
  target.endDay = Math.max(target.endDay, source.endDay);
  for (const day of source.routineDays) target.routineDays.add(day);
  for (const id of source.diagnoses) target.diagnoses.add(id);
  for (const [id, day] of source.followUps) target.followUps.set(id, day);
  for (const [id, day] of source.recoveries) target.recoveries.set(id, day);
  target.immunizations.push(...source.immunizations);
}

function scheduleVisits(
  patient: Patient,
  conditions: readonly ClinicalCondition[],
  immunizations: readonly PlannedImmunization[],
  startDay: number,
  referenceDay: number,
  routineInterval: number,
): VisitDraft[] {
  const drafts = new Map<number, VisitDraft>();
  for (let day = startDay; day <= referenceDay; day += routineInterval)
    getDraft(drafts, day).routineDays.add(day);
  getDraft(drafts, referenceDay).routineDays.add(referenceDay);
  for (const condition of conditions) {
    const rule = CONDITION_RULES[condition.code];
    const recordedDay = toEpochDay(condition.recordedDate);
    const draft = getDraft(drafts, recordedDay);
    draft.diagnoses.add(condition.id);
    draft.endDay = Math.max(draft.endDay, recordedDay + rule.inpatientDays);
    if (rule.followUpDays > 0) {
      for (
        let day = recordedDay + rule.followUpDays;
        day <= referenceDay;
        day += rule.followUpDays
      ) {
        if (knownActiveOn(condition, fromEpochDay(day)))
          getDraft(drafts, day).followUps.set(condition.id, day);
      }
    }
    if (condition.resolvedDate !== undefined) {
      const day = toEpochDay(condition.resolvedDate);
      getDraft(drafts, day).recoveries.set(condition.id, day);
    }
  }
  for (const immunization of immunizations)
    getDraft(drafts, toEpochDay(immunization.date)).immunizations.push(immunization);
  // Coalesce visits that fall inside a modeled admission rather than creating
  // overlapping encounters. All reason dates remain intact within the admission.
  const ordered = Array.from(drafts.values()).sort((a, b) => a.day - b.day);
  const merged: VisitDraft[] = [];
  for (const draft of ordered) {
    const previous = merged[merged.length - 1];
    if (previous !== undefined && draft.day <= previous.endDay) mergeDraft(previous, draft);
    else merged.push(draft);
  }
  if (
    merged.some((draft) => draft.day < toEpochDay(patient.birthDate) || draft.endDay > referenceDay)
  )
    throw new Error('Clinical encounter schedule exceeds patient dates.');
  return merged;
}

interface PanelRequest {
  code: LabPanelCode;
  day: number;
  conditionIds: Set<string>;
}

function addPanel(
  requests: Map<string, PanelRequest>,
  code: LabPanelCode,
  day: number,
  conditionIds: readonly string[],
): void {
  const key = `${code}:${day}`;
  let request = requests.get(key);
  if (request === undefined) {
    request = { code, day, conditionIds: new Set() };
    requests.set(key, request);
  }
  for (const id of conditionIds) request.conditionIds.add(id);
}

function addProcedure(
  requests: Map<string, PlannedProcedure>,
  code: PlannedProcedure['code'],
  day: number,
  conditionIds: readonly string[],
): void {
  const key = `${code}:${day}`;
  let request = requests.get(key);
  if (request === undefined) {
    request = { code, date: fromEpochDay(day), conditionIds: [] };
    requests.set(key, request);
  }
  for (const id of conditionIds)
    if (!request.conditionIds.includes(id)) request.conditionIds.push(id);
}

function encounterReasons(
  draft: VisitDraft,
  diagnoses: readonly ClinicalCondition[],
): EncounterReason[] {
  const reasons: EncounterReason[] = [];
  if (diagnoses.some((condition) => condition.course === 'acute')) reasons.push('acute-illness');
  if (diagnoses.some((condition) => condition.course !== 'acute')) reasons.push('new-diagnosis');
  if (draft.recoveries.size > 0) reasons.push('recovery-review');
  if (draft.followUps.size > 0) reasons.push('condition-follow-up');
  if (draft.immunizations.length > 0) reasons.push('vaccination');
  if (draft.routineDays.size > 0) reasons.push('routine-review');
  if (reasons.length === 0) throw new Error('Clinical encounter has no modeled reason.');
  return reasons;
}

export function generateClinicalPlan(
  random: RandomGenerator,
  input: ClinicalPlanningInput,
): ClinicalPlan {
  const { birthDay, referenceDay, options } = validatePlanningInput(input);
  const patient = input.patient;
  const startDay = Math.max(birthDay, referenceDay - options.historyDays);
  const codes = selectClinicalConditions(random, input, options, startDay, referenceDay);
  const annualWeightTrend = random.integer(-25, 25) / 1000;
  const ids = new Set([
    patient.id,
    input.familyHistory.id,
    input.socialHistory.id,
    ...input.allergies.map((allergy) => allergy.id),
  ]);
  const conditions = codes
    .map((code) => createCondition(random, patient, code, startDay, referenceDay, ids))
    .sort((a, b) => compareText(a.recordedDate, b.recordedDate) || compareText(a.code, b.code));
  const conditionById = new Map(conditions.map((condition) => [condition.id, condition]));
  const vaccinations = options.includeImmunizations
    ? planClinicalImmunizations(patient, startDay, referenceDay, input.allergies, conditions)
    : [];
  const drafts = scheduleVisits(
    patient,
    conditions,
    vaccinations,
    startDay,
    referenceDay,
    options.routineVisitIntervalDays,
  );
  const treatments: PlannedTreatment[] = [];
  const visits: PlannedClinicalVisit[] = [];
  const physicalByDate = new Map<string, PhysicalSnapshot>();
  physicalByDate.set(input.baseline.date, { ...input.baseline });
  let lastPreventiveLabDay: number | null = null;

  function snapshot(day: number): PhysicalSnapshot {
    const date = fromEpochDay(day);
    const existing = physicalByDate.get(date);
    if (existing !== undefined) return { ...existing };
    const value = physicalSnapshotAt(patient, input.baseline, day, annualWeightTrend);
    physicalByDate.set(date, value);
    return { ...value };
  }

  for (const draft of drafts) {
    const startDate = fromEpochDay(draft.day);
    const endDate = fromEpochDay(draft.endDay);
    const encounterId = uniqueId(random, 'ENC', ids);
    const diagnoses = Array.from(draft.diagnoses)
      .map((id) => conditionById.get(id)!)
      .sort((a, b) => compareText(a.recordedDate, b.recordedDate) || compareText(a.code, b.code));
    const reasonIds = new Set([
      ...draft.diagnoses,
      ...draft.followUps.keys(),
      ...draft.recoveries.keys(),
    ]);
    const active = conditions.filter(
      (condition) =>
        condition.recordedDate <= endDate &&
        (condition.resolvedDate === undefined || condition.resolvedDate > startDate),
    );
    const decisions: TreatmentDecision[] = [];
    for (const condition of diagnoses) {
      condition.encounterId = encounterId;
      const planned = planConditionTreatment(
        random,
        input,
        condition,
        conditions,
        treatments,
        encounterId,
        snapshot(toEpochDay(condition.recordedDate)),
      );
      treatments.push(...planned.treatments);
      decisions.push(planned.decision);
    }
    const reasons = encounterReasons(draft, diagnoses);
    const hasSurgery = diagnoses.some((condition) =>
      CONDITION_RULES[condition.code].procedures.includes('appendectomy'),
    );
    const encounter: ClinicalEncounter = {
      id: encounterId,
      patientId: patient.id,
      type: draft.endDay > draft.day ? 'inpatient' : 'outpatient',
      status: 'finished',
      startDate,
      endDate,
      reason: reasons[0]!,
      reasons,
      reasonConditionIds: Array.from(reasonIds),
      activeConditionIds: active.map((condition) => condition.id),
      symptoms: Array.from(
        new Set(
          Array.from(reasonIds)
            .filter((id) => !draft.recoveries.has(id))
            .flatMap((id) => conditionById.get(id)!.symptoms),
        ),
      ),
      outcome: hasSurgery
        ? 'procedure-completed'
        : decisions.some((decision) => decision.status === 'initiated')
          ? 'treatment-initiated'
          : draft.recoveries.size > 0
            ? 'recovered'
            : draft.immunizations.length > 0 && reasonIds.size === 0
              ? 'vaccinated'
              : 'reviewed',
      synthetic: true,
    };
    const panelRequests = new Map<string, PanelRequest>();
    const procedureRequests = new Map<string, PlannedProcedure>();
    function requestConditionServices(
      condition: ClinicalCondition,
      day: number,
      followUp: boolean,
    ): void {
      const rule = CONDITION_RULES[condition.code];
      const age = ageInYears(patient.birthDate, fromEpochDay(day));
      for (const code of rule.labPanels)
        if (age >= LAB_PANELS[code].minimumAge) addPanel(panelRequests, code, day, [condition.id]);
      for (const code of rule.procedures) {
        if (
          age >= PROCEDURE_RULES[code].minimumAge &&
          (!followUp || PROCEDURE_RULES[code].category !== 'surgical')
        )
          addProcedure(procedureRequests, code, day, [condition.id]);
      }
    }
    for (const condition of diagnoses)
      requestConditionServices(condition, toEpochDay(condition.recordedDate), false);
    for (const [id, day] of draft.followUps)
      requestConditionServices(conditionById.get(id)!, day, true);
    for (const [id, day] of draft.recoveries) {
      const condition = conditionById.get(id)!;
      const age = ageInYears(patient.birthDate, fromEpochDay(day));
      for (const code of CONDITION_RULES[condition.code].procedures) {
        if (
          PROCEDURE_RULES[code].category === 'diagnostic' &&
          age >= PROCEDURE_RULES[code].minimumAge
        )
          addProcedure(procedureRequests, code, day, [id]);
      }
    }
    for (const day of draft.routineDays) {
      const date = fromEpochDay(day);
      if (
        ageInYears(patient.birthDate, date) < 18 ||
        draft.endDay > draft.day ||
        active.some((condition) => condition.course === 'acute' && activeOn(condition, date))
      )
        continue;
      if (lastPreventiveLabDay === null || day - lastPreventiveLabDay >= 365) {
        for (const code of ['cbc', 'metabolic', 'lipids'] as const)
          addPanel(panelRequests, code, day, []);
        lastPreventiveLabDay = day;
      }
    }
    const labPanels = Array.from(panelRequests.values())
      .sort((a, b) => a.day - b.day || compareText(a.code, b.code))
      .map((request) => {
        const date = fromEpochDay(request.day);
        const relevant = conditions.filter(
          (condition) => condition.recordedDate <= endDate && activeOn(condition, date),
        );
        const fasting =
          draft.day === draft.endDay &&
          !relevant.some((condition) => condition.course === 'acute') &&
          (request.code === 'metabolic' || request.code === 'lipids');
        const panel = clinicalLabTargets(
          request.code,
          patient,
          date,
          Array.from(request.conditionIds),
          relevant,
          treatments,
          fasting,
        );
        addProcedure(procedureRequests, 'blood-draw', request.day, panel.conditionIds);
        return panel;
      });
    for (const immunization of draft.immunizations)
      addProcedure(
        procedureRequests,
        'immunization-administration',
        toEpochDay(immunization.date),
        [],
      );
    const measurements: PlannedClinicalVisit['measurements'] = [];
    for (let day = draft.day; day <= draft.endDay; day++) {
      const physical = snapshot(day);
      const relevant = conditions.filter(
        (condition) => condition.recordedDate <= endDate && activeOn(condition, physical.date),
      );
      measurements.push({
        physical,
        targets: clinicalVitalTargets(input, physical, relevant, treatments),
      });
    }
    visits.push({
      encounter,
      measurements,
      labPanels,
      procedures: Array.from(procedureRequests.values()).sort(
        (a, b) => compareText(a.date, b.date) || compareText(a.code, b.code),
      ),
      immunizations: draft.immunizations
        .slice()
        .sort((a, b) => compareText(a.date, b.date) || compareText(a.code, b.code)),
      treatmentDecisions: decisions,
      latexPrecautions: input.allergies.some(
        (allergy) => allergy.code === 'HK-ALG-003' && allergy.onsetDate <= endDate,
      ),
    });
  }
  const physicalProfile: PhysicalProfile = {
    id: uniqueId(random, 'PHY', ids),
    patientId: patient.id,
    baseline: { ...input.baseline },
    snapshots: Array.from(physicalByDate.values()).sort((a, b) => compareText(a.date, b.date)),
    synthetic: true,
  };
  const events = baseTimelineEvents(
    conditions,
    visits.map((visit) => visit.encounter),
    input.allergies,
    physicalProfile,
    input.familyHistory,
    input.socialHistory,
  );
  return {
    ruleVersion: CLINICAL_RULE_VERSION,
    profile: options.profile,
    patientId: patient.id,
    startDate: fromEpochDay(startDay),
    endDate: patient.referenceDate,
    conditions,
    physicalProfile,
    visits,
    treatments,
    timeline: createTimeline(patient, events),
    synthetic: true,
  };
}

const EVENT_ORDER: readonly ClinicalTimelineEventKind[] = [
  'condition-onset',
  'allergy-onset',
  'encounter',
  'physical-profile',
  'vital-signs',
  'laboratory-panel',
  'laboratory-reported',
  'condition-recorded',
  'allergy-recorded',
  'procedure',
  'medication-start',
  'immunization',
  'medication-end',
  'condition-resolved',
  'allergy-resolved',
  'family-history',
  'social-history',
  'clinical-note',
  'encounter-end',
];

function eventDate(value: string): string {
  if (value.length === 10) {
    toEpochDay(value);
    return value;
  }
  toUtcTimestamp(value);
  return value.slice(0, 10);
}

function timelineEvent(
  date: string,
  kind: ClinicalTimelineEventKind,
  recordId: string,
  encounterId?: string,
): ClinicalTimelineEvent {
  const event: ClinicalTimelineEvent = { date: eventDate(date), kind, recordId };
  if (encounterId !== undefined) event.encounterId = encounterId;
  return event;
}

function baseTimelineEvents(
  conditions: readonly ClinicalCondition[],
  encounters: readonly ClinicalEncounter[],
  allergies: readonly ClinicalAllergy[],
  physicalProfile: PhysicalProfile,
  familyHistory: ClinicalFamilyHistory,
  socialHistory: ClinicalSocialHistory,
): ClinicalTimelineEvent[] {
  const events: ClinicalTimelineEvent[] = [];
  for (const encounter of encounters) {
    events.push(timelineEvent(encounter.startDate, 'encounter', encounter.id, encounter.id));
    events.push(timelineEvent(encounter.endDate, 'encounter-end', encounter.id, encounter.id));
  }
  for (const condition of conditions) {
    events.push(timelineEvent(condition.onsetDate, 'condition-onset', condition.id));
    events.push(
      timelineEvent(
        condition.recordedDate,
        'condition-recorded',
        condition.id,
        condition.encounterId,
      ),
    );
    if (condition.resolvedDate !== undefined)
      events.push(timelineEvent(condition.resolvedDate, 'condition-resolved', condition.id));
  }
  for (const allergy of allergies) {
    events.push(timelineEvent(allergy.onsetDate, 'allergy-onset', allergy.id));
    events.push(timelineEvent(allergy.recordedDate, 'allergy-recorded', allergy.id));
    if (allergy.resolvedDate !== undefined)
      events.push(timelineEvent(allergy.resolvedDate, 'allergy-resolved', allergy.id));
  }
  const profileDates = new Set([
    physicalProfile.baseline.date,
    ...physicalProfile.snapshots.map((snapshot) => snapshot.date),
  ]);
  for (const date of profileDates)
    events.push(timelineEvent(date, 'physical-profile', physicalProfile.id));
  events.push(timelineEvent(familyHistory.recordedDate, 'family-history', familyHistory.id));
  events.push(timelineEvent(socialHistory.recordedDate, 'social-history', socialHistory.id));
  return events;
}

function createTimeline(patient: Patient, events: ClinicalTimelineEvent[]): ClinicalTimeline {
  for (const event of events) {
    if (
      event.date < patient.birthDate ||
      event.date > patient.referenceDate ||
      event.recordId.length === 0
    )
      throw new RangeError('Clinical timeline event lies outside patient history.');
  }
  const ordered = events
    .slice()
    .sort(
      (a, b) =>
        compareText(a.date, b.date) ||
        EVENT_ORDER.indexOf(a.kind) - EVENT_ORDER.indexOf(b.kind) ||
        compareText(a.recordId, b.recordId),
    );
  return {
    id: `TLN-${patient.id.slice(4)}`,
    patientId: patient.id,
    startDate: ordered[0]?.date ?? patient.referenceDate,
    endDate: patient.referenceDate,
    events: ordered,
    synthetic: true,
  };
}

// The completed record builder invokes this after the domain generators have
// materialized their IDs. Planning never invents references to uncreated records.
export function buildClinicalTimeline(
  record: Omit<ClinicalPatientRecord, 'timeline'>,
): ClinicalTimeline {
  const events = baseTimelineEvents(
    record.conditions,
    record.encounters,
    record.allergies,
    record.physicalProfile,
    record.familyHistory,
    record.socialHistory,
  );
  for (const medication of record.medications) {
    events.push(
      timelineEvent(
        medication.authoredDate,
        'medication-start',
        medication.id,
        medication.encounterId,
      ),
    );
    if (medication.endDate !== undefined)
      events.push(timelineEvent(medication.endDate, 'medication-end', medication.id));
  }
  for (const observation of record.observations)
    events.push(
      timelineEvent(observation.measuredAt, 'vital-signs', observation.id, observation.encounterId),
    );
  for (const panel of record.laboratoryPanels) {
    events.push(timelineEvent(panel.collectedAt, 'laboratory-panel', panel.id, panel.encounterId));
    events.push(
      timelineEvent(panel.reportedAt, 'laboratory-reported', panel.id, panel.encounterId),
    );
  }
  for (const procedure of record.procedures)
    events.push(
      timelineEvent(procedure.performedAt, 'procedure', procedure.id, procedure.encounterId),
    );
  for (const immunization of record.immunizations)
    events.push(
      timelineEvent(
        immunization.administeredAt,
        'immunization',
        immunization.id,
        immunization.encounterId,
      ),
    );
  for (const note of record.clinicalNotes)
    events.push(timelineEvent(note.authoredAt, 'clinical-note', note.id, note.encounterId));
  return createTimeline(record.patient, events);
}
