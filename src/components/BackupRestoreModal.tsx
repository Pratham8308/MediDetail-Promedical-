import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Database,
  Download,
  Upload,
  HardDrive,
  FileJson,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  FileSpreadsheet,
  Calendar,
  Stethoscope,
  Pill,
  ClipboardList,
  Sparkles,
  ArrowRight
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { Doctor, MedicalProduct, VisitLog } from '../types';
import {
  AppBackupData,
  generateAppBackup,
  downloadBackupFile,
  parseBackupFile,
  restoreAppBackup,
  calculateStorageUsage,
} from '../utils/storage';

interface BackupRestoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  doctors: Doctor[];
  products: MedicalProduct[];
  visits: VisitLog[];
  onDataRestored: () => void;
  onResetFactoryData: () => void;
}

export const BackupRestoreModal: React.FC<BackupRestoreModalProps> = ({
  isOpen,
  onClose,
  doctors,
  products,
  visits,
  onDataRestored,
  onResetFactoryData,
}) => {
  const [activeTab, setActiveTab] = useState<'backup' | 'restore'>('backup');
  const [storageStats, setStorageStats] = useState({
    usedBytes: 0,
    usedKb: 0,
    doctorCount: doctors.length,
    productCount: products.length,
    visitCount: visits.length,
  });

  // Restore states
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [parsedBackup, setParsedBackup] = useState<AppBackupData | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');
  const [restoreSuccess, setRestoreSuccess] = useState<{
    doctors: number;
    products: number;
    visits: number;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setStorageStats(calculateStorageUsage());
      setRestoreSuccess(null);
      setSelectedFile(null);
      setParsedBackup(null);
      setParseError(null);
    }
  }, [isOpen, doctors, products, visits]);

  if (!isOpen) return null;

  // Handle Backup Download (includes full hydrated 4K product images)
  const handleDownloadBackup = () => {
    const backup = generateAppBackup({ doctors, products, visits });
    downloadBackupFile(backup);
  };

  // Export Doctors to Excel / CSV
  const handleExportDoctorsExcel = () => {
    try {
      const exportRows = doctors.map((doc, idx) => ({
        '#': idx + 1,
        'Doctor Name': doc.name,
        'Degrees': doc.qualifications || '',
        'Mobile Number': doc.mobileNumber,
        'Clinic / Hospital': doc.clinicName,
        'Taluka / Territory': doc.taluka || doc.territory || 'Pune',
        'Tier': doc.tier || 'Tier A',
        'Address': doc.address,
        'City': doc.city,
        'Visiting Hours': doc.visitingHours,
        'Preferred Slot': doc.preferredVisitSlot,
        'Target Products': (doc.preferredProducts || []).join(', '),
        'Notes': doc.notes || '',
      }));

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(exportRows);
      XLSX.utils.book_append_sheet(wb, ws, 'Doctors_Directory');
      const dateStr = new Date().toISOString().split('T')[0];
      XLSX.writeFile(wb, `Oasis_Biotech_Doctors_${dateStr}.xlsx`);
    } catch (err) {
      console.error('Failed to export doctors:', err);
    }
  };

  // Export Visits / DCR to Excel / CSV
  const handleExportVisitsExcel = () => {
    try {
      const exportRows = visits.map((v, idx) => ({
        '#': idx + 1,
        'Visit Date': v.date,
        'Check-In Time': v.checkInTime || 'N/A',
        'Check-Out Time': v.checkOutTime || 'N/A',
        'Doctor Name': v.doctorName,
        'Clinic / Hospital': v.clinicName,
        'Clinic Address': v.clinicAddress,
        'Duration (Minutes)': Math.round((v.durationSeconds / 60) * 10) / 10,
        'Products Detailed': (v.productsDetailed || []).map((p) => p.productName).join(', ') || 'None',
        'Samples Provided': (v.samplesDistributed || [])
          .map((s) => `${s.productName} (Qty: ${s.quantity})`)
          .join('; ') || 'None',
        'Detailing Notes': v.detailingNotes || 'None',
        'GPS Verified': v.isLocationVerified ? 'Verified' : 'Manual',
        'Rep Latitude': v.repLatitude || 'N/A',
        'Rep Longitude': v.repLongitude || 'N/A',
        'Distance to Clinic (Meters)': v.distanceMeters ?? 'N/A',
      }));

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(exportRows);
      XLSX.utils.book_append_sheet(wb, ws, 'Daily_Call_Reports');
      const dateStr = new Date().toISOString().split('T')[0];
      XLSX.writeFile(wb, `Oasis_Biotech_DCR_Visits_${dateStr}.xlsx`);
    } catch (err) {
      console.error('Failed to export visits:', err);
    }
  };

  // Handle File Upload for Restore
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    setParseError(null);
    setRestoreSuccess(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const res = parseBackupFile(text);
      if (res.valid && res.backup) {
        setParsedBackup(res.backup);
      } else {
        setParsedBackup(null);
        setParseError(res.error || 'Failed to parse backup file');
      }
    };
    reader.onerror = () => {
      setParseError('Failed to read the selected file.');
    };
    reader.readAsText(file);
  };

  // Perform Restore
  const handleExecuteRestore = () => {
    if (!parsedBackup) return;

    const res = restoreAppBackup(parsedBackup, restoreMode);
    if (res.success) {
      setRestoreSuccess({
        doctors: res.doctorsCount,
        products: res.productsCount,
        visits: res.visitsCount,
      });
      setParsedBackup(null);
      setSelectedFile(null);
      onDataRestored();
    } else {
      setParseError('Failed to restore data. Please check browser storage permissions.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 bg-linear-to-r from-teal-50/70 via-white to-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-xs">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">Database Backup & Restore</h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-100 text-teal-800">
                  Offline Storage
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Safeguard your doctors list, OPD visit logs, and field reports locally.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Current Storage Summary Stats Bar */}
        <div className="bg-slate-50/90 px-6 py-3 border-b border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div className="bg-white p-2.5 rounded-lg border border-slate-200 shadow-2xs">
            <div className="flex items-center justify-center gap-1.5 text-slate-500 text-[11px] font-medium">
              <Stethoscope className="w-3.5 h-3.5 text-teal-600" />
              <span>Doctors</span>
            </div>
            <div className="text-base font-bold text-slate-900 mt-0.5">
              {doctors.length}
            </div>
          </div>

          <div className="bg-white p-2.5 rounded-lg border border-slate-200 shadow-2xs">
            <div className="flex items-center justify-center gap-1.5 text-slate-500 text-[11px] font-medium">
              <ClipboardList className="w-3.5 h-3.5 text-indigo-600" />
              <span>Visit Logs</span>
            </div>
            <div className="text-base font-bold text-slate-900 mt-0.5">
              {visits.length}
            </div>
          </div>

          <div className="bg-white p-2.5 rounded-lg border border-slate-200 shadow-2xs">
            <div className="flex items-center justify-center gap-1.5 text-slate-500 text-[11px] font-medium">
              <Pill className="w-3.5 h-3.5 text-emerald-600" />
              <span>Products</span>
            </div>
            <div className="text-base font-bold text-slate-900 mt-0.5">
              {products.length}
            </div>
          </div>

          <div className="bg-white p-2.5 rounded-lg border border-slate-200 shadow-2xs">
            <div className="flex items-center justify-center gap-1.5 text-slate-500 text-[11px] font-medium">
              <HardDrive className="w-3.5 h-3.5 text-amber-600" />
              <span>Footprint</span>
            </div>
            <div className="text-base font-bold text-slate-900 mt-0.5">
              {storageStats.usedKb} KB
            </div>
          </div>
        </div>

        {/* Tabs: Create Backup vs. Restore Backup */}
        <div className="flex border-b border-slate-200 bg-white px-6 gap-6">
          <button
            onClick={() => {
              setActiveTab('backup');
              setParseError(null);
            }}
            className={`py-3 text-xs font-semibold border-b-2 flex items-center gap-2 cursor-pointer transition-colors ${
              activeTab === 'backup'
                ? 'border-teal-600 text-teal-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Download className="w-4 h-4" />
            <span>Create & Download Backup</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('restore');
              setRestoreSuccess(null);
            }}
            className={`py-3 text-xs font-semibold border-b-2 flex items-center gap-2 cursor-pointer transition-colors ${
              activeTab === 'restore'
                ? 'border-teal-600 text-teal-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Upload className="w-4 h-4" />
            <span>Restore Backup File</span>
          </button>
        </div>

        {/* Content Area */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {activeTab === 'backup' && (
            <div className="space-y-5">
              {/* Main JSON Backup Card */}
              <div className="p-5 rounded-xl border border-teal-200 bg-teal-50/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <FileJson className="w-5 h-5 text-teal-700" />
                    <h3 className="text-sm font-bold text-slate-900">
                      Complete Oasis Biotech System Backup (.JSON)
                    </h3>
                  </div>
                  <p className="text-xs text-slate-600 max-w-md">
                    Exports all {doctors.length} doctors, {visits.length} logged field calls, and product details into a single secure file. You can restore this on any device or tablet.
                  </p>
                </div>

                <button
                  onClick={handleDownloadBackup}
                  className="px-4 py-2.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold rounded-lg shadow-xs transition-colors flex items-center gap-2 shrink-0 cursor-pointer tap-bounce"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Backup (.json)</span>
                </button>
              </div>

              {/* Excel Exports */}
              <div>
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2.5">
                  Spreadsheet Exports (Excel / CSV)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition-colors flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                        <FileSpreadsheet className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-slate-800">Doctors Directory</div>
                        <div className="text-[11px] text-slate-500">{doctors.length} Doctors with Taluka & Mobiles</div>
                      </div>
                    </div>
                    <button
                      onClick={handleExportDoctorsExcel}
                      className="px-2.5 py-1 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md transition-colors cursor-pointer"
                      title="Download as Excel"
                    >
                      Export .xlsx
                    </button>
                  </div>

                  <div className="p-3.5 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition-colors flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                        <FileSpreadsheet className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-slate-800">DCR Visit Logs</div>
                        <div className="text-[11px] text-slate-500">{visits.length} Visit Calls & GPS logs</div>
                      </div>
                    </div>
                    <button
                      onClick={handleExportVisitsExcel}
                      className="px-2.5 py-1 text-xs font-medium text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-md transition-colors cursor-pointer"
                      title="Download as Excel"
                    >
                      Export .xlsx
                    </button>
                  </div>
                </div>
              </div>

              {/* Information Note */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-slate-800">Field Advice:</span> We recommend downloading a backup every weekend or before clearing your browser cache. You can save the JSON file to your tablet files, send it via WhatsApp, or email it to your manager.
                </div>
              </div>
            </div>
          )}

          {activeTab === 'restore' && (
            <div className="space-y-5">
              {/* Success Notification */}
              {restoreSuccess && (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-2">
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    <span>Database Restored Successfully!</span>
                  </div>
                  <p className="text-xs text-emerald-800">
                    Your local database has been updated with {restoreSuccess.doctors} doctors, {restoreSuccess.visits} visit logs, and {restoreSuccess.products} products.
                  </p>
                </div>
              )}

              {/* Upload Dropzone */}
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-300 hover:border-teal-500 bg-slate-50/60 hover:bg-teal-50/30 rounded-xl p-6 text-center cursor-pointer transition-colors group"
                >
                  <div className="w-12 h-12 mx-auto rounded-full bg-slate-100 group-hover:bg-teal-100 text-slate-500 group-hover:text-teal-600 flex items-center justify-center transition-colors mb-3">
                    <Upload className="w-6 h-6" />
                  </div>
                  <div className="text-sm font-bold text-slate-800 group-hover:text-teal-800">
                    Click to browse and select a .JSON backup file
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Select a previously exported file (e.g., <code className="text-slate-700 bg-slate-200/70 px-1 py-0.5 rounded">medidetail-backup-*.json</code>)
                  </div>
                </div>
              </div>

              {/* Error Message */}
              {parseError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold">Unable to load backup:</span> {parseError}
                  </div>
                </div>
              )}

              {/* Backup File Inspection Preview */}
              {parsedBackup && (
                <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-4 shadow-2xs">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <FileJson className="w-4 h-4 text-teal-600" />
                      <span className="text-xs font-bold text-slate-800">
                        {selectedFile?.name || 'Backup Snapshot'}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500">
                      {new Date(parsedBackup.exportDate).toLocaleDateString()} · v{parsedBackup.version}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2 rounded-lg bg-teal-50 border border-teal-100">
                      <div className="text-xs text-teal-700 font-medium">Doctors</div>
                      <div className="text-sm font-bold text-teal-900">
                        {parsedBackup.data.doctors.length}
                      </div>
                    </div>
                    <div className="p-2 rounded-lg bg-indigo-50 border border-indigo-100">
                      <div className="text-xs text-indigo-700 font-medium">Visits</div>
                      <div className="text-sm font-bold text-indigo-900">
                        {parsedBackup.data.visits.length}
                      </div>
                    </div>
                    <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-100">
                      <div className="text-xs text-emerald-700 font-medium">Products</div>
                      <div className="text-sm font-bold text-emerald-900">
                        {parsedBackup.data.products.length}
                      </div>
                    </div>
                  </div>

                  {/* Mode Selection */}
                  <div className="space-y-2 pt-1">
                    <div className="text-xs font-bold text-slate-700">Choose Restore Method:</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <label
                        className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-colors ${
                          restoreMode === 'merge'
                            ? 'border-teal-500 bg-teal-50/50 text-teal-900 font-medium'
                            : 'border-slate-200 hover:border-slate-300 text-slate-700'
                        }`}
                      >
                        <input
                          type="radio"
                          name="restoreMode"
                          checked={restoreMode === 'merge'}
                          onChange={() => setRestoreMode('merge')}
                          className="mt-0.5 accent-teal-600"
                        />
                        <div className="text-xs">
                          <span className="font-bold block">Merge with existing</span>
                          <span className="text-[11px] text-slate-500">
                            Combines records; keeps current visits and updates existing doctors.
                          </span>
                        </div>
                      </label>

                      <label
                        className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-colors ${
                          restoreMode === 'replace'
                            ? 'border-amber-500 bg-amber-50/50 text-amber-900 font-medium'
                            : 'border-slate-200 hover:border-slate-300 text-slate-700'
                        }`}
                      >
                        <input
                          type="radio"
                          name="restoreMode"
                          checked={restoreMode === 'replace'}
                          onChange={() => setRestoreMode('replace')}
                          className="mt-0.5 accent-amber-600"
                        />
                        <div className="text-xs">
                          <span className="font-bold block">Replace entire database</span>
                          <span className="text-[11px] text-slate-500">
                            Clears current data and sets it exactly to this backup.
                          </span>
                        </div>
                      </label>
                    </div>
                  </div>

                  <button
                    onClick={handleExecuteRestore}
                    className="w-full py-2.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-lg shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer tap-bounce"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Confirm & Restore Database Now</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Reset Factory Defaults Footer Option */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
            <div className="text-xs text-slate-500">
              Need to clear test data and reload original Oasis Biotech samples?
            </div>
            <button
              onClick={() => {
                if (window.confirm('Are you sure you want to reset all doctors, products, and visits back to factory demo defaults? Make sure you download a backup first!')) {
                  onResetFactoryData();
                  onClose();
                }
              }}
              className="px-3 py-1.5 text-xs text-rose-700 hover:text-rose-900 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset to Default Data</span>
            </button>
          </div>
        </div>

        {/* Modal Bottom Action Bar */}
        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
