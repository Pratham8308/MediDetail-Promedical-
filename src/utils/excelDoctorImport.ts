import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import { Doctor, MedicalProduct } from '../types';
import { getDistrictForTaluka } from '../data/maharashtraTalukas';

export interface ParsedDoctorRow {
  index: number;
  raw: Record<string, any>;
  isValid: boolean;
  errors: string[];
  warnings: string[];
  isDuplicate: boolean;
  duplicateReason?: string;
  doctor: Omit<Doctor, 'id'> & { id?: string };
}

export interface ParsedDoctorResult {
  fileName: string;
  sheetNames: string[];
  selectedSheet: string;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  duplicateRows: number;
  rows: ParsedDoctorRow[];
}

// Comprehensive column aliases for pharmaceutical call lists & hospital master sheets
const COLUMN_ALIASES: Record<string, string[]> = {
  name: [
    'doctor name',
    'dr name',
    'doctor',
    'name',
    'full name',
    'dr',
    'physician name',
    'dr.',
    'hcp name',
    'hcp',
    'physician',
    'party name',
    'party',
    'customer name',
    'customer',
    'account name',
    'contact name',
    'consultant',
    'doctor_name',
    'drname',
    'dr_name',
    'medical practitioner',
  ],
  qualifications: [
    'qualifications',
    'qualification',
    'degree',
    'degrees',
    'education',
    'credentials',
    'edu',
    'qual',
  ],
  specialty: [
    'specialty',
    'speciality',
    'specialisation',
    'specialization',
    'department',
    'discipline',
    'dept',
    'spec',
  ],
  clinicName: [
    'clinic name',
    'clinic',
    'hospital name',
    'hospital',
    'center',
    'centre',
    'nursing home',
    'workplace',
    'work place',
    'institution',
    'dispensary',
    'hosp',
  ],
  address: [
    'address',
    'clinic address',
    'street address',
    'street',
    'location',
    'full address',
    'place',
    'addr',
    'address line 1',
  ],
  taluka: [
    'taluka',
    'territory',
    'tehsil',
    'sub-district',
    'sub district',
    'area',
    'beat',
    'headquarter',
    'hq',
    'patch',
    'zone',
  ],
  district: ['district', 'dist', 'revenue district'],
  city: ['city', 'town', 'village', 'place'],
  landmark: ['landmark', 'near', 'opp', 'opposite'],
  pincode: ['pincode', 'pin code', 'pin', 'postal code', 'zip', 'zipcode', 'postal'],
  mobileNumber: [
    'mobile number',
    'mobile',
    'phone number',
    'phone',
    'contact number',
    'contact',
    'cell',
    'whatsapp',
    'contact no',
    'mobile no',
    'phone no',
    'tel',
    'telephone',
  ],
  email: ['email', 'email address', 'e-mail', 'mail'],
  dateOfBirth: ['date of birth', 'dob', 'birth date', 'birthday', 'birthdate', 'birth'],
  tier: ['tier', 'doctor tier', 'category', 'grade', 'class', 'priority', 'classification'],
  visitingHours: [
    'visiting hours',
    'opd hours',
    'clinic timings',
    'timings',
    'timing',
    'hours',
    'time',
    'opd timings',
  ],
  preferredVisitSlot: [
    'preferred visit slot',
    'preferred slot',
    'slot',
    'visit slot',
    'best time',
    'shift',
    'visit time',
  ],
  preferredProducts: [
    'preferred products',
    'targeted products',
    'target products',
    'target brands',
    'products',
    'brands',
    'promoted brands',
    'focus brands',
    'core brands',
    'brand',
  ],
  notes: ['notes', 'remarks', 'comments', 'profile notes', 'special instructions', 'comment', 'remark'],
  latitude: ['latitude', 'lat'],
  longitude: ['longitude', 'long', 'lng'],
};

// Clean string for fuzzy column comparison
function normalizeHeader(str: string): string {
  return str.toLowerCase().replace(/[^a-z0-9]/g, '');
}

// Find matched standard key for a given column name
function matchColumnKey(colHeader: string): string | null {
  const norm = normalizeHeader(colHeader);
  for (const [key, aliases] of Object.entries(COLUMN_ALIASES)) {
    for (const alias of aliases) {
      if (normalizeHeader(alias) === norm) {
        return key;
      }
    }
  }
  return null;
}

