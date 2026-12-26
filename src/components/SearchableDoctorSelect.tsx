import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Search,
  X,
  Stethoscope,
  Compass,
  Check,
  ChevronDown,
  Target,
  Clock,
} from 'lucide-react';
import { Doctor } from '../types';

interface SearchableDoctorSelectProps {
  doctors: Doctor[];
  selectedDoctorId: string;
  onSelectDoctor: (doctor: Doctor) => void;
  disabled?: boolean;
  label?: string;
  placeholder?: string;
  userLocation?: any; // kept optional for backward prop compatibility
}

export const SearchableDoctorSelect: React.FC<SearchableDoctorSelectProps> = ({
  doctors,
  selectedDoctorId,
  onSelectDoctor,
  disabled = false,
  label = 'Select Doctor',
  placeholder = 'Search doctor by name, degree, taluka, clinic...',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [tierFilter, setTierFilter] = useState<'All' | 'Tier A' | 'Tier B' | 'Tier C'>('All');
  const [slotFilter, setSlotFilter] = useState<'All' | 'Morning' | 'Afternoon' | 'Evening'>('All');
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const selectedDoctor = useMemo(() => {
    return doctors.find((d) => d.id === selectedDoctorId) || doctors[0];
  }, [doctors, selectedDoctorId]);

  // Focus search input when dropdown opens
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    } else {
      setSearchQuery('');
      setTierFilter('All');
      setSlotFilter('All');
    }
  }, [isOpen]);

  // Click outside to close
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Filter doctors
  const filteredDoctors = useMemo(() => {
    return doctors.filter((doc) => {
      const q = searchQuery.toLowerCase().trim();
      const matchQuery =
        !q ||
        doc.name.toLowerCase().includes(q) ||
        (doc.qualifications || '').toLowerCase().includes(q) ||
        (doc.taluka || doc.territory || '').toLowerCase().includes(q) ||
        doc.clinicName.toLowerCase().includes(q) ||
        doc.address.toLowerCase().includes(q) ||
        doc.mobileNumber.toLowerCase().includes(q) ||
        (doc.preferredProducts || []).some((p) => p.toLowerCase().includes(q));

      const matchTier = tierFilter === 'All' || doc.tier === tierFilter;
      const matchSlot = slotFilter === 'All' || doc.preferredVisitSlot === slotFilter;

      return matchQuery && matchTier && matchSlot;
    });
  }, [doctors, searchQuery, tierFilter, slotFilter]);

  return (
    <div className="relative w-full" ref={dropdownRef}>
      {label && (
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-xs md:text-sm font-semibold text-slate-700 flex items-center gap-1.5">
            <Stethoscope className="w-4 h-4 text-teal-600" />
            <span>{label}</span>
          </label>
          <span className="text-xs font-mono text-slate-400">
            {doctors.length} Doctors
          </span>
        </div>
      )}

      {/* Selected Doctor Trigger Card - Sized for Tablet Touch */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full text-left p-3 md:p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 shadow-2xs gpu-smooth ${
          disabled
            ? 'opacity-60 cursor-not-allowed bg-slate-50 border-slate-200'
            : isOpen
            ? 'bg-teal-50/50 border-teal-500 ring-2 ring-teal-400/20'
            : 'bg-white hover:bg-slate-50 border-slate-200 cursor-pointer active:scale-[0.99]'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 md:w-10 md:h-10 rounded-lg bg-teal-100 text-teal-800 flex items-center justify-center font-bold text-xs md:text-sm shrink-0 border border-teal-200">
            {selectedDoctor?.name.replace('Dr. ', '').slice(0, 2).toUpperCase() || 'DR'}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-xs md:text-sm text-slate-900 truncate">
                {selectedDoctor?.name}
              </span>
              {selectedDoctor?.qualifications && (
                <span className="text-[11px] font-mono font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                  {selectedDoctor.qualifications}
                </span>
              )}
              <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                {selectedDoctor?.tier}
              </span>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-500 truncate mt-1">
              <span className="truncate">{selectedDoctor?.clinicName}</span>
              <span>·</span>
              <span className="text-teal-700 font-medium shrink-0 flex items-center gap-0.5">
                <Compass className="w-3.5 h-3.5" />
                {selectedDoctor?.taluka || selectedDoctor?.territory || 'Haveli'}
              </span>
              <span>·</span>
              <span className="flex items-center gap-1 text-slate-600">
                <Clock className="w-3 h-3 text-slate-400" />
                {selectedDoctor?.preferredVisitSlot || 'Morning'}
              </span>
            </div>
          </div>
        </div>

        <ChevronDown
          className={`w-5 h-5 text-slate-400 shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-teal-600' : ''
          }`}
        />
      </button>

      {/* Dropdown Popover */}
      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-2 z-50 bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 gpu-smooth">
          {/* Search Bar Input */}
          <div className="p-3.5 border-b border-slate-100 bg-slate-50/80 space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={placeholder}
                className="w-full text-xs md:text-sm pl-10 pr-9 py-2.5 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500 shadow-2xs"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 rounded-md hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Quick Filter Ribbon */}
            <div className="flex items-center justify-between gap-1 overflow-x-auto text-xs pt-0.5 no-scrollbar">
              {/* Tier Filter */}
              <div className="flex items-center gap-1 shrink-0">
                <span className="text-slate-400 text-[10px] font-semibold uppercase mr-0.5">Tier:</span>
                {(['All', 'Tier A', 'Tier B', 'Tier C'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTierFilter(t)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                      tierFilter === t
                        ? 'bg-teal-700 text-white shadow-2xs'
                        : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              {/* Slot Filter */}
              <div className="flex items-center gap-1 shrink-0">
                <span className="text-slate-400 text-[10px] font-semibold uppercase mr-0.5">OPD:</span>
                {(['All', 'Morning', 'Evening'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSlotFilter(s)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                      slotFilter === s
                        ? 'bg-slate-900 text-white shadow-2xs'
                        : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Results List - Tablet Touch Friendly */}
          <div className="max-h-[300px] md:max-h-[360px] overflow-y-auto divide-y divide-slate-100 p-1.5">
            {filteredDoctors.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 space-y-1">
                <p className="font-semibold text-slate-700 text-sm">No doctors match your search</p>
                <p className="text-xs">Try clearing query or filters to view all doctors</p>
              </div>
            ) : (
              filteredDoctors.map((doc) => {
                const isSelected = doc.id === selectedDoctorId;

                return (
                  <div
                    key={doc.id}
                    onClick={() => {
                      onSelectDoctor(doc);
                      setIsOpen(false);
                    }}
                    className={`p-3 md:p-3.5 rounded-xl transition-all flex items-center justify-between gap-3 cursor-pointer ${
                      isSelected
                        ? 'bg-teal-50 text-teal-900 border border-teal-200/80 shadow-2xs'
                        : 'hover:bg-slate-50 text-slate-800 active:scale-[0.99]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-xs md:text-sm text-slate-900">{doc.name}</span>
                        {doc.qualifications && (
                          <span className="text-[11px] font-mono font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                            {doc.qualifications}
                          </span>
                        )}
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-bold border border-slate-200">
                          {doc.tier}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-slate-500 mt-1 truncate">
                        <span className="font-medium text-slate-700 truncate">{doc.clinicName}</span>
                        <span>·</span>
                        <span className="text-teal-700 font-medium shrink-0 flex items-center gap-1">
                          <Compass className="w-3.5 h-3.5 text-teal-600" />
                          {doc.taluka || doc.territory || 'Haveli'}
                        </span>
                        <span>·</span>
                        <span className="flex items-center gap-1 text-slate-600">
                          <Clock className="w-3 h-3 text-slate-400" />
                          {doc.preferredVisitSlot}
                        </span>
                      </div>

                      {/* Targeted Products badges */}
                      {doc.preferredProducts && doc.preferredProducts.length > 0 && (
                        <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                          <Target className="w-3 h-3 text-teal-600 shrink-0" />
                          {doc.preferredProducts.map((p, pIdx) => (
                            <span
                              key={pIdx}
                              className="text-[10px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200"
                            >
                              {p}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {isSelected && (
                      <div className="w-6 h-6 rounded-full bg-teal-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                        <Check className="w-3.5 h-3.5" />
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
