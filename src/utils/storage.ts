import { Doctor, MedicalProduct, VisitLog } from '../types';
import { INITIAL_DOCTORS, INITIAL_PRODUCTS, INITIAL_VISIT_LOGS } from '../data/mockData';
import {
  clearAllProductImages4k,
  extractIdbMediaKey,
  getCached4kImage,
  hydrateProducts4kImages,
  isIdbMediaRef,
  prepareProductsForLocalStorage,
} from './mediaStore';

const DOCTORS_STORAGE_KEY = 'medidetail_doctors_v1';
const PRODUCTS_STORAGE_KEY = 'medidetail_products_v1';
const VISITS_STORAGE_KEY = 'medidetail_visits_v1';

// Legacy keys for seamless migration without losing previously entered doctor data
const LEGACY_DOCTORS_KEYS = ['medidetail_doctors_v1', 'medidetail_doctors_v2', 'medidetail_doctors', 'doctors'];
const LEGACY_PRODUCTS_KEYS = ['medidetail_products_v1', 'medidetail_products_v2', 'medidetail_products', 'products'];
const LEGACY_VISITS_KEYS = ['medidetail_visits_v1', 'medidetail_visits_v2', 'medidetail_visits', 'visits'];

const ZONE_TO_TALUKA_MAP: Record<string, string> = {
  'Central Metro': 'Haveli',
  'North Zone': 'Khed',
  'South Hub': 'Baramati',
  'West District': 'Maval',
  'East Zone': 'Shirur',
};

const INITIAL_DOCTORS_MAP = new Map(INITIAL_DOCTORS.map((d) => [d.id, d]));
const INITIAL_PRODUCTS_MAP = new Map(INITIAL_PRODUCTS.map((p) => [p.id, p]));

const pendingStorageTimers = new Map<string, ReturnType<typeof setTimeout>>();

function scheduleStorageWrite(key: string, payload: unknown): void {
  const existing = pendingStorageTimers.get(key);
  if (existing) clearTimeout(existing);

  const timer = setTimeout(() => {
    pendingStorageTimers.delete(key);
    try {
      localStorage.setItem(key, JSON.stringify(payload));
    } catch (err) {
      console.error(`Failed to save ${key} to storage:`, err);
    }
  }, 50);

  pendingStorageTimers.set(key, timer);
}

// Load Doctors with fast O(N) migration (writes only if migrated or initialized)
export function getStoredDoctors(): Doctor[] {
  try {
    let raw: string | null = null;
    let foundKey: string | null = null;
    for (const key of LEGACY_DOCTORS_KEYS) {
      const val = localStorage.getItem(key);
      if (val) {
        raw = val;
        foundKey = key;
        break;
      }
    }

    if (!raw) {
      scheduleStorageWrite(DOCTORS_STORAGE_KEY, INITIAL_DOCTORS);
      return INITIAL_DOCTORS;
    }

    const parsed: Doctor[] = JSON.parse(raw);
    let mutated = foundKey !== DOCTORS_STORAGE_KEY;

    const enriched = parsed.map((doc) => {
      const seed = INITIAL_DOCTORS_MAP.get(doc.id);
      let taluka = doc.taluka || doc.territory || seed?.taluka || 'Haveli';
      if (ZONE_TO_TALUKA_MAP[taluka]) {
        taluka = ZONE_TO_TALUKA_MAP[taluka];
      }

      const address =
        seed && (!doc.address || doc.address === 'Suite 302, Medipark Towers, Central Avenue')
          ? seed.address
          : doc.address || `${doc.clinicName || 'Clinic'}, ${taluka}`;

      const city = doc.city || seed?.city || 'Pune';

      if (
        doc.taluka === taluka &&
        doc.territory === taluka &&
        doc.address === address &&
        doc.city === city
      ) {
        return doc;
      }

      mutated = true;
      return {
        ...doc,
        taluka,
        territory: taluka,
        address,
        city,
      };
    });

    if (mutated) {
      scheduleStorageWrite(DOCTORS_STORAGE_KEY, enriched);
    }
    return enriched;
  } catch (err) {
    console.error('Failed to load doctors from storage:', err);
    return INITIAL_DOCTORS;
  }
}

// Save Doctors (non-blocking deferred write)
export function saveStoredDoctors(doctors: Doctor[]): void {
  scheduleStorageWrite(DOCTORS_STORAGE_KEY, doctors);
}