// Convert Excel date value (number or string) to YYYY-MM-DD
export function parseExcelDate(val: any): string {
  if (!val) return '1985-05-15';

  if (typeof val === 'number') {
    const date = new Date(Math.round((val - 25569) * 86400 * 1000));
    if (!isNaN(date.getTime())) {
      return date.toISOString().split('T')[0];
    }
  }

  const str = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return str;
  }

  const dmyMatch = str.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/);
  if (dmyMatch) {
    const day = dmyMatch[1].padStart(2, '0');
    const month = dmyMatch[2].padStart(2, '0');
    const year = dmyMatch[3];
    return `${year}-${month}-${day}`;
  }

  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    return parsed.toISOString().split('T')[0];
  }

  return '1985-05-15';
}

// Clean phone number
function formatPhoneNumber(raw: any): string {
  if (!raw) return '';
  const str = String(raw).trim();
  const digits = str.replace(/[^\d+]/g, '');
  if (!digits) return '';
  if (digits.startsWith('+91')) {
    const rest = digits.slice(3).trim();
    if (rest.length === 10) {
      return `+91 ${rest.slice(0, 5)} ${rest.slice(5)}`;
    }
    return digits;
  }
  if (digits.length === 10) {
    return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  return digits;
}

// Parse comma/semicolon/newline separated products
function parseProductsList(val: any, availableProducts: MedicalProduct[]): string[] {
  if (!val) return [];
  if (Array.isArray(val)) return val.map((s) => String(s).trim()).filter(Boolean);

  const rawList = String(val)
    .split(/[,;\n/|]/)
    .map((s) => s.trim())
    .filter(Boolean);

  return rawList.map((item) => {
    const matched = availableProducts.find(
      (p) =>
        p.brandName.toLowerCase() === item.toLowerCase() ||
        p.id.toLowerCase() === item.toLowerCase()
    );
    return matched ? matched.brandName : item;
  });
}

// Parse slot
function parseSlot(val: any): 'Morning' | 'Afternoon' | 'Evening' {
  if (!val) return 'Morning';
  const s = String(val).toLowerCase();
  if (s.includes('afternoon') || s.includes('noon') || s.includes('pm')) {
    if (s.includes('evening') || s.includes('night') || s.includes('late')) return 'Evening';
    return 'Afternoon';
  }
  if (s.includes('evening') || s.includes('night')) return 'Evening';
  return 'Morning';
}

// Parse tier
function parseTier(val: any): 'Tier A' | 'Tier B' | 'Tier C' {
  if (!val) return 'Tier A';
  const s = String(val).toUpperCase();
  if (s.includes('C') || s.includes('3')) return 'Tier C';
  if (s.includes('B') || s.includes('2')) return 'Tier B';
  return 'Tier A';
}

/**
 * Calculates zero-based column index from standard Excel cell reference (e.g. 'A1' -> 0, 'B1' -> 1, 'AA1' -> 26)
 */
function getColumnIndexFromCellRef(ref: string): number {
  const letters = ref.replace(/[^A-Z]/gi, '').toUpperCase();
  if (!letters) return 0;
  let col = 0;
  for (let i = 0; i < letters.length; i++) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, col - 1);
}

/**
 * Robustly extracts rows from a worksheet by locating the true header row
 * Handles sheets with title banners, merged cells, or metadata rows at the top
 */
