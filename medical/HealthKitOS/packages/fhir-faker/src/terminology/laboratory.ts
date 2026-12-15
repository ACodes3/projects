import type { LabAnalyteCode, LabPanelCode, ClinicalLabPanel } from '@healthkitos/medmock';

// Compatibility contract for MedMock laboratory sources; not a new generator or clinical reference catalog.
export const LAB_SOURCE_ANALYTES: Readonly<
  Record<LabAnalyteCode, { unit: string; display: string }>
> = {
  rbc: { unit: '10^12/L', display: 'Red blood cell count' },
  hemoglobin: { unit: 'g/dL', display: 'Hemoglobin' },
  hematocrit: { unit: '%', display: 'Hematocrit' },
  wbc: { unit: '10^9/L', display: 'White blood cell count' },
  platelets: { unit: '10^9/L', display: 'Platelet count' },
  mcv: { unit: 'fL', display: 'Mean corpuscular volume' },
  mch: { unit: 'pg', display: 'Mean corpuscular hemoglobin' },
  mchc: { unit: 'g/dL', display: 'Mean corpuscular hemoglobin concentration' },
  rdw: { unit: '%', display: 'Red cell distribution width' },
  glucose: { unit: 'mmol/L', display: 'Glucose' },
  creatinine: { unit: 'µmol/L', display: 'Creatinine' },
  sodium: { unit: 'mmol/L', display: 'Sodium' },
  potassium: { unit: 'mmol/L', display: 'Potassium' },
  chloride: { unit: 'mmol/L', display: 'Chloride' },
  bicarbonate: { unit: 'mmol/L', display: 'Bicarbonate' },
  calcium: { unit: 'mmol/L', display: 'Total calcium' },
  urea: { unit: 'mmol/L', display: 'Urea' },
  alt: { unit: 'U/L', display: 'Alanine aminotransferase' },
  ast: { unit: 'U/L', display: 'Aspartate aminotransferase' },
  albumin: { unit: 'g/L', display: 'Albumin' },
  bilirubin: { unit: 'µmol/L', display: 'Total bilirubin' },
  'alkaline-phosphatase': { unit: 'U/L', display: 'Alkaline phosphatase' },
  'total-protein': { unit: 'g/L', display: 'Total protein' },
  'total-cholesterol': { unit: 'mmol/L', display: 'Total cholesterol' },
  hdl: { unit: 'mmol/L', display: 'HDL cholesterol' },
  ldl: { unit: 'mmol/L', display: 'LDL cholesterol' },
  triglycerides: { unit: 'mmol/L', display: 'Triglycerides' },
  hba1c: { unit: '%', display: 'Hemoglobin A1c' },
  tsh: { unit: 'mIU/L', display: 'Thyroid stimulating hormone' },
  'free-t4': { unit: 'pmol/L', display: 'Free thyroxine' },
  ferritin: { unit: 'µg/L', display: 'Ferritin' },
  'serum-iron': { unit: 'µmol/L', display: 'Serum iron' },
  tibc: { unit: 'µmol/L', display: 'Total iron binding capacity' },
  'transferrin-saturation': { unit: '%', display: 'Transferrin saturation' },
};

export const LAB_SOURCE_PANELS: Readonly<
  Record<
    LabPanelCode,
    { specimen: ClinicalLabPanel['specimen']; analytes: readonly LabAnalyteCode[] }
  >
> = {
  cbc: {
    specimen: 'whole-blood',
    analytes: ['rbc', 'hemoglobin', 'hematocrit', 'wbc', 'platelets', 'mcv', 'mch', 'mchc', 'rdw'],
  },
  metabolic: {
    specimen: 'serum',
    analytes: [
      'glucose',
      'creatinine',
      'urea',
      'sodium',
      'potassium',
      'chloride',
      'bicarbonate',
      'calcium',
      'alt',
      'ast',
      'alkaline-phosphatase',
      'bilirubin',
      'albumin',
      'total-protein',
    ],
  },
  lipids: { specimen: 'serum', analytes: ['total-cholesterol', 'hdl', 'ldl', 'triglycerides'] },
  glycemic: { specimen: 'whole-blood', analytes: ['hba1c'] },
  thyroid: { specimen: 'serum', analytes: ['tsh', 'free-t4'] },
  iron: {
    specimen: 'serum',
    analytes: ['ferritin', 'serum-iron', 'tibc', 'transferrin-saturation'],
  },
};
