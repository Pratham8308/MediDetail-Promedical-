import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const detailingDir = path.resolve('public/detailing');
const monographDir = path.resolve('public/monographs');
fs.mkdirSync(detailingDir, { recursive: true });
fs.mkdirSync(monographDir, { recursive: true });

const slides = [
  {
    file: 'cardiovas_moa.jpg',
    category: 'CARDIOVASCULAR THERAPY',
    brand: 'CardioVas 40',
    generic: 'Telmisartan 40mg + Amlodipine 5mg',
    stat: '-21.4 mmHg BP Drop',
    statLabel: 'Mean SBP Reduction at Week 6',
    bgColor: '#081726',
    accentColor: '#0f766e',
  },
  {
    file: 'cardiovas_trials.jpg',
    category: 'CLINICAL EFFICACY',
    brand: 'CardioVas 40',
    generic: 'TEAM-VASC Double-Blind Study (n=1420)',
    stat: '88.4% Goal Attained',
    statLabel: 'Target BP Goal Achieved (<130/80)',
    bgColor: '#0a192f',
    accentColor: '#0284c7',
  },
  {
    file: 'glycozone_moa.jpg',
    category: 'DIABETOLOGY & METABOLISM',
    brand: 'GlycoZone 500 Duo',
    generic: 'Metformin HCl 500mg SR + Dapagliflozin 10mg',
    stat: '-1.6% HbA1c',
    statLabel: 'Significant HbA1c Drop at 24 Wks',
    bgColor: '#061a1a',
    accentColor: '#059669',
  },
  {
    file: 'glycozone_trials.jpg',
    category: 'CARDIORENAL OUTCOMES',
    brand: 'GlycoZone 500 Duo',
    generic: 'GLYCO-METRIC 24-Week Multicenter Study',
    stat: '-3.1 kg Weight Loss',
    statLabel: 'Mean Caloric Glucuresis Deficit',
    bgColor: '#071c1b',
    accentColor: '#10b981',
  },
  {
    file: 'pulmobreathe_moa.jpg',
    category: 'PULMONOLOGY & RESPIRATORY',
    brand: 'PulmoBreathe Forte',
    generic: 'Formoterol 12mcg + Budesonide 400mcg DPI',
    stat: '1-3 Minutes Onset',
    statLabel: 'Rapid Bronchodilation + 12h Stability',
    bgColor: '#081729',
    accentColor: '#0284c7',
  },
  {
    file: 'cefaxil_moa.jpg',
    category: 'ANTI-INFECTIVE CHEMOTHERAPY',
    brand: 'Cefaxil-CV 625',
    generic: 'Cefuroxime Axetil 500mg + Clavulanic Acid 125mg',
    stat: '94.2% Eradication',
    statLabel: 'Documented Pathogen Bacterial Cure',
    bgColor: '#1f0d0d',
    accentColor: '#dc2626',
  },
  {
    file: 'neurocalm_moa.jpg',
    category: 'NEUROLOGY & PAIN',
    brand: 'NeuroCalm Plus',
    generic: 'Pregabalin 75mg + Methylcobalamin 1500mcg + ALA',
    stat: '-6.1 Pts VAS Score',
    statLabel: 'Significant Neuropathic Pain Relief',
    bgColor: '#150d24',
    accentColor: '#7c3aed',
  },
  {
    file: 'gastroguard_moa.jpg',
    category: 'GASTROENTEROLOGY',
    brand: 'GastroGuard-DSR',
    generic: 'Pantoprazole 40mg EC + Domperidone 30mg SR',
    stat: '95% Healing Rate',
    statLabel: 'Duodenal Ulcer & GERD Healing at 4 Wks',
    bgColor: '#211606',
    accentColor: '#d97706',
  },
];

console.log('Rendering 8 High-Res Detailing Slides via direct convert...');

slides.forEach((s) => {
  const dest = path.join(detailingDir, s.file);
  const cmd = `convert -size 1920x1080 xc:"${s.bgColor}" \
    -fill "${s.accentColor}" -draw "rectangle 0,0 1920,20" \
    -fill "${s.accentColor}" -draw "roundrectangle 100,60 560,110 25,25" \
    -fill "#ffffff" -pointsize 30 -annotate +130+96 "${s.category}" \
    -fill "#64748b" -pointsize 26 -annotate +1400+96 "MediDetail Pro Tablet Aid" \
    -fill "#ffffff" -pointsize 68 -annotate +100+220 "${s.brand}" \
    -fill "${s.accentColor}" -pointsize 34 -annotate +100+280 "${s.generic}" \
    -fill "#334155" -draw "line 100,320 1820,320" \
    -fill "rgba(255,255,255,0.05)" -stroke "#334155" -strokewidth 2 -draw "roundrectangle 100,360 1820,800 24,24" \
    -fill "#ffffff" -stroke none -pointsize 76 -annotate +160+540 "${s.stat}" \
    -fill "#94a3b8" -pointsize 34 -annotate +160+620 "${s.statLabel}" \
    -fill "#0d9488" -pointsize 28 -annotate +160+720 "Clinical Gold Standard Formulation - Unsurpassed Efficacy & Safety" \
    -fill "#64748b" -pointsize 24 -annotate +100+1020 "Confidential & Proprietary for Registered Healthcare Practitioner Detailing" \
    -quality 95 "${dest}"`;
  execSync(cmd);
});

console.log('Finished generating slides in public/detailing!');