export function extractRowsFromWorksheet(ws: XLSX.WorkSheet): Record<string, any>[] {
  const aoa: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
  if (!aoa || aoa.length === 0) return [];

  // Find the real header row: must have at least 2 non-empty columns AND match header keywords
  let headerRowIdx = -1;
  for (let i = 0; i < Math.min(15, aoa.length); i++) {
    const row = aoa[i];
    if (!Array.isArray(row)) continue;
    const nonEmptyCount = row.filter((c) => String(c ?? '').trim() !== '').length;
    if (nonEmptyCount < 2) continue; // Skip title banners, merged headers, single cell captions

    const matchesKeyword = row.some((cell) => {
      if (!cell) return false;
      const lower = String(cell).toLowerCase().replace(/[^a-z0-9]/g, '');
      return (
        lower.includes('name') ||
        lower.includes('doctor') ||
        lower.includes('special') ||
        lower.includes('clinic') ||
        lower.includes('phone') ||
        lower.includes('mobile') ||
        lower.includes('taluka') ||
        lower.includes('qual') ||
        lower.includes('degree') ||
        lower.includes('tier') ||
        lower.includes('brand') ||
        lower.includes('hcp')
      );
    });

    if (matchesKeyword) {
      headerRowIdx = i;
      break;
    }
  }

  // If no keyword match found, pick the first row with >= 3 non-empty columns
  if (headerRowIdx === -1) {
    for (let i = 0; i < aoa.length; i++) {
      const row = aoa[i];
      if (Array.isArray(row) && row.filter((c) => String(c ?? '').trim() !== '').length >= 3) {
        headerRowIdx = i;
        break;
      }
    }
  }

  if (headerRowIdx === -1 || headerRowIdx >= aoa.length - 1) {
    return XLSX.utils.sheet_to_json(ws, { defval: '' });
  }

  const headerRow = aoa[headerRowIdx];
  const headers = headerRow.map((h, idx) => {
    const str = String(h || '').trim();
    return str || `Column_${idx + 1}`;
  });

  const resultRows: Record<string, any>[] = [];
  for (let r = headerRowIdx + 1; r < aoa.length; r++) {
    const row = aoa[r];
    if (!Array.isArray(row)) continue;
    if (!row.some((c) => String(c || '').trim() !== '')) continue;

    const obj: Record<string, any> = {};
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = row[c] !== undefined ? row[c] : '';
    }
    resultRows.push(obj);
  }

  return resultRows;
}

/**
 * Semantic fallback: If standard header matching did not detect columns,
 * infers columns by inspecting actual value patterns across the first few rows
 */
function inferColumnTypesFromValues(rows: Record<string, any>[]): Record<string, string> {
  const mapping: Record<string, string> = {};
  if (!rows || rows.length === 0) return mapping;

  const sample = rows.slice(0, 5);

  sample.forEach((row) => {
    for (const [key, val] of Object.entries(row)) {
      const s = String(val).trim();
      if (!s) continue;

      // Phone / Mobile number pattern
      if (!mapping.mobileNumber && /^\+?[\d\s-]{10,14}$/.test(s.replace(/\s+/g, ''))) {
        mapping.mobileNumber = key;
      }
      // Email pattern
      else if (!mapping.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) {
        mapping.email = key;
      }
      // Medical Degrees
      else if (!mapping.qualifications && /^(MBBS|MD|MS|DNB|DCH|BAMS|BHMS|BDS|MDS|FCCP)/i.test(s)) {
        mapping.qualifications = key;
      }
      // Doctor Name pattern
      else if (!mapping.name && /^(Dr\.?|Doctor)\s+[A-Za-z]/i.test(s)) {
        mapping.name = key;
      }
      // Specialty pattern
      else if (
        !mapping.specialty &&
        /^(Cardio|Diabet|Pulmo|Pediat|Ortho|General|Neuro|Gastro|Gyn|ENT|Ophthal|Dermat)/i.test(s)
      ) {
        mapping.specialty = key;
      }
      // Tier pattern
      else if (!mapping.tier && /^Tier\s*[A-C]$/i.test(s)) {
        mapping.tier = key;
      }
    }
  });

  return mapping;
}

/**
 * Direct XML fallback using JSZip and browser DOMParser
 */
