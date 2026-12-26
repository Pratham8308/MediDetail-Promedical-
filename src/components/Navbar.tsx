import React from 'react';
import { Stethoscope, Search, Database } from 'lucide-react';

export type ActiveTab = 'detailing' | 'doctors' | 'products' | 'visits' | 'analytics';

interface NavbarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  onOpenDetailing?: () => void;
  onOpenSearchModal?: () => void;
  onOpenBackupModal?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onTabChange,
  onOpenDetailing,
  onOpenSearchModal,
  onOpenBackupModal,
}) => {
  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-3 sm:px-5 flex items-center justify-between gap-2 lg:gap-4 h-14 bg-[#124255]">
        {/* Zone 1: Oasis Biotech Corporate Brand Logo */}
        <button
          onClick={() => onTabChange('detailing')}
          className="text-base font-bold tracking-tight text-slate-900 hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer"
          title="Oasis Biotech - MediDetail Pro"
        >
          <img
            src="/logo.png"
            alt="Oasis Biotech"
            className="h-7 sm:h-8 w-auto max-w-[130px] sm:max-w-[155px] object-contain"
          />
          <span className="hidden 2xl:inline-block text-xs font-semibold px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200">
            MediDetail Pro
          </span>
        </button>

        {/* Zone 2: Navigation Links (Segmented Text Controls) */}
        <nav className="hidden md:flex items-center gap-0.5 lg:gap-1 text-xs font-medium text-slate-600 min-w-0">
          <button
            onClick={() => (onOpenDetailing ? onOpenDetailing() : onTabChange('detailing'))}
            title="Open Visual Detailing in a new window"
            className={`px-2.5 py-1.5 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'detailing'
                ? 'text-teal-900 bg-teal-50/80 font-semibold'
                : 'hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            Visual Detailing
          </button>

          <button
            onClick={() => onTabChange('doctors')}
            className={`px-2.5 py-1.5 rounded-md transition-colors relative flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeTab === 'doctors'
                ? 'text-teal-900 bg-teal-50/80 font-semibold'
                : 'hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Stethoscope className="w-3.5 h-3.5 shrink-0" />
            <span>Doctors</span>
          </button>

          <button
            onClick={() => onTabChange('products')}
            className={`px-2.5 py-1.5 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'products'
                ? 'text-teal-900 bg-teal-50/80 font-semibold'
                : 'hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            Products
          </button>

          <button
            onClick={() => onTabChange('visits')}
            className={`px-2.5 py-1.5 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'visits'
                ? 'text-teal-900 bg-teal-50/80 font-semibold'
                : 'hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            Visits &amp; DCR
          </button>

          <button
            onClick={() => onTabChange('analytics')}
            className={`px-2.5 py-1.5 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'analytics'
                ? 'text-teal-900 bg-teal-50/80 font-semibold'
                : 'hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <span className="hidden lg:inline">Territory </span>Analytics
          </button>
        </nav>

        {/* Zone 3: Actions (Search + Backup & Restore) */}
        <div className="flex items-center gap-1.5 lg:gap-2 shrink-0">
          {onOpenSearchModal && (
            <button
              onClick={onOpenSearchModal}
              className="px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-teal-900 bg-slate-100 hover:bg-slate-200/90 border border-slate-200/90 hover:border-teal-400 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs group whitespace-nowrap"
              title="Search and filter doctors (Ctrl+K)"
            >
              <Search className="w-4 h-4 text-teal-600 group-hover:scale-110 transition-transform shrink-0" />
              <span className="text-slate-700 font-semibold">Search<span className="hidden lg:inline"> Doctors</span></span>
              <kbd className="hidden xl:inline-block font-mono text-[10px] bg-white px-1.5 py-0.5 rounded border border-slate-200 text-slate-500 shadow-2xs">
                ⌘K
              </kbd>
            </button>
          )}

          {onOpenBackupModal && (
            <button
              onClick={onOpenBackupModal}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-teal-800 bg-slate-50 hover:bg-teal-50/70 border border-slate-200 hover:border-teal-300 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs group whitespace-nowrap"
              title="Backup and Restore your doctor data & visit reports"
            >
              <Database className="w-3.5 h-3.5 text-teal-600 group-hover:scale-110 transition-transform shrink-0" />
              <span className="hidden xl:inline font-medium">Backup &amp; Restore</span>
              <span className="hidden sm:inline xl:hidden font-medium">Backup</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile / Tablet Navigation Sub-Bar */}
      <div className="md:hidden flex items-center justify-between border-t border-slate-100 px-4 py-2 bg-slate-50 overflow-x-auto text-xs font-medium text-slate-600 gap-3">
        <img src="/logo.png" alt="Oasis Biotech" className="h-5 w-auto object-contain shrink-0" />
        {onOpenSearchModal && (
          <button
            onClick={onOpenSearchModal}
            className="whitespace-nowrap shrink-0 px-3 py-1 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors"
          >
            <Search className="w-4 h-4 text-teal-700" />
            <span>Search</span>
          </button>
        )}
        {onOpenBackupModal && (
          <button
            onClick={onOpenBackupModal}
            className="whitespace-nowrap shrink-0 text-slate-700 hover:text-teal-700 font-semibold flex items-center gap-1 cursor-pointer"
            title="Backup & Restore data"
          >
            <Database className="w-3.5 h-3.5 text-teal-600" />
            <span>Backup</span>
          </button>
        )}
        <button
          onClick={() => (onOpenDetailing ? onOpenDetailing() : onTabChange('detailing'))}
          title="Open Visual Detailing in a new window"
          className={`whitespace-nowrap shrink-0 ${activeTab === 'detailing' ? 'text-teal-700 font-bold' : ''}`}
        >
          e-Detailing
        </button>
        <button
          onClick={() => onTabChange('doctors')}
          className={`whitespace-nowrap shrink-0 ${activeTab === 'doctors' ? 'text-teal-700 font-bold' : ''}`}
        >
          Doctors
        </button>
        <button
          onClick={() => onTabChange('products')}
          className={`whitespace-nowrap shrink-0 ${activeTab === 'products' ? 'text-teal-700 font-bold' : ''}`}
        >
          Products
        </button>
        <button
          onClick={() => onTabChange('visits')}
          className={`whitespace-nowrap shrink-0 ${activeTab === 'visits' ? 'text-teal-700 font-bold' : ''}`}
        >
          Visits
        </button>
        <button
          onClick={() => onTabChange('analytics')}
          className={`whitespace-nowrap shrink-0 ${activeTab === 'analytics' ? 'text-teal-700 font-bold' : ''}`}
        >
          Analytics
        </button>
      </div>
    </header>
  );
};
