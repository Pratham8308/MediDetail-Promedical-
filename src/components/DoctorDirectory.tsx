import React, { useState, useMemo, useDeferredValue, useEffect, useRef } from 'react';
import {
  UserPlus,
  Search,
  Phone,
  MapPin,
  Trash2,
  Edit2,
  Clock,
  Navigation,
  Play,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Check,
  X,
  Compass,
  RotateCcw,
  Building,
  Copy,
  FileSpreadsheet,
  Download,
  UploadCloud,
  Package,
  ClipboardCheck,
  Database,
  GraduationCap,
} from 'lucide-react';
import { Doctor, MedicalProduct, VisitLog } from '../types';
import { ProductCardVisual } from './ProductCardVisual';
import { ExcelDoctorImportModal } from './ExcelDoctorImportModal';
import { exportDoctorsToExcel, downloadDoctorExcelTemplate } from '../utils/excelDoctorImport';
import { isIdbMediaRef } from '../utils/mediaStore';
import {
  MAHARASHTRA_DISTRICT_GROUPS,
  ALL_MAHARASHTRA_TALUKAS,
  POPULAR_PHARMA_TALUKAS,
  getDistrictForTaluka,
} from '../data/maharashtraTalukas';
import {
  SPECIFIC_DOCTOR_DEGREES,
} from '../data/doctorSpecialtiesAndQualifications';

interface DoctorDirectoryProps {
  doctors: Doctor[];
  products: MedicalProduct[];
  visits: VisitLog[];
  userLocation?: any;
  onAddDoctor: (doctor: Omit<Doctor, 'id'>) => void;
  onImportDoctors?: (doctors: Doctor[], mode: 'append' | 'merge' | 'replace') => void;
  onUpdateDoctor: (doctor: Doctor) => void;
  onDeleteDoctor: (doctorId: string) => void;
  onStartDetailingWithDoctor: (doctor: Doctor) => void;
  onCheckInDoctor: (doctor: Doctor) => void;
  onOpenBackupModal?: () => void;
}

// Standard Popular Talukas for rapid access (Zones completely removed)
const STANDARD_TALUKAS = POPULAR_PHARMA_TALUKAS;

