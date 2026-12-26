/**
 * Comprehensive Medical Specializations and Professional Qualifications Registry
 * Designed specifically for Indian Pharmaceutical & Medical Field Detailing (Oasis Biotech / MediDetail Pro)
 */

export interface SpecialtyCategory {
  category: string;
  specialties: string[];
}

export const CATEGORIZED_SPECIALTIES: SpecialtyCategory[] = [
  {
    category: 'Core General & Internal Medicine',
    specialties: [
      'General Medicine',
      'Internal Medicine',
      'Consultant Physician',
      'Family Medicine / General Practice (GP)',
      'Geriatric Medicine',
      'Intensive Care & Critical Care',
    ],
  },
  {
    category: 'Cardiovascular & Metabolic',
    specialties: [
      'Cardiology',
      'Interventional Cardiology',
      'Diabetology',
      'Endocrinology & Metabolism',
      'Lipidology & Preventive Cardiology',
      'Cardiothoracic & Vascular Surgery (CTVS)',
    ],
  },
  {
    category: 'Respiratory & Chest',
    specialties: [
      'Pulmonology / Chest Medicine',
      'Allergy, Asthma & Immunology',
      'Sleep Medicine',
      'Interventional Pulmonology',
    ],
  },
  {
    category: 'Gastrointestinal & Hepatology',
    specialties: [
      'Gastroenterology',
      'Hepatology',
      'GI Surgery & Surgical Gastroenterology',
      'Proctology & Colorectal Surgery',
    ],
  },
  {
    category: 'Neurosciences & Mental Health',
    specialties: [
      'Neurology',
      'Neurosurgery',
      'Psychiatry & Neuropsychiatry',
      'Behavioral Medicine',
    ],
  },
  {
    category: 'Bone, Joint & Musculoskeletal',
    specialties: [
      'Orthopedics & Joint Replacement',
      'Spine Surgery',
      'Rheumatology',
      'Sports Medicine & Arthroscopy',
      'Physical Medicine & Rehabilitation (PMR)',
    ],
  },
  {
    category: 'Child Health & Neonatology',
    specialties: [
      'Pediatrics',
      'Neonatology & NICU Care',
      'Pediatric Cardiology',
      'Pediatric Pulmonology',
      'Pediatric Neurology',
    ],
  },
  {
    category: 'Women Health & Obstetrics',
    specialties: [
      'Obstetrics & Gynecology (OB-GYN)',
      'Infertility & Reproductive Medicine (IVF)',
      'Gynecological Oncology',
      'Fetal Medicine',
    ],
  },
  {
    category: 'Kidney & Urinary Tract',
    specialties: [
      'Nephrology',
      'Urology & Andrology',
      'Renal Transplant Medicine',
    ],
  },
  {
    category: 'Dermatology & Cosmetology',
    specialties: [
      'Dermatology & Venereology (DVD)',
      'Cosmetology & Aesthetic Medicine',
      'Trichology',
    ],
  },
  {
    category: 'ENT & Ophthalmology',
    specialties: [
      'ENT / Otorhinolaryngology',
      'Head & Neck Surgery',
      'Ophthalmology / Eye Surgeon',
      'Retina & Glaucoma Specialist',
    ],
  },
  {
    category: 'Oncology & Hematology',
    specialties: [
      'Medical Oncology',
      'Surgical Oncology',
      'Radiation Oncology',
      'Hematology & Bone Marrow Transplant',
    ],
  },
  {
    category: 'Surgical & Specialized Care',
    specialties: [
      'General Surgery & Laparoscopy',
      'Plastic & Reconstructive Surgery',
      'Vascular Surgery',
      'Pediatric Surgery',
      'Anesthesiology & Pain Management',
      'Emergency Medicine & Trauma Care',
      'Infectious Disease Specialist',
      'Radiology & Interventional Radiology',
      'Pathology & Laboratory Medicine',
    ],
  },
  {
    category: 'Dentistry & Oral Surgery',
    specialties: [
      'Dentistry / Dental Surgeon (BDS)',
      'Oral & Maxillofacial Surgery (MDS)',
      'Orthodontics',
      'Periodontics',
    ],
  },
  {
    category: 'AYUSH & Integrative Healthcare',
    specialties: [
      'Ayurvedic Medicine (BAMS/MD Ayur)',
      'Homeopathy (BHMS/MD Homeo)',
      'Unani Medicine (BUMS)',
    ],
  },
];