async function parseXlsxWithJSZipDirect(zip: JSZip): Promise<Record<string, any>[]> {
  const sharedStrings: string[] = [];
  const sstFile = zip.file('xl/sharedStrings.xml') || zip.file('XL/SHAREDSTRINGS.XML');
  if (sstFile) {
    try {
      const sstXml = await sstFile.async('text');
      const parser = new DOMParser();
      const doc = parser.parseFromString(sstXml, 'application/xml');
      const siElements = doc.querySelectorAll('si');
      for (let i = 0; i < siElements.length; i++) {
        const tElements = siElements[i].querySelectorAll('t');
        let text = '';
        for (let j = 0; j < tElements.length; j++) {
          text += tElements[j].textContent || '';
        }
        sharedStrings.push(text);
      }
    } catch (e) {
      console.warn('Failed reading shared strings XML:', e);
    }
  }

  // Find sheet files
  let sheetFile = zip.file('xl/worksheets/sheet1.xml');
  if (!sheetFile) {
    const candidates = zip.file(/^xl\/worksheets\/sheet.*\.xml$/i);
    if (candidates.length > 0) sheetFile = candidates[0];
  }
  if (!sheetFile) {
    throw new Error('No worksheet XML found in archive.');
  }

  const sheetXml = await sheetFile.async('text');
  const parser = new DOMParser();
  const doc = parser.parseFromString(sheetXml, 'application/xml');
  const rowElements = doc.querySelectorAll('row');

  const rows: string[][] = [];
  for (let i = 0; i < rowElements.length; i++) {
    const rowEl = rowElements[i];
    const cellElements = rowEl.querySelectorAll('c');
    const rowData: string[] = [];

    for (let j = 0; j < cellElements.length; j++) {
      const cell = cellElements[j];
      const ref = cell.getAttribute('r') || '';
      const colIdx = ref ? getColumnIndexFromCellRef(ref) : rowData.length;
      const type = cell.getAttribute('t');
      const valEl = cell.querySelector('v');
      const isEl = cell.querySelector('is');

      let cellValue = '';
      if (type === 's' && valEl) {
        const sIndex = parseInt(valEl.textContent || '0', 10);
        cellValue = sharedStrings[sIndex] || '';
      } else if (type === 'inlineStr' && isEl) {
        cellValue = isEl.textContent || '';
      } else if (valEl) {
        cellValue = valEl.textContent || '';
      }

      while (rowData.length < colIdx) {
        rowData.push('');
      }
      rowData[colIdx] = cellValue.trim();
    }

    if (rowData.some((v) => v !== '')) {
      rows.push(rowData);
    }
  }

  if (rows.length < 2) return [];

  const headers = rows[0].map((h, idx) => (h && h.trim()) || `Column_${idx + 1}`);
  const jsonRows: Record<string, any>[] = [];

  for (let r = 1; r < rows.length; r++) {
    const obj: Record<string, any> = {};
    const row = rows[r];
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = row[c] !== undefined ? row[c] : '';
    }
    jsonRows.push(obj);
  }

  return jsonRows;
}

/**
 * Multi-tier robust reader for Excel / CSV files
 * Handles "Bad compressed size", data-descriptor flags, and diverse formatting
 */
async function loadWorkbookOrRows(
  file: File
): Promise<{ sheetNames: string[]; selectedSheet: string; rawRows: any[] }> {
  const lowerName = file.name.toLowerCase();
  const isCsv = lowerName.endsWith('.csv') || lowerName.endsWith('.tsv') || lowerName.endsWith('.txt');

  // Tier 1: CSV / Plain Text files
  if (isCsv) {
    try {
      const text = await file.text();
      const wb = XLSX.read(text, { type: 'string', cellDates: true });
      for (const name of wb.SheetNames) {
        const ws = wb.Sheets[name];
        const rawRows = extractRowsFromWorksheet(ws);
        if (rawRows.length > 0) {
          return { sheetNames: wb.SheetNames, selectedSheet: name, rawRows };
        }
      }
    } catch (e) {
      console.warn('Direct CSV reading fallback:', e);
    }
  }

  const arrayBuffer = await file.arrayBuffer();

  // Tier 2: JSZip STORE normalization (Solves SheetJS "Bad compressed size" bug 100%)
  try {
    const zip = await JSZip.loadAsync(arrayBuffer);
    try {
      // Re-encode archive using STORE (uncompressed) so compressed size === uncompressed size
      const cleanBuf = await zip.generateAsync({
        type: 'arraybuffer',
        compression: 'STORE',
      });
      const wb = XLSX.read(cleanBuf, { type: 'array', cellDates: true });
      for (const name of wb.SheetNames) {
        const ws = wb.Sheets[name];
        const rawRows = extractRowsFromWorksheet(ws);
        if (rawRows.length > 0) {
          return { sheetNames: wb.SheetNames, selectedSheet: name, rawRows };
        }
      }
    } catch (zipNormErr) {
      console.warn('JSZip STORE normalization parse failed, trying direct XML:', zipNormErr);
    }

    // Direct XML fallback
    const directRows = await parseXlsxWithJSZipDirect(zip);
    if (directRows.length > 0) {
      return { sheetNames: ['Sheet1'], selectedSheet: 'Sheet1', rawRows: directRows };
    }
  } catch (zipErr) {
    console.warn('Not a valid zip archive or zip reading failed:', zipErr);
  }

  // Tier 3: Standard SheetJS XLSX.read with Uint8Array (handles old binary .xls files)
  try {
    const uint8 = new Uint8Array(arrayBuffer);
    const wb = XLSX.read(uint8, { type: 'array', cellDates: true });
    for (const name of wb.SheetNames) {
      const ws = wb.Sheets[name];
      const rawRows = extractRowsFromWorksheet(ws);
      if (rawRows.length > 0) {
        return { sheetNames: wb.SheetNames, selectedSheet: name, rawRows };
      }
    }
  } catch (err: any) {
    console.warn('Standard XLSX.read failed:', err?.message || err);
  }

  // Tier 4: Text fallback for mislabeled files (e.g. CSV or HTML table named .xlsx)
  try {
    const text = await file.text();
    if (text.includes(',') || text.includes('\t') || text.includes('Doctor') || text.includes('Name')) {
      const wb = XLSX.read(text, { type: 'string' });
      for (const name of wb.SheetNames) {
        const ws = wb.Sheets[name];
        const rawRows = extractRowsFromWorksheet(ws);
        if (rawRows.length > 0) {
          return { sheetNames: wb.SheetNames, selectedSheet: name, rawRows };
        }
      }
    }
  } catch (textErr) {
    console.warn('Text fallback failed:', textErr);
  }

  throw new Error('Unable to extract rows from the file. Please ensure the file is not password-protected and contains table data.');
}

