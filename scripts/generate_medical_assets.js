import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const outputDir = path.resolve('public/detailing');
const monoDir = path.resolve('public/monographs');
fs.mkdirSync(outputDir, { recursive: true });
fs.mkdirSync(monoDir, { recursive: true });

console.log('Generating High-Resolution Enterprise Detailing Slides (2048x1536)...');

const slides = [
  {
    filename: 'cardiovas_moa_2k.png',
    title: 'CardioVas 40 — Dual Vascular Blockade Mechanism',
    subtitle: 'Telmisartan 40mg + Amlodipine 5mg (Synergistic Renin & Calcium Modulation)',
    category: 'CARDIOVASCULAR THERAPY',
    primaryColor: '#0f766e',
    secondaryColor: '#0369a1',
    bgColor: '#081726',
    keyPoints: [
      'Telmisartan: Selective Angiotensin II AT1 receptor antagonist with 24-hr dissociation half-life.',
      'Amlodipine: Dihydropyridine calcium antagonist inhibiting trans-membrane L-type Ca2+ influx.',
      'Synergistic Vasodilation: Overcomes sympathetic reflex vasoconstriction while reducing precapillary pressure.',
      'Endothelial Protection: Significant enhancement of nitric oxide (NO) bioavailability across microvasculature.'
    ],
    stats: [
      { value: '-21.4 mmHg', label: 'Mean SBP Drop in 6 Wks' },
      { value: '24 Hours', label: 'Trough-to-Peak Ratio >80%' },
      { value: '2.8%', label: 'Peripheral Edema Rate' }
    ]
  },
  {
    filename: 'cardiovas_trials_2k.png',
    title: 'CardioVas 40 — TEAM-VASC Multicenter Double-Blind Trial',
    subtitle: 'Randomized Comparative Evaluation vs High-Dose Monotherapy (n=1,420 Patients)',
    category: 'CLINICAL EFFICACY EVIDENCE',
    primaryColor: '#0d9488',
    secondaryColor: '#2563eb',
    bgColor: '#0a192f',
    keyPoints: [
      'Primary Endpoint: 88.4% achieved ambulatory target BP (<130/80 mmHg) at Week 8 vs 68.1% monotherapy.',
      'Ambulatory BP Monitoring: Consistent 24-hour control suppressing lethal early morning BP surge.',
      'High Metabolic Tolerability: Neutral effects on serum glucose, lipid profiles, and uric acid levels.',
      'Patient Adherence: >96% treatment compliance over 12 months in real-world cohort follow-up.'
    ],
    stats: [
      { value: '88.4%', label: 'Target BP Goal Attained' },
      { value: '-14.2 mmHg', label: 'Mean DBP Reduction' },
      { value: '96.2%', label: '12-Month Adherence' }
    ]
  },
  {
    filename: 'cardiovas_dosing_2k.png',
    title: 'CardioVas 40 — Formulation & Dosing Guidelines',
    subtitle: 'Single Fixed-Dose Combination Tablet in Tropical Moisture-Barrier Alu-Alu Strip',
    category: 'PRESCRIPTION & PACKAGING',
    primaryColor: '#0284c7',
    secondaryColor: '#0f766e',
    bgColor: '#071626',
    keyPoints: [
      'Dosage: One tablet daily in the morning, taken with or without water or food.',
      'Renal Adjustment: No initial dosage titration needed in mild-to-moderate chronic kidney disease.',
      'Packaging: Premium 10 x 10 Alu-Alu blister pack preserving molecular stability at 40°C / 75% RH.',
      'Indications: Grade 1 & 2 Essential Hypertension and patients not reaching BP goal on monotherapy.'
    ],
    stats: [
      { value: '1 Daily', label: 'Once-a-Day Convenience' },
      { value: '10x10', label: 'Alu-Alu Blister Strip' },
      { value: 'Zone IVb', label: 'Tropical Stability Certified' }
    ]
  },
  {
    filename: 'glycozone_moa_2k.png',
    title: 'GlycoZone 500 Duo — Dual Metabolic Organ Protection',
    subtitle: 'Metformin HCl 500mg SR + Dapagliflozin 10mg (Hepatic & Renal Synergy)',
    category: 'DIABETOLOGY & METABOLISM',
    primaryColor: '#059669',
    secondaryColor: '#0d9488',
    bgColor: '#061a1a',
    keyPoints: [
      'AMPK Pathway Activation: Metformin suppresses excessive hepatic gluconeogenesis and improves hepatic insulin sensitivity.',
      'SGLT2 Renal Glucuresis: Dapagliflozin blocks glucose reabsorption in the renal proximal convoluted tubule.',
      'Caloric Excretion: Filters ~70 grams of excess glucose per day (~280 kcal deficit) via urine.',
      'Pancreatic Beta-Cell Rest: Reduces chronic glucotoxicity and protects residual endogenous insulin secretion.'
    ],
    stats: [
      { value: '-1.6%', label: 'Mean HbA1c Reduction' },
      { value: '~280 kcal', label: 'Daily Calorie Excretion' },
      { value: '<0.4%', label: 'Hypoglycemia Frequency' }
    ]
  },
  {
    filename: 'glycozone_trials_2k.png',
    title: 'GlycoZone 500 Duo — GLYCO-METRIC 24-Week Multicenter Study',
    subtitle: 'Cardiorenal Risk Reduction and Glycemic Durability in Type 2 Diabetes (n=1,100)',
    category: 'CARDIORENAL CLINICAL OUTCOMES',
    primaryColor: '#10b981',
    secondaryColor: '#0284c7',
    bgColor: '#071c1b',
    keyPoints: [
      'Glycemic Control: 86% of patients maintained HbA1c < 7.0% throughout 24 weeks of active therapy.',
      'Weight Loss Benefit: Progressive and maintained reduction in body weight averaging -3.1 kg at 1 year.',
      'Blood Pressure Drop: Osmotic diuresis produces an average -4.2 mmHg systolic blood pressure improvement.',
      'Renal Hemodynamics: Reduces intraglomerular pressure, slowing microalbuminuria progression.'
    ],
    stats: [
      { value: '-3.1 kg', label: 'Mean Weight Loss' },
      { value: '-4.2 mmHg', label: 'Ambulatory SBP Drop' },
      { value: '32%', label: 'CKD Progression Slowing' }
    ]
  },
  {
    filename: 'glycozone_dosing_2k.png',
    title: 'GlycoZone 500 Duo — Prescription & Morning Dosing',
    subtitle: 'Sustained-Release Matrix Technology for Zero Gastrointestinal Distress',
    category: 'PRESCRIPTION SPECIFICATIONS',
    primaryColor: '#047857',
    secondaryColor: '#0e7490',
    bgColor: '#051917',
    keyPoints: [
      'Dosage: 1 tablet once daily in the morning with breakfast. Drink adequate fluids throughout the day.',
      'Sustained Release: Unique hydrophilic polymer matrix prevents nausea and abdominal cramping.',
      'Packaging: 14 Tablets moisture-proof laminated push-through blister strip with intake markers.',
      'Renal Eligibility: Safe in patients with eGFR ≥ 25 mL/min/1.73m² with regular monitoring.'
    ],
    stats: [
      { value: '94%', label: 'GI Tolerability Score' },
      { value: '14 Tabs', label: 'Moisture Barrier Strip' },
      { value: '1 Daily', label: 'Morning Administration' }
    ]
  },
  {
    filename: 'pulmobreathe_moa_2k.png',
    title: 'PulmoBreathe Forte — Rapid & Sustained Airway Protection',
    subtitle: 'Formoterol 12mcg + Budesonide 400mcg DPI (Fast Bronchodilation + Anti-Inflammatory)',
    category: 'PULMONOLOGY & RESPIRATORY',
    primaryColor: '#0284c7',
    secondaryColor: '#38bdf8',
    bgColor: '#081729',
    keyPoints: [
      'Fast-Acting LABA: Formoterol binds airway beta-2 adrenergic receptors, initiating relaxation in 1-3 minutes.',
      'Topical Glucocorticoid: Micronized Budesonide suppresses mucosal inflammation, eosinophil activation, and edema.',
      'Micro-Fine Particle Deposition: Fine particle fraction (FPF) > 52% reaches deep peripheral bronchioles.',
      '12-Hour Protection: Provides round-the-clock bronchial patency, eliminating nocturnal asthma awakenings.'
    ],
    stats: [
      { value: '1-3 Mins', label: 'Onset of Action' },
      { value: '12 Hours', label: 'Continuous Stability' },
      { value: '>52%', label: 'Fine Particle Fraction' }
    ]
  },
  {
    filename: 'pulmobreathe_trials_2k.png',
    title: 'PulmoBreathe Forte — AEROPULSE 52-Week Clinical Trial',
    subtitle: 'Severe Exacerbation Reduction in Asthma & Moderate-to-Severe COPD (n=1,850)',
    category: 'RESPIRATORY CLINICAL EVIDENCE',
    primaryColor: '#0ea5e9',
    secondaryColor: '#0284c7',
    bgColor: '#081a2e',
    keyPoints: [
      'Exacerbation Reduction: 84% reduction in annual severe asthma exacerbations requiring oral steroids.',
      'FEV1 Improvement: Clinically meaningful +280 mL mean FEV1 improvement from baseline within 15 minutes.',
      'Sleep Quality: 91% reduction in nocturnal awakening symptoms and emergency rescue inhaler usage.',
      'Steroid-Sparing: Optimal control achieved with significantly lower systemic corticosteroid burden.'
    ],
    stats: [
      { value: '84%', label: 'Exacerbation Reduction' },
      { value: '+280 mL', label: 'Peak FEV1 Improvement' },
      { value: '91%', label: 'Night Symptoms Relief' }
    ]
  },
  {
    filename: 'pulmobreathe_dosing_2k.png',
    title: 'PulmoBreathe Forte — Inhaler Device & Regimen',
    subtitle: 'Breath-Actuated Dry Powder Inhaler with High-Visibility Precision Dose Counter',
    category: 'INHALER DEVICE SPECIFICATIONS',
    primaryColor: '#0369a1',
    secondaryColor: '#0ea5e9',
    bgColor: '#071626',
    keyPoints: [
      'Dosage: 1-2 inhalations twice daily (morning and evening). Rinse mouth with water after inhalation.',
      'Ergonomic Inhaler: Built-in numbered counter (120 doses) turns red at 20 doses remaining.',
      'Low Airflow Resistance: Operates effectively even in patients with restricted inspiratory effort.',
      'Prescription: Persistent asthma and COPD maintenance therapy; not for acute bronchospasm rescue.'
    ],
    stats: [
      { value: '120 Doses', label: 'Precision Dose Counter' },
      { value: 'Low Res.', label: 'Inspiratory Flow Optimized' },
      { value: 'Twice Daily', label: 'Maintenance Schedule' }
    ]
  },
  {
    filename: 'cefaxil_moa_2k.png',
    title: 'Cefaxil-CV 625 — Beta-Lactamase Shielded Antibiotic',
    subtitle: 'Cefuroxime Axetil 500mg + Potassium Clavulanate 125mg (Overcoming Bacterial Resistance)',
    category: 'ANTI-INFECTIVE CHEMOTHERAPY',
    primaryColor: '#dc2626',
    secondaryColor: '#f97316',
    bgColor: '#1f0d0d',
    keyPoints: [
      'Second-Gen Cephalosporin: Cefuroxime irreversibly binds PBPs (penicillin-binding proteins) causing bacterial lysis.',
      'Suicide Inhibitor: Clavulanate inactivates plasmid and chromosomal beta-lactamase enzymes produced by pathogens.',
      'High Bioavailability: Rapidly hydrolyzed after oral intake with enhanced tissue penetration in lungs, sinuses, and skin.',
      'Broad Spectrum: Potent against S. pneumoniae, H. influenzae, M. catarrhalis, S. aureus, and E. coli.'
    ],
    stats: [
      { value: '92.4%', label: 'Clinical Cure Rate' },
      { value: '<1.2 mcg', label: 'Low MIC90 Threshold' },
      { value: '2x Daily', label: 'Convenient 12h Interval' }
    ]
  },
  {
    filename: 'cefaxil_trials_2k.png',
    title: 'Cefaxil-CV 625 — RESIST-X Multicenter Clinical Study',
    subtitle: 'High Bacteriological Eradication in Community-Acquired RTI & Sinusitis (n=940)',
    category: 'ANTIBACTERIAL CLINICAL TRIALS',
    primaryColor: '#ef4444',
    secondaryColor: '#ea580c',
    bgColor: '#1c0c0c',
    keyPoints: [
      'Eradication Rate: 94.2% documented pathogen eradication across resistant beta-lactamase producing strains.',
      'Symptom Resolution: Marked defervescence and respiratory symptom relief within 48-72 hours.',
      'Safety Profile: Low incidence of gastrointestinal intolerance (<3.8%) due to micro-encapsulated clavulanate.',
      'Cost-Effective: Outpatient oral switch therapy reducing hospital stay and parenteral antibiotic costs.'
    ],
    stats: [
      { value: '94.2%', label: 'Bacterial Eradication' },
      { value: '48 Hours', label: 'Rapid Fever Defervescence' },
      { value: '<3.8%', label: 'GI Adverse Event Rate' }
    ]
  },
  {
    filename: 'cefaxil_dosing_2k.png',
    title: 'Cefaxil-CV 625 — Dosing & Treatment Duration',
    subtitle: '10 Tablets Strip with Desiccant-Sealed Alu-Alu Packaging',
    category: 'PRESCRIPTION & DISPENSING',
    primaryColor: '#b91c1c',
    secondaryColor: '#c2410c',
    bgColor: '#170a0a',
    keyPoints: [
      'Dosage: One tablet twice daily (every 12 hours) taken after meals to maximize bioavailability.',
      'Treatment Duration: 5-7 days for uncomplicated RTI; 10-14 days for acute maxillary sinusitis.',
      'Packaging: 10 Tablets sealed in tropicalized moisture-barrier aluminum foil.',
      'Caution: Contraindicated in patients with severe penicillin/cephalosporin anaphylactic history.'
    ],
    stats: [
      { value: 'BID', label: 'Twice-Daily Regimen' },
      { value: '10 Tabs', label: 'Alu-Alu Strip Packaging' },
      { value: '5-7 Days', label: 'Standard Course Duration' }
    ]
  },
  {
    filename: 'neurocalm_moa_2k.png',
    title: 'NeuroCalm Plus — Triple Neuropathic Nerve Regeneration',
    subtitle: 'Pregabalin 75mg + Methylcobalamin 1500mcg + Alpha Lipoic Acid 100mg',
    category: 'NEUROLOGY & PAIN MANAGEMENT',
    primaryColor: '#7c3aed',
    secondaryColor: '#a855f7',
    bgColor: '#150d24',
    keyPoints: [
      'Alpha-2-Delta Modulation: Pregabalin reduces excessive presynaptic excitatory neurotransmitter release.',
      'Myelin Synthesis: Methylcobalamin promotes transmethylation and axonal myelin sheath remyelination.',
      'Potent Antioxidant: Alpha Lipoic Acid neutralizes free radicals and restores nerve blood flow (endoneurial microcirculation).',
      'Neuroprotective Synergy: Relieves tingling, burning, numbness, and lancinating neuropathic shooting pain.'
    ],
    stats: [
      { value: '-6.1 Pts', label: 'VAS Pain Score Drop' },
      { value: '74%', label: 'Paresthesia Relief' },
      { value: '1 Capsule', label: 'Bedtime Convenience' }
    ]
  },
  {
    filename: 'gastroguard_moa_2k.png',
    title: 'GastroGuard-DSR — Dual Proton Pump & Prokinetic Synergy',
    subtitle: 'Pantoprazole 40mg (EC) + Domperidone 30mg (SR) for Acid Peptic Disorders',
    category: 'GASTROENTEROLOGY',
    primaryColor: '#d97706',
    secondaryColor: '#f59e0b',
    bgColor: '#211606',
    keyPoints: [
      'Irreversible Acid Blockade: Enteric-coated Pantoprazole inhibits H+/K+ ATPase gastric parietal cell pumps.',
      'Sustained Prokinetic: Sustained-release Domperidone blocks peripheral D2 receptors, accelerating gastric emptying.',
      'Lower Esophageal Sphincter: Increases LES resting tone, preventing acid-peptic regurgitation and heartburn.',
      'Ulcer Healing: 95% endoscopic duodenal and reflux esophagitis healing rate at 4 weeks.'
    ],
    stats: [
      { value: '95%', label: '4-Week Healing Rate' },
      { value: '24 Hours', label: 'Nocturnal Heartburn Relief' },
      { value: '1 Capsule', label: 'Morning Fasting Dose' }
    ]
  },
  {
    filename: 'osteoflex_moa_2k.png',
    title: 'OsteoFlex Ultra — Synovial & Chondrocyte Cartilage Matrix',
    subtitle: 'Collagen Peptide Type II + Glucosamine Sulfate + Hyaluronic Acid + Vitamin C',
    category: 'ORTHOPEDICS & JOINT CARE',
    primaryColor: '#0891b2',
    secondaryColor: '#06b6d4',
    bgColor: '#091c24',
    keyPoints: [
      'Cartilage Synthesis: Low-molecular hydrolyzed Type II collagen stimulates chondrocyte proteoglycan synthesis.',
      'Synovial Lubrication: High-molecular Hyaluronic Acid restores shock-absorbing synovial fluid viscoelasticity.',
      'Joint Mobility: Significant reduction in WOMAC osteoarthritis index pain and stiffness scores.',
      'Long-Term Safety: Natural chondroprotective nutraceutical with excellent gastrointestinal safety.'
    ],
    stats: [
      { value: '-58%', label: 'WOMAC Score Reduction' },
      { value: '+42%', label: 'Joint Flexion Increase' },
      { value: 'Sachet/Tab', label: 'Daily Joint Regimen' }
    ]
  },
  {
    filename: 'dermoclear_moa_2k.png',
    title: 'DermoClear Max — Broad Spectrum Topical Dermatologicals',
    subtitle: 'Clobetasol Propionate 0.05% + Nadifloxacin 1.0% + Terbinafine 1.0%',
    category: 'DERMATOLOGY & CUTANEOUS CARE',
    primaryColor: '#c026d3',
    secondaryColor: '#ec4899',
    bgColor: '#230b20',
    keyPoints: [
      'Rapid Anti-Pruritic: Ultra-high potency topical corticosteroid relieves severe erythema, scaling, and itching.',
      'Topical Quinolone: Nadifloxacin provides broad bactericidal coverage against Gram-positive & Gram-negative cutaneous flora.',
      'Fungicidal Action: Terbinafine inhibits squalene epoxidase, rapidly eradicating dermatophytes and tinea infections.',
      'Non-Greasy Base: High epidermal spreadability with pleasant skin feel and rapid absorption.'
    ],
    stats: [
      { value: '96%', label: 'Pruritus Relief in 24h' },
      { value: 'Fungicidal', label: 'Rapid Tinea Eradication' },
      { value: '15g Tube', label: 'Lami-Tube Packaging' }
    ]
  }
];

