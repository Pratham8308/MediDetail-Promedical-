import React, { useState, useEffect, useMemo } from 'react';
import {
  Doctor,
  MedicalProduct,
  VisitLog,
} from './types';
import {
  getStoredDoctors,
  saveStoredDoctors,
  getStoredProducts,
  getStoredProductsHydrated,
  saveStoredProducts,
  getStoredVisits,
  saveStoredVisits,
  resetAppData,
} from './utils/storage';
import { Navbar, ActiveTab } from './components/Navbar';
import { DoctorDirectory } from './components/DoctorDirectory';
import { ProductCatalog } from './components/ProductCatalog';
import { DetailingDeck } from './components/DetailingDeck';
import { GpsVisitTracker } from './components/GpsVisitTracker';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { GlobalDoctorSearchModal } from './components/GlobalDoctorSearchModal';
import { BackupRestoreModal } from './components/BackupRestoreModal';
import { SplashScreen } from './components/SplashScreen';
import { useAuth } from './context/AuthContext.tsx';
import { crmApi } from './lib/api.ts';
import {
  RotateCcw,
  CheckCircle2,
  Sparkles,
  Phone,
  Cake,
  Calendar,
  Layers,
  ArrowRight,
  Smartphone,
  Database,
} from 'lucide-react';