// Load Products with fast O(N) migration (avoids rewriting multi-MB base64 strings on every read)
export function getStoredProducts(): MedicalProduct[] {
  try {
    let raw: string | null = null;
    let foundKey: string | null = null;
    for (const key of LEGACY_PRODUCTS_KEYS) {
      const val = localStorage.getItem(key);
      if (val) {
        raw = val;
        foundKey = key;
        break;
      }
    }

    if (!raw) {
      scheduleStorageWrite(PRODUCTS_STORAGE_KEY, INITIAL_PRODUCTS);
      return INITIAL_PRODUCTS;
    }

    const parsed: MedicalProduct[] = JSON.parse(raw);
    let mutated = foundKey !== PRODUCTS_STORAGE_KEY;

    const enriched = parsed.map((p) => {
      if (isIdbMediaRef(p.imageUrl)) {
        const cached = getCached4kImage(extractIdbMediaKey(p.imageUrl!));
        if (cached) {
          return { ...p, imageUrl: cached };
        }
        return p;
      }
      const seed = INITIAL_PRODUCTS_MAP.get(p.id);
      if (seed && (!p.imageUrl || p.imageUrl.includes('unsplash.com'))) {
        mutated = true;
        return { ...p, imageUrl: seed.imageUrl };
      }
      return p;
    });

    if (mutated) {
      saveStoredProducts(enriched);
    }
    return enriched;
  } catch (err) {
    console.error('Failed to load products from storage:', err);
    return INITIAL_PRODUCTS;
  }
}

// Async helper to hydrate any IndexedDB-backed 4K product images
export async function getStoredProductsHydrated(): Promise<MedicalProduct[]> {
  const baseProducts = getStoredProducts();
  return hydrateProducts4kImages(baseProducts);
}

// Save Products (stores full 4K images in IndexedDB and keeps localStorage compact & fast)
export function saveStoredProducts(products: MedicalProduct[]): void {
  const { lightweightProducts } = prepareProductsForLocalStorage(products);
  scheduleStorageWrite(PRODUCTS_STORAGE_KEY, lightweightProducts);
}

// Load Visits without redundant write-back
export function getStoredVisits(): VisitLog[] {
  try {
    let raw: string | null = null;
    let foundKey: string | null = null;
    for (const key of LEGACY_VISITS_KEYS) {
      const val = localStorage.getItem(key);
      if (val) {
        raw = val;
        foundKey = key;
        break;
      }
    }

    if (!raw) {
      scheduleStorageWrite(VISITS_STORAGE_KEY, INITIAL_VISIT_LOGS);
      return INITIAL_VISIT_LOGS;
    }

    const parsed: VisitLog[] = JSON.parse(raw);
    if (foundKey !== VISITS_STORAGE_KEY) {
      scheduleStorageWrite(VISITS_STORAGE_KEY, parsed);
    }
    return parsed;
  } catch (err) {
    console.error('Failed to load visits from storage:', err);
    return INITIAL_VISIT_LOGS;
  }
}

// Save Visits (non-blocking deferred write)
export function saveStoredVisits(visits: VisitLog[]): void {
  scheduleStorageWrite(VISITS_STORAGE_KEY, visits);
}

// Reset data to defaults
export function resetAppData(): void {
  clearAllProductImages4k().catch(() => {});
  localStorage.setItem(DOCTORS_STORAGE_KEY, JSON.stringify(INITIAL_DOCTORS));
  localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(INITIAL_PRODUCTS));
  localStorage.setItem(VISITS_STORAGE_KEY, JSON.stringify(INITIAL_VISIT_LOGS));
}

export interface AppBackupData {
  app: string;
  company: string;
  version: string;
  exportDate: string;
  timestamp: number;
  data: {
    doctors: Doctor[];
    products: MedicalProduct[];
    visits: VisitLog[];
  };
  summary: {
    totalDoctors: number;
    totalProducts: number;
    totalVisits: number;
  };
}

/**
 * Generates a full structured JSON backup snapshot of local database (preserving 4K product images)
 */
export function generateAppBackup(overrideData?: {
  doctors?: Doctor[];
  products?: MedicalProduct[];
  visits?: VisitLog[];
}): AppBackupData {
  const doctors = overrideData?.doctors ?? getStoredDoctors();
  const products = overrideData?.products ?? getStoredProducts();
  const visits = overrideData?.visits ?? getStoredVisits();

  const now = new Date();
  return {
    app: 'MediDetail Pro',
    company: 'Oasis Biotech',
    version: '2.9.0',
    exportDate: now.toISOString(),
    timestamp: now.getTime(),
    data: {
      doctors,
      products,
      visits,
    },
    summary: {
      totalDoctors: doctors.length,
      totalProducts: products.length,
      totalVisits: visits.length,
    },
  };
}