// Flat list of all standardized medical specialties
export const ALL_MEDICAL_SPECIALTIES: string[] = CATEGORIZED_SPECIALTIES.flatMap(
  (group) => group.specialties
);

// High-frequency specialties for rapid pills / filtering (sorted by field rep detailing volume)
export const POPULAR_SPECIALTIES: string[] = [
  'Cardiology',
  'Diabetology',
  'Pulmonology / Chest Medicine',
  'Pediatrics',
  'Orthopedics & Joint Replacement',
  'General Medicine',
  'Consultant Physician',
  'Obstetrics & Gynecology (OB-GYN)',
  'Gastroenterology',
  'Neurology',
  'Nephrology',
  'Dermatology & Venereology (DVD)',
  'ENT / Otorhinolaryngology',
  'Endocrinology & Metabolism',
  'General Surgery & Laparoscopy',
  'Psychiatry & Neuropsychiatry',
  'Rheumatology',
  'Urology & Andrology',
  'Family Medicine / General Practice (GP)',
  'Medical Oncology',
  'Dentistry / Dental Surgeon (BDS)',
  'Ayurvedic Medicine (BAMS/MD Ayur)',
];

/**
 * Common Indian & International Medical Qualifications, Post-Graduate Degrees,
 * Super-Specialties, and Fellowships
 */
export interface QualificationCategory {
  level: string;
  qualifications: string[];
}

export const CATEGORIZED_QUALIFICATIONS: QualificationCategory[] = [
  {
    level: 'Primary Medical Degrees',
    qualifications: [
      'MBBS',
      'BDS',
      'BAMS',
      'BHMS',
      'BUMS',
    ],
  },
  {
    level: 'Post-Graduate Degrees (MD / MS / DNB)',
    qualifications: [
      'MD (Medicine)',
      'MD (General Medicine)',
      'MD (Pediatrics)',
      'MD (Pulmonary Medicine / Chest)',
      'MD (Dermatology, Venereology & Leprosy)',
      'MD (Psychiatry)',
      'MD (Radiology)',
      'MD (Anesthesiology)',
      'MD (Pathology)',
      'MD (Pharmacology)',
      'MS (Orthopedics)',
      'MS (General Surgery)',
      'MS (Obstetrics & Gynecology)',
      'MS (ENT / Otorhinolaryngology)',
      'MS (Ophthalmology)',
      'DNB (General Medicine)',
      'DNB (Pediatrics)',
      'DNB (Cardiology)',
      'DNB (Orthopedics)',
      'DNB (OB-GYN)',
      'DNB (General Surgery)',
      'DNB (Pulmonary Medicine)',
      'DNB (Gastroenterology)',
      'DNB (Neurology)',
    ],
  },
  {
    level: 'Super-Specialty Degrees (DM / MCh / DrNB)',
    qualifications: [
      'DM (Cardiology)',
      'DM (Endocrinology)',
      'DM (Gastroenterology)',
      'DM (Nephrology)',
      'DM (Neurology)',
      'DM (Pulmonary & Critical Care)',
      'DM (Medical Oncology)',
      'DM (Rheumatology)',
      'DM (Clinical Hematology)',
      'DM (Neonatology)',
      'MCh (Cardiothoracic Surgery - CTVS)',
      'MCh (Neurosurgery)',
      'MCh (Urology)',
      'MCh (Surgical Oncology)',
      'MCh (Plastic Surgery)',
      'MCh (Pediatric Surgery)',
      'MCh (Gastrointestinal Surgery)',
      'DrNB (Critical Care Medicine)',
    ],
  },
  {
    level: 'Post-Graduate Diplomas',
    qualifications: [
      'DCH (Diploma in Child Health)',
      'DGO (Diploma in Gynecology & Obstetrics)',
      'D.Ortho (Diploma in Orthopedics)',
      'DVD / DDVL (Dermatology & Venereology)',
      'DTCD / DCD (Tuberculosis & Chest Diseases)',
      'DOMS / DO (Ophthalmic Medicine & Surgery)',
      'DLO (Otorhinolaryngology / ENT)',
      'DA (Diploma in Anesthesia)',
      'Dip. Diabetology',
      'Dip. Cardiology',
      'PGDD (Post Graduate Diploma in Diabetes)',
      'CCEBDM (Certificate in Evidence Based Diabetes Management)',
    ],
  },
  {
    level: 'Prestigious Fellowships & Memberships',
    qualifications: [
      'FACC (Fellow of the American College of Cardiology)',
      'FESC (Fellow of the European Society of Cardiology)',
      'FRCP (Fellow of the Royal College of Physicians, UK/Edin/Glasg)',
      'FRCS (Fellow of the Royal College of Surgeons)',
      'MRCP (Member of the Royal College of Physicians, UK)',
      'MRCS (Member of the Royal College of Surgeons)',
      'FCCP (Fellow of the American College of Chest Physicians)',
      'FAAP (Fellow of the American Academy of Pediatrics)',
      'FACOG (Fellow of the American College of Obstetricians & Gynecologists)',
      'FICS (Fellow of the International College of Surgeons)',
      'FAMS (Fellow of the Academy of Medical Sciences)',
      'FICP (Fellow of Indian College of Physicians)',
      'FIPM (Fellow in Interventional Pain Management)',
    ],
  },
  {
    level: 'AYUSH Post-Graduate Degrees',
    qualifications: [
      'MD (Ayurveda - Kayachikitsa)',
      'MD (Ayurveda - Panchakarma)',
      'MS (Ayurveda - Shalya Tantra)',
      'MD (Homeopathy - Materia Medica)',
      'MD (Homeopathy - Repertory)',
    ],
  },
];