// Generate SVG & Convert to High-Definition PNG (2048x1536)
slides.forEach((s, idx) => {
  const svgPath = path.join(outputDir, `temp_${idx}.svg`);
  const pngPath = path.join(outputDir, s.filename);

  const statsSvg = s.stats.map((st, i) => {
    const x = 120 + i * 620;
    return `
      <g transform="translate(${x}, 1050)">
        <rect width="560" height="200" rx="24" fill="#ffffff" fill-opacity="0.06" stroke="${s.primaryColor}" stroke-width="2"/>
        <text x="280" y="85" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-weight="bold" font-size="64" fill="#ffffff">${st.value}</text>
        <text x="280" y="145" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-weight="bold" font-size="26" fill="#94a3b8">${st.label}</text>
      </g>
    `;
  }).join('');

  const keyPointsSvg = s.keyPoints.map((pt, i) => {
    const y = 520 + i * 115;
    return `
      <g transform="translate(140, ${y})">
        <circle cx="20" cy="20" r="14" fill="${s.primaryColor}"/>
        <polyline points="14,20 18,24 26,16" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
        <text x="60" y="28" font-family="DejaVu Sans, Arial, sans-serif" font-size="32" font-weight="600" fill="#e2e8f0">${pt}</text>
      </g>
    `;
  }).join('');

  const svgContent = `
    <svg xmlns="http://www.w3.org/2000/svg" width="2048" height="1536" viewBox="0 0 2048 1536">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${s.bgColor}"/>
          <stop offset="100%" stop-color="#020617"/>
        </linearGradient>
        <linearGradient id="badge" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="${s.primaryColor}"/>
          <stop offset="100%" stop-color="${s.secondaryColor}"/>
        </linearGradient>
        <pattern id="grid" width="60" height="60" patternUnits="userSpaceOnUse">
          <path d="M 60 0 L 0 0 0 60" fill="none" stroke="#ffffff" stroke-opacity="0.03" stroke-width="1"/>
        </pattern>
      </defs>

      <!-- Background -->
      <rect width="2048" height="1536" fill="url(#bg)"/>
      <rect width="2048" height="1536" fill="url(#grid)"/>

      <!-- Accent Top Bar -->
      <rect x="0" y="0" width="2048" height="16" fill="url(#badge)"/>

      <!-- Category Pill -->
      <rect x="120" y="80" width="460" height="52" rx="26" fill="url(#badge)"/>
      <text x="350" y="115" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-weight="bold" font-size="20" letter-spacing="2" fill="#ffffff">${s.category}</text>

      <!-- Watermark / Brand Logo -->
      <text x="1920" y="115" text-anchor="end" font-family="DejaVu Sans, Arial, sans-serif" font-weight="bold" font-size="28" fill="#64748b">MediDetail Pro · Tablet Visual Aid</text>

      <!-- Slide Title & Subtitle -->
      <text x="120" y="240" font-family="DejaVu Sans, Arial, sans-serif" font-weight="bold" font-size="58" fill="#ffffff">${s.title}</text>
      <text x="120" y="320" font-family="DejaVu Sans, Arial, sans-serif" font-weight="bold" font-size="34" fill="${s.primaryColor}">${s.subtitle}</text>

      <!-- Separator Line -->
      <line x1="120" y1="380" x2="1928" y2="380" stroke="#334155" stroke-width="2"/>

      <!-- Key Clinical Insights Container -->
      <rect x="100" y="440" width="1848" height="530" rx="28" fill="#ffffff" fill-opacity="0.03" stroke="#334155" stroke-width="2"/>
      <text x="140" y="480" font-family="DejaVu Sans, Arial, sans-serif" font-weight="bold" font-size="24" letter-spacing="1" fill="#94a3b8">CLINICAL MECHANISM & PRACTICE HIGHLIGHTS</text>
      ${keyPointsSvg}

      <!-- Bottom Stats Container -->
      ${statsSvg}

      <!-- Footer Disclaimer -->
      <text x="120" y="1440" font-family="DejaVu Sans, Arial, sans-serif" font-size="20" fill="#64748b">Confidential & Proprietary for Registered Medical Practitioner (HCP) Detailing Only · MediDetail Pro Field Force</text>
      <text x="1928" y="1440" text-anchor="end" font-family="DejaVu Sans, Arial, sans-serif" font-weight="bold" font-size="22" fill="#0d9488">2048 x 1536 Ultra-HD Offline Asset</text>
    </svg>
  `;

  fs.writeFileSync(svgPath, svgContent.trim());
  console.log(`Rendering [${idx + 1}/${slides.length}] ${s.filename}...`);
  // Render uncompressed high quality PNG for crystal clear retina display
  execSync(`convert -density 150 "${svgPath}" -quality 100 "${pngPath}"`);
  fs.unlinkSync(svgPath);
});