/**
 * Triggers a browser download of the full JSON backup file
 */
export function downloadBackupFile(customBackup?: AppBackupData): void {
  const backup = customBackup || generateAppBackup();
  const jsonString = JSON.stringify(backup, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  const now = new Date();
  const dateStr = now.toISOString().split('T')[0];
  const timeStr = `${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
  link.href = url;
  link.setAttribute('download', `medidetail-backup-oasis-${dateStr}-${timeStr}.json`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Validates and parses raw JSON string from uploaded backup file
 */
export function parseBackupFile(jsonString: string): {
  valid: boolean;
  backup?: AppBackupData;
  error?: string;
} {
  try {
    const parsed = JSON.parse(jsonString);

    // Support both wrapped AppBackupData format and direct key format
    let doctors: Doctor[] = [];
    let products: MedicalProduct[] = [];
    let visits: VisitLog[] = [];
    let version = '2.8.0';
    let company = 'Oasis Biotech';
    let exportDate = new Date().toISOString();

    if (parsed.data && (Array.isArray(parsed.data.doctors) || Array.isArray(parsed.data.visits))) {
      doctors = Array.isArray(parsed.data.doctors) ? parsed.data.doctors : [];
      products = Array.isArray(parsed.data.products) ? parsed.data.products : [];
      visits = Array.isArray(parsed.data.visits) ? parsed.data.visits : [];
      version = parsed.version || version;
      company = parsed.company || company;
      exportDate = parsed.exportDate || exportDate;
    } else if (Array.isArray(parsed.doctors) || Array.isArray(parsed.visits)) {
      // Legacy or direct format
      doctors = Array.isArray(parsed.doctors) ? parsed.doctors : [];
      products = Array.isArray(parsed.products) ? parsed.products : [];
      visits = Array.isArray(parsed.visits) ? parsed.visits : [];
    } else {
      return {
        valid: false,
        error: 'Invalid backup format. File does not contain doctor directory or visit log records.',
      };
    }

    if (doctors.length === 0 && visits.length === 0 && products.length === 0) {
      return {
        valid: false,
        error: 'The backup file is empty (contains no doctors, products, or visit logs).',
      };
    }

    const backup: AppBackupData = {
      app: parsed.app || 'MediDetail Pro',
      company,
      version,
      exportDate,
      timestamp: parsed.timestamp || Date.now(),
      data: {
        doctors,
        products,
        visits,
      },
      summary: {
        totalDoctors: doctors.length,
        totalProducts: products.length,
        totalVisits: visits.length,
      },
    };

    return { valid: true, backup };
  } catch (err: any) {
    return {
      valid: false,
      error: `Could not parse JSON file: ${err?.message || 'Syntax error'}`,
    };
  }
}

/**
 * Restores backup into localStorage either replacing or merging
 */
export function restoreAppBackup(
  backup: AppBackupData,
  mode: 'replace' | 'merge' = 'replace'
): {
  success: boolean;
  doctorsCount: number;
  productsCount: number;
  visitsCount: number;
} {
  try {
    let finalDoctors: Doctor[] = [];
    let finalProducts: MedicalProduct[] = [];
    let finalVisits: VisitLog[] = [];

    if (mode === 'replace') {
      finalDoctors = backup.data.doctors.length > 0 ? backup.data.doctors : getStoredDoctors();
      finalProducts = backup.data.products.length > 0 ? backup.data.products : getStoredProducts();
      finalVisits = backup.data.visits.length > 0 ? backup.data.visits : getStoredVisits();
    } else {
      // Merge mode
      const currentDoctors = getStoredDoctors();
      const currentProducts = getStoredProducts();
      const currentVisits = getStoredVisits();

      // Merge Doctors by ID or normalized name/mobile
      const docMap = new Map<string, Doctor>();
      currentDoctors.forEach((d) => docMap.set(d.id, d));
      backup.data.doctors.forEach((d) => {
        // If doctor exists, update with backup info; otherwise add
        docMap.set(d.id, d);
      });
      finalDoctors = Array.from(docMap.values());

      // Merge Products by ID
      const prodMap = new Map<string, MedicalProduct>();
      currentProducts.forEach((p) => prodMap.set(p.id, p));
      backup.data.products.forEach((p) => prodMap.set(p.id, p));
      finalProducts = Array.from(prodMap.values());

      // Merge Visits by ID
      const visitMap = new Map<string, VisitLog>();
      currentVisits.forEach((v) => visitMap.set(v.id, v));
      backup.data.visits.forEach((v) => visitMap.set(v.id, v));
      finalVisits = Array.from(visitMap.values()).sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      );
    }

    // Persist to storage
    saveStoredDoctors(finalDoctors);
    saveStoredProducts(finalProducts);
    saveStoredVisits(finalVisits);

    return {
      success: true,
      doctorsCount: finalDoctors.length,
      productsCount: finalProducts.length,
      visitsCount: finalVisits.length,
    };
  } catch (err) {
    console.error('Failed to restore backup:', err);
    return {
      success: false,
      doctorsCount: 0,
      productsCount: 0,
      visitsCount: 0,
    };
  }
}

/**
 * Calculates current local storage footprint in bytes and KB
 */
export function calculateStorageUsage(): {
  usedBytes: number;
  usedKb: number;
  doctorCount: number;
  productCount: number;
  visitCount: number;
} {
  let totalBytes = 0;
  const keys = [DOCTORS_STORAGE_KEY, PRODUCTS_STORAGE_KEY, VISITS_STORAGE_KEY];

  keys.forEach((key) => {
    const val = localStorage.getItem(key);
    if (val) {
      totalBytes += key.length * 2 + val.length * 2;
    }
  });

  const doctors = getStoredDoctors();
  const products = getStoredProducts();
  const visits = getStoredVisits();

  return {
    usedBytes: totalBytes,
    usedKb: Math.round((totalBytes / 1024) * 10) / 10,
    doctorCount: doctors.length,
    productCount: products.length,
    visitCount: visits.length,
  };
}


/**
 * Calculates how many days until the doctor's next birthday.
 * 0 = Birthday is today!
 * 1..365 = Days remaining.
 */
export function getDaysUntilBirthday(dob?: string): { days: number; isToday: boolean; nextAge: number } {
  if (!dob) return { days: 999, isToday: false, nextAge: 0 };
  
  const birthDate = new Date(dob);
  if (isNaN(birthDate.getTime())) return { days: 999, isToday: false, nextAge: 0 };

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const thisYearBirthday = new Date(today.getFullYear(), birthDate.getMonth(), birthDate.getDate());
  thisYearBirthday.setHours(0, 0, 0, 0);

  let targetBirthday = thisYearBirthday;
  let nextAge = today.getFullYear() - birthDate.getFullYear();

  if (thisYearBirthday < today) {
    // Already passed this year, look at next year
    targetBirthday = new Date(today.getFullYear() + 1, birthDate.getMonth(), birthDate.getDate());
    nextAge += 1;
  }

  const diffTime = targetBirthday.getTime() - today.getTime();
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

  return {
    days: diffDays,
    isToday: diffDays === 0,
    nextAge: nextAge,
  };
}

/**
 * Formats doctor's DOB and calculates current age
 */
export function formatDoctorDob(dob?: string): { formatted: string; age: number } {
  if (!dob) return { formatted: 'N/A', age: 0 };
  const d = new Date(dob);
  if (isNaN(d.getTime())) return { formatted: 'N/A', age: 0 };

  const options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' };
  const formatted = d.toLocaleDateString('en-US', options);

  const today = new Date();
  let age = today.getFullYear() - d.getFullYear();
  const m = today.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < d.getDate())) {
    age--;
  }

  return { formatted, age };
}

/**
 * Retrieves upcoming doctor birthdays sorted by closest date
 */
export function getUpcomingDoctorBirthdays(doctors: Doctor[], withinDays = 30) {
  return doctors
    .filter((doc) => Boolean(doc.dateOfBirth))
    .map((doc) => {
      const bdayInfo = getDaysUntilBirthday(doc.dateOfBirth);
      const dobDisplay = formatDoctorDob(doc.dateOfBirth);
      return {
        doctor: doc,
        daysUntil: bdayInfo.days,
        isToday: bdayInfo.isToday,
        age: dobDisplay.age,
        nextAge: bdayInfo.nextAge,
        formattedDob: dobDisplay.formatted,
      };
    })
    .filter((item) => item.daysUntil <= withinDays)
    .sort((a, b) => a.daysUntil - b.daysUntil);
}

/**
 * Generates professional greetings for doctor birthday
 */
export function generateDoctorBirthdayMessage(doctor: Doctor, repName = 'Your Medical Representative'): {
  subject: string;
  body: string;
  whatsAppUrl: string;
  mailtoUrl: string;
} {
  const subject = `Warm Birthday Wishes, ${doctor.name}! 🎂`;
  const body = `Dear ${doctor.name},\n\nWishing you a very Happy Birthday! May this year bring you continued good health, happiness, and greater success in your dedicated service to patients.\n\nWarm regards,\n${repName}\nMediDetail Healthcare Team`;

  const cleanPhone = doctor.mobileNumber.replace(/[^0-9]/g, '');
  const encodedText = encodeURIComponent(body);
  const whatsAppUrl = `https://wa.me/${cleanPhone}?text=${encodedText}`;
  const mailtoUrl = `mailto:${doctor.email}?subject=${encodeURIComponent(subject)}&body=${encodedText}`;

  return { subject, body, whatsAppUrl, mailtoUrl };
}

export interface DoctorActivityStatus {
  doctor: Doctor;
  hasActivity: boolean;
  lastVisitDate: string | null;
  lastVisit: VisitLog | null;
  daysSinceLastVisit: number | null;
  isOverdue: boolean;
  urgency: 'critical' | 'high' | 'normal';
  statusLabel: string;
}

/**
 * Computes visit inactivity status for a doctor against visit history
 */
export function getDoctorActivityStatus(
  doctor: Doctor,
  visits: VisitLog[],
  thresholdDays = 30
): DoctorActivityStatus {
  const doctorVisits = visits
    .filter((v) => v.doctorId === doctor.id)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  if (doctorVisits.length === 0) {
    return {
      doctor,
      hasActivity: false,
      lastVisitDate: null,
      lastVisit: null,
      daysSinceLastVisit: null,
      isOverdue: true,
      urgency: doctor.tier === 'Tier A' ? 'critical' : 'high',
      statusLabel: 'Never visited',
    };
  }

  const latestVisit = doctorVisits[0];
  const visitDate = new Date(latestVisit.date);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  visitDate.setHours(0, 0, 0, 0);

  const diffTime = today.getTime() - visitDate.getTime();
  const diffDays = Math.max(0, Math.floor(diffTime / (1000 * 60 * 60 * 24)));

  const isOverdue = diffDays > thresholdDays;
  let urgency: 'critical' | 'high' | 'normal' = 'normal';
  if (isOverdue) {
    if (diffDays >= 45 || doctor.tier === 'Tier A') {
      urgency = 'critical';
    } else {
      urgency = 'high';
    }
  }

  return {
    doctor,
    hasActivity: true,
    lastVisitDate: latestVisit.date,
    lastVisit: latestVisit,
    daysSinceLastVisit: diffDays,
    isOverdue,
    urgency,
    statusLabel: diffDays === 0 ? 'Visited today' : `${diffDays} days ago`,
  };
}

/**
 * Returns all doctors who have had no visit activity in over 30 days
 */
export function getDoctorsOverdueForVisit(
  doctors: Doctor[],
  visits: VisitLog[],
  thresholdDays = 30
): DoctorActivityStatus[] {
  return doctors
    .map((doc) => getDoctorActivityStatus(doc, visits, thresholdDays))
    .filter((status) => status.isOverdue)
    .sort((a, b) => {
      if (a.urgency === 'critical' && b.urgency !== 'critical') return -1;
      if (b.urgency === 'critical' && a.urgency !== 'critical') return 1;
      if (a.daysSinceLastVisit === null && b.daysSinceLastVisit !== null) return -1;
      if (b.daysSinceLastVisit === null && a.daysSinceLastVisit !== null) return 1;
      return (b.daysSinceLastVisit || 999) - (a.daysSinceLastVisit || 999);
    });
}

/**
 * Requests browser notification permission for local desktop alerts
 */
export async function requestBrowserNotificationPermission(): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission === 'granted') {
    return true;
  }
  if (Notification.permission !== 'denied') {
    const perm = await Notification.requestPermission();
    return perm === 'granted';
  }
  return false;
}

/**
 * Sends a local desktop notification reminding the MR of an overdue doctor
 */
export function sendOverdueDoctorBrowserNotification(
  doctorName: string,
  specialty?: string,
  daysInactive: number | null = null
): boolean {
  if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') {
    return false;
  }

  const title = `⚠️ Reconnect Due: ${doctorName}`;
  const body =
    daysInactive === null
      ? `No visit recorded yet for ${doctorName}. Schedule an introductory detailing call.`
      : `No visit activity for ${doctorName} in ${daysInactive} days (>30d threshold). Time to detail new study data!`;

  try {
    new Notification(title, {
      body,
    });
    return true;
  } catch (err) {
    console.error('Failed to trigger Notification:', err);
    return false;
  }
}

