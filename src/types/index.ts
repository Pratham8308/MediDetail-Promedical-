export interface Doctor {
  id: string;
  name: string;
  qualifications?: string;
  specialty?: string;
  clinicName: string;
  address: string;
  city: string;
  taluka?: string;
  territory?: string; // Taluka name / sales territory
  district?: string;
  landmark?: string;
  pincode?: string;
  latitude: number;
  longitude: number;
  mobileNumber: string;
  email?: string;
  dateOfBirth?: string; // YYYY-MM-DD (optional)
  tier?: 'Tier A' | 'Tier B' | 'Tier C';
  visitingHours: string;
  preferredVisitSlot: 'Morning' | 'Afternoon' | 'Evening';
  preferredProducts: string[];
  notes?: string;
  avatarUrl?: string;
}

export interface ClinicalTrial {
  trialName: string;
  sampleSize: number;
  primaryOutcome: string;
  efficacyPercentage: number;
  comparator: string;
}

export interface DetailingSlide {
  id: string;
  title: string;
  subtitle: string;
  slideType: 'intro' | 'moa' | 'efficacy' | 'safety' | 'dosage';
  content: string;
  bulletPoints: string[];
  highlightStat?: {
    value: string;
    label: string;
  };
}

export interface MedicalProduct {
  id: string;
  brandName: string;
  genericName: string;
  category: 'Cardiovascular' | 'Diabetology' | 'Anti-Infectives' | 'Pulmonology' | 'Gastroenterology' | 'Neurology' | 'Orthopedics' | 'General';
  dosageForm: 'Tablets' | 'Capsules' | 'Injectable' | 'Oral Suspension' | 'Inhaler' | 'Topical';
  strength: string;
  packSize: string;
  mrp: string;
  imageUrl?: string;
  fallbackGradient?: string;
  indications: string[];
  mechanismOfAction: string;
  contraindications: string[];
  keyBenefits: string[];
  dosageInstructions: string;
  clinicalTrials: ClinicalTrial[];
  slides: DetailingSlide[];
}

export interface ProductDetailItem {
  productId: string;
  productName: string;
  feedback: string;
  interestLevel: 'High' | 'Moderate' | 'Low';
}

export interface SampleDispensed {
  productId: string;
  productName: string;
  quantity: number;
  batchNumber: string;
}

export interface VisitLog {
  id: string;
  doctorId: string;
  doctorName: string;
  specialty?: string;
  clinicName: string;
  clinicAddress: string;
  date: string; // YYYY-MM-DD
  checkInTime: string; // HH:MM:SS
  checkOutTime?: string; // HH:MM:SS
  durationSeconds: number;
  repLatitude: number;
  repLongitude: number;
  clinicLatitude: number;
  clinicLongitude: number;
  distanceMeters: number;
  isLocationVerified: boolean;
  productsDetailed: ProductDetailItem[];
  samplesDistributed: SampleDispensed[];
  detailingNotes: string;
  doctorSignature?: string;
  status: 'Checked-In' | 'Completed';
}

export interface TerritoryCoordinates {
  latitude: number;
  longitude: number;
  accuracyMeters?: number;
}