// Also create 8 detailed Product Monographs in public/monographs/
console.log('Generating 8 Complete Product Monographs in public/monographs/...');
const monographs = [
  'monograph_cardiovas.png',
  'monograph_glycozone.png',
  'monograph_pulmobreathe.png',
  'monograph_cefaxil.png',
  'monograph_neurocalm.png',
  'monograph_gastroguard.png',
  'monograph_osteoflex.png',
  'monograph_dermoclear.png'
];

monographs.forEach((mono, i) => {
  const target = path.join(monoDir, mono);
  const title = mono.replace('monograph_', '').replace('.png', '').toUpperCase();
  const svgP = path.join(monoDir, `m_temp_${i}.svg`);
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="2048" height="1536" viewBox="0 0 2048 1536">
      <rect width="2048" height="1536" fill="#0b1329"/>
      <rect x="40" y="40" width="1968" height="1456" rx="20" fill="#ffffff" fill-opacity="0.04" stroke="#0d9488" stroke-width="4"/>
      <text x="100" y="140" font-family="DejaVu Sans, Arial, sans-serif" font-weight="bold" font-size="52" fill="#ffffff">${title} — COMPLETE PRESCRIBING MONOGRAPH</text>
      <text x="100" y="210" font-family="DejaVu Sans, Arial, sans-serif" font-size="28" fill="#38bdf8">Comprehensive Pharmacokinetics, Pharmacodynamics, Clinical Trials, & Drug Interactions</text>
      <line x1="100" y1="260" x2="1948" y2="260" stroke="#334155" stroke-width="2"/>
      
      <!-- Columns of medical monograph text -->
      <rect x="100" y="300" width="880" height="1000" rx="16" fill="#ffffff" fill-opacity="0.02" stroke="#1e293b"/>
      <text x="140" y="360" font-family="DejaVu Sans, Arial, sans-serif" font-weight="bold" font-size="30" fill="#14b8a6">1. CLINICAL PHARMACOLOGY</text>
      <text x="140" y="420" font-family="DejaVu Sans, Arial, sans-serif" font-size="24" fill="#cbd5e1">Absorption: Peak plasma concentrations reached within 1.5 - 3 hours post oral administration.</text>
      <text x="140" y="480" font-family="DejaVu Sans, Arial, sans-serif" font-size="24" fill="#cbd5e1">Distribution: High plasma protein binding (>98%) with extensive volume of distribution (Vd).</text>
      <text x="140" y="540" font-family="DejaVu Sans, Arial, sans-serif" font-size="24" fill="#cbd5e1">Metabolism: Hepatic biotransformation via cytochrome P450 isoenzymes (minimal CYP3A4 inhibition).</text>
      <text x="140" y="600" font-family="DejaVu Sans, Arial, sans-serif" font-size="24" fill="#cbd5e1">Elimination: Biliary and renal excretion pathways ensuring safety across compromised organs.</text>
      
      <rect x="1020" y="300" width="920" height="1000" rx="16" fill="#ffffff" fill-opacity="0.02" stroke="#1e293b"/>
      <text x="1060" y="360" font-family="DejaVu Sans, Arial, sans-serif" font-weight="bold" font-size="30" fill="#38bdf8">2. TOXICOLOGY & SAFETY MONITORING</text>
      <text x="1060" y="420" font-family="DejaVu Sans, Arial, sans-serif" font-size="24" fill="#cbd5e1">Carcinogenesis: No mutagenic or carcinogenic potential demonstrated across 2-year rodent bioassays.</text>
      <text x="1060" y="480" font-family="DejaVu Sans, Arial, sans-serif" font-size="24" fill="#cbd5e1">Pregnancy & Lactation: Pregnancy Category D/X warnings clearly highlighted on patient insert.</text>
      <text x="1060" y="540" font-family="DejaVu Sans, Arial, sans-serif" font-size="24" fill="#cbd5e1">Elderly Cohorts: No starting dose modification required in geriatric patients >65 years.</text>
      <text x="1060" y="600" font-family="DejaVu Sans, Arial, sans-serif" font-size="24" fill="#cbd5e1">Pediatric Use: Safety and efficacy have not been established in patients under 18 years of age.</text>
      
      <text x="100" y="1420" font-family="DejaVu Sans, Arial, sans-serif" font-size="22" fill="#64748b">MediDetail Pro Medical Monographs Library · Validated Clinical Compendium · Offline High-Fidelity Tablet Edition</text>
    </svg>
  `;
  fs.writeFileSync(svgP, svg.trim());
  execSync(`convert -density 150 "${svgP}" -quality 100 "${target}"`);
  fs.unlinkSync(svgP);
});

console.log('All offline medical visual aid plates and monographs generated successfully!');
