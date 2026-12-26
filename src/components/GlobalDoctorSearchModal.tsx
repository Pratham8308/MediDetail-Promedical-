import React, { useState, useEffect, useRef, useMemo, useDeferredValue } from 'react';
import {
  Search,
  X,
  Stethoscope,
  Compass,
  Building,
  Phone,
  Play,
  ClipboardCheck,
  Clock,
  Filter,
  Check,
  AlertTriangle,
  ArrowRight,
  CornerDownLeft,
} from 'lucide-react';
import { Doctor, VisitLog } from '../types';

interface GlobalDoctorSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  doctors: Doctor[];
  visits: VisitLog[];
  onSelectDetailing: (doctor: Doctor) => void;
  onSelectCheckIn: (doctor: Doctor) => void;
  userLocation?: any; // kept optional for prop backward compatibility
}

export const GlobalDoctorSearchModal: React.FC<GlobalDoctorSearchModalProps> = ({
  isOpen,
  onClose,
  doctors,
  visits,
  onSelectDetailing,
  onSelectCheckIn,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [slotFilter, setSlotFilter] = useState<'All' | 'Morning' | 'Afternoon' | 'Evening'>('All');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState<number>(0);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const listContainerRef = useRef<HTMLDivElement | null>(null);

  // Auto-focus input when opened & reset state
  useEffect(() => {
    if (isOpen) {
      setSelectedIndex(0);
      const timer = setTimeout(() => {
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }, 50);
      return () => clearTimeout(timer);
    } else {
      setSearchQuery('');
      setSlotFilter('All');
      setOverdueOnly(false);
      setSelectedIndex(0);
    }
  }, [isOpen]);

  // Pre-index days since last visit per doctor in O(visits)
  const daysSinceVisitMap = useMemo(() => {
    const latestTs = new Map<string, number>();
    for (const v of visits) {
      const ts = new Date(v.date).setHours(0, 0, 0, 0);
      if (Number.isNaN(ts)) continue;
      const prev = latestTs.get(v.doctorId);
      if (prev === undefined || ts > prev) {
        latestTs.set(v.doctorId, ts);
      }
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayTs = today.getTime();
    const msPerDay = 1000 * 60 * 60 * 24;

    const daysMap = new Map<string, number>();
    latestTs.forEach((ts, doctorId) => {
      daysMap.set(doctorId, Math.max(0, Math.floor((todayTs - ts) / msPerDay)));
    });
    return daysMap;
  }, [visits]);

  // Smart multi-word search filtering
  const results = useMemo(() => {
    const rawQuery = deferredSearchQuery.trim().toLowerCase();
    const queryTerms = rawQuery ? rawQuery.split(/\s+/).filter(Boolean) : [];

    return doctors.filter((doc) => {
      // Slot filter check
      if (slotFilter !== 'All' && (doc.preferredVisitSlot || 'Morning') !== slotFilter) {
        return false;
      }

      // Overdue filter check in O(1)
      if (overdueOnly) {
        const days = daysSinceVisitMap.get(doc.id);
        const isOverdue = days === undefined || days > 30;
        if (!isOverdue) return false;
      }

      // If no query terms, match based on slot and overdue filters
      if (queryTerms.length === 0) {
        return true;
      }

      const docName = (doc.name || '').toLowerCase();
      const docClinic = (doc.clinicName || '').toLowerCase();
      const docTaluka = (doc.taluka || doc.territory || 'Haveli').toLowerCase();
      const docDistrict = (doc.district || '').toLowerCase();
      const docCity = (doc.city || '').toLowerCase();
      const docAddress = (doc.address || '').toLowerCase();
      const docLandmark = (doc.landmark || '').toLowerCase();
      const docPincode = (doc.pincode || '').toLowerCase();
      const docQualifications = (doc.qualifications || '').toLowerCase();
      const docNotes = (doc.notes || '').toLowerCase();
      const docRawMobile = (doc.mobileNumber || '').toLowerCase();
      const docCleanMobile = docRawMobile.replace(/[^\d]/g, '');
      const preferredBrands = (doc.preferredProducts || []).map((p) => p.toLowerCase());

      // Every search term must match in at least one attribute of the doctor
      return queryTerms.every((term) => {
        const cleanTermNum = term.replace(/[^\d]/g, '');

        return (
          docName.includes(term) ||
          docClinic.includes(term) ||
          docTaluka.includes(term) ||
          docDistrict.includes(term) ||
          docCity.includes(term) ||
          docAddress.includes(term) ||
          docLandmark.includes(term) ||
          docPincode.includes(term) ||
          docQualifications.includes(term) ||
          docNotes.includes(term) ||
          docRawMobile.includes(term) ||
          (cleanTermNum.length > 0 && docCleanMobile.includes(cleanTermNum)) ||
          preferredBrands.some((brand) => brand.includes(term))
        );
      });
    });
  }, [doctors, daysSinceVisitMap, deferredSearchQuery, slotFilter, overdueOnly]);

  // Cap rendered DOM rows to 40 so opening modal or typing never mounts 200+ heavy rows
  const MAX_VISIBLE_RESULTS = 40;
  const visibleResults = useMemo(
    () => results.slice(0, MAX_VISIBLE_RESULTS),
    [results]
  );

  // Adjust selected index when results change
  useEffect(() => {
    setSelectedIndex((prev) => {
      if (visibleResults.length === 0) return 0;
      if (prev >= visibleResults.length) return visibleResults.length - 1;
      return prev;
    });
  }, [visibleResults.length]);

  // Keyboard navigation (ArrowDown, ArrowUp, Enter, Esc)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (visibleResults.length === 0) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => {
          const next = (prev + 1) % visibleResults.length;
          scrollItemIntoView(next);
          return next;
        });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => {
          const next = (prev - 1 + visibleResults.length) % visibleResults.length;
          scrollItemIntoView(next);
          return next;
        });
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const selectedDoc = visibleResults[selectedIndex] || visibleResults[0];
        if (selectedDoc) {
          onSelectDetailing(selectedDoc);
          onClose();
        }
      }
    };

    const scrollItemIntoView = (index: number) => {
      const container = listContainerRef.current;
      if (!container) return;
      const item = container.children[index] as HTMLElement;
      if (item) {
        item.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, visibleResults, selectedIndex, onClose, onSelectDetailing]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 flex items-start justify-center pt-4 sm:pt-10 md:pt-14 p-3 sm:p-5 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] animate-in zoom-in-95 duration-200 gpu-smooth ring-1 ring-slate-900/10"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ========================================================
            ENLARGED & HIGH-CONTRAST SEARCH HEADER
           ======================================================== */}
        <div className="p-4 sm:p-6 border-b border-slate-200 bg-gradient-to-b from-slate-50 to-white space-y-4">
          <div className="relative flex items-center">
            <Search className="w-6 h-6 sm:w-7 sm:h-7 text-teal-600 absolute left-4 sm:left-5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSelectedIndex(0);
              }}
              placeholder="Search doctor, degree, clinic, taluka, mobile, brand..."
              className="w-full pl-13 sm:pl-16 pr-28 sm:pr-32 py-4 sm:py-5 text-base sm:text-xl bg-white border-2 border-slate-200 focus:border-teal-500 rounded-2xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-4 focus:ring-teal-500/20 shadow-sm font-medium transition-all"
            />
            
            <div className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
              {searchQuery && (
                <button
                  onClick={() => {
                    setSearchQuery('');
                    searchInputRef.current?.focus();
                  }}
                  className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl cursor-pointer transition-colors"
                  title="Clear search text"
                >
                  <X className="w-5 h-5" />
                </button>
              )}
              <button
                onClick={onClose}
                className="px-3 py-1.5 text-xs font-mono font-bold text-slate-500 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer transition-colors shadow-2xs border border-slate-200"
                title="Close search modal (Esc)"
              >
                ESC
              </button>
            </div>
          </div>

          {/* Quick Filter Chips (Generous Tablet Touch Targets) */}
          <div className="flex items-center gap-2 overflow-x-auto text-xs sm:text-sm no-scrollbar pt-1">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider shrink-0 flex items-center gap-1 mr-1">
              <Filter className="w-3.5 h-3.5 text-teal-600" />
              Filter By:
            </span>

            {/* All */}
            <button
              onClick={() => {
                setSlotFilter('All');
                setOverdueOnly(false);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                slotFilter === 'All' && !overdueOnly
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              All Doctors ({doctors.length})
            </button>

            {/* Morning Slot */}
            <button
              onClick={() => setSlotFilter(slotFilter === 'Morning' ? 'All' : 'Morning')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                slotFilter === 'Morning'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Morning OPD</span>
            </button>

            {/* Afternoon Slot */}
            <button
              onClick={() => setSlotFilter(slotFilter === 'Afternoon' ? 'All' : 'Afternoon')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                slotFilter === 'Afternoon'
                  ? 'bg-teal-700 text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Afternoon OPD</span>
            </button>

            {/* Evening Slot */}
            <button
              onClick={() => setSlotFilter(slotFilter === 'Evening' ? 'All' : 'Evening')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                slotFilter === 'Evening'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Evening OPD</span>
            </button>

            {/* Overdue (>30d) */}
            <button
              onClick={() => setOverdueOnly(!overdueOnly)}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                overdueOnly
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'bg-rose-50 border border-rose-200 text-rose-800 hover:bg-rose-100'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
              <span>Overdue (&gt;30d)</span>
            </button>
          </div>
        </div>

        {/* ========================================================
            ENLARGED RESULTS LIST WITH INTUITIVE CLICK TARGETS
           ======================================================== */}
        <div
          ref={listContainerRef}
          className="flex-1 overflow-y-auto divide-y divide-slate-100 p-3 sm:p-4 space-y-2"
        >
          {results.length === 0 ? (
            <div className="py-16 sm:py-20 px-6 text-center text-slate-500">
              <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-4 text-slate-400">
                <Search className="w-8 h-8" />
              </div>
              <h3 className="text-lg sm:text-xl font-bold text-slate-900">No matching doctors found</h3>
              <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                No doctor matched &quot;{searchQuery}&quot;. Try checking for spelling or clear active filters.
              </p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSlotFilter('All');
                  setOverdueOnly(false);
                  searchInputRef.current?.focus();
                }}
                className="mt-5 px-5 py-2.5 text-sm font-bold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-xl cursor-pointer transition-colors shadow-2xs"
              >
                Clear All Search Filters
              </button>
            </div>
          ) : (
            visibleResults.map((doc, index) => {
              const daysSinceLastVisit = daysSinceVisitMap.get(doc.id);
              const isOverdue = daysSinceLastVisit === undefined || daysSinceLastVisit > 30;
              const isSelected = index === selectedIndex;
              const docTaluka = doc.taluka || doc.territory || 'Haveli';

              return (
                <div
                  key={doc.id}
                  onClick={() => {
                    onSelectDetailing(doc);
                    onClose();
                  }}
                  className={`p-4 sm:p-5 rounded-2xl transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer group border ${
                    isSelected
                      ? 'bg-teal-50/70 border-teal-400 ring-2 ring-teal-500/30 shadow-md'
                      : 'hover:bg-slate-50 border-slate-100 hover:border-slate-300'
                  }`}
                >
                  {/* Doctor Info */}
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h4 className="text-base sm:text-lg font-black text-slate-900 group-hover:text-teal-900 transition-colors">
                        {doc.name}
                      </h4>
                      {doc.qualifications && (
                        <span className="text-xs font-mono font-bold text-teal-800 bg-teal-50 px-2.5 py-0.5 rounded-lg border border-teal-200">
                          {doc.qualifications}
                        </span>
                      )}
                      {isOverdue && (
                        <span className="text-xs font-bold px-2.5 py-0.5 rounded-lg bg-rose-100 text-rose-800 border border-rose-300 flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3 text-rose-600" />
                          <span>
                            {daysSinceLastVisit === undefined
                              ? 'Overdue (Never visited)'
                              : `Overdue (${daysSinceLastVisit}d)`}
                          </span>
                        </span>
                      )}
                    </div>

                    <p className="text-xs sm:text-sm text-slate-600 flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-slate-800 flex items-center gap-1">
                        <Building className="w-4 h-4 text-slate-400 shrink-0" />
                        <span>{doc.clinicName}</span>
                      </span>
                      <span className="text-slate-300">·</span>
                      <span className="font-bold text-teal-800 flex items-center gap-1">
                        <Compass className="w-4 h-4 text-teal-600 shrink-0" />
                        <span>{docTaluka}</span>
                      </span>
                      {doc.address && (
                        <>
                          <span className="text-slate-300">·</span>
                          <span className="text-slate-500 truncate max-w-sm">{doc.address}</span>
                        </>
                      )}
                    </p>

                    <div className="flex items-center gap-4 text-xs sm:text-sm text-slate-600 flex-wrap">
                      <span className="flex items-center gap-1.5 font-medium">
                        <Clock className="w-4 h-4 text-slate-400" />
                        <span>{doc.preferredVisitSlot} OPD ({doc.visitingHours})</span>
                      </span>
                      {doc.mobileNumber && (
                        <span className="font-mono text-slate-700 flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5 text-slate-400" />
                          <span>{doc.mobileNumber}</span>
                        </span>
                      )}
                    </div>

                    {/* Targeted Brand Tags */}
                    {doc.preferredProducts && doc.preferredProducts.length > 0 && (
                      <div className="flex items-center gap-1.5 pt-1 flex-wrap">
                        <span className="text-xs text-slate-400 font-semibold">Target Brands:</span>
                        {doc.preferredProducts.map((p) => (
                          <span
                            key={p}
                            className="text-xs bg-slate-100 text-slate-800 font-medium px-2.5 py-0.5 rounded-md border border-slate-200"
                          >
                            {p}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Action Buttons (Large min-44px touch targets for tablets) */}
                  <div
                    className="flex items-center gap-2.5 shrink-0 self-end md:self-center"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {doc.mobileNumber && (
                      <a
                        href={`tel:${doc.mobileNumber}`}
                        className="p-3 text-slate-700 hover:text-teal-700 hover:bg-teal-50 border border-slate-200 rounded-xl transition-all cursor-pointer shadow-2xs hover:scale-105"
                        title={`Call Dr. ${doc.name} (${doc.mobileNumber})`}
                      >
                        <Phone className="w-5 h-5 text-teal-700" />
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        onSelectCheckIn(doc);
                        onClose();
                      }}
                      className="px-4 py-3 text-xs sm:text-sm font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl transition-colors flex items-center gap-2 cursor-pointer shadow-2xs hover:scale-105 active:scale-95"
                      title="Log a clinic visit for this doctor"
                    >
                      <ClipboardCheck className="w-4 h-4 text-slate-600" />
                      <span>Log Call</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onSelectDetailing(doc);
                        onClose();
                      }}
                      className="px-5 py-3 text-xs sm:text-sm font-extrabold text-white bg-teal-600 hover:bg-teal-700 rounded-xl transition-all flex items-center gap-2 cursor-pointer shadow-md hover:scale-105 active:scale-95"
                      title="Start visual e-Detailing presentation"
                    >
                      <Play className="w-4 h-4 fill-current text-white" />
                      <span>Detail Doctor</span>
                      <ArrowRight className="w-4 h-4 text-teal-200 hidden sm:inline" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
          {results.length > visibleResults.length && (
            <div className="py-3 text-center text-xs text-slate-500">
              Showing top <strong className="text-slate-800">{visibleResults.length}</strong> of{' '}
              <strong className="text-slate-800">{results.length}</strong> matches — type more to narrow down.
            </div>
          )}
        </div>

        {/* ========================================================
            MODAL FOOTER (KEYBOARD SHORTCUTS & RESULTS COUNTER)
           ======================================================== */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between text-xs sm:text-sm text-slate-600 gap-2">
          <div className="flex items-center gap-2">
            <span>
              Found <strong className="text-slate-900 font-bold">{results.length}</strong> doctor
              {results.length === 1 ? '' : 's'}
            </span>
            {searchQuery && (
              <span className="text-slate-400">
                matching &quot;<span className="text-teal-800 font-semibold">{searchQuery}</span>&quot;
              </span>
            )}
          </div>

          <div className="hidden sm:flex items-center gap-3 text-xs text-slate-500">
            <span className="flex items-center gap-1">
              <kbd className="font-mono bg-white px-2 py-0.5 rounded border border-slate-200 shadow-2xs text-slate-700 font-bold">↑</kbd>
              <kbd className="font-mono bg-white px-2 py-0.5 rounded border border-slate-200 shadow-2xs text-slate-700 font-bold">↓</kbd>
              <span>to navigate</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="font-mono bg-white px-2 py-0.5 rounded border border-slate-200 shadow-2xs text-slate-700 font-bold flex items-center gap-0.5">
                <CornerDownLeft className="w-3 h-3" />
                <span>Enter</span>
              </kbd>
              <span>to detail</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="font-mono bg-white px-2 py-0.5 rounded border border-slate-200 shadow-2xs text-slate-700 font-bold">Esc</kbd>
              <span>to close</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
