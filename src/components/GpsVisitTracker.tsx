import React, { useState, useEffect, useMemo } from 'react';
import {
  Clock,
  Play,
  Search,
  Filter,
  Calendar,
  Building,
  Phone,
  Compass,
  Plus,
  Minus,
  ClipboardCheck,
  RotateCcw,
  X,
  ArrowUpDown,
} from 'lucide-react';
import { Doctor, MedicalProduct, VisitLog } from '../types';
import { SearchableDoctorSelect } from './SearchableDoctorSelect';

interface GpsVisitTrackerProps {
  doctors: Doctor[];
  products: MedicalProduct[];
  visits: VisitLog[];
  onSaveVisit: (visit: VisitLog) => void;
  onOpenDetailing: (doctor: Doctor) => void;
  userLocation?: any; // kept optional for prop backward compatibility
  onRefreshLocation?: () => void; // kept optional for prop backward compatibility
}

export const GpsVisitTracker: React.FC<GpsVisitTrackerProps> = ({
  doctors,
  products,
  visits,
  onSaveVisit,
  onOpenDetailing,
}) => {
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>(doctors[0]?.id || '');
  const [activeCheckInDoc, setActiveCheckInDoc] = useState<Doctor | null>(null);
  const [checkInTime, setCheckInTime] = useState<Date | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // In-visit inputs
  const [selectedProductsDetailed, setSelectedProductsDetailed] = useState<string[]>([
    products[0]?.brandName || 'CardioVas 40',
  ]);
  const [samplesDistributed, setSamplesDistributed] = useState<number>(2);
  const [visitNotes, setVisitNotes] = useState('');
  const [interestLevel, setInterestLevel] = useState<'High' | 'Moderate' | 'Low'>('High');

  // Filter states for Target Doctor Roster
  const [rosterFilter, setRosterFilter] = useState<
    'All' | 'Morning' | 'Afternoon' | 'Evening' | 'Visited Today' | 'Pending'
  >('All');
  const [rosterSearch, setRosterSearch] = useState('');
  const [rosterTaluka, setRosterTaluka] = useState<string>('All');
  const [rosterProduct, setRosterProduct] = useState<string>('All');

  // Filter states for Daily Call Report (DCR) Logs
  const [historySearch, setHistorySearch] = useState('');
  const [dcrDateRange, setDcrDateRange] = useState<
    'all' | 'today' | '7d' | '30d' | 'month' | 'custom'
  >('all');
  const [dcrDateFrom, setDcrDateFrom] = useState('');
  const [dcrDateTo, setDcrDateTo] = useState('');
  const [dcrDoctorFilter, setDcrDoctorFilter] = useState<string>('All');
  const [dcrTalukaFilter, setDcrTalukaFilter] = useState<string>('All');
  const [dcrProductFilter, setDcrProductFilter] = useState<string>('All');
  const [dcrInterestFilter, setDcrInterestFilter] = useState<'All' | 'High' | 'Moderate' | 'Low'>('All');
  const [dcrSamplesFilter, setDcrSamplesFilter] = useState<'All' | 'WithSamples' | 'NoSamples'>('All');
  const [dcrSortBy, setDcrSortBy] = useState<'newest' | 'oldest' | 'duration' | 'samples'>('newest');

  // Active visit timer
  useEffect(() => {
    let interval: any = null;
    if (activeCheckInDoc && checkInTime) {
      interval = setInterval(() => {
        setElapsedSeconds(Math.floor((Date.now() - checkInTime.getTime()) / 1000));
      }, 1000);
    } else {
      setElapsedSeconds(0);
    }
    return () => clearInterval(interval);
  }, [activeCheckInDoc, checkInTime]);

  const selectedDoctor = useMemo(() => {
    return doctors.find((d) => d.id === selectedDoctorId) || doctors[0];
  }, [doctors, selectedDoctorId]);

  const handleStartCheckIn = (doc: Doctor) => {
    setActiveCheckInDoc(doc);
    setSelectedDoctorId(doc.id);
    setCheckInTime(new Date());
    setElapsedSeconds(0);
    setVisitNotes('');
    if (doc.preferredProducts && doc.preferredProducts.length > 0) {
      setSelectedProductsDetailed(doc.preferredProducts);
    } else if (products.length > 0) {
      setSelectedProductsDetailed([products[0].brandName]);
    }
  };

  const handleCheckOut = () => {
    if (!activeCheckInDoc || !checkInTime) return;

    const now = new Date();
    const duration = Math.max(elapsedSeconds, 60);

    const newVisit: VisitLog = {
      id: `visit-${Date.now()}`,
      doctorId: activeCheckInDoc.id,
      doctorName: activeCheckInDoc.name,
      clinicName: activeCheckInDoc.clinicName,
      clinicAddress: activeCheckInDoc.address,
      date: now.toISOString().split('T')[0],
      checkInTime: checkInTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      checkOutTime: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      durationSeconds: duration,
      repLatitude: activeCheckInDoc.latitude,
      repLongitude: activeCheckInDoc.longitude,
      clinicLatitude: activeCheckInDoc.latitude,
      clinicLongitude: activeCheckInDoc.longitude,
      distanceMeters: 0,
      isLocationVerified: true,
      productsDetailed: selectedProductsDetailed.map((pName) => ({
        productId: products.find((p) => p.brandName === pName)?.id || 'p-1',
        productName: pName,
        feedback: visitNotes || 'Routine detailing call completed.',
        interestLevel: interestLevel,
      })),
      samplesDistributed:
        samplesDistributed > 0
          ? [
              {
                productId: products[0]?.id || 'p-1',
                productName: selectedProductsDetailed[0] || products[0]?.brandName || 'Sample Unit',
                quantity: samplesDistributed,
                batchNumber: `BAT-2026-${Math.floor(1000 + Math.random() * 9000)}`,
              },
            ]
          : [],
      detailingNotes: visitNotes || 'Detailing session completed with doctor engagement.',
      status: 'Completed',
    };

    onSaveVisit(newVisit);
    setActiveCheckInDoc(null);
    setCheckInTime(null);
  };

  // O(1) lookup maps for doctors and today's visited doctors
  const todayIso = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, []);

  const doctorById = useMemo(() => {
    const map = new Map<string, Doctor>();
    for (const doc of doctors) {
      map.set(doc.id, doc);
    }
    return map;
  }, [doctors]);

  const visitedTodayDoctorIds = useMemo(() => {
    const set = new Set<string>();
    for (const v of visits) {
      if (v.date === todayIso) {
        set.add(v.doctorId);
      }
    }
    return set;
  }, [visits, todayIso]);

  const getVisitTaluka = (visit: VisitLog): string => {
    const doc = doctorById.get(visit.doctorId);
    return (doc?.taluka || doc?.territory || '').trim();
  };

  // Dynamic filter option lists
  const availableTalukas = useMemo(() => {
    const set = new Set<string>();
    for (const doc of doctors) {
      const t = (doc.taluka || doc.territory || '').trim();
      if (t) set.add(t);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [doctors]);

  const availableProductNames = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      if (p.brandName) set.add(p.brandName);
    }
    for (const v of visits) {
      for (const item of v.productsDetailed) {
        if (item.productName) set.add(item.productName);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [products, visits]);

  const dcrDoctorOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const v of visits) {
      if (v.doctorId && v.doctorName) {
        map.set(v.doctorId, v.doctorName);
      }
    }
    for (const d of doctors) {
      if (!map.has(d.id)) {
        map.set(d.id, d.name);
      }
    }
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [visits, doctors]);

  const hasActiveRosterFilters =
    rosterFilter !== 'All' ||
    rosterSearch.trim() !== '' ||
    rosterTaluka !== 'All' ||
    rosterProduct !== 'All';

  const resetRosterFilters = () => {
    setRosterFilter('All');
    setRosterSearch('');
    setRosterTaluka('All');
    setRosterProduct('All');
  };

  // Filtered doctor roster for tablet list
  const filteredRoster = useMemo(() => {
    const q = rosterSearch.toLowerCase().trim();
    return doctors.filter((doc) => {
      const docTaluka = (doc.taluka || doc.territory || '').trim();
      const matchSearch =
        !q ||
        doc.name.toLowerCase().includes(q) ||
        (doc.qualifications || '').toLowerCase().includes(q) ||
        doc.clinicName.toLowerCase().includes(q) ||
        docTaluka.toLowerCase().includes(q) ||
        (doc.preferredProducts || []).some((p) => p.toLowerCase().includes(q));

      const matchFilter =
        rosterFilter === 'All' ||
        (rosterFilter === 'Morning' && doc.preferredVisitSlot === 'Morning') ||
        (rosterFilter === 'Afternoon' && doc.preferredVisitSlot === 'Afternoon') ||
        (rosterFilter === 'Evening' && doc.preferredVisitSlot === 'Evening') ||
        (rosterFilter === 'Visited Today' && visitedTodayDoctorIds.has(doc.id)) ||
        (rosterFilter === 'Pending' && !visitedTodayDoctorIds.has(doc.id));

      const matchTaluka = rosterTaluka === 'All' || docTaluka === rosterTaluka;
      const matchProduct =
        rosterProduct === 'All' || (doc.preferredProducts || []).includes(rosterProduct);

      return matchSearch && matchFilter && matchTaluka && matchProduct;
    });
  }, [doctors, rosterSearch, rosterFilter, rosterTaluka, rosterProduct, visitedTodayDoctorIds]);

  const activeDcrFilterCount = useMemo(() => {
    let count = 0;
    if (historySearch.trim()) count++;
    if (dcrDateRange !== 'all') count++;
    if (dcrDoctorFilter !== 'All') count++;
    if (dcrTalukaFilter !== 'All') count++;
    if (dcrProductFilter !== 'All') count++;
    if (dcrInterestFilter !== 'All') count++;
    if (dcrSamplesFilter !== 'All') count++;
    return count;
  }, [
    historySearch,
    dcrDateRange,
    dcrDoctorFilter,
    dcrTalukaFilter,
    dcrProductFilter,
    dcrInterestFilter,
    dcrSamplesFilter,
  ]);

  const resetDcrFilters = () => {
    setHistorySearch('');
    setDcrDateRange('all');
    setDcrDateFrom('');
    setDcrDateTo('');
    setDcrDoctorFilter('All');
    setDcrTalukaFilter('All');
    setDcrProductFilter('All');
    setDcrInterestFilter('All');
    setDcrSamplesFilter('All');
    setDcrSortBy('newest');
  };

  // Filtered and sorted DCR Visit Logs
  const filteredVisits = useMemo(() => {
    const q = historySearch.toLowerCase().trim();
    const now = new Date();
    const formatLocalIso = (dt: Date) => {
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, '0');
      const d = String(dt.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    };

    const sevenDaysAgoIso = formatLocalIso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6));
    const thirtyDaysAgoIso = formatLocalIso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29));
    const monthStartIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;

    const matched = visits.filter((v) => {
      const visitTaluka = getVisitTaluka(v);

      if (q) {
        const inDoctor = v.doctorName.toLowerCase().includes(q);
        const inClinic = v.clinicName.toLowerCase().includes(q);
        const inAddress = (v.clinicAddress || '').toLowerCase().includes(q);
        const inTaluka = visitTaluka.toLowerCase().includes(q);
        const inNotes = (v.detailingNotes || '').toLowerCase().includes(q);
        const inProducts = v.productsDetailed.some((p) => p.productName.toLowerCase().includes(q));
        if (!inDoctor && !inClinic && !inAddress && !inTaluka && !inNotes && !inProducts) {
          return false;
        }
      }

      // Date range filter
      if (dcrDateRange === 'today' && v.date !== todayIso) return false;
      if (dcrDateRange === '7d' && v.date < sevenDaysAgoIso) return false;
      if (dcrDateRange === '30d' && v.date < thirtyDaysAgoIso) return false;
      if (dcrDateRange === 'month' && v.date < monthStartIso) return false;
      if (dcrDateRange === 'custom') {
        if (dcrDateFrom && v.date < dcrDateFrom) return false;
        if (dcrDateTo && v.date > dcrDateTo) return false;
      }

      if (dcrDoctorFilter !== 'All' && v.doctorId !== dcrDoctorFilter) return false;
      if (dcrTalukaFilter !== 'All' && visitTaluka !== dcrTalukaFilter) return false;

      if (
        dcrProductFilter !== 'All' &&
        !v.productsDetailed.some((p) => p.productName === dcrProductFilter)
      ) {
        return false;
      }

      if (
        dcrInterestFilter !== 'All' &&
        !v.productsDetailed.some((p) => p.interestLevel === dcrInterestFilter)
      ) {
        return false;
      }

      const totalSamples = v.samplesDistributed.reduce((sum, s) => sum + s.quantity, 0);
      if (dcrSamplesFilter === 'WithSamples' && totalSamples <= 0) return false;
      if (dcrSamplesFilter === 'NoSamples' && totalSamples > 0) return false;

      return true;
    });

    const sorted = [...matched];
    sorted.sort((a, b) => {
      if (dcrSortBy === 'oldest') {
        const cmp = a.date.localeCompare(b.date);
        return cmp !== 0 ? cmp : (a.checkInTime || '').localeCompare(b.checkInTime || '');
      }
      if (dcrSortBy === 'duration') {
        return b.durationSeconds - a.durationSeconds;
      }
      if (dcrSortBy === 'samples') {
        const sA = a.samplesDistributed.reduce((sum, s) => sum + s.quantity, 0);
        const sB = b.samplesDistributed.reduce((sum, s) => sum + s.quantity, 0);
        return sB - sA;
      }
      // newest first
      const cmp = b.date.localeCompare(a.date);
      return cmp !== 0 ? cmp : (b.checkInTime || '').localeCompare(a.checkInTime || '');
    });

    return sorted;
  }, [
    visits,
    doctorById,
    todayIso,
    historySearch,
    dcrDateRange,
    dcrDateFrom,
    dcrDateTo,
    dcrDoctorFilter,
    dcrTalukaFilter,
    dcrProductFilter,
    dcrInterestFilter,
    dcrSamplesFilter,
    dcrSortBy,
  ]);

  const filteredDcrSummary = useMemo(() => {
    let totalDurationSec = 0;
    let totalSamples = 0;
    for (const v of filteredVisits) {
      totalDurationSec += v.durationSeconds || 0;
      for (const s of v.samplesDistributed) {
        totalSamples += s.quantity || 0;
      }
    }
    return {
      totalMinutes: Math.round(totalDurationSec / 60),
      totalSamples,
    };
  }, [filteredVisits]);

  const callsTodayCount = useMemo(
    () => visits.filter((v) => v.date === todayIso).length,
    [visits, todayIso]
  );

  // Quick preset feedback notes
  const quickNotePresets = [
    'Committed prescription support for core brand',
    'Requested additional clinical trial literature',
    'Inquired on dosage adjustments for geriatric patients',
    'Samples distributed; scheduled next week follow-up',
    'Very positive response during visual presentation',
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto gpu-smooth">
      {/* Tablet Header & Metrics Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 md:p-6 rounded-2xl border border-slate-200/90 shadow-2xs">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
              Doctor Call & DCR Terminal
            </h2>
            <span className="text-xs font-mono font-semibold px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
              Tablet Mode
            </span>
          </div>
          <p className="text-xs md:text-sm text-slate-500 mt-1">
            Conduct in-clinic product detailing, dispense physician samples, and log Daily Call Reports instantly.
          </p>
        </div>

        {/* Quick KPI stats for tablet */}
        <div className="flex items-center gap-3">
          <div className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-center min-w-[92px]">
            <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Calls Today</span>
            <span className="text-base font-bold text-slate-900 font-mono tabular-nums">{callsTodayCount}</span>
          </div>

          <div className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-center min-w-[92px]">
            <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Total DCRs</span>
            <span className="text-base font-bold text-slate-900 font-mono tabular-nums">{visits.length}</span>
          </div>

          <div className="px-3.5 py-2 rounded-xl bg-teal-50 border border-teal-200 text-center min-w-[92px]">
            <span className="text-[10px] uppercase font-bold text-teal-700 block tracking-wider">HCP Roster</span>
            <span className="text-base font-bold text-teal-900 font-mono tabular-nums">{doctors.length}</span>
          </div>
        </div>
      </div>

      {/* Active Check-In Session Banner (Sticky when active) */}
      {activeCheckInDoc && (
        <div className="bg-gradient-to-r from-teal-700 via-teal-800 to-slate-900 rounded-2xl p-5 md:p-6 text-white shadow-xl animate-in fade-in zoom-in-95 duration-200 gpu-smooth border border-teal-600/30">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="px-2.5 py-0.5 rounded text-[11px] font-mono font-bold bg-teal-400/20 text-teal-200 uppercase tracking-wider border border-teal-400/30">
                  Active In-Clinic Detailing Call
                </span>
                <span className="text-xs text-teal-200/80 font-mono">
                  Started at {checkInTime?.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              <h3 className="text-xl md:text-2xl font-bold tracking-tight">{activeCheckInDoc.name}</h3>
              <p className="text-xs md:text-sm text-teal-100 flex items-center gap-2">
                <Building className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                <span>{activeCheckInDoc.clinicName}</span>
                <span>·</span>
                <Compass className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                <span>{activeCheckInDoc.taluka || activeCheckInDoc.territory || 'Haveli'}</span>
              </p>
            </div>

            <div className="flex items-center gap-5">
              <div className="text-right bg-white/10 px-4 py-2.5 rounded-xl border border-white/10">
                <span className="text-xs text-teal-200 block font-medium">Call Duration</span>
                <span className="text-2xl md:text-3xl font-mono font-bold text-white tabular-nums tracking-tight">
                  {Math.floor(elapsedSeconds / 60)}m {String(elapsedSeconds % 60).padStart(2, '0')}s
                </span>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  onClick={() => onOpenDetailing(activeCheckInDoc)}
                  className="px-4 py-3 text-xs md:text-sm font-bold rounded-xl bg-teal-400 hover:bg-teal-300 text-slate-950 transition-all flex items-center gap-2 shadow-md cursor-pointer active:scale-[0.98]"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Open Visual Aid Slides</span>
                </button>

                <button
                  onClick={handleCheckOut}
                  className="px-4 py-3 text-xs md:text-sm font-bold rounded-xl bg-white hover:bg-slate-100 text-slate-900 transition-all cursor-pointer shadow-md active:scale-[0.98]"
                >
                  Complete Call
                </button>
              </div>
            </div>
          </div>

          {/* Quick Tablet Detailing Call Inputs */}
          <div className="mt-5 pt-5 border-t border-white/15 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            {/* Products Detailed */}
            <div className="space-y-1.5">
              <label className="block text-teal-200 font-semibold">
                Products Presented
              </label>
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                {products.map((p) => {
                  const isChecked = selectedProductsDetailed.includes(p.brandName);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        if (isChecked) {
                          if (selectedProductsDetailed.length > 1) {
                            setSelectedProductsDetailed(selectedProductsDetailed.filter((x) => x !== p.brandName));
                          }
                        } else {
                          setSelectedProductsDetailed([...selectedProductsDetailed, p.brandName]);
                        }
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer border ${
                        isChecked
                          ? 'bg-teal-400 text-slate-950 border-teal-300 font-bold'
                          : 'bg-white/10 text-white border-white/20 hover:bg-white/20'
                      }`}
                    >
                      {p.brandName}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Samples Distributed */}
            <div className="space-y-1.5">
              <label className="block text-teal-200 font-semibold">
                Physician Samples Dispensed
              </label>
              <div className="flex items-center gap-2 bg-white/10 p-2 rounded-xl border border-white/15">
                <button
                  type="button"
                  onClick={() => setSamplesDistributed((prev) => Math.max(0, prev - 1))}
                  className="w-8 h-8 rounded-lg bg-white/20 hover:bg-white/30 text-white font-bold flex items-center justify-center cursor-pointer transition-colors"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono text-base font-bold text-white px-2">
                  {samplesDistributed} units
                </span>
                <button
                  type="button"
                  onClick={() => setSamplesDistributed((prev) => prev + 1)}
                  className="w-8 h-8 rounded-lg bg-white/20 hover:bg-white/30 text-white font-bold flex items-center justify-center cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSamplesDistributed((prev) => prev + 5)}
                  className="px-2 py-1 rounded-md bg-teal-400 text-slate-950 font-bold text-[11px] ml-auto cursor-pointer"
                >
                  +5
                </button>
              </div>
            </div>

            {/* Doctor Interest Level */}
            <div className="space-y-1.5">
              <label className="block text-teal-200 font-semibold">
                Doctor Reaction & Interest
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['High', 'Moderate', 'Low'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setInterestLevel(lvl)}
                    className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer text-center ${
                      interestLevel === lvl
                        ? lvl === 'High'
                          ? 'bg-emerald-400 text-slate-950'
                          : lvl === 'Moderate'
                          ? 'bg-amber-300 text-slate-950'
                          : 'bg-rose-400 text-slate-950'
                        : 'bg-white/10 text-white hover:bg-white/20'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Call Feedback Notes & Presets */}
          <div className="mt-4 pt-4 border-t border-white/15 space-y-2">
            <label className="block text-teal-200 font-semibold text-xs">
              Doctor Feedback & Follow-up Commitment
            </label>
            <div className="flex flex-wrap gap-1.5">
              {quickNotePresets.map((preset, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setVisitNotes((prev) => (prev ? `${prev}. ${preset}` : preset));
                  }}
                  className="px-2.5 py-1 text-[11px] rounded-lg bg-white/10 hover:bg-white/20 text-teal-100 border border-white/10 transition-colors cursor-pointer"
                >
                  + {preset}
                </button>
              ))}
            </div>
            <textarea
              rows={2}
              value={visitNotes}
              onChange={(e) => setVisitNotes(e.target.value)}
              placeholder="Type specific prescription queries, objections handled, or patient feedback..."
              className="w-full text-xs p-2.5 rounded-xl bg-white/10 border border-white/20 text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-teal-300"
            />
          </div>
        </div>
      )}

      {/* Main Tablet Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column (5 Cols on Tablet Landscape): Doctor Call Planner & Quick Roster */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs space-y-4 flex flex-col">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm md:text-base font-bold text-slate-900">Target Doctor Roster</h3>
              <p className="text-xs text-slate-500">Select doctor to start detailing or log a call.</p>
            </div>
            <span className="text-xs font-mono font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
              {filteredRoster.length} Doctors
            </span>
          </div>

          {/* Quick Filter Bar */}
          <div className="space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={rosterSearch}
                onChange={(e) => setRosterSearch(e.target.value)}
                placeholder="Search doctor, clinic, taluka, brand..."
                className="w-full text-xs pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              {rosterSearch && (
                <button
                  type="button"
                  onClick={() => setRosterSearch('')}
                  aria-label="Clear roster search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer p-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 text-xs">
              {(['All', 'Morning', 'Afternoon', 'Evening', 'Visited Today', 'Pending'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setRosterFilter(tab)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    rosterFilter === tab
                      ? 'bg-slate-900 text-white shadow-2xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tab === 'Morning' || tab === 'Afternoon' || tab === 'Evening' ? `${tab} OPD` : tab}
                </button>
              ))}
            </div>

            {/* Territory & Target Brand Roster Filters */}
            <div className="grid grid-cols-2 gap-2">
              <select
                value={rosterTaluka}
                onChange={(e) => setRosterTaluka(e.target.value)}
                aria-label="Filter roster by taluka"
                className="w-full text-xs px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
              >
                <option value="All">All Talukas</option>
                {availableTalukas.map((taluka) => (
                  <option key={taluka} value={taluka}>
                    {taluka}
                  </option>
                ))}
              </select>

              <select
                value={rosterProduct}
                onChange={(e) => setRosterProduct(e.target.value)}
                aria-label="Filter roster by target brand"
                className="w-full text-xs px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
              >
                <option value="All">All Target Brands</option>
                {availableProductNames.map((brand) => (
                  <option key={brand} value={brand}>
                    {brand}
                  </option>
                ))}
              </select>
            </div>

            {hasActiveRosterFilters && (
              <div className="flex items-center justify-between text-[11px] text-slate-500 pt-0.5">
                <span className="font-mono tabular-nums">
                  {filteredRoster.length} of {doctors.length} doctors shown
                </span>
                <button
                  type="button"
                  onClick={resetRosterFilters}
                  className="text-teal-700 hover:text-teal-900 font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>
            )}
          </div>

          {/* Doctor List (Tablet Touch-friendly Cards) */}
          <div className="flex-1 overflow-y-auto max-h-[480px] space-y-2 pr-1 divide-y divide-slate-100">
            {filteredRoster.length === 0 ? (
              <div className="py-10 px-4 text-center text-slate-400 space-y-2">
                <Filter className="w-6 h-6 mx-auto text-slate-300" />
                <p className="text-xs font-semibold text-slate-600">No doctors match your roster filters</p>
                <button
                  type="button"
                  onClick={resetRosterFilters}
                  className="px-3 py-1.5 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors cursor-pointer"
                >
                  Reset Roster Filters
                </button>
              </div>
            ) : (
              filteredRoster.map((doc) => {
                const isSelected = selectedDoctorId === doc.id;
                const isCheckedIn = activeCheckInDoc?.id === doc.id;
                const isVisitedToday = visitedTodayDoctorIds.has(doc.id);

                return (
                  <div
                    key={doc.id}
                    onClick={() => setSelectedDoctorId(doc.id)}
                    className={`p-3.5 rounded-xl list-contain tap-bounce transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'bg-teal-50/80 border border-teal-200 shadow-2xs ring-1 ring-teal-400/20'
                        : 'hover:bg-slate-50 border border-transparent'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-xs md:text-sm font-bold text-slate-900 truncate">{doc.name}</h4>
                        {doc.qualifications && (
                          <span className="text-[11px] font-mono text-teal-700 font-semibold">
                            {doc.qualifications}
                          </span>
                        )}
                        {isCheckedIn && (
                          <span className="text-[11px] font-semibold text-emerald-700">
                            · In Call
                          </span>
                        )}
                        {!isCheckedIn && isVisitedToday && (
                          <span className="text-[11px] font-semibold text-teal-700">
                            · Visited Today
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-500 truncate flex items-center gap-1">
                        <Building className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="truncate">{doc.clinicName}</span>
                        <span>·</span>
                        <span className="text-teal-700 font-medium">{doc.taluka || doc.territory || 'Haveli'}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleStartCheckIn(doc);
                        }}
                        disabled={isCheckedIn}
                        className="px-3 py-1.5 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 rounded-lg transition-all shadow-2xs flex items-center gap-1 cursor-pointer active:scale-[0.98]"
                        title="Start call with this doctor"
                      >
                        <ClipboardCheck className="w-3.5 h-3.5" />
                        <span>{isCheckedIn ? 'Active' : 'Start Call'}</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column (7 Cols on Tablet Landscape): Selected Doctor Call Terminal */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 p-5 md:p-6 shadow-2xs flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
              <div>
                <h3 className="text-sm md:text-base font-bold text-slate-900">Clinic Call Terminal</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Detailed doctor profile, presentation launcher, and DCR log.
                </p>
              </div>

              {selectedDoctor && (
                <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 border border-teal-200">
                  {selectedDoctor.preferredVisitSlot} OPD
                </span>
              )}
            </div>

            {/* Searchable Doctor Selection Dropdown */}
            <SearchableDoctorSelect
              doctors={doctors}
              selectedDoctorId={selectedDoctorId}
              onSelectDoctor={(doc) => setSelectedDoctorId(doc.id)}
              label="Switch Selected Doctor"
              placeholder="Search by doctor name, degree, clinic, taluka..."
            />

            {/* Selected Doctor Detailed Profile Card */}
            {selectedDoctor && (
              <div className="p-4 md:p-5 bg-slate-50/80 rounded-2xl border border-slate-200/80 space-y-3 text-xs md:text-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h4 className="text-base font-bold text-slate-900">{selectedDoctor.name}</h4>
                    {selectedDoctor.qualifications && (
                      <p className="text-teal-700 font-mono font-semibold text-xs mt-0.5">
                        {selectedDoctor.qualifications}
                      </p>
                    )}
                  </div>

                  <span className="px-2.5 py-1 rounded-md bg-amber-100 text-amber-900 font-bold font-mono text-xs border border-amber-200">
                    {selectedDoctor.tier}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs text-slate-600 pt-2 border-t border-slate-200/60">
                  <p className="flex items-center gap-1.5">
                    <Building className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="font-medium text-slate-800 truncate">{selectedDoctor.clinicName}</span>
                  </p>
                  <p className="flex items-center gap-1.5 text-teal-800 font-semibold">
                    <Compass className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                    <span>Taluka Territory: {selectedDoctor.taluka || selectedDoctor.territory || 'Haveli'}</span>
                  </p>
                  <p className="flex items-start gap-1.5 md:col-span-2">
                    <span className="text-slate-400 font-medium">Address:</span>
                    <span className="text-slate-700">{selectedDoctor.address}</span>
                  </p>
                  <p className="flex items-center gap-1.5 font-mono">
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{selectedDoctor.mobileNumber}</span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{selectedDoctor.visitingHours}</span>
                  </p>
                </div>

                {/* Targeted Products */}
                {selectedDoctor.preferredProducts && selectedDoctor.preferredProducts.length > 0 && (
                  <div className="pt-2 border-t border-slate-200/60 space-y-1">
                    <span className="text-[11px] text-slate-400 font-medium block">Targeted Product Lines:</span>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedDoctor.preferredProducts.map((p) => (
                        <span
                          key={p}
                          className="px-2 py-0.5 rounded-md bg-white text-slate-800 border border-slate-200 text-xs font-semibold shadow-2xs"
                        >
                          {p}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Action Launchers (Sized for Tablet Touch) */}
          <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              onClick={() => handleStartCheckIn(selectedDoctor)}
              disabled={activeCheckInDoc?.id === selectedDoctor.id}
              className="py-3 px-4 text-xs md:text-sm font-bold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 disabled:pointer-events-none rounded-xl transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer active:scale-[0.98]"
            >
              <ClipboardCheck className="w-4 h-4" />
              <span>
                {activeCheckInDoc?.id === selectedDoctor.id
                  ? 'Call Currently Active'
                  : 'Start Clinic Call'}
              </span>
            </button>

            <button
              onClick={() => onOpenDetailing(selectedDoctor)}
              className="py-3 px-4 text-xs md:text-sm font-bold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
            >
              <Play className="w-4 h-4 text-teal-600 fill-current" />
              <span>Launch Visual Aid Slides</span>
            </button>
          </div>
        </div>
      </div>

      {/* Past Visit Logs & DCR Section */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 md:p-6 shadow-2xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-base md:text-lg font-bold text-slate-900">
              Daily Call Report (DCR) Logs
            </h3>
            <p className="text-xs text-slate-500">
              Verified record of completed detailing calls, products presented, and samples dispensed.
            </p>
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto">
            <div className="relative flex-1 md:min-w-[260px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Search doctor, clinic, brand, notes..."
                className="w-full text-xs pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              {historySearch && (
                <button
                  type="button"
                  onClick={() => setHistorySearch('')}
                  aria-label="Clear DCR search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer p-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {activeDcrFilterCount > 0 && (
              <button
                type="button"
                onClick={resetDcrFilters}
                className="px-3 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-xl transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset ({activeDcrFilterCount})</span>
              </button>
            )}
          </div>
        </div>

        {/* DCR Comprehensive Filter Toolbar */}
        <div className="bg-slate-50/80 border border-slate-200/80 rounded-xl p-3.5 space-y-3">
          {/* Row 1: Date Range Presets + Custom Date Pickers */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 shrink-0">
                <Calendar className="w-3.5 h-3.5 text-teal-600" />
                <span>Date:</span>
              </span>
              <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
                {(
                  [
                    { id: 'all', label: 'All Dates' },
                    { id: 'today', label: 'Today' },
                    { id: '7d', label: 'Last 7 Days' },
                    { id: '30d', label: 'Last 30 Days' },
                    { id: 'month', label: 'This Month' },
                    { id: 'custom', label: 'Custom Range' },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setDcrDateRange(preset.id)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      dcrDateRange === preset.id
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {dcrDateRange === 'custom' && (
              <div className="flex items-center gap-2 text-xs">
                <label className="flex items-center gap-1.5 text-slate-600 font-medium">
                  <span>From</span>
                  <input
                    type="date"
                    value={dcrDateFrom}
                    onChange={(e) => setDcrDateFrom(e.target.value)}
                    className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </label>
                <label className="flex items-center gap-1.5 text-slate-600 font-medium">
                  <span>To</span>
                  <input
                    type="date"
                    value={dcrDateTo}
                    onChange={(e) => setDcrDateTo(e.target.value)}
                    className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </label>
              </div>
            )}
          </div>

          {/* Row 2: Multi-Facet Dropdown Filters + Sort */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2">
            <select
              value={dcrDoctorFilter}
              onChange={(e) => setDcrDoctorFilter(e.target.value)}
              aria-label="Filter DCR by doctor"
              className="w-full text-xs px-2.5 py-2 bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
            >
              <option value="All">All Doctors</option>
              {dcrDoctorOptions.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.name}
                </option>
              ))}
            </select>

            <select
              value={dcrTalukaFilter}
              onChange={(e) => setDcrTalukaFilter(e.target.value)}
              aria-label="Filter DCR by taluka"
              className="w-full text-xs px-2.5 py-2 bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
            >
              <option value="All">All Talukas</option>
              {availableTalukas.map((taluka) => (
                <option key={taluka} value={taluka}>
                  {taluka}
                </option>
              ))}
            </select>

            <select
              value={dcrProductFilter}
              onChange={(e) => setDcrProductFilter(e.target.value)}
              aria-label="Filter DCR by product presented"
              className="w-full text-xs px-2.5 py-2 bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
            >
              <option value="All">All Products</option>
              {availableProductNames.map((brand) => (
                <option key={brand} value={brand}>
                  {brand}
                </option>
              ))}
            </select>

            <select
              value={dcrInterestFilter}
              onChange={(e) => setDcrInterestFilter(e.target.value as 'All' | 'High' | 'Moderate' | 'Low')}
              aria-label="Filter DCR by doctor reaction"
              className="w-full text-xs px-2.5 py-2 bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
            >
              <option value="All">All Reactions</option>
              <option value="High">High Interest</option>
              <option value="Moderate">Moderate Interest</option>
              <option value="Low">Low Interest</option>
            </select>

            <select
              value={dcrSamplesFilter}
              onChange={(e) => setDcrSamplesFilter(e.target.value as 'All' | 'WithSamples' | 'NoSamples')}
              aria-label="Filter DCR by samples dispensed"
              className="w-full text-xs px-2.5 py-2 bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
            >
              <option value="All">All Sample Status</option>
              <option value="WithSamples">With Samples Given</option>
              <option value="NoSamples">No Samples Given</option>
            </select>

            <div className="relative">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={dcrSortBy}
                onChange={(e) => setDcrSortBy(e.target.value as 'newest' | 'oldest' | 'duration' | 'samples')}
                aria-label="Sort DCR logs"
                className="w-full text-xs pl-8 pr-2.5 py-2 bg-white border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
              >
                <option value="newest">Sort: Newest First</option>
                <option value="oldest">Sort: Oldest First</option>
                <option value="duration">Sort: Longest Call</option>
                <option value="samples">Sort: Most Samples</option>
              </select>
            </div>
          </div>

          {/* Row 3: Clean Unboxed Filtered Summary Metadata */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums">
              <span>
                Showing <strong className="text-slate-900">{filteredVisits.length}</strong> of {visits.length} calls
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span>
                Total Duration: <strong className="text-slate-900">{filteredDcrSummary.totalMinutes} min</strong>
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span>
                Samples Dispensed: <strong className="text-slate-900">{filteredDcrSummary.totalSamples} units</strong>
              </span>
            </div>

            {activeDcrFilterCount > 0 && (
              <button
                type="button"
                onClick={resetDcrFilters}
                className="text-teal-700 hover:text-teal-900 font-semibold cursor-pointer"
              >
                Clear all filters
              </button>
            )}
          </div>
        </div>

        {filteredVisits.length === 0 ? (
          <div className="p-8 text-center text-slate-400 space-y-2">
            <ClipboardCheck className="w-8 h-8 mx-auto text-slate-300" />
            {visits.length === 0 ? (
              <>
                <p className="font-semibold text-slate-600 text-sm">No recorded doctor visits yet</p>
                <p className="text-xs">Start a clinic call to record your first interaction.</p>
              </>
            ) : (
              <>
                <p className="font-semibold text-slate-600 text-sm">No DCR logs match your current filters</p>
                <p className="text-xs">Try adjusting the date range, taluka, product, or reaction filter.</p>
                <button
                  type="button"
                  onClick={resetDcrFilters}
                  className="mt-2 px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors cursor-pointer"
                >
                  Reset Filters
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-semibold uppercase text-[10px] tracking-wider border-y border-slate-200">
                <tr>
                  <th className="py-3 px-3">Date &amp; Time</th>
                  <th className="py-3 px-3">Doctor</th>
                  <th className="py-3 px-3">Clinic &amp; Taluka</th>
                  <th className="py-3 px-3">Duration</th>
                  <th className="py-3 px-3">Products Presented</th>
                  <th className="py-3 px-3">Samples Given</th>
                  <th className="py-3 px-3">Reaction &amp; Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredVisits.map((visit) => {
                  const visitTaluka = getVisitTaluka(visit);
                  const primaryReaction = visit.productsDetailed[0]?.interestLevel;
                  const sampleTotal = visit.samplesDistributed.reduce((sum, s) => sum + s.quantity, 0);

                  return (
                    <tr key={visit.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {visit.date}
                        <span className="block text-[10px] text-slate-400">{visit.checkInTime}</span>
                      </td>
                      <td className="py-3 px-3">
                        <span className="font-bold text-slate-900 block whitespace-nowrap">{visit.doctorName}</span>
                      </td>
                      <td className="py-3 px-3 text-slate-600">
                        <span className="font-medium text-slate-800 block truncate max-w-[190px]">
                          {visit.clinicName}
                        </span>
                        <span className="text-[11px] text-slate-400 truncate max-w-[190px] block">
                          {visitTaluka ? `${visitTaluka} · ` : ''}
                          {visit.clinicAddress}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums font-bold text-slate-800 whitespace-nowrap">
                        {Math.round(visit.durationSeconds / 60)} min
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-slate-700 font-medium leading-relaxed max-w-[220px]">
                          {visit.productsDetailed.map((p) => p.productName).join(' · ') || '—'}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums font-bold text-slate-700 whitespace-nowrap">
                        {sampleTotal} units
                      </td>
                      <td className="py-3 px-3 text-slate-600 max-w-[230px]" title={visit.detailingNotes}>
                        {primaryReaction && (
                          <span
                            className={`text-[11px] font-semibold block ${
                              primaryReaction === 'High'
                                ? 'text-emerald-700'
                                : primaryReaction === 'Moderate'
                                ? 'text-amber-700'
                                : 'text-rose-700'
                            }`}
                          >
                            {primaryReaction} Interest
                          </span>
                        )}
                        <span className="block truncate">{visit.detailingNotes}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