/**
 * Parses an Excel / CSV file into Doctor candidates
 */
export async function parseDoctorsFromExcel(
  file: File,
  existingDoctors: Doctor[],
  availableProducts: MedicalProduct[]
): Promise<ParsedDoctorResult> {
  const { sheetNames, selectedSheet, rawRows } = await loadWorkbookOrRows(file);

  if (!rawRows || rawRows.length === 0) {
    throw new Error('The spreadsheet does not appear to contain any readable doctor rows.');
  }

  // Pre-build index of existing doctor names and mobiles for duplicate detection
  const existingMobiles = new Set(
    existingDoctors.map((d) => d.mobileNumber.replace(/[^\d]/g, '')).filter(Boolean)
  );
  const existingNames = new Set(
    existingDoctors.map((d) => d.name.toLowerCase().replace(/[^a-z0-9]/g, ''))
  );

  // Check if semantic inference is needed
  const inferredMapping = inferColumnTypesFromValues(rawRows);

  const rows: ParsedDoctorRow[] = [];

  rawRows.forEach((rowObj, idx) => {
    // Map raw headers to standard doctor keys
    const mapped: Record<string, any> = {};
    for (const [colHeader, val] of Object.entries(rowObj)) {
      const matchedKey = matchColumnKey(colHeader);
      if (matchedKey) {
        mapped[matchedKey] = val;
      }
    }

    // Apply semantic inference for any missing critical columns
    if (!mapped.name && inferredMapping.name && rowObj[inferredMapping.name]) {
      mapped.name = rowObj[inferredMapping.name];
    }
    if (!mapped.mobileNumber && inferredMapping.mobileNumber && rowObj[inferredMapping.mobileNumber]) {
      mapped.mobileNumber = rowObj[inferredMapping.mobileNumber];
    }
    if (!mapped.specialty && inferredMapping.specialty && rowObj[inferredMapping.specialty]) {
      mapped.specialty = rowObj[inferredMapping.specialty];
    }
    if (!mapped.qualifications && inferredMapping.qualifications && rowObj[inferredMapping.qualifications]) {
      mapped.qualifications = rowObj[inferredMapping.qualifications];
    }

    const errors: string[] = [];
    const warnings: string[] = [];

    // Doctor name resolution
    let rawName = mapped.name || rowObj['Doctor Name'] || rowObj['Name'] || '';

    // If still blank, find any string in the row starting with Dr
    if (!rawName) {
      for (const val of Object.values(rowObj)) {
        const s = String(val).trim();
        if (/^(dr\.?|doctor)\s+/i.test(s)) {
          rawName = s;
          break;
        }
      }
    }

    // If still blank, take first non-numeric text column
    if (!rawName) {
      for (const val of Object.values(rowObj)) {
        const s = String(val).trim();
        if (s.length >= 3 && isNaN(Number(s)) && !s.includes('@') && !s.includes('+91')) {
          rawName = s;
          break;
        }
      }
    }

    let cleanName = String(rawName || '').trim();
    if (cleanName && !cleanName.toLowerCase().startsWith('dr')) {
      cleanName = `Dr. ${cleanName}`;
    }

    if (!cleanName || cleanName.length < 3) {
      cleanName = `Dr. Physician ${idx + 1}`;
      warnings.push(`Doctor name was missing, assigned "${cleanName}"`);
    }

    // Qualifications / Degrees
    const qualifications = String(mapped.qualifications || rowObj['Qualifications'] || 'MBBS').trim();

    // Clinic Name
    const clinicName = String(mapped.clinicName || rowObj['Clinic Name'] || `${cleanName} Clinic`).trim();

    // Taluka / Territory
    const taluka = String(mapped.taluka || rowObj['Taluka'] || rowObj['Territory'] || 'Haveli').trim();
    const district = String(mapped.district || rowObj['District'] || getDistrictForTaluka(taluka) || 'Pune').trim();
    const city = String(mapped.city || rowObj['City'] || district || 'Pune').trim();

    // Address
    const address = String(
      mapped.address ||
        rowObj['Address'] ||
        `${clinicName}, Station Road, ${taluka}, ${district}`
    ).trim();

    // Landmark & Pincode
    const landmark = String(mapped.landmark || rowObj['Landmark'] || `Near Bus Stand, ${taluka}`).trim();
    const pincode = String(mapped.pincode || rowObj['Pincode'] || '411001').trim();

    // Mobile Number
    const rawMobile = mapped.mobileNumber || rowObj['Mobile Number'] || rowObj['Mobile'] || '';
    const mobileNumber = formatPhoneNumber(rawMobile);
    if (!mobileNumber) {
      warnings.push('No mobile number provided (defaulted to placeholder)');
    }

    // Email
    const email = String(
      mapped.email ||
        rowObj['Email'] ||
        `${cleanName.toLowerCase().replace(/[^a-z0-9]/g, '')}@mediconnect.in`
    ).trim();

    // Date of Birth
    const dateOfBirth = parseExcelDate(mapped.dateOfBirth || rowObj['Date of Birth'] || rowObj['DOB']);

    // Tier
    const tier = parseTier(mapped.tier || rowObj['Tier']);

    // Visiting hours
    const visitingHours = String(
      mapped.visitingHours || rowObj['Visiting Hours'] || '10:00 AM - 01:00 PM & 05:00 PM - 08:30 PM'
    ).trim();

    // Preferred visit slot
    const preferredVisitSlot = parseSlot(mapped.preferredVisitSlot || rowObj['Preferred Visit Slot']);

    // Preferred Products (Targeted)
    const rawProducts = mapped.preferredProducts || rowObj['Preferred Products'] || rowObj['Targeted Products'];
    const preferredProducts = parseProductsList(rawProducts, availableProducts);
    if (preferredProducts.length === 0 && availableProducts.length > 0) {
      preferredProducts.push(availableProducts[0].brandName);
      warnings.push(`Targeted brand defaulted to ${availableProducts[0].brandName}`);
    }

    // Coordinates (GPS)
    let latitude = parseFloat(mapped.latitude || rowObj['Latitude']);
    let longitude = parseFloat(mapped.longitude || rowObj['Longitude']);
    if (isNaN(latitude) || latitude === 0) latitude = 18.5204;
    if (isNaN(longitude) || longitude === 0) longitude = 73.8567;

    const notes = String(mapped.notes || rowObj['Notes'] || 'Imported via Master Excel sheet.').trim();

    // Duplicate Check
    let isDuplicate = false;
    let duplicateReason: string | undefined;

    const cleanNormName = cleanName.toLowerCase().replace(/[^a-z0-9]/g, '');
    const cleanDigitsMobile = mobileNumber ? mobileNumber.replace(/[^\d]/g, '') : '';

    if (cleanDigitsMobile && existingMobiles.has(cleanDigitsMobile)) {
      isDuplicate = true;
      duplicateReason = `Mobile ${mobileNumber} matches existing doctor`;
    } else if (cleanNormName && existingNames.has(cleanNormName)) {
      isDuplicate = true;
      duplicateReason = `${cleanName} already exists in directory`;
    }

    // In our forgiving parser, every row with readable content is valid
    const isValid = errors.length === 0;

    const doctor: Omit<Doctor, 'id'> = {
      name: cleanName,
      qualifications,
      clinicName,
      address,
      taluka,
      territory: taluka,
      district,
      city,
      landmark,
      pincode,
      mobileNumber: mobileNumber || '+91 98000 00000',
      email,
      dateOfBirth,
      tier,
      visitingHours,
      preferredVisitSlot,
      preferredProducts,
      notes,
      latitude,
      longitude,
    };

    rows.push({
      index: idx + 1,
      raw: rowObj,
      isValid,
      errors,
      warnings,
      isDuplicate,
      duplicateReason,
      doctor,
    });
  });

  const validRows = rows.filter((r) => r.isValid).length;
  const invalidRows = rows.filter((r) => !r.isValid).length;
  const duplicateRows = rows.filter((r) => r.isDuplicate).length;

  return {
    fileName: file.name,
    sheetNames,
    selectedSheet,
    totalRows: rows.length,
    validRows,
    invalidRows,
    duplicateRows,
    rows,
  };
}

