// Offline snapshot of MedMock and FHIR Faker v1.0.0 project-owned mappings.
export const catalog = {
  condition: {
    'HK-CON-001': 'Hypertension',
    'HK-CON-002': 'Type 2 diabetes mellitus',
    'HK-CON-003': 'Asthma',
    'HK-CON-004': 'Migraine',
    'HK-CON-005': 'Osteoarthritis',
    'HK-CON-006': 'Hypothyroidism',
    'HK-CON-007': 'Anemia',
    'HK-CON-008': 'Allergic rhinitis',
    'HK-CON-009': 'Gastroesophageal reflux disease',
    'HK-CON-010': 'Acute upper respiratory infection',
    'HK-CCON-001': 'Acute appendicitis',
    'HK-CCON-002': 'Hyperlipidemia',
  },
  allergy: {
    'HK-ALG-001': 'Penicillin',
    'HK-ALG-002': 'Peanuts',
    'HK-ALG-003': 'Latex',
    'HK-ALG-004': 'Pollen',
    'HK-ALG-005': 'Shellfish',
    'HK-ALG-006': 'Lactose',
    'HK-ALG-007': 'Ibuprofen',
    'HK-ALG-008': 'Bee venom',
    'HK-ALG-009': 'Eggs',
    'HK-ALG-010': 'Tree nuts',
    'HK-CALG-001': 'Paracetamol',
    'HK-CALG-002': 'Cetirizine',
    'HK-CALG-003': 'Budesonide',
    'HK-CALG-004': 'Previous hepatitis B vaccine reaction',
  },
  medication: {
    'HK-MED-001': 'Amlodipine',
    'HK-MED-002': 'Metformin',
    'HK-MED-003': 'Paracetamol',
    'HK-MED-004': 'Penicillin',
    'HK-MED-005': 'Ibuprofen',
    'HK-MED-006': 'Omeprazole',
    'HK-MED-007': 'Levothyroxine',
    'HK-MED-008': 'Cetirizine',
    'HK-MED-009': 'Salbutamol',
    'HK-MED-010': 'Atorvastatin',
    'HK-CMED-001': 'Budesonide',
    'HK-CMED-002': 'Ferrous sulfate',
  },
  observation: {
    'HK-OBS-001': {
      display: 'Heart rate',
      unit: 'bpm',
    },
    'HK-OBS-002': {
      display: 'Systolic blood pressure',
      unit: 'mmHg',
    },
    'HK-OBS-003': {
      display: 'Diastolic blood pressure',
      unit: 'mmHg',
    },
    'HK-OBS-004': {
      display: 'Body temperature',
      unit: '°C',
    },
    'HK-OBS-005': {
      display: 'Oxygen saturation',
      unit: '%',
    },
    'HK-OBS-006': {
      display: 'Respiratory rate',
      unit: 'breaths/min',
    },
    'HK-OBS-007': {
      display: 'Body weight',
      unit: 'kg',
    },
    'HK-OBS-008': {
      display: 'Body height',
      unit: 'cm',
    },
    'HK-OBS-009': {
      display: 'Blood glucose',
      unit: 'mmol/L',
    },
    'HK-CVIT-001': {
      display: 'Body mass index',
      unit: 'kg/m²',
    },
  },
  procedure: {
    'blood-draw': 'Venous blood specimen collection',
    'bp-assessment': 'Blood pressure assessment',
    spirometry: 'Spirometry',
    'foot-exam': 'Diabetic foot examination',
    'joint-assessment': 'Knee joint examination',
    'physiotherapy-assessment': 'Physiotherapy functional assessment',
    'neurological-exam': 'Neurological examination',
    'abdominal-exam': 'Abdominal examination',
    'nasal-exam': 'Nasal examination',
    'respiratory-exam': 'Respiratory examination',
    'immunization-administration': 'Vaccine administration',
    appendectomy: 'Laparoscopic appendectomy',
  },
  vaccine: {
    'hepatitis-b': 'Hepatitis B vaccine',
    dtap: 'Diphtheria, tetanus and acellular pertussis vaccine',
    ipv: 'Inactivated poliovirus vaccine',
    mmr: 'Measles, mumps and rubella vaccine',
    tdap: 'Tetanus, diphtheria and acellular pertussis booster',
    'influenza-inactivated': 'Inactivated seasonal influenza vaccine',
  },
  analytes: {
    rbc: {
      display: 'Red blood cell count',
      unit: '10^12/L',
    },
    hemoglobin: {
      display: 'Hemoglobin',
      unit: 'g/dL',
    },
    hematocrit: {
      display: 'Hematocrit',
      unit: '%',
    },
    wbc: {
      display: 'White blood cell count',
      unit: '10^9/L',
    },
    platelets: {
      display: 'Platelet count',
      unit: '10^9/L',
    },
    mcv: {
      display: 'Mean corpuscular volume',
      unit: 'fL',
    },
    mch: {
      display: 'Mean corpuscular hemoglobin',
      unit: 'pg',
    },
    mchc: {
      display: 'Mean corpuscular hemoglobin concentration',
      unit: 'g/dL',
    },
    rdw: {
      display: 'Red cell distribution width',
      unit: '%',
    },
    glucose: {
      display: 'Glucose',
      unit: 'mmol/L',
    },
    creatinine: {
      display: 'Creatinine',
      unit: 'µmol/L',
    },
    sodium: {
      display: 'Sodium',
      unit: 'mmol/L',
    },
    potassium: {
      display: 'Potassium',
      unit: 'mmol/L',
    },
    chloride: {
      display: 'Chloride',
      unit: 'mmol/L',
    },
    bicarbonate: {
      display: 'Bicarbonate',
      unit: 'mmol/L',
    },
    calcium: {
      display: 'Total calcium',
      unit: 'mmol/L',
    },
    urea: {
      display: 'Urea',
      unit: 'mmol/L',
    },
    alt: {
      display: 'Alanine aminotransferase',
      unit: 'U/L',
    },
    ast: {
      display: 'Aspartate aminotransferase',
      unit: 'U/L',
    },
    albumin: {
      display: 'Albumin',
      unit: 'g/L',
    },
    bilirubin: {
      display: 'Total bilirubin',
      unit: 'µmol/L',
    },
    'alkaline-phosphatase': {
      display: 'Alkaline phosphatase',
      unit: 'U/L',
    },
    'total-protein': {
      display: 'Total protein',
      unit: 'g/L',
    },
    'total-cholesterol': {
      display: 'Total cholesterol',
      unit: 'mmol/L',
    },
    hdl: {
      display: 'HDL cholesterol',
      unit: 'mmol/L',
    },
    ldl: {
      display: 'LDL cholesterol',
      unit: 'mmol/L',
    },
    triglycerides: {
      display: 'Triglycerides',
      unit: 'mmol/L',
    },
    hba1c: {
      display: 'Hemoglobin A1c',
      unit: '%',
    },
    tsh: {
      display: 'Thyroid stimulating hormone',
      unit: 'mIU/L',
    },
    'free-t4': {
      display: 'Free thyroxine',
      unit: 'pmol/L',
    },
    ferritin: {
      display: 'Ferritin',
      unit: 'µg/L',
    },
    'serum-iron': {
      display: 'Serum iron',
      unit: 'µmol/L',
    },
    tibc: {
      display: 'Total iron binding capacity',
      unit: 'µmol/L',
    },
    'transferrin-saturation': {
      display: 'Transferrin saturation',
      unit: '%',
    },
  },
  panels: {
    cbc: {
      specimen: 'whole-blood',
      analytes: [
        'rbc',
        'hemoglobin',
        'hematocrit',
        'wbc',
        'platelets',
        'mcv',
        'mch',
        'mchc',
        'rdw',
      ],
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
    lipids: {
      specimen: 'serum',
      analytes: ['total-cholesterol', 'hdl', 'ldl', 'triglycerides'],
    },
    glycemic: {
      specimen: 'whole-blood',
      analytes: ['hba1c'],
    },
    thyroid: {
      specimen: 'serum',
      analytes: ['tsh', 'free-t4'],
    },
    iron: {
      specimen: 'serum',
      analytes: ['ferritin', 'serum-iron', 'tibc', 'transferrin-saturation'],
    },
  },
  fhirVersion: '4.0.1',
  mappingVersion: '1.0.0',
  sources: {
    vitalSigns: 'https://hl7.org/fhir/R4/observation-vitalsigns.html',
    units: 'https://hl7.org/fhir/R4/valueset-ucum-units.html',
  },
  bloodPressurePanelCode: '85354-9',
  vitalSigns: {
    'HK-OBS-001': {
      loincCode: '8867-4',
      sourceUnit: 'bpm',
      bloodPressureComponent: false,
    },
    'HK-OBS-002': {
      loincCode: '8480-6',
      sourceUnit: 'mmHg',
      bloodPressureComponent: true,
    },
    'HK-OBS-003': {
      loincCode: '8462-4',
      sourceUnit: 'mmHg',
      bloodPressureComponent: true,
    },
    'HK-OBS-004': {
      loincCode: '8310-5',
      sourceUnit: '°C',
      bloodPressureComponent: false,
    },
    'HK-OBS-005': {
      loincCode: '2708-6',
      sourceUnit: '%',
      bloodPressureComponent: false,
    },
    'HK-OBS-006': {
      loincCode: '9279-1',
      sourceUnit: 'breaths/min',
      bloodPressureComponent: false,
    },
    'HK-OBS-007': {
      loincCode: '29463-7',
      sourceUnit: 'kg',
      bloodPressureComponent: false,
    },
    'HK-OBS-008': {
      loincCode: '8302-2',
      sourceUnit: 'cm',
      bloodPressureComponent: false,
    },
    'HK-CVIT-001': {
      loincCode: '39156-5',
      sourceUnit: 'kg/m²',
      bloodPressureComponent: false,
    },
  },
  units: {
    bpm: '/min',
    'breaths/min': '/min',
    mmHg: 'mm[Hg]',
    '°C': 'Cel',
    '%': '%',
    kg: 'kg',
    cm: 'cm',
    'kg/m²': 'kg/m2',
    '10^12/L': '10*12/L',
    '10^9/L': '10*9/L',
    'g/dL': 'g/dL',
    fL: 'fL',
    pg: 'pg',
    'mmol/L': 'mmol/L',
    'µmol/L': 'umol/L',
    'U/L': 'U/L',
    'g/L': 'g/L',
    'mIU/L': 'm[IU]/L',
    'pmol/L': 'pmol/L',
    'µg/L': 'ug/L',
    mg: 'mg',
    microgram: 'ug',
  },
} as const;