export default function App() {
  const { user, authError, getIdToken } = useAuth();
  const [doctors, setDoctors] = useState<Doctor[]>(getStoredDoctors);
  const [products, setProducts] = useState<MedicalProduct[]>(getStoredProducts);
  const [visits, setVisits] = useState<VisitLog[]>(getStoredVisits);
  const [activeTab, setActiveTab] = useState<ActiveTab>('detailing');

  // Active Detailing Presentation Modal / View
  const [isDetailingOpen, setIsDetailingOpen] = useState(false);

  // Support opening in a clean standalone window (e.g. ?view=fullscreen-detailing)
  const [isStandaloneFullscreen, setIsStandaloneFullscreen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return params.get('view') === 'fullscreen-detailing';
  });

  // Show full-screen Oasis Biotech logo animation on app opening (skip when opening direct standalone detailing window)
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return params.get('view') !== 'fullscreen-detailing';
  });

  const [detailingDoctor, setDetailingDoctor] = useState<Doctor | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    if (params.get('view') === 'fullscreen-detailing') {
      const docId = params.get('doctor');
      if (docId) {
        return doctors.find((d) => d.id === docId) || null;
      }
    }
    return null;
  });

  const [detailingProduct, setDetailingProduct] = useState<MedicalProduct | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    if (params.get('view') === 'fullscreen-detailing') {
      const prodId = params.get('product');
      if (prodId) {
        return products.find((p) => p.id === prodId) || null;
      }
    }
    return null;
  });

  // Hydrate full 4K product images from IndexedDB on initial mount (works in main app and standalone detailing windows)
  useEffect(() => {
    let cancelled = false;
    getStoredProductsHydrated()
      .then((hydrated) => {
        if (cancelled) return;
        setProducts((prev) => {
          const changed = hydrated.some((hp, idx) => hp.imageUrl !== prev[idx]?.imageUrl);
          return changed ? hydrated : prev;
        });
      })
      .catch((err) => {
        console.warn('Could not hydrate 4K product images:', err);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Sync initial product and doctor from URL params if loaded in standalone window or updated async
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('view') === 'fullscreen-detailing') {
      const prodId = params.get('product');
      const docId = params.get('doctor');
      if (prodId) {
        const found = products.find((p) => p.id === prodId);
        if (found) setDetailingProduct(found);
      }
      if (docId) {
        const found = doctors.find((d) => d.id === docId);
        if (found) setDetailingDoctor(found);
      }
    }
  }, [products, doctors]);

  // Keep standalone fullscreen state in sync with browser / Android Back button navigation
  useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const isFullscreenView = params.get('view') === 'fullscreen-detailing';
      setIsStandaloneFullscreen(isFullscreenView);
      if (isFullscreenView) {
        const docId = params.get('doctor');
        const prodId = params.get('product');
        setDetailingDoctor(docId ? doctors.find((d) => d.id === docId) || null : null);
        setDetailingProduct(prodId ? products.find((p) => p.id === prodId) || null : null);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [doctors, products]);

  // Listen for messages from standalone popup/new window (e.g. visit logged in detailing window)
  useEffect(() => {
    const handleWindowMessage = (event: MessageEvent) => {
      if (event.data?.type === 'VISIT_COMPLETED' && event.data.visit) {
        handleCompleteVisit(event.data.visit);
      }
    };
    window.addEventListener('message', handleWindowMessage);
    return () => window.removeEventListener('message', handleWindowMessage);
  }, []);

  // Global Doctor Quick Finder Modal
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);

  // Backup & Restore Database Modal
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);

  // Feedback Notification Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  useEffect(() => {
    if (authError) {
      showToast(authError);
    }
  }, [authError]);

  // Synchronize signed-in user's account portfolio with server persistence
  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    const loadUserAccountData = async () => {
      try {
        const token = await getIdToken();
        if (!token || cancelled) return;

        const data = await crmApi.bootstrap(token);
        if (cancelled) return;

        if (data.isEmpty) {
          const initialDocs = getStoredDoctors();
          const initialProds = await getStoredProductsHydrated();
          const initialVisits = getStoredVisits();
          if (cancelled) return;
          const seeded = await crmApi.seed(token, {
            doctors: initialDocs,
            products: initialProds,
            visits: initialVisits,
          });
          if (cancelled) return;
          setDoctors(seeded.doctors);
          setProducts(seeded.products);
          setVisits(seeded.visits);
          saveStoredDoctors(seeded.doctors);
          saveStoredProducts(seeded.products);
          saveStoredVisits(seeded.visits);
        } else {
          setDoctors(data.doctors);
          setProducts(data.products);
          setVisits(data.visits);
          saveStoredDoctors(data.doctors);
          saveStoredProducts(data.products);
          saveStoredVisits(data.visits);
        }
      } catch (error) {
        console.error('Failed to load account records:', error);
        if (!cancelled) {
          showToast('Could not sync account records right now. Local changes remain available.');
        }
      }
    };

    loadUserAccountData();
    return () => {
      cancelled = true;
    };
  }, [user?.uid, getIdToken]);

  const handleDataRestored = async () => {
    const nextDoctors = getStoredDoctors();
    const nextProducts = await getStoredProductsHydrated();
    const nextVisits = getStoredVisits();
    setDoctors(nextDoctors);
    setProducts(nextProducts);
    setVisits(nextVisits);
    if (user) {
      try {
        const token = await getIdToken();
        if (token) {
          await crmApi.restoreAll(token, {
            doctors: nextDoctors,
            products: nextProducts,
            visits: nextVisits,
          });
        }
      } catch (error) {
        console.error('Failed to persist restored backup:', error);
        showToast('Backup restored locally, but account sync failed. Please try again.');
        return;
      }
    }
    showToast('Backup successfully restored and refreshed!');
  };

  // Keyboard shortcut listener for Ctrl+K / Cmd+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchModalOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Doctors Handlers
  const handleAddDoctor = async (newDocData: Omit<Doctor, 'id'>) => {
    const newDoc: Doctor = {
      ...newDocData,
      id: `doc-${Date.now()}`,
    };
    const updated = [newDoc, ...doctors];
    setDoctors(updated);
    saveStoredDoctors(updated);
    showToast(`Doctor ${newDoc.name} successfully registered.`);
    if (user) {
      try {
        const token = await getIdToken();
        if (token) await crmApi.saveDoctor(token, newDoc);
      } catch (error) {
        console.error('Failed to save doctor:', error);
        showToast('Could not save doctor to your account. Please try again.');
      }
    }
  };

  const handleImportDoctors = async (importedDoctors: Doctor[], mode: 'append' | 'merge' | 'replace') => {
    let updated: Doctor[];
    if (mode === 'replace') {
      updated = importedDoctors;
      showToast(`Doctor directory updated with ${importedDoctors.length} doctors from Excel.`);
    } else if (mode === 'merge') {
      const existingMobiles = new Map<string, number>();
      const existingNames = new Map<string, number>();
      doctors.forEach((d, idx) => {
        const m = d.mobileNumber.replace(/[^\d]/g, '');
        if (m) existingMobiles.set(m, idx);
        existingNames.set(d.name.toLowerCase().replace(/[^a-z0-9]/g, ''), idx);
      });

      const nextList = [...doctors];
      let updatedCount = 0;
      let addedCount = 0;

      importedDoctors.forEach((impDoc) => {
        const m = impDoc.mobileNumber.replace(/[^\d]/g, '');
        const normName = impDoc.name.toLowerCase().replace(/[^a-z0-9]/g, '');
        const matchIdx = (m && existingMobiles.has(m)) ? existingMobiles.get(m)! : existingNames.get(normName);

        if (matchIdx !== undefined) {
          nextList[matchIdx] = { ...nextList[matchIdx], ...impDoc, id: nextList[matchIdx].id };
          updatedCount++;
        } else {
          nextList.unshift(impDoc);
          addedCount++;
        }
      });
      updated = nextList;
      showToast(`Excel Import: Added ${addedCount} new doctors, updated ${updatedCount} existing records.`);
    } else {
      updated = [...importedDoctors, ...doctors];
      showToast(`Successfully imported ${importedDoctors.length} doctors from Excel!`);
    }

    setDoctors(updated);
    saveStoredDoctors(updated);
    if (user) {
      try {
        const token = await getIdToken();
        if (token) {
          await crmApi.importDoctors(token, updated, mode === 'replace');
        }
      } catch (error) {
        console.error('Failed to persist imported doctors:', error);
        showToast('Doctors imported locally, but account sync failed.');
      }
    }
  };

  const handleUpdateDoctor = async (updatedDoc: Doctor) => {
    const updated = doctors.map((d) => (d.id === updatedDoc.id ? updatedDoc : d));
    setDoctors(updated);
    saveStoredDoctors(updated);
    showToast(`Updated profile for ${updatedDoc.name}.`);
    if (user) {
      try {
        const token = await getIdToken();
        if (token) await crmApi.updateDoctor(token, updatedDoc);
      } catch (error) {
        console.error('Failed to update doctor:', error);
        showToast('Could not update doctor in your account.');
      }
    }
  };

  const handleDeleteDoctor = async (doctorId: string) => {
    const docToDelete = doctors.find((d) => d.id === doctorId);
    const updated = doctors.filter((d) => d.id !== doctorId);
    setDoctors(updated);
    saveStoredDoctors(updated);
    showToast(`Removed ${docToDelete?.name || 'doctor'} from directory.`);
    if (user) {
      try {
        const token = await getIdToken();
        if (token) await crmApi.deleteDoctor(token, doctorId);
      } catch (error) {
        console.error('Failed to delete doctor:', error);
        showToast('Could not delete doctor from your account.');
      }
    }
  };

  // Products Handlers
  const handleAddProduct = async (newProdData: Omit<MedicalProduct, 'id'>) => {
    const newProd: MedicalProduct = {
      ...newProdData,
      id: `prod-${Date.now()}`,
    };
    const updated = [newProd, ...products];
    setProducts(updated);
    saveStoredProducts(updated);
    showToast(`Added ${newProd.brandName} to medical product catalog.`);
    if (user) {
      try {
        const token = await getIdToken();
        if (token) await crmApi.saveProduct(token, newProd);
      } catch (error) {
        console.error('Failed to save product:', error);
        showToast('Could not save product to your account.');
      }
    }
  };

  const handleUpdateProduct = async (updatedProd: MedicalProduct) => {
    const updated = products.map((p) => (p.id === updatedProd.id ? updatedProd : p));
    setProducts(updated);
    saveStoredProducts(updated);
    showToast(`Saved changes for ${updatedProd.brandName}.`);
    if (user) {
      try {
        const token = await getIdToken();
        if (token) await crmApi.updateProduct(token, updatedProd);
      } catch (error) {
        console.error('Failed to update product:', error);
        showToast('Could not update product in your account.');
      }
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    const prodToDelete = products.find((p) => p.id === productId);
    const updated = products.filter((p) => p.id !== productId);
    setProducts(updated);
    saveStoredProducts(updated);
    showToast(`Removed ${prodToDelete?.brandName || 'product'} from catalog.`);
    if (user) {
      try {
        const token = await getIdToken();
        if (token) await crmApi.deleteProduct(token, productId);
      } catch (error) {
        console.error('Failed to delete product:', error);
        showToast('Could not delete product from your account.');
      }
    }
  };

  // Visit Completed Handler
  const handleCompleteVisit = async (visit: VisitLog) => {
    setVisits((prev) => {
      if (prev.some((v) => v.id === visit.id)) return prev;
      const updated = [visit, ...prev];
      saveStoredVisits(updated);
      return updated;
    });
    setIsDetailingOpen(false);
    showToast(`Visit successfully logged for ${visit.doctorName} (${Math.round(visit.durationSeconds / 60)} mins)!`);
    if (user) {
      try {
        const token = await getIdToken();
        if (token) await crmApi.saveVisit(token, visit);
      } catch (error) {
        console.error('Failed to save visit:', error);
        showToast('Visit saved locally, but account sync failed.');
      }
    }
  };

  // Always launch Detailing in a dedicated new window (with seamless standalone fallback in Android WebView / blocked popups)
  const handleLaunchDetailing = (product?: MedicalProduct, doctor?: Doctor) => {
    const targetDoctor = doctor ?? detailingDoctor ?? doctors[0] ?? null;
    const targetProduct = product ?? null;

    setDetailingDoctor(targetDoctor);
    setDetailingProduct(targetProduct);
    setIsDetailingOpen(false);

    try {
      const url = new URL(window.location.href);
      url.searchParams.set('view', 'fullscreen-detailing');

      if (targetDoctor?.id) {
        url.searchParams.set('doctor', targetDoctor.id);
      } else {
        url.searchParams.delete('doctor');
      }

      if (targetProduct?.id) {
        url.searchParams.set('product', targetProduct.id);
      } else {
        url.searchParams.delete('product');
      }

      const targetUrl = url.toString();
      const isAndroidWebView =
        typeof navigator !== 'undefined' &&
        /;\s*wv\)/i.test(navigator.userAgent) &&
        window.location.hostname === 'localhost';

      if (!isAndroidWebView) {
        const width = Math.min(window.screen.availWidth || 1280, 1600);
        const height = Math.min(window.screen.availHeight || 800, 1000);
        const left = Math.max(0, Math.round(((window.screen.availWidth || width) - width) / 2));
        const top = Math.max(0, Math.round(((window.screen.availHeight || height) - height) / 2));
        const features = `width=${width},height=${height},left=${left},top=${top},menubar=no,status=no,toolbar=no,location=no,resizable=yes,scrollbars=no`;

        let newWin = window.open(targetUrl, '_blank', features);
        if (!newWin) {
          newWin = window.open(targetUrl, '_blank');
        }

        if (newWin && newWin !== window) {
          try {
            newWin.focus();
          } catch {
            // ignore cross-context focus error
          }
          return;
        }
      }

      // Fallback (Android APK WebView or popup-blocked browser): open exact standalone fullscreen window in-place
      window.history.pushState({ standaloneDetailing: true }, '', url.pathname + url.search + url.hash);
      setIsStandaloneFullscreen(true);
    } catch {
      setIsStandaloneFullscreen(true);
    }
  };

  const handleCheckInDoctorFromDir = (doctor: Doctor) => {
    setActiveTab('visits');
    showToast(`Ready to check in at ${doctor.clinicName}`);
  };

  const handleResetData = async () => {
    if (confirm('Reset all doctors, products, and visits back to default sample records?')) {
      resetAppData();
      const defaultDocs = getStoredDoctors();
      const defaultProds = getStoredProducts();
      const defaultVisits = getStoredVisits();
      setDoctors(defaultDocs);
      setProducts(defaultProds);
      setVisits(defaultVisits);
      if (user) {
        try {
          const token = await getIdToken();
          if (token) {
            await crmApi.restoreAll(token, {
              doctors: defaultDocs,
              products: defaultProds,
              visits: defaultVisits,
            });
          }
        } catch (error) {
          console.error('Failed to reset account data:', error);
        }
      }
      showToast('Records reset to initial sample portfolio.');
    }
  };

  // Bulletproof close handler for standalone detailing window
  const handleCloseStandaloneFullscreen = () => {
    // 1. Notify parent opener window if present
    try {
      if (window.opener && !window.opener.closed) {
        window.opener.postMessage({ type: 'DETAILING_CLOSED' }, '*');
        try {
          window.opener.focus();
        } catch {
          // ignore focus error
        }
      }
    } catch {
      // ignore cross-origin error
    }

    // 2. Instantly switch React state back to main app dashboard (zero wait time)
    setIsStandaloneFullscreen(false);

    // 3. Clean up the URL search params in browser history
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('view');
      url.searchParams.delete('product');
      url.searchParams.delete('doctor');
      const cleanPath = url.pathname + (url.search ? url.search : '') + url.hash;
      window.history.replaceState({}, '', cleanPath || '/');
    } catch {
      // ignore
    }

    // 4. Try window.close() if this tab/popup was opened by a script
    try {
      window.close();
    } catch {
      // ignore
    }

    // 5. Fallback for mobile WebViews / Android tablets / Samsung Internet if window.close was ignored:
    setTimeout(() => {
      try {
        const currentParams = new URLSearchParams(window.location.search);
        if (currentParams.get('view') === 'fullscreen-detailing') {
          currentParams.delete('view');
          currentParams.delete('product');
          currentParams.delete('doctor');
          const cleanPath = window.location.pathname + (currentParams.toString() ? `?${currentParams.toString()}` : '');
          window.location.replace(cleanPath || '/');
        }
      } catch {
        // ignore
      }
    }, 150);
  };

  // If opened directly in a new dedicated fullscreen window
  if (isStandaloneFullscreen) {
    return (
      <div className="fixed inset-0 z-50 w-screen h-screen overflow-clip bg-black">
        <DetailingDeck
          doctors={doctors}
          products={products}
          initialDoctor={detailingDoctor}
          initialProduct={detailingProduct}
          onCompleteVisit={(visit) => {
            handleCompleteVisit(visit);
            // If opened as pop-up window, notify opener or close
            if (window.opener && !window.opener.closed) {
              try {
                window.opener.postMessage({ type: 'VISIT_COMPLETED', visit }, '*');
              } catch {
                // ignore
              }
            }
          }}
          onClose={handleCloseStandaloneFullscreen}
          isStandaloneWindow={true}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      {/* Full-Screen App Opening Logo Animation */}
      {showSplash && <SplashScreen onComplete={() => setShowSplash(false)} />}

      {/* Top Bar Contract Navigation */}
      <Navbar
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab);
          setIsDetailingOpen(false);
        }}
        onOpenDetailing={() => handleLaunchDetailing()}
        onOpenSearchModal={() => setIsSearchModalOpen(true)}
        onOpenBackupModal={() => setIsBackupModalOpen(true)}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-lg shadow-xl border border-slate-700 flex items-center gap-2.5 text-xs animate-in slide-in-from-bottom-2 duration-150">
          <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Container - Optimized with tablet-friendly padding and responsive scaling */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-8 py-5 md:py-7 space-y-6 bg-[#106464]">
        {/* View Switching */}
        {activeTab === 'detailing' && (
          <div className="space-y-6">
            {/* Detailing Launch Hub / Welcome Header */}
            <div className="bg-[#124255] rounded-xl border border-slate-200/90 p-5 md:p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="space-y-2 max-w-xl">
                <div className="flex items-center gap-3">
                  <img src="/logo.png" alt="Oasis Biotech" className="h-8 md:h-10 w-auto object-contain" />
                  <span className="h-5 w-px bg-slate-200" />
                  <div className="flex items-center gap-2 text-xs font-semibold text-teal-700 uppercase tracking-wider">
                    <span>Field Detailing Deck</span>
                    <span>·</span>
                    <span>Tablet Visual Aids</span>
                  </div>
                </div>
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                  Medical Detailing Visual Aids
                </h1>
                <p className="text-xs text-[#8e8c62] leading-relaxed">
                  Present high-resolution medical product packaging, brand compositions, and dosage specifications directly to doctors during OPD visits.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <button
                  onClick={() => handleLaunchDetailing(detailingProduct || undefined, detailingDoctor || undefined)}
                  className="px-5 py-2.5 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors shadow-xs flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                >
                  <span>Start Detailing Session</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Embedded Live Detailing Deck */}
            <DetailingDeck
              doctors={doctors}
              products={products}
              initialDoctor={detailingDoctor}
              initialProduct={detailingProduct}
              onCompleteVisit={handleCompleteVisit}
              onClose={() => setIsDetailingOpen(false)}
            />
          </div>
        )}

        {activeTab === 'doctors' && (
          <DoctorDirectory
            doctors={doctors}
            products={products}
            visits={visits}
            onAddDoctor={handleAddDoctor}
            onImportDoctors={handleImportDoctors}
            onUpdateDoctor={handleUpdateDoctor}
            onDeleteDoctor={handleDeleteDoctor}
            onStartDetailingWithDoctor={(doc) => handleLaunchDetailing(undefined, doc)}
            onCheckInDoctor={handleCheckInDoctorFromDir}
            onOpenBackupModal={() => setIsBackupModalOpen(true)}
          />
        )}

        {activeTab === 'products' && (
          <ProductCatalog
            products={products}
            onAddProduct={handleAddProduct}
            onUpdateProduct={handleUpdateProduct}
            onDeleteProduct={handleDeleteProduct}
            onLaunchDetailing={(prod) => handleLaunchDetailing(prod, detailingDoctor || undefined)}
          />
        )}

        {activeTab === 'visits' && (
          <GpsVisitTracker
            doctors={doctors}
            products={products}
            visits={visits}
            onSaveVisit={handleCompleteVisit}
            onOpenDetailing={(doc) => handleLaunchDetailing(undefined, doc)}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsDashboard
            doctors={doctors}
            products={products}
            visits={visits}
          />
        )}
      </main>

      {/* Detailing Modal Overlay (if launched from other tabs) */}
      {isDetailingOpen && activeTab !== 'detailing' && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-6xl h-full sm:h-[92vh] flex flex-col rounded-none sm:rounded-2xl overflow-hidden shadow-2xl bg-white border border-slate-200">
            <DetailingDeck
              doctors={doctors}
              products={products}
              initialDoctor={detailingDoctor}
              initialProduct={detailingProduct}
              onCompleteVisit={handleCompleteVisit}
              onClose={() => setIsDetailingOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Global Doctor Search & Filter Modal (Ctrl+K) — mounted only when open */}
      {isSearchModalOpen && (
        <GlobalDoctorSearchModal
          isOpen={isSearchModalOpen}
          onClose={() => setIsSearchModalOpen(false)}
          doctors={doctors}
          visits={visits}
          onSelectDetailing={(doc) => handleLaunchDetailing(undefined, doc)}
          onSelectCheckIn={(doc) => {
            handleCheckInDoctorFromDir(doc);
          }}
        />
      )}

      {/* Database Backup & Restore Modal — mounted only when open */}
      {isBackupModalOpen && (
        <BackupRestoreModal
          isOpen={isBackupModalOpen}
          onClose={() => setIsBackupModalOpen(false)}
          doctors={doctors}
          products={products}
          visits={visits}
          onDataRestored={handleDataRestored}
          onResetFactoryData={handleResetData}
        />
      )}

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-200 bg-[#34c5ff] py-4 px-6 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt="Oasis Biotech" className="h-6 w-auto object-contain" />
            <span className="font-semibold text-slate-700">Oasis Biotech · MediDetail Pro</span>
            <span>·</span>
            <span className="hidden sm:inline">Pharmaceutical Field CRM & e-Detailing System (Tablet Edition)</span>
          </div>

          <div className="flex items-center gap-4">
            <button
              onClick={() => setIsBackupModalOpen(true)}
              className="text-teal-700 hover:text-teal-900 font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Backup and Restore your doctor data & visit reports"
            >
              <Database className="w-3.5 h-3.5 text-teal-600" />
              <span>Backup & Restore</span>
            </button>
            <span>·</span>
            <a
              href="/medidetail-pro-v3.4.0.apk"
              download="medidetail-pro-v3.4.0.apk"
              className="text-emerald-700 hover:text-emerald-900 font-semibold flex items-center gap-1 transition-colors tap-bounce"
              title="Download latest signed Android Tablet APK (v3.4.0 - Oasis Biotech Edition)"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Download Tablet HD APK (v3.4.0 · Oasis Biotech)</span>
            </a>
            <span>·</span>
            <button
              onClick={handleResetData}
              className="text-slate-500 hover:text-slate-800 transition-colors flex items-center gap-1 cursor-pointer"
              title="Reset sample doctors and products"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Sample Data</span>
            </button>
            <span>·</span>
            <span className="font-mono text-[11px] text-slate-400">
              Tablet Optimized Field Operations
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