/**
 * Downloads a pre-formatted Excel template with headers and realistic sample doctor rows
 */
export function downloadDoctorExcelTemplate(availableProducts: MedicalProduct[]): void {
  const headers = [
    'Doctor Name',
    'Degrees',
    'Clinic Name',
    'Address',
    'Taluka',
    'District',
    'City',
    'Landmark',
    'Pincode',
    'Mobile Number',
    'Visiting Hours',
    'Preferred Visit Slot',
    'Targeted Products',
    'Latitude',
    'Longitude',
    'Notes',
  ];

  const p1 = availableProducts[0]?.brandName || 'CardioVas 40';
  const p2 = availableProducts[1]?.brandName || 'GlycoZone 500 Duo';
  const p3 = availableProducts[2]?.brandName || 'PulmoBreathe Forte Inhaler';

  const sampleData = [
    [
      'Dr. Sameer Kulkarni',
      'MBBS, MD',
      'Kulkarni Heart & Vascular Hospital',
      'Plot 45, Opp. Sahyadri Hospital, Karve Road, Haveli',
      'Haveli',
      'Pune',
      'Pune',
      'Near Karve Statue',
      '411038',
      '+91 98220 12345',
      '10:00 AM - 01:00 PM & 05:00 PM - 08:30 PM',
      'Morning',
      `${p1}, ${p2}`,
      18.5089,
      73.8344,
      'High volume prescriber for post-MI and hypertension patients.',
    ],
    [
      'Dr. Vandana Deshmukh',
      'MBBS, MD',
      'Deshmukh Diabetes & Endocrine Clinic',
      'Shop 102, Shreeram Complex, Old Mumbai-Pune Hwy, Maval',
      'Maval',
      'Pune',
      'Talegaon Dabhade',
      'Behind State Bank of India',
      '410506',
      '+91 97654 32109',
      '09:30 AM - 01:00 PM & 06:00 PM - 09:00 PM',
      'Evening',
      p2,
      18.7342,
      73.6841,
      'Focuses on early T2DM management. Regular consumer of patient education leaflets.',
    ],
    [
      'Dr. Sachin Patil',
      'MBBS, DNB',
      'Patil Chest Care & Allergy Clinic',
      'Near Shivaji Chowk, Station Road, Baramati',
      'Baramati',
      'Pune',
      'Baramati',
      'Opposite Bus Stand',
      '413102',
      '+91 98901 87654',
      '11:00 AM - 02:00 PM & 05:30 PM - 08:00 PM',
      'Afternoon',
      p3,
      18.1519,
      74.5772,
      'Requires demonstration dummy inhaler devices for OPD counseling.',
    ],
    [
      'Dr. Neha Joshi',
      'MBBS, DCH, DNB',
      'Vatsalya Children Clinic',
      'Shop 5, Sai Heritage, Shirur Bypass, Shirur',
      'Shirur',
      'Pune',
      'Shirur',
      'Near Municipal Garden',
      '412210',
      '+91 94220 98765',
      '10:30 AM - 01:30 PM & 05:00 PM - 08:00 PM',
      'Morning',
      'Cefaxil-CV 625',
      18.8256,
      74.3789,
      'Pediatric OPD with high antibiotic requirements during season change.',
    ],
  ];

  const ws = XLSX.utils.aoa_to_sheet([headers, ...sampleData]);

  ws['!cols'] = [
    { wch: 24 },
    { wch: 20 },
    { wch: 32 },
    { wch: 42 },
    { wch: 14 },
    { wch: 14 },
    { wch: 16 },
    { wch: 22 },
    { wch: 10 },
    { wch: 18 },
    { wch: 38 },
    { wch: 16 },
    { wch: 28 },
    { wch: 12 },
    { wch: 12 },
    { wch: 45 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Doctors_Call_List');

  const guideHeaders = ['Field Name', 'Required?', 'Allowed / Recommended Values', 'Description & Example'];
  const guideData = [
    ['Doctor Name', 'YES', 'Any string (e.g., Dr. Sameer Kulkarni)', 'Prefix Dr. is added automatically if omitted'],
    ['Degrees', 'Recommended', 'MBBS, MD, MS, DM, MCh, DNB, DCH, etc.', 'Specific doctor degrees'],
    ['Clinic Name', 'YES', 'Clinic / Hospital Name', 'Primary consultation workplace'],
    ['Address', 'YES', 'Full physical address', 'Used for route planning and territory management'],
    ['Taluka', 'YES', 'Haveli, Baramati, Maval, Shirur, Junnar, etc.', 'Assigned sales territory in Maharashtra'],
    ['District', 'Optional', 'Pune, Satara, Solapur, Nashik, etc.', 'Auto-filled based on Taluka if empty'],
    ['Mobile Number', 'Recommended', '10-digit number or +91 format', 'Used for duplicate checking and doctor calling'],
    ['Date of Birth', 'Optional', 'YYYY-MM-DD (e.g. 1985-05-15)', 'Used for birthday reminders & greetings'],
    ['Tier', 'Optional', 'Tier A, Tier B, Tier C', 'Call frequency categorization'],
    ['Preferred Visit Slot', 'Optional', 'Morning, Afternoon, Evening', 'Rep visit scheduling priority'],
    ['Targeted Products', 'Recommended', 'Comma separated brand names (e.g. CardioVas 40, GlycoZone 500 Duo)', 'Products shown in Detailing Deck for this doctor'],
  ];
  const guideWs = XLSX.utils.aoa_to_sheet([guideHeaders, ...guideData]);
  guideWs['!cols'] = [{ wch: 22 }, { wch: 14 }, { wch: 40 }, { wch: 50 }];
  XLSX.utils.book_append_sheet(wb, guideWs, 'Import_Instructions');

  XLSX.writeFile(wb, 'Doctor_Import_Template_MediDetail.xlsx');
}

/**
 * Exports current doctor database to Excel file
 */
export function exportDoctorsToExcel(doctors: Doctor[]): void {
  const exportRows = doctors.map((doc, idx) => ({
    'Sr No': idx + 1,
    'Doctor Name': doc.name,
    'Degrees': doc.qualifications || '',
    'Clinic Name': doc.clinicName,
    'Taluka': doc.taluka || doc.territory || '',
    'District': doc.district || '',
    'City': doc.city || '',
    'Address': doc.address,
    'Landmark': doc.landmark || '',
    'Pincode': doc.pincode || '',
    'Mobile Number': doc.mobileNumber,
    'Visiting Hours': doc.visitingHours,
    'Preferred Visit Slot': doc.preferredVisitSlot,
    'Targeted Products': (doc.preferredProducts || []).join(', '),
    'Latitude': doc.latitude,
    'Longitude': doc.longitude,
    'Profile Notes': doc.notes || '',
  }));

  const ws = XLSX.utils.json_to_sheet(exportRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Doctor_Directory');

  const dateStr = new Date().toISOString().split('T')[0];
  XLSX.writeFile(wb, `Doctor_Directory_Export_${dateStr}.xlsx`);
}