export const DoctorDirectory: React.FC<DoctorDirectoryProps> = ({
  doctors,
  products,
  visits,
  userLocation,
  onAddDoctor,
  onImportDoctors,
  onUpdateDoctor,
  onDeleteDoctor,
  onStartDetailingWithDoctor,
  onCheckInDoctor,
  onOpenBackupModal,
}) => {
  // Search & Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [selectedDegree, setSelectedDegree] = useState<string>('All');
  const [selectedTaluka, setSelectedTaluka] = useState<string>('All');
  const [selectedProduct, setSelectedProduct] = useState<string>('All');
  const [selectedSlot, setSelectedSlot] = useState<string>('All');
  const [activityFilter, setActivityFilter] = useState<'All' | 'Overdue' | 'Active'>('All');

  // Windowed progressive rendering to avoid mounting 200+ heavy cards at once
  const [visibleCount, setVisibleCount] = useState(24);
  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);

  // Excel Bulk Import Modal State
  const [isExcelImportModalOpen, setIsExcelImportModalOpen] = useState(false);

  // Modal States
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [doctorToEdit, setDoctorToEdit] = useState<Doctor | null>(null);
  const [doctorToDelete, setDoctorToDelete] = useState<Doctor | null>(null);

  const [copiedDoctorId, setCopiedDoctorId] = useState<string | null>(null);

  // Form state for adding/editing doctor
  const [formData, setFormData] = useState({
    name: '',
    qualifications: '',
    clinicName: '',
    address: '',
    landmark: '',
    pincode: '411001',
    district: 'Pune',
    city: 'Pune',
    taluka: 'Haveli',
    territory: 'Haveli',
    latitude: 18.5204,
    longitude: 73.8567,
    mobileNumber: '',
    email: '',
    dateOfBirth: '',
    tier: 'Tier A' as 'Tier A' | 'Tier B' | 'Tier C',
    visitingHours: '10:00 AM - 01:00 PM & 05:00 PM - 08:00 PM',
    preferredVisitSlot: 'Morning' as 'Morning' | 'Afternoon' | 'Evening',
    preferredProducts: [] as string[],
    notes: '',
  });

  // Unique Dynamic Taluka List across Maharashtra
  const availableTalukas = useMemo(() => {
    const set = new Set<string>();
    doctors.forEach((d) => {
      const t = d.taluka || d.territory;
      if (t && t.trim() && !t.includes('Zone') && !t.includes('District') && !t.includes('Hub') && !t.includes('Metro')) {
        set.add(t.trim());
      }
    });
    STANDARD_TALUKAS.forEach((t) => set.add(t));
    return ['All', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [doctors]);

  // Compute live count for each Taluka
  const talukaCounts = useMemo(() => {
    const counts: Record<string, number> = { All: doctors.length };
    doctors.forEach((d) => {
      const t = d.taluka || d.territory || 'Haveli';
      counts[t] = (counts[t] || 0) + 1;
    });
    return counts;
  }, [doctors]);

  // Unique Dynamic Products List for filtering
  const availableProducts = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.brandName && p.brandName.trim()) set.add(p.brandName.trim());
    });
    doctors.forEach((d) => {
      (d.preferredProducts || []).forEach((bp) => {
        if (bp && bp.trim()) set.add(bp.trim());
      });
    });
    return ['All', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [products, doctors]);

  // Compute live count for each product
  const productCounts = useMemo(() => {
    const counts: Record<string, number> = { All: doctors.length };
    doctors.forEach((d) => {
      (d.preferredProducts || []).forEach((bp) => {
        counts[bp] = (counts[bp] || 0) + 1;
      });
    });
    return counts;
  }, [doctors]);

  // Compute live count for each OPD slot
  const slotCounts = useMemo(() => {
    const counts: Record<string, number> = { All: doctors.length, Morning: 0, Afternoon: 0, Evening: 0 };
    doctors.forEach((d) => {
      const slot = d.preferredVisitSlot || 'Morning';
      counts[slot] = (counts[slot] || 0) + 1;
    });
    return counts;
  }, [doctors]);

  // Compute live count for each specific doctor degree in a single O(doctors) pass
  const degreeCounts = useMemo(() => {
    const counts: Record<string, number> = { All: doctors.length };
    const degreeMatchers = SPECIFIC_DOCTOR_DEGREES.map((deg) => ({
      deg,
      lower: deg.toLowerCase(),
      prefix: `${deg.toLowerCase()} (`,
    }));
    for (const deg of SPECIFIC_DOCTOR_DEGREES) {
      counts[deg] = 0;
    }
    for (const d of doctors) {
      if (!d.qualifications) continue;
      const tokens = d.qualifications
        .split(/[,/]+/)
        .map((t) => t.trim().toLowerCase());
      for (const m of degreeMatchers) {
        if (tokens.some((t) => t === m.lower || t.startsWith(m.prefix))) {
          counts[m.deg] += 1;
        }
      }
    }
    return counts;
  }, [doctors]);

  // Pre-index overdue doctors (>30d or never visited) in O(visits + doctors)
  const overdueDoctorIds = useMemo(() => {
    const latestVisitTs = new Map<string, number>();
    for (const v of visits) {
      const ts = new Date(v.date).setHours(0, 0, 0, 0);
      if (Number.isNaN(ts)) continue;
      const prev = latestVisitTs.get(v.doctorId);
      if (prev === undefined || ts > prev) {
        latestVisitTs.set(v.doctorId, ts);
      }
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayTs = today.getTime();
    const msPerDay = 1000 * 60 * 60 * 24;

    const overdueSet = new Set<string>();
    for (const d of doctors) {
      const lastTs = latestVisitTs.get(d.id);
      if (lastTs === undefined) {
        overdueSet.add(d.id);
      } else {
        const diffDays = Math.max(0, Math.floor((todayTs - lastTs) / msPerDay));
        if (diffDays > 30) {
          overdueSet.add(d.id);
        }
      }
    }
    return overdueSet;
  }, [doctors, visits]);

  const overdueCount = overdueDoctorIds.size;

  // Filtered Doctors Calculation (uses deferred search query and O(1) overdue lookup)
  const filteredDoctors = useMemo(() => {
    const q = deferredSearchQuery.toLowerCase().trim();
    const terms = q ? q.split(/\s+/).filter(Boolean) : [];
    const selectedDegreeLower = selectedDegree.toLowerCase();
    const selectedDegreePrefix = `${selectedDegreeLower} (`;

    return doctors.filter((doc) => {
      const currentDocTaluka = doc.taluka || doc.territory || 'Haveli';
      if (selectedTaluka !== 'All' && currentDocTaluka !== selectedTaluka) {
        return false;
      }

      if (selectedSlot !== 'All' && (doc.preferredVisitSlot || 'Morning') !== selectedSlot) {
        return false;
      }

      if (selectedProduct !== 'All' && !(doc.preferredProducts || []).includes(selectedProduct)) {
        return false;
      }

      if (activityFilter !== 'All') {
        const isOverdue = overdueDoctorIds.has(doc.id);
        if (activityFilter === 'Overdue' && !isOverdue) return false;
        if (activityFilter === 'Active' && isOverdue) return false;
      }

      if (selectedDegree !== 'All') {
        const matchesDegree = (doc.qualifications || '')
          .split(/[,/]+/)
          .map((t) => t.trim().toLowerCase())
          .some((t) => t === selectedDegreeLower || t.startsWith(selectedDegreePrefix));
        if (!matchesDegree) return false;
      }

      if (terms.length === 0) return true;

      const docName = (doc.name || '').toLowerCase();
      const docClinic = (doc.clinicName || '').toLowerCase();
      const docTaluka = currentDocTaluka.toLowerCase();
      const docDistrict = (doc.district || '').toLowerCase();
      const docAddress = (doc.address || '').toLowerCase();
      const docLandmark = (doc.landmark || '').toLowerCase();
      const docPincode = (doc.pincode || '').toLowerCase();
      const docCity = (doc.city || '').toLowerCase();
      const docMobile = (doc.mobileNumber || '').toLowerCase();
      const docMobileClean = docMobile.replace(/[^\d]/g, '');
      const docQual = (doc.qualifications || '').toLowerCase();
      const preferredProductsLower = (doc.preferredProducts || []).map((p) => p.toLowerCase());

      return terms.every((term) => {
        const termNum = term.replace(/[^\d]/g, '');
        return (
          docName.includes(term) ||
          docClinic.includes(term) ||
          docTaluka.includes(term) ||
          docDistrict.includes(term) ||
          docAddress.includes(term) ||
          docLandmark.includes(term) ||
          docPincode.includes(term) ||
          docCity.includes(term) ||
          docMobile.includes(term) ||
          (termNum.length > 0 && docMobileClean.includes(termNum)) ||
          docQual.includes(term) ||
          preferredProductsLower.some((p) => p.includes(term))
        );
      });
    });
  }, [
    doctors,
    deferredSearchQuery,
    selectedDegree,
    selectedTaluka,
    selectedProduct,
    selectedSlot,
    activityFilter,
    overdueDoctorIds,
  ]);

  // Reset visible window whenever filters change
  useEffect(() => {
    setVisibleCount(24);
  }, [deferredSearchQuery, selectedDegree, selectedTaluka, selectedProduct, selectedSlot, activityFilter]);

  const visibleDoctors = useMemo(
    () => filteredDoctors.slice(0, visibleCount),
    [filteredDoctors, visibleCount]
  );

  // Auto-load next batch of 24 cards as user scrolls near bottom
  useEffect(() => {
    const sentinel = loadMoreSentinelRef.current;
    if (!sentinel || visibleCount >= filteredDoctors.length) return;
    if (typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => Math.min(prev + 24, filteredDoctors.length));
        }
      },
      { rootMargin: '400px 0px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [visibleCount, filteredDoctors.length]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    selectedDegree !== 'All' ||
    selectedTaluka !== 'All' ||
    selectedProduct !== 'All' ||
    selectedSlot !== 'All' ||
    activityFilter !== 'All';

  const resetAllFilters = () => {
    setSearchQuery('');
    setSelectedDegree('All');
    setSelectedTaluka('All');
    setSelectedProduct('All');
    setSelectedSlot('All');
    setActivityFilter('All');
  };

  const openAddModal = () => {
    const defaultTaluka = selectedTaluka !== 'All' ? selectedTaluka : 'Haveli';
    const defaultDistrict = getDistrictForTaluka(defaultTaluka) || 'Pune';
    setFormData({
      name: '',
      qualifications: 'MBBS',
      clinicName: '',
      address: '',
      landmark: '',
      pincode: '411001',
      district: defaultDistrict,
      city: defaultDistrict,
      taluka: defaultTaluka,
      territory: defaultTaluka,
      latitude: userLocation?.latitude || 18.5204,
      longitude: userLocation?.longitude || 73.8567,
      mobileNumber: '',
      email: '',
      dateOfBirth: '',
      tier: 'Tier A',
      visitingHours: '10:00 AM - 01:00 PM',
      preferredVisitSlot: 'Morning',
      preferredProducts: products.length > 0 ? [products[0].brandName] : [],
      notes: '',
    });
    setDoctorToEdit(null);
    setIsAddModalOpen(true);
  };

  const openEditModal = (doc: Doctor) => {
    const talukaVal = doc.taluka || doc.territory || 'Haveli';
    const detectedDistrict = doc.district || getDistrictForTaluka(talukaVal) || 'Pune';
    setFormData({
      name: doc.name,
      qualifications: doc.qualifications || '',
      clinicName: doc.clinicName,
      address: doc.address,
      landmark: doc.landmark || '',
      pincode: doc.pincode || '',
      district: detectedDistrict,
      city: doc.city || detectedDistrict,
      taluka: talukaVal,
      territory: talukaVal,
      latitude: doc.latitude,
      longitude: doc.longitude,
      mobileNumber: doc.mobileNumber,
      email: doc.email || '',
      dateOfBirth: doc.dateOfBirth || '',
      tier: doc.tier || 'Tier A',
      visitingHours: doc.visitingHours,
      preferredVisitSlot: doc.preferredVisitSlot,
      preferredProducts: doc.preferredProducts || [],
      notes: doc.notes || '',
    });
    setDoctorToEdit(doc);
    setIsAddModalOpen(true);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.mobileNumber.trim()) {
      alert('Please fill in Doctor Name and Mobile Number.');
      return;
    }

    if (!formData.clinicName.trim()) {
      alert('Please provide the Clinic / Hospital Name.');
      return;
    }

    if (!formData.address.trim()) {
      alert('Please provide the clinic street address.');
      return;
    }

    let finalAddress = formData.address.trim();
    if (formData.landmark && !finalAddress.toLowerCase().includes(formData.landmark.toLowerCase())) {
      finalAddress += `, Near ${formData.landmark.trim()}`;
    }

    const payload = {
      ...formData,
      address: finalAddress,
      territory: formData.taluka, // Keep synced
    };

    if (doctorToEdit) {
      onUpdateDoctor({
        ...doctorToEdit,
        ...payload,
      });
    } else {
      onAddDoctor(payload);
    }

    setIsAddModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Directory Header & Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              Doctor Directory & Taluka Management
            </h2>
            <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 border border-teal-200">
              {doctors.length} Doctors
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Search healthcare professionals, filter by doctor degree or assigned Taluka territory, view addresses, and detail products.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {/* Add from Excel Button */}
          <button
            onClick={() => setIsExcelImportModalOpen(true)}
            className="px-3.5 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-lg transition-colors flex items-center justify-center gap-2 shadow-2xs cursor-pointer hover:scale-102 active:scale-98"
            title="Add doctors directly from Excel file (.xlsx, .xls, .csv)"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>Add from Excel</span>
          </button>

          {/* Backup & Restore Local Data Button */}
          {onOpenBackupModal && (
            <button
              onClick={onOpenBackupModal}
              className="px-3 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-300 rounded-lg transition-colors flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer hover:scale-102 active:scale-98"
              title="Backup doctors & visits, or restore from a previously exported backup file"
            >
              <Database className="w-4 h-4 text-teal-600" />
              <span>Backup & Restore</span>
            </button>
          )}

          {/* Export to Excel */}
          <button
            onClick={() => exportDoctorsToExcel(doctors)}
            className="px-3 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
            title="Export all doctors to Excel spreadsheet"
          >
            <Download className="w-4 h-4 text-slate-500" />
            <span className="hidden md:inline">Export Excel</span>
          </button>

          {/* Add Single Doctor Manually */}
          <button
            onClick={openAddModal}
            className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors flex items-center justify-center gap-2 shadow-xs cursor-pointer hover:scale-102 active:scale-98"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add Doctor</span>
          </button>
        </div>
      </div>

      {/* ========================================================
          ENHANCED SEARCH & DEGREE/TALUKA FILTER SYSTEM
         ======================================================== */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs space-y-3.5">
        {/* Row 1: Full-Width Instant Search Bar (Never squished) */}
        <div className="relative w-full">
          <Search className="w-5 h-5 text-teal-600 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by doctor name, degree, taluka, clinic, mobile, or target brand..."
            className="w-full text-sm sm:text-base pl-12 pr-11 py-3 sm:py-3.5 bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-teal-500 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500 shadow-2xs transition-all font-medium"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1.5 rounded-full hover:bg-slate-200/70 cursor-pointer transition-colors"
              title="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Row 2: Wrapping Dropdowns & Activity Filters */}
        <div className="flex flex-wrap items-center gap-2.5">

          {/* Degree Filter Dropdown */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-xs font-semibold text-slate-600 shrink-0 flex items-center gap-1">
              <GraduationCap className="w-3.5 h-3.5 text-teal-600" />
              Degree:
            </span>
            <select
              value={selectedDegree}
              onChange={(e) => setSelectedDegree(e.target.value)}
              className="text-xs px-2.5 py-2 border border-slate-200 rounded-lg bg-white text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer shadow-2xs"
            >
              <option value="All">All Degrees ({doctors.length})</option>
              {SPECIFIC_DOCTOR_DEGREES.map((deg) => (
                <option key={deg} value={deg}>
                  {deg} ({degreeCounts[deg] || 0})
                </option>
              ))}
            </select>
          </div>

          {/* Territory / Taluka Dropdown */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-xs font-semibold text-slate-600 shrink-0 flex items-center gap-1">
              <Compass className="w-3.5 h-3.5 text-teal-600" />
              Taluka:
            </span>
            <select
              value={selectedTaluka}
              onChange={(e) => setSelectedTaluka(e.target.value)}
              className="text-xs px-2.5 py-2 border border-slate-200 rounded-lg bg-white text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer shadow-2xs max-w-[190px]"
            >
              {availableTalukas.map((tal) => (
                <option key={tal} value={tal}>
                  {tal === 'All' ? `All Talukas (${doctors.length})` : `${tal} (${talukaCounts[tal] || 0})`}
                </option>
              ))}
            </select>
          </div>

          {/* Targeted Product Filter Dropdown */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-xs font-semibold text-slate-600 shrink-0 flex items-center gap-1">
              <Package className="w-3.5 h-3.5 text-teal-600" />
              Product:
            </span>
            <select
              value={selectedProduct}
              onChange={(e) => setSelectedProduct(e.target.value)}
              className="text-xs px-2.5 py-2 border border-slate-200 rounded-lg bg-white text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer shadow-2xs max-w-[180px]"
            >
              <option value="All">All Products ({doctors.length})</option>
              {availableProducts.filter((p) => p !== 'All').map((prod) => (
                <option key={prod} value={prod}>
                  {prod} ({productCounts[prod] || 0})
                </option>
              ))}
            </select>
          </div>

          {/* OPD Slot Filter Dropdown */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-xs font-semibold text-slate-600 shrink-0 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-teal-600" />
              OPD Slot:
            </span>
            <select
              value={selectedSlot}
              onChange={(e) => setSelectedSlot(e.target.value)}
              className="text-xs px-2.5 py-2 border border-slate-200 rounded-lg bg-white text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer shadow-2xs"
            >
              <option value="All">All Slots ({doctors.length})</option>
              <option value="Morning">Morning ({slotCounts['Morning'] || 0})</option>
              <option value="Afternoon">Afternoon ({slotCounts['Afternoon'] || 0})</option>
              <option value="Evening">Evening ({slotCounts['Evening'] || 0})</option>
            </select>
          </div>

          {/* Inactivity (>30d) Segmented Filter */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
            <button
              onClick={() => setActivityFilter('All')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                activityFilter === 'All'
                  ? 'bg-white text-slate-900 shadow-2xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Status
            </button>
            <button
              onClick={() => setActivityFilter('Overdue')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activityFilter === 'Overdue'
                  ? 'bg-rose-600 text-white shadow-2xs font-semibold'
                  : 'text-rose-700 hover:bg-rose-50'
              }`}
              title="Doctors with no recorded visit in >30 days"
            >
              <AlertTriangle className="w-3 h-3" />
              <span>Overdue (&gt;30d)</span>
              <span
                className={`text-[10px] font-mono px-1.5 rounded-full ${
                  activityFilter === 'Overdue'
                    ? 'bg-rose-800 text-white'
                    : 'bg-rose-100 text-rose-800'
                }`}
              >
                {overdueCount}
              </span>
            </button>
            <button
              onClick={() => setActivityFilter('Active')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                activityFilter === 'Active'
                  ? 'bg-white text-slate-900 shadow-2xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Active (&le;30d)
            </button>
          </div>
        </div>

        {/* Row 3: Taluka Quick Pills Ribbon (Zones Replaced) */}
        <div className="pt-2 border-t border-slate-100 flex items-center gap-2 overflow-x-auto pb-1 text-xs no-scrollbar">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider shrink-0 flex items-center gap-1">
            <Compass className="w-3 h-3 text-slate-400" />
            Talukas:
          </span>
          <div className="flex items-center gap-1.5 flex-nowrap">
            {availableTalukas.map((tal) => {
              const isSelected = selectedTaluka === tal;
              const count = talukaCounts[tal] || 0;
              return (
                <button
                  key={tal}
                  onClick={() => setSelectedTaluka(tal)}
                  className={`px-2.5 py-1 rounded-full text-xs transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                    isSelected
                      ? 'bg-slate-900 text-white font-semibold shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900'
                  }`}
                >
                  <span>{tal}</span>
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                      isSelected ? 'bg-slate-700 text-white' : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Row 4: Active Filter Tags & Count Summary */}
        {hasActiveFilters && (
          <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-slate-500 font-medium">Active filters:</span>

              {searchQuery.trim() && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 text-[11px] font-medium">
                  Search: "{searchQuery}"
                  <button
                    onClick={() => setSearchQuery('')}
                    className="hover:text-teal-950 cursor-pointer ml-0.5"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {selectedDegree !== 'All' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 text-[11px] font-medium">
                  Degree: {selectedDegree}
                  <button
                    onClick={() => setSelectedDegree('All')}
                    className="hover:text-teal-950 cursor-pointer ml-0.5"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {selectedTaluka !== 'All' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 text-[11px] font-medium">
                  Taluka: {selectedTaluka}
                  <button
                    onClick={() => setSelectedTaluka('All')}
                    className="hover:text-teal-950 cursor-pointer ml-0.5"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {selectedProduct !== 'All' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 text-[11px] font-medium">
                  Product: {selectedProduct}
                  <button
                    onClick={() => setSelectedProduct('All')}
                    className="hover:text-teal-950 cursor-pointer ml-0.5"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {selectedSlot !== 'All' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 text-[11px] font-medium">
                  OPD Slot: {selectedSlot}
                  <button
                    onClick={() => setSelectedSlot('All')}
                    className="hover:text-teal-950 cursor-pointer ml-0.5"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {activityFilter !== 'All' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 text-[11px] font-medium">
                  Status: {activityFilter === 'Overdue' ? 'Overdue (>30d)' : 'Active (≤30d)'}
                  <button
                    onClick={() => setActivityFilter('All')}
                    className="hover:text-teal-950 cursor-pointer ml-0.5"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              <button
                onClick={resetAllFilters}
                className="text-[11px] text-teal-700 hover:text-teal-900 font-semibold underline underline-offset-2 ml-1 cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>

            <div className="text-[11px] text-slate-500 font-medium">
              Showing <strong className="text-slate-900 font-bold">{filteredDoctors.length}</strong> of{' '}
              {doctors.length} Doctors
            </div>
          </div>
        )}
      </div>

      {/* Doctors Grid / Empty State */}
      {filteredDoctors.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center shadow-xs">
          <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-3 text-slate-400">
            <Search className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900">No Doctors Found</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            No doctors matched your current search query, degree, or Taluka filters. Try resetting filters or searching with different keywords.
          </p>

          <div className="mt-5 flex items-center justify-center gap-3">
            <button
              onClick={resetAllFilters}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear All Filters</span>
            </button>
            <button
              onClick={openAddModal}
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Add Doctor in This Taluka</span>
            </button>
          </div>
        </div>
      ) : (
        <>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleDoctors.map((doc) => {
            const docTaluka = doc.taluka || doc.territory || 'Haveli';

            return (
              <div
                key={doc.id}
                className="bg-white rounded-xl border border-slate-200/90 hover:border-teal-500/50 shadow-xs hover:shadow-sm list-contain transition-all flex flex-col justify-between overflow-hidden"
              >
                {/* Doctor Card Header */}
                <div className="p-4 border-b border-slate-100">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-bold text-slate-900">{doc.name}</h3>
                        {doc.qualifications && (
                          <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                            {doc.qualifications}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openEditModal(doc)}
                        className="p-1.5 text-slate-400 hover:text-slate-700 rounded hover:bg-slate-50 transition-colors cursor-pointer"
                        title="Edit Doctor"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setDoctorToDelete(doc)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50 transition-colors cursor-pointer"
                        title="Delete Doctor"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Taluka Territory & Clinic Location */}
                  <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-teal-800 bg-teal-50 border border-teal-200/80 px-2 py-0.5 rounded-md">
                      <Compass className="w-3 h-3 text-teal-600" />
                      Taluka: {docTaluka}
                    </span>
                    {doc.district && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md">
                        Dist: {doc.district}
                      </span>
                    )}
                    <span className="text-[10px] text-slate-400">·</span>
                    <span className="text-xs text-slate-700 font-medium truncate flex items-center gap-1">
                      <Building className="w-3 h-3 text-slate-400 shrink-0" />
                      <span className="truncate">{doc.clinicName}</span>
                    </span>
                  </div>

                  {/* Prominent Street Address Display with Copy Address Action */}
                  <div className="mt-2 p-2 rounded-lg bg-slate-50/90 border border-slate-100 text-[11px] text-slate-700 flex items-start justify-between gap-1.5">
                    <div className="flex items-start gap-1.5 min-w-0">
                      <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
                      <span className="leading-snug break-words">
                        <strong className="text-slate-800 font-medium">Address:</strong> {doc.address}
                        {doc.landmark && <span className="text-slate-500"> (Landmark: {doc.landmark})</span>}
                        {doc.pincode && <span className="font-mono text-slate-600"> - {doc.pincode}</span>}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const fullText = `${doc.name}, ${doc.clinicName}, ${doc.address}${doc.landmark ? `, Near ${doc.landmark}` : ''}, Taluka: ${docTaluka}, ${doc.city}${doc.pincode ? ` - ${doc.pincode}` : ''}, Maharashtra`;
                        navigator.clipboard?.writeText(fullText);
                        setCopiedDoctorId(doc.id);
                        setTimeout(() => setCopiedDoctorId(null), 2000);
                      }}
                      className="p-1 rounded text-slate-400 hover:text-teal-700 hover:bg-slate-200/60 shrink-0 transition-colors cursor-pointer"
                      title="Copy complete clinic address to clipboard"
                    >
                      {copiedDoctorId === doc.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Contact & Birthday Details */}
                <div className="p-4 bg-slate-50/50 space-y-2 text-xs">
                  {/* Mobile Number with Action */}
                  <div className="flex items-center justify-between text-slate-700">
                    <span className="text-slate-500 flex items-center gap-1.5 text-[11px]">
                      <Phone className="w-3 h-3 text-slate-400" />
                      Mobile
                    </span>
                    <a
                      href={`tel:${doc.mobileNumber}`}
                      className="font-mono text-slate-800 hover:text-teal-600 font-medium flex items-center gap-1"
                    >
                      {doc.mobileNumber}
                    </a>
                  </div>

                  {/* Visiting Hours & Preferred Slot */}
                  <div className="flex items-center justify-between text-slate-700">
                    <span className="text-slate-500 flex items-center gap-1.5 text-[11px]">
                      <Clock className="w-3 h-3 text-slate-400" />
                      Visiting Hours
                    </span>
                    <span className="text-slate-800 text-[11px] font-medium truncate max-w-[170px]">
                      {doc.visitingHours} ({doc.preferredVisitSlot})
                    </span>
                  </div>

                  {/* Preferred Products Tags */}
                  {doc.preferredProducts && doc.preferredProducts.length > 0 && (
                    <div className="pt-2 border-t border-slate-200/60">
                      <span className="text-[10px] text-slate-400 block mb-1">Target Products:</span>
                      <div className="flex flex-wrap gap-1">
                        {doc.preferredProducts.map((p) => (
                          <span
                            key={p}
                            className="text-[10px] px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 font-medium"
                          >
                            {p}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Tablet Card Actions: Log Visit & Detailing */}
                <div className="p-3 bg-white border-t border-slate-100 flex items-center gap-2">
                  <button
                    onClick={() => onCheckInDoctor(doc)}
                    className="flex-1 py-2.5 px-3 text-xs font-semibold rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98]"
                  >
                    <ClipboardCheck className="w-4 h-4 text-teal-600" />
                    <span>Log Visit</span>
                  </button>

                  <button
                    onClick={() => onStartDetailingWithDoctor(doc)}
                    className="flex-1 py-2.5 px-3 text-xs font-bold rounded-xl bg-teal-600 hover:bg-teal-700 text-white transition-all flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer active:scale-[0.98]"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Detailing</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {visibleCount < filteredDoctors.length && (
          <div ref={loadMoreSentinelRef} className="flex flex-col items-center justify-center py-5 gap-2">
            <p className="text-xs text-slate-500">
              Showing <strong className="text-slate-800">{visibleDoctors.length}</strong> of{' '}
              <strong className="text-slate-800">{filteredDoctors.length}</strong> doctors
            </p>
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => Math.min(prev + 24, filteredDoctors.length))}
              className="px-5 py-2.5 text-xs font-bold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-xl transition-colors cursor-pointer shadow-2xs"
            >
              Load More Doctors ({filteredDoctors.length - visibleDoctors.length} remaining)
            </button>
          </div>
        )}
        </>
      )}

      {/* ========================================================
          ADD / EDIT DOCTOR MODAL (WITH TALUKA & ADDRESS FIELDS)
         ======================================================== */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-3 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-2xl w-full p-5 my-8 max-h-[92vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-teal-600" />
                <h3 className="text-base font-bold text-slate-900">
                  {doctorToEdit ? 'Edit Doctor Profile' : 'Register New Doctor'}
                </h3>
              </div>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="mt-4 space-y-4">
              {/* Doctor Full Name */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Doctor Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dr. Rajesh Sharma"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-none bg-white font-medium"
                />
              </div>

              {/* Specific Doctor Degree Selector (Only specific standard medical degrees) */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <GraduationCap className="w-4 h-4 text-teal-600" />
                    <label className="text-xs font-bold text-slate-800">
                      Doctor Degree
                    </label>
                    <span className="text-[10px] text-slate-500 font-medium">
                      (Select specific degree)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono font-bold text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded">
                      {formData.qualifications || 'None'}
                    </span>
                    {formData.qualifications && (
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, qualifications: '' })}
                        className="text-[11px] text-slate-500 hover:text-rose-600 font-semibold cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                {/* Specific Degree Dropdown + 1-Tap Toggle Chips */}
                <div className="flex flex-wrap gap-1.5">
                  {SPECIFIC_DOCTOR_DEGREES.map((deg) => {
                    const currentDegrees = formData.qualifications
                      ? formData.qualifications.split(',').map((d) => d.trim()).filter(Boolean)
                      : [];
                    const isSelected = currentDegrees.includes(deg);
                    return (
                      <button
                        type="button"
                        key={deg}
                        onClick={() => {
                          const updated = isSelected
                            ? currentDegrees.filter((d) => d !== deg)
                            : [...currentDegrees, deg];
                          setFormData({ ...formData, qualifications: updated.join(', ') });
                        }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer border ${
                          isSelected
                            ? 'bg-teal-600 text-white border-teal-700 shadow-2xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-teal-400 hover:bg-teal-50/50'
                        }`}
                      >
                        {deg}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ========================================================
                  CLINIC PHYSICAL ADDRESS & ALL MAHARASHTRA TALUKAS
                 ======================================================== */}
              <div className="p-4 bg-gradient-to-br from-teal-50/70 via-white to-slate-50 border border-teal-200/90 rounded-xl space-y-3.5 shadow-2xs">
                <div className="flex items-center justify-between pb-2 border-b border-teal-100/80">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-teal-600" />
                    <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                      Clinic Location & Maharashtra Territory
                    </span>
                  </div>
                  <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 border border-teal-200">
                    All Maharashtra Talukas & Address
                  </span>
                </div>

                {/* Clinic / Hospital Name */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                    <Building className="w-3.5 h-3.5 text-teal-600" />
                    Clinic / Hospital / OPD Center Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Sanjeevani Heart & Diabetes Care Center"
                    value={formData.clinicName}
                    onChange={(e) => setFormData({ ...formData, clinicName: e.target.value })}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-none bg-white font-medium"
                  />
                </div>

                {/* Maharashtra District & Taluka Selectors */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {/* District Selection across Maharashtra */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                      <span className="flex items-center gap-1">
                        <Compass className="w-3.5 h-3.5 text-teal-600" />
                        Maharashtra District *
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">36 Districts</span>
                    </label>
                    <select
                      value={formData.district}
                      onChange={(e) => {
                        const newDist = e.target.value;
                        const group = MAHARASHTRA_DISTRICT_GROUPS.find((g) => g.district === newDist);
                        const firstTaluka = group?.talukas[0] || 'Haveli';
                        setFormData({
                          ...formData,
                          district: newDist,
                          city: newDist,
                          taluka: firstTaluka,
                          territory: firstTaluka,
                        });
                      }}
                      className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg bg-white text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
                    >
                      {MAHARASHTRA_DISTRICT_GROUPS.map((group) => (
                        <option key={group.district} value={group.district}>
                          {group.district} ({group.division} Div.)
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Taluka Selection for the selected District + Autocomplete for ALL Talukas */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                      <span className="flex items-center gap-1">
                        <Compass className="w-3.5 h-3.5 text-teal-600" />
                        Assigned Taluka Territory *
                      </span>
                      <span className="text-[10px] text-teal-700 font-mono">All Talukas Active</span>
                    </label>
                    <div className="flex gap-1.5">
                      {/* District-specific talukas dropdown */}
                      <select
                        value={formData.taluka}
                        onChange={(e) => {
                          const val = e.target.value;
                          setFormData({ ...formData, taluka: val, territory: val });
                        }}
                        className="text-xs px-2.5 py-2 border border-slate-200 rounded-lg bg-white text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500 flex-1 min-w-0 cursor-pointer"
                      >
                        {(
                          MAHARASHTRA_DISTRICT_GROUPS.find((g) => g.district === formData.district)?.talukas ||
                          ALL_MAHARASHTRA_TALUKAS
                        ).map((tal) => (
                          <option key={tal} value={tal}>
                            {tal}
                          </option>
                        ))}
                      </select>

                      {/* Direct Search / Type any Maharashtra Taluka input with datalist */}
                      <input
                        type="text"
                        list="all-maharashtra-talukas-list"
                        placeholder="Or search 358 talukas..."
                        value={formData.taluka}
                        onChange={(e) => {
                          const val = e.target.value;
                          const foundDistrict = getDistrictForTaluka(val);
                          setFormData({
                            ...formData,
                            taluka: val,
                            territory: val,
                            ...(foundDistrict ? { district: foundDistrict, city: foundDistrict } : {}),
                          });
                        }}
                        className="text-xs px-2.5 py-2 border border-slate-200 rounded-lg bg-white text-slate-800 flex-1 min-w-0 focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                      <datalist id="all-maharashtra-talukas-list">
                        {ALL_MAHARASHTRA_TALUKAS.map((tal) => (
                          <option key={tal} value={tal} />
                        ))}
                      </datalist>
                    </div>
                  </div>
                </div>

                {/* Quick Popular Pharma Talukas Ribbon */}
                <div className="pt-1">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-bold text-slate-500 uppercase">
                      Popular Detailing Territories:
                    </span>
                    <span className="text-[10px] text-slate-400">1-Tap Select</span>
                  </div>
                  <div className="flex flex-wrap gap-1 max-h-16 overflow-y-auto">
                    {POPULAR_PHARMA_TALUKAS.map((tal) => {
                      const isSelected = formData.taluka === tal;
                      return (
                        <button
                          type="button"
                          key={tal}
                          onClick={() => {
                            const foundDist = getDistrictForTaluka(tal) || formData.district;
                            setFormData({
                              ...formData,
                              taluka: tal,
                              territory: tal,
                              district: foundDist,
                              city: foundDist,
                            });
                          }}
                          className={`px-2 py-0.5 rounded text-[10px] transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-teal-600 text-white font-bold shadow-2xs'
                              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {tal}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Structured Detailed Street Address Fields */}
                <div className="pt-2 border-t border-teal-100/70 space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                      <span>Street Address / Building / Suite / Floor *</span>
                      <span className="text-[10px] text-slate-400">Door & Street</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Suite 204, Second Floor, Phoenix Commercial Complex, Station Road"
                      value={formData.address}
                      onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                      className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-none bg-white"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {/* Landmark / Locality */}
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Prominent Landmark / Locality
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Near Swargate Bus Station, Opp. Civil Hospital"
                        value={formData.landmark}
                        onChange={(e) => setFormData({ ...formData, landmark: e.target.value })}
                        className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-none bg-white"
                      />
                    </div>

                    {/* PIN Code */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Postal PIN Code
                      </label>
                      <input
                        type="text"
                        maxLength={6}
                        placeholder="e.g. 411001"
                        value={formData.pincode}
                        onChange={(e) =>
                          setFormData({ ...formData, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })
                        }
                        className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-none bg-white font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* Live Verified Address Preview Card */}
                <div className="p-2.5 rounded-lg bg-teal-50/80 border border-teal-200/90 text-xs space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-teal-900 font-mono">
                    <span className="flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" />
                      Live Verified Address Preview
                    </span>
                    <span>Maharashtra State</span>
                  </div>
                  <p className="text-xs font-semibold text-slate-800">
                    {formData.clinicName || 'Clinic Name'}
                    {formData.address ? `, ${formData.address}` : ''}
                    {formData.landmark ? `, Near ${formData.landmark}` : ''}
                  </p>
                  <p className="text-[11px] text-teal-800 font-mono">
                    Taluka: <strong className="text-slate-900">{formData.taluka}</strong> · Dist: <strong className="text-slate-900">{formData.district}</strong> · PIN: <strong className="text-slate-900">{formData.pincode || '411001'}</strong>
                  </p>
                </div>
              </div>

              {/* Mobile Contact Number */}
              <div className="p-3 bg-teal-50/60 border border-teal-100 rounded-lg space-y-2">
                <p className="text-[11px] font-semibold text-teal-900 uppercase tracking-wider">
                  Contact Details
                </p>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mobile Number *
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="+91 98201 45890"
                    value={formData.mobileNumber}
                    onChange={(e) =>
                      setFormData({ ...formData, mobileNumber: e.target.value })
                    }
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-none bg-white font-mono"
                  />
                </div>
              </div>

              {/* Visiting Hours & Slot */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Visiting Hours
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 10:30 AM - 01:30 PM"
                    value={formData.visitingHours}
                    onChange={(e) =>
                      setFormData({ ...formData, visitingHours: e.target.value })
                    }
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Preferred Visit Slot
                  </label>
                  <select
                    value={formData.preferredVisitSlot}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        preferredVisitSlot: e.target.value as 'Morning' | 'Afternoon' | 'Evening',
                      })
                    }
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-none bg-white"
                  >
                    <option value="Morning">Morning (09:00 AM - 01:00 PM)</option>
                    <option value="Afternoon">Afternoon (02:00 PM - 05:00 PM)</option>
                    <option value="Evening">Evening (05:00 PM - 09:00 PM)</option>
                  </select>
                </div>
              </div>

              {/* Target Medical Products with Product Name & Images */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                      Target Detailing Products
                    </label>
                    <p className="text-[10px] text-slate-500">
                      Select pharmaceutical products to highlight during OPD calls with this doctor
                    </p>
                  </div>
                  <span className="text-[10px] font-mono text-teal-800 bg-teal-100 font-bold px-2 py-0.5 rounded-full">
                    {formData.preferredProducts.length} Selected
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto p-1">
                  {products.map((prod) => {
                    const isSelected = formData.preferredProducts.includes(prod.brandName);
                    return (
                      <div
                        key={prod.id}
                        onClick={() => {
                          const current = formData.preferredProducts;
                          const updated = isSelected
                            ? current.filter((name) => name !== prod.brandName)
                            : [...current, prod.brandName];
                          setFormData({ ...formData, preferredProducts: updated });
                        }}
                        className={`p-2 rounded-lg border flex items-center gap-2.5 cursor-pointer transition-all ${
                          isSelected
                            ? 'bg-teal-50/90 border-teal-500 ring-1 ring-teal-500/40 shadow-xs'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {/* Product Image Thumbnail */}
                        <div className="w-14 h-12 rounded overflow-hidden shrink-0 border border-slate-200 bg-slate-100">
                          {prod.imageUrl && !isIdbMediaRef(prod.imageUrl) ? (
                            <img
                              src={prod.imageUrl}
                              alt={prod.brandName}
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <ProductCardVisual product={prod} className="w-full h-full text-[7px] p-1" />
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <h4 className="text-xs font-bold text-slate-900 truncate">
                              {prod.brandName}
                            </h4>
                            <div
                              className={`w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 ${
                                isSelected ? 'bg-teal-600 text-white' : 'border border-slate-300 bg-white'
                              }`}
                            >
                              {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                            </div>
                          </div>
                          <p className="text-[10px] text-slate-500 truncate">{prod.genericName}</p>
                          <div className="flex items-center gap-1.5 text-[9px] font-mono text-slate-600 mt-0.5">
                            <span className="font-semibold text-teal-800">{prod.strength}</span>
                            <span>·</span>
                            <span>{prod.dosageForm}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Representative Strategy & Doctor Notes
                </label>
                <textarea
                  rows={2}
                  placeholder="Doctor's prescribing habits, scientific interests, sample preferences..."
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-none"
                />
              </div>

              {/* Modal Buttons */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors shadow-xs cursor-pointer"
                >
                  {doctorToEdit ? 'Save Changes' : 'Create Doctor Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {doctorToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-sm w-full p-5 animate-in fade-in zoom-in-95 duration-150">
            <h3 className="text-sm font-bold text-slate-900">Confirm Doctor Removal</h3>
            <p className="text-xs text-slate-600 mt-2">
              Are you sure you want to remove <span className="font-semibold">{doctorToDelete.name}</span> from your HCP directory? All associated historical detailing logs will be kept.
            </p>
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                onClick={() => setDoctorToDelete(null)}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  onDeleteDoctor(doctorToDelete.id);
                  setDoctorToDelete(null);
                }}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors cursor-pointer"
              >
                Delete Doctor
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Excel Doctor Import Modal */}
      {isExcelImportModalOpen && (
        <ExcelDoctorImportModal
          isOpen={isExcelImportModalOpen}
          onClose={() => setIsExcelImportModalOpen(false)}
          existingDoctors={doctors}
          availableProducts={products}
          onImportDoctors={(imported, mode) => {
            if (onImportDoctors) {
              onImportDoctors(imported, mode);
            } else {
              imported.forEach((doc) => onAddDoctor(doc));
            }
          }}
        />
      )}
    </div>
  );
};
