import React, { useState, useRef, useId } from 'react';
import {
  FileSpreadsheet,
  UploadCloud,
  Download,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  X,
  RefreshCw,
  Search,
  Filter,
  Check,
  ChevronRight,
  Stethoscope,
  Building,
  Compass,
  Phone,
  Target,
  FileCheck,
} from 'lucide-react';
import { Doctor, MedicalProduct } from '../types';
import {
  parseDoctorsFromExcel,
  downloadDoctorExcelTemplate,
  ParsedDoctorResult,
  ParsedDoctorRow,
} from '../utils/excelDoctorImport';

interface ExcelDoctorImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingDoctors: Doctor[];
  availableProducts: MedicalProduct[];
  onImportDoctors: (importedDoctors: Doctor[], mode: 'append' | 'merge' | 'replace') => void;
}

export const ExcelDoctorImportModal: React.FC<ExcelDoctorImportModalProps> = ({
  isOpen,
  onClose,
  existingDoctors,
  availableProducts,
  onImportDoctors,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputId = useId();
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [parseResult, setParseResult] = useState<ParsedDoctorResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Filters for preview
  const [previewFilter, setPreviewFilter] = useState<'all' | 'valid' | 'duplicates' | 'warnings'>('all');
  const [searchFilter, setSearchFilter] = useState('');

  // Import mode
  const [importMode, setImportMode] = useState<'append' | 'merge' | 'replace'>('append');

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset file input value so re-selecting same file triggers change event
    e.target.value = '';
    if (!file) return;
    await processFile(file);
  };

  const processFile = async (file: File) => {
    const validExtensions = ['.xlsx', '.xls', '.csv', '.tsv', '.txt', '.xlsm'];
    const lowerName = file.name.toLowerCase();
    const isSupported = validExtensions.some((ext) => lowerName.endsWith(ext));

    if (!isSupported) {
      setErrorMessage('Please upload a valid Excel spreadsheet (.xlsx, .xls) or CSV file.');
      return;
    }

    try {
      setIsProcessing(true);
      setErrorMessage(null);
      const result = await parseDoctorsFromExcel(file, existingDoctors, availableProducts);
      setParseResult(result);
      setPreviewFilter('all');
    } catch (err: any) {
      console.error('Failed to parse Excel file:', err);
      setErrorMessage(
        err.message ||
          'Failed to read Excel file. Please ensure the file contains columns like Doctor Name, Degree, and Taluka.'
      );
      setParseResult(null);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleLoadDemoData = () => {
    const p1 = availableProducts[0]?.brandName || 'CardioVas 40';
    const p2 = availableProducts[1]?.brandName || 'GlycoZone 500 Duo';
    const p3 = availableProducts[2]?.brandName || 'PulmoBreathe Forte Inhaler';

    const demoRows: ParsedDoctorRow[] = [
      {
        index: 1,
        raw: {},
        isValid: true,
        errors: [],
        warnings: [],
        isDuplicate: false,
        doctor: {
          name: 'Dr. Sameer Kulkarni',
          qualifications: 'MBBS, MD',
          clinicName: 'Kulkarni Heart & Vascular Hospital',
          address: 'Plot 45, Opp. Sahyadri Hospital, Karve Road, Haveli',
          taluka: 'Haveli',
          territory: 'Haveli',
          district: 'Pune',
          city: 'Pune',
          landmark: 'Near Karve Statue',
          pincode: '411038',
          mobileNumber: '+91 98220 12345',
          visitingHours: '10:00 AM - 01:00 PM & 05:00 PM - 08:30 PM',
          preferredVisitSlot: 'Morning',
          preferredProducts: [p1, p2],
          latitude: 18.5089,
          longitude: 73.8344,
          notes: 'High volume prescriber for post-MI and hypertension patients.',
        },
      },
      {
        index: 2,
        raw: {},
        isValid: true,
        errors: [],
        warnings: [],
        isDuplicate: false,
        doctor: {
          name: 'Dr. Vandana Deshmukh',
          qualifications: 'MBBS, MD',
          clinicName: 'Deshmukh Diabetes & Endocrine Clinic',
          address: 'Shop 102, Shreeram Complex, Old Mumbai-Pune Hwy, Maval',
          taluka: 'Maval',
          territory: 'Maval',
          district: 'Pune',
          city: 'Talegaon Dabhade',
          landmark: 'Behind State Bank of India',
          pincode: '410506',
          mobileNumber: '+91 97654 32109',
          visitingHours: '09:30 AM - 01:00 PM & 06:00 PM - 09:00 PM',
          preferredVisitSlot: 'Evening',
          preferredProducts: [p2],
          latitude: 18.7342,
          longitude: 73.6841,
          notes: 'Focuses on early T2DM management. Regular consumer of patient education leaflets.',
        },
      },
      {
        index: 3,
        raw: {},
        isValid: true,
        errors: [],
        warnings: [],
        isDuplicate: false,
        doctor: {
          name: 'Dr. Sachin Patil',
          qualifications: 'MBBS, DNB',
          clinicName: 'Patil Chest Care & Allergy Clinic',
          address: 'Near Shivaji Chowk, Station Road, Baramati',
          taluka: 'Baramati',
          territory: 'Baramati',
          district: 'Pune',
          city: 'Baramati',
          landmark: 'Opposite Bus Stand',
          pincode: '413102',
          mobileNumber: '+91 98901 87654',
          visitingHours: '11:00 AM - 02:00 PM & 05:30 PM - 08:00 PM',
          preferredVisitSlot: 'Afternoon',
          preferredProducts: [p3],
          latitude: 18.1519,
          longitude: 74.5772,
          notes: 'Requires demonstration dummy inhaler devices for OPD counseling.',
        },
      },
      {
        index: 4,
        raw: {},
        isValid: true,
        errors: [],
        warnings: [],
        isDuplicate: false,
        doctor: {
          name: 'Dr. Neha Joshi',
          qualifications: 'MBBS, DCH, DNB',
          clinicName: 'Vatsalya Children Clinic',
          address: 'Shop 5, Sai Heritage, Shirur Bypass, Shirur',
          taluka: 'Shirur',
          territory: 'Shirur',
          district: 'Pune',
          city: 'Shirur',
          landmark: 'Near Municipal Garden',
          pincode: '412210',
          mobileNumber: '+91 94220 98765',
          visitingHours: '10:30 AM - 01:30 PM & 05:00 PM - 08:00 PM',
          preferredVisitSlot: 'Morning',
          preferredProducts: ['Cefaxil-CV 625'],
          latitude: 18.8256,
          longitude: 74.3789,
          notes: 'Pediatric OPD with high antibiotic requirements during season change.',
        },
      },
    ];

    setParseResult({
      fileName: 'Sample_Doctor_Call_List.xlsx',
      sheetNames: ['Doctors_Call_List'],
      selectedSheet: 'Doctors_Call_List',
      totalRows: demoRows.length,
      validRows: demoRows.length,
      invalidRows: 0,
      duplicateRows: 0,
      rows: demoRows,
    });
    setPreviewFilter('all');
    setErrorMessage(null);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processFile(file);
    }
  };

  const handleReset = () => {
    setParseResult(null);
    setErrorMessage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleCommitImport = () => {
    if (!parseResult) return;

    let rowsToImport: ParsedDoctorRow[] = [];

    if (importMode === 'append') {
      // Import only valid rows that are NOT duplicates
      rowsToImport = parseResult.rows.filter((r) => r.isValid && !r.isDuplicate);
    } else if (importMode === 'merge') {
      // Import all valid rows (duplicates will be updated/merged)
      rowsToImport = parseResult.rows.filter((r) => r.isValid);
    } else if (importMode === 'replace') {
      // Replace with all valid rows from sheet
      rowsToImport = parseResult.rows.filter((r) => r.isValid);
    }

    if (rowsToImport.length === 0) {
      alert('No valid doctors to import under the selected mode.');
      return;
    }

    const timestamp = Date.now();
    const finalDoctors: Doctor[] = rowsToImport.map((row, idx) => ({
      ...row.doctor,
      id: row.doctor.id || `doc-excel-${timestamp}-${idx}`,
    }));

    onImportDoctors(finalDoctors, importMode);
    handleReset();
    onClose();
  };

  // Filter preview list
  const filteredPreviewRows = (parseResult?.rows || []).filter((r) => {
    if (previewFilter === 'valid' && (!r.isValid || r.isDuplicate)) return false;
    if (previewFilter === 'duplicates' && !r.isDuplicate) return false;
    if (previewFilter === 'warnings' && r.warnings.length === 0 && r.errors.length === 0) return false;

    if (searchFilter.trim()) {
      const q = searchFilter.toLowerCase();
      const matchName = r.doctor.name.toLowerCase().includes(q);
      const matchTaluka = (r.doctor.taluka || '').toLowerCase().includes(q);
      const matchDegree = (r.doctor.qualifications || '').toLowerCase().includes(q);
      const matchClinic = r.doctor.clinicName.toLowerCase().includes(q);
      const matchMobile = r.doctor.mobileNumber.toLowerCase().includes(q);
      return matchName || matchTaluka || matchDegree || matchClinic || matchMobile;
    }
    return true;
  });

  const validCount = parseResult?.validRows || 0;
  const duplicateCount = parseResult?.duplicateRows || 0;
  const warningsCount = parseResult?.rows.filter((r) => r.warnings.length > 0).length || 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white w-full max-w-5xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-emerald-50 via-teal-50 to-white">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-600 text-white shadow-xs">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                  Add Doctors Directly from Excel
                </h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold border border-emerald-200">
                  .xlsx / .xls / .csv
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Bulk upload doctor master lists, clinics, contact details, assigned Talukas, and targeted detailing products.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => downloadDoctorExcelTemplate(availableProducts)}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-white hover:bg-slate-50 text-emerald-700 border border-emerald-300 shadow-2xs transition-colors cursor-pointer"
              title="Download pre-filled Excel template"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" />
              <span>Sample Template</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* STEP 1: Upload Dropzone if no file loaded */}
          {!parseResult ? (
            <div className="space-y-4">
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl p-8 sm:p-12 text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-3 ${
                  isDragging
                    ? 'border-emerald-500 bg-emerald-50/60 scale-[1.01]'
                    : 'border-slate-300 hover:border-emerald-500 hover:bg-slate-50/70 bg-white'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx, .xls, .csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shadow-inner">
                  {isProcessing ? (
                    <RefreshCw className="w-8 h-8 animate-spin text-emerald-600" />
                  ) : (
                    <UploadCloud className="w-8 h-8 text-emerald-600" />
                  )}
                </div>

                <div>
                  <h4 className="text-sm sm:text-base font-bold text-slate-800">
                    {isProcessing ? 'Analyzing and parsing Excel sheet...' : 'Click to select or drag & drop Excel file here'}
                  </h4>
                  <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                    Supports Microsoft Excel (.xlsx, .xls) and Comma-Separated Values (.csv). Automatic header matching for names, degrees, talukas, and targeted brands.
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <span className="px-2.5 py-1 rounded-md text-[11px] font-mono bg-slate-100 text-slate-600 border border-slate-200">
                    Auto-detection enabled
                  </span>
                  <span className="px-2.5 py-1 rounded-md text-[11px] font-mono bg-slate-100 text-slate-600 border border-slate-200">
                    Smart date formatting
                  </span>
                  <span className="px-2.5 py-1 rounded-md text-[11px] font-mono bg-slate-100 text-slate-600 border border-slate-200">
                    Duplicate protection
                  </span>
                </div>
              </div>

              {/* Sample Template & Quick Demo Callout */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-0.5">
                  <span className="font-bold text-slate-800 block">Need the exact Excel format or want to test preview?</span>
                  <p className="text-slate-500">
                    Download our official template with pre-filled doctor records or test the live preview instantly with 1-tap.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleLoadDemoData}
                    className="px-3 py-2 text-xs font-semibold rounded-lg bg-white hover:bg-slate-100 text-teal-700 border border-teal-300 shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" />
                    <span>Test Demo Preview</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadDoctorExcelTemplate(availableProducts)}
                    className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Template</span>
                  </button>
                </div>
              </div>

              {/* Error banner with instant sample recovery */}
              {errorMessage && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 animate-in fade-in duration-150">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{errorMessage}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleLoadDemoData}
                    className="px-2.5 py-1 text-xs font-bold bg-white border border-rose-300 text-rose-700 rounded-lg hover:bg-rose-100/60 transition-colors cursor-pointer shrink-0"
                  >
                    Load Sample Preview Instead
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* STEP 2: Preview & Import Strategy */
            <div className="space-y-4">
              {/* File Info & Quick Stats Ribbon */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-emerald-100 text-emerald-800">
                    <FileCheck className="w-4 h-4 text-emerald-700" />
                  </div>
                  <div>
                    <span className="font-bold text-slate-900 block">{parseResult.fileName}</span>
                    <span className="text-[11px] text-slate-500 font-mono">
                      Sheet: {parseResult.selectedSheet} · {parseResult.totalRows} Total Rows Found
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleReset}
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Upload Different File</span>
                  </button>
                </div>
              </div>

              {/* Stats Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div
                  onClick={() => setPreviewFilter('all')}
                  className={`p-3 rounded-xl border transition-all cursor-pointer ${
                    previewFilter === 'all'
                      ? 'bg-teal-50 border-teal-300 ring-2 ring-teal-400/30'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span className="text-[11px] font-semibold text-slate-500 block">Total In Sheet</span>
                  <div className="flex items-baseline gap-1 mt-0.5">
                    <span className="text-xl font-black text-slate-900">{parseResult.totalRows}</span>
                    <span className="text-[10px] text-slate-400">rows</span>
                  </div>
                </div>

                <div
                  onClick={() => setPreviewFilter('valid')}
                  className={`p-3 rounded-xl border transition-all cursor-pointer ${
                    previewFilter === 'valid'
                      ? 'bg-emerald-50 border-emerald-300 ring-2 ring-emerald-400/30'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span className="text-[11px] font-semibold text-emerald-700 block flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                    New &amp; Valid
                  </span>
                  <div className="flex items-baseline gap-1 mt-0.5">
                    <span className="text-xl font-black text-emerald-700">
                      {validCount - duplicateCount}
                    </span>
                    <span className="text-[10px] text-emerald-600">ready</span>
                  </div>
                </div>

                <div
                  onClick={() => setPreviewFilter('duplicates')}
                  className={`p-3 rounded-xl border transition-all cursor-pointer ${
                    previewFilter === 'duplicates'
                      ? 'bg-amber-50 border-amber-300 ring-2 ring-amber-400/30'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span className="text-[11px] font-semibold text-amber-700 block flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3 text-amber-600" />
                    Existing Duplicates
                  </span>
                  <div className="flex items-baseline gap-1 mt-0.5">
                    <span className="text-xl font-black text-amber-700">{duplicateCount}</span>
                    <span className="text-[10px] text-amber-600">matched</span>
                  </div>
                </div>

                <div
                  onClick={() => setPreviewFilter('warnings')}
                  className={`p-3 rounded-xl border transition-all cursor-pointer ${
                    previewFilter === 'warnings'
                      ? 'bg-blue-50 border-blue-300 ring-2 ring-blue-400/30'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span className="text-[11px] font-semibold text-blue-700 block flex items-center gap-1">
                    <AlertCircle className="w-3 h-3 text-blue-600" />
                    Adjustments
                  </span>
                  <div className="flex items-baseline gap-1 mt-0.5">
                    <span className="text-xl font-black text-blue-700">{warningsCount}</span>
                    <span className="text-[10px] text-blue-600">rows</span>
                  </div>
                </div>
              </div>

              {/* Import Mode Selector */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
                  Select Import Strategy:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <label
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${
                      importMode === 'append'
                        ? 'bg-white border-emerald-500 shadow-xs ring-1 ring-emerald-400'
                        : 'bg-slate-100/60 border-slate-200 hover:bg-white text-slate-600'
                    }`}
                  >
                    <input
                      type="radio"
                      name="importMode"
                      checked={importMode === 'append'}
                      onChange={() => setImportMode('append')}
                      className="mt-0.5 text-emerald-600 focus:ring-emerald-500"
                    />
                    <div className="text-xs">
                      <span className="font-bold text-slate-900 block">Append New Only</span>
                      <span className="text-[11px] text-slate-500">
                        Add only new doctors. Skip {duplicateCount} duplicates safely.
                      </span>
                    </div>
                  </label>

                  <label
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${
                      importMode === 'merge'
                        ? 'bg-white border-teal-500 shadow-xs ring-1 ring-teal-400'
                        : 'bg-slate-100/60 border-slate-200 hover:bg-white text-slate-600'
                    }`}
                  >
                    <input
                      type="radio"
                      name="importMode"
                      checked={importMode === 'merge'}
                      onChange={() => setImportMode('merge')}
                      className="mt-0.5 text-teal-600 focus:ring-teal-500"
                    />
                    <div className="text-xs">
                      <span className="font-bold text-slate-900 block">Update &amp; Merge</span>
                      <span className="text-[11px] text-slate-500">
                        Update existing profiles with Excel info &amp; add new ones.
                      </span>
                    </div>
                  </label>

                  <label
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${
                      importMode === 'replace'
                        ? 'bg-white border-rose-500 shadow-xs ring-1 ring-rose-400'
                        : 'bg-slate-100/60 border-slate-200 hover:bg-white text-slate-600'
                    }`}
                  >
                    <input
                      type="radio"
                      name="importMode"
                      checked={importMode === 'replace'}
                      onChange={() => setImportMode('replace')}
                      className="mt-0.5 text-rose-600 focus:ring-rose-500"
                    />
                    <div className="text-xs">
                      <span className="font-bold text-slate-900 block">Replace Entire List</span>
                      <span className="text-[11px] text-slate-500">
                        Overwrite directory completely with this sheet ({validCount} doctors).
                      </span>
                    </div>
                  </label>
                </div>
              </div>

              {/* Search & Filter toolbar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id={searchInputId}
                    name="excelDoctorSearch"
                    type="text"
                    value={searchFilter}
                    onChange={(e) => setSearchFilter(e.target.value)}
                    placeholder="Search parsed doctors by name, degree, taluka..."
                    className="w-full text-xs pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="flex items-center gap-1 text-xs">
                  <span className="text-slate-500 text-[11px]">Showing:</span>
                  <span className="font-bold text-slate-900 font-mono">
                    {filteredPreviewRows.length} of {parseResult.rows.length} rows
                  </span>
                </div>
              </div>

              {/* Data Preview Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
                <div className="overflow-x-auto max-h-[340px] overflow-y-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-100 text-slate-700 sticky top-0 z-10 text-[11px] font-bold uppercase tracking-wider border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3">Doctor &amp; Degrees</th>
                        <th className="py-2.5 px-3">Taluka &amp; District</th>
                        <th className="py-2.5 px-3">Clinic &amp; Address</th>
                        <th className="py-2.5 px-3">Targeted Products</th>
                        <th className="py-2.5 px-3">Contact</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredPreviewRows.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-400 text-xs">
                            No doctor rows match the current filter.
                          </td>
                        </tr>
                      ) : (
                        filteredPreviewRows.map((r) => {
                          return (
                            <tr
                              key={r.index}
                              className={`hover:bg-slate-50/80 transition-colors ${
                                r.isDuplicate ? 'bg-amber-50/30' : ''
                              }`}
                            >
                              {/* Status Badge */}
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                {r.isDuplicate ? (
                                  <span
                                    className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200 flex items-center gap-1 w-fit"
                                    title={r.duplicateReason}
                                  >
                                    <AlertTriangle className="w-2.5 h-2.5 text-amber-600" />
                                    <span>Duplicate</span>
                                  </span>
                                ) : r.isValid ? (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1 w-fit">
                                    <Check className="w-2.5 h-2.5 text-emerald-600" />
                                    <span>Ready</span>
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200 flex items-center gap-1 w-fit">
                                    <AlertCircle className="w-2.5 h-2.5 text-rose-600" />
                                    <span>Invalid</span>
                                  </span>
                                )}
                              </td>

                              {/* Doctor Name & Qualifications */}
                              <td className="py-2.5 px-3">
                                <span className="font-bold text-slate-900 block">{r.doctor.name}</span>
                                <span className="text-[11px] text-teal-700 font-medium">
                                  {r.doctor.qualifications}
                                </span>
                              </td>

                              {/* Taluka & District */}
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <div className="flex items-center gap-1 text-slate-800 font-semibold">
                                  <Compass className="w-3 h-3 text-teal-600 shrink-0" />
                                  <span>{r.doctor.taluka}</span>
                                </div>
                                <span className="text-[10px] text-slate-500 font-mono">
                                  {r.doctor.district}
                                </span>
                              </td>

                              {/* Clinic & Address */}
                              <td className="py-2.5 px-3 max-w-xs">
                                <span className="font-medium text-slate-800 block line-clamp-1">
                                  {r.doctor.clinicName}
                                </span>
                                <span className="text-[10px] text-slate-500 line-clamp-1">
                                  {r.doctor.address}
                                </span>
                              </td>

                              {/* Targeted Products */}
                              <td className="py-2.5 px-3">
                                <div className="flex flex-wrap gap-1 max-w-[200px]">
                                  {(r.doctor.preferredProducts || []).map((prod, pIdx) => (
                                    <span
                                      key={pIdx}
                                      className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-teal-50 text-teal-800 border border-teal-200 whitespace-nowrap flex items-center gap-1"
                                    >
                                      <Target className="w-2.5 h-2.5 text-teal-600" />
                                      {prod}
                                    </span>
                                  ))}
                                </div>
                              </td>

                              {/* Contact */}
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <div className="flex items-center gap-1 font-mono text-[11px] text-slate-700">
                                  <Phone className="w-3 h-3 text-slate-400" />
                                  <span>{r.doctor.mobileNumber}</span>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50 flex items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            {parseResult ? (
              <span>
                Targeting will populate automatically in <strong>Detailing Deck</strong> and <strong>GPS Tracker</strong>.
              </span>
            ) : (
              <span>Template includes standard columns and sample records for instant testing.</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-lg text-slate-700 hover:bg-slate-200 bg-slate-100 transition-colors cursor-pointer"
            >
              Cancel
            </button>

            {parseResult && (
              <button
                type="button"
                onClick={handleCommitImport}
                disabled={validCount === 0}
                className="px-5 py-2 text-xs font-bold rounded-lg text-white bg-emerald-600 hover:bg-emerald-700 transition-all shadow-md flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed hover:scale-102 active:scale-98"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {importMode === 'append'
                    ? `Import ${validCount - duplicateCount} New Doctors`
                    : importMode === 'merge'
                    ? `Import & Merge ${validCount} Doctors`
                    : `Replace with ${validCount} Doctors`}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