// Flat list of all qualifications for autocomplete
export const ALL_QUALIFICATIONS: string[] = CATEGORIZED_QUALIFICATIONS.flatMap(
  (group) => group.qualifications
);

// Quick preset bundles commonly selected by field representatives
export const COMMON_QUALIFICATION_BUNDLES: string[] = [
  'MBBS, MD (Medicine)',
  'MBBS, MD (Cardiology), DM (Cardio)',
  'MBBS, MD (General Medicine), Dip. Diabetology',
  'MBBS, MD (Pulmonary Medicine), FCCP',
  'MBBS, MD (Pediatrics), DCH',
  'MBBS, MS (Orthopedics), D.Ortho',
  'MBBS, MS (OB-GYN), DGO',
  'MBBS, MS (General Surgery)',
  'MBBS, MD (Dermatology - DVD)',
  'MBBS, MD, DM (Gastroenterology)',
  'MBBS, MD, DM (Neurology)',
  'MBBS, MD, DM (Nephrology)',
  'MBBS, MS (ENT), DLO',
  'MBBS, MS (Ophthalmology), DOMS',
  'MBBS, DNB (Internal Medicine), FACP',
  'BDS, MDS (Oral & Maxillofacial)',
  'BAMS, MD (Kayachikitsa)',
  'BHMS, MD (Homeo)',
];

// Curated list of ONLY specific doctor degrees (no fellowships, memberships, or verbose labels)
export const SPECIFIC_DOCTOR_DEGREES: string[] = [
  'MBBS',
  'MD',
  'MS',
  'DM',
  'MCh',
  'DNB',
  'DCH',
  'DGO',
  'D.Ortho',
  'DVD',
  'DOMS',
  'DLO',
  'DTCD',
  'BDS',
  'MDS',
  'BAMS',
  'BHMS',
  'BUMS',
];
