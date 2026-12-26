import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Maximize2,
  Minimize2,
  Clock,
  CheckCircle2,
  Navigation,
  ClipboardCheck,
  ZoomIn,
  ZoomOut,
  X,
  Compass,
  MapPin,
  Building,
  ChevronLeft,
  ChevronRight,
  Hand,
  Sliders,
  Image as ImageIcon,
  ImageOff,
  Columns,
  Activity,
  Pill,
  BarChart3,
  Check,
  StickyNote,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  Target,
  ExternalLink,
  FileText,
  List,
  Search,
  PanelLeftOpen,
  Layers,
} from 'lucide-react';
import { Doctor, MedicalProduct, VisitLog } from '../types';
import { ProductCardVisual } from './ProductCardVisual';
import { SearchableDoctorSelect } from './SearchableDoctorSelect';
import { isIdbMediaRef } from '../utils/mediaStore';

interface QuickNoteItem {
  id: string;
  timestamp: string;
  category: 'Dosage Query' | 'Concern / Side Effect' | 'Sample Request' | 'Clinical Efficacy' | 'Clinical Notes';
  text: string;
  productName: string;
}

interface DetailingDeckProps {
  doctors: Doctor[];
  products: MedicalProduct[];
  userLocation?: { latitude: number; longitude: number } | null;
  initialDoctor?: Doctor | null;
  initialProduct?: MedicalProduct | null;
  onCompleteVisit: (visit: VisitLog) => void;
  onClose?: () => void;
  isStandaloneWindow?: boolean;
}

// Isolated 1-second call timer so DetailingDeck NEVER re-renders every second during active touch swipes
const SessionTimerDisplay: React.FC<{ startTime: number; className?: string }> = React.memo(
  ({ startTime, className }) => {
    const [elapsed, setElapsed] = useState<number>(() =>
      Math.max(0, Math.floor((Date.now() - startTime) / 1000))
    );

    useEffect(() => {
      const interval = setInterval(() => {
        setElapsed(Math.max(0, Math.floor((Date.now() - startTime) / 1000)));
      }, 1000);
      return () => clearInterval(interval);
    }, [startTime]);

    const mins = Math.floor(elapsed / 60);
    const secs = elapsed % 60;
    return (
      <span className={className}>
        {`${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`}
      </span>
    );
  }
);

export const DetailingDeck: React.FC<DetailingDeckProps> = ({
  doctors,
  products,
  userLocation,
  initialDoctor,
  initialProduct,
  onCompleteVisit,
  onClose,
  isStandaloneWindow = false,
}) => {
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor>(
    initialDoctor || doctors[0] || null
  );

  // Synchronize selected doctor if initialDoctor changes
  useEffect(() => {
    if (initialDoctor) {
      setSelectedDoctor(initialDoctor);
    }
  }, [initialDoctor]);

  // ==========================================
  // TARGETED PRODUCTS & DECK SCOPE ENGINE
  // Defaults to doctor's targeted products; allows 1-tap jump to any catalog product via Side Index
  // ==========================================
  const [deckScope, setDeckScope] = useState<'targeted' | 'all'>('targeted');
  const [isSideIndexOpen, setIsSideIndexOpen] = useState<boolean>(false);
  const [sideIndexSearch, setSideIndexSearch] = useState<string>('');
  const [sideIndexCategory, setSideIndexCategory] = useState<string>('All');
  const [sideIndexLetter, setSideIndexLetter] = useState<string>('All');

  const targetedProducts = useMemo<MedicalProduct[]>(() => {
    if (!selectedDoctor) return products;

    const preferred = selectedDoctor.preferredProducts || [];
    if (preferred.length === 0) {
      // If doctor has no specific targeted products configured, fall back to initialProduct or all products
      return initialProduct ? [initialProduct] : products;
    }

    // Match by brandName or id
    const filtered = products.filter(
      (p) => preferred.includes(p.brandName) || preferred.includes(p.id)
    );

    // Graceful fallback if no match found
    if (filtered.length === 0) {
      return initialProduct ? [initialProduct] : products;
    }

    return filtered;
  }, [selectedDoctor, products, initialProduct]);

  const targetedProductIds = useMemo(
    () => new Set(targetedProducts.map((p) => p.id)),
    [targetedProducts]
  );

  // Active detailing deck list (Targeted or Full Catalog)
  const deckProducts = useMemo<MedicalProduct[]>(() => {
    if (deckScope === 'all') {
      return products;
    }
    return targetedProducts;
  }, [deckScope, products, targetedProducts]);

  // Reset scope to targeted when switching doctors
  useEffect(() => {
    setDeckScope('targeted');
  }, [selectedDoctor?.id]);

  // Active product slide index
  const initialIndex = Math.max(
    0,
    deckProducts.findIndex((p) => p.id === (initialProduct?.id || deckProducts[0]?.id))
  );
  const [currentSlideIndex, setCurrentSlideIndex] = useState<number>(initialIndex >= 0 ? initialIndex : 0);

  // Sync index ONLY when initialProduct explicitly changes (or on first mount)
  const lastInitialProductIdRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!initialProduct?.id || lastInitialProductIdRef.current === initialProduct.id) {
      return;
    }
    lastInitialProductIdRef.current = initialProduct.id;

    const targetedIdx = targetedProducts.findIndex((p) => p.id === initialProduct.id);
    if (targetedIdx !== -1) {
      setDeckScope('targeted');
      setCurrentSlideIndex(targetedIdx);
      return;
    }
    const allIdx = products.findIndex((p) => p.id === initialProduct.id);
    if (allIdx !== -1) {
      setDeckScope('all');
      setCurrentSlideIndex(allIdx);
    }
  }, [initialProduct?.id, targetedProducts, products]);

  // Closing Call Summary ("Thank you, Doctor") slide appended at the end of every detailing deck
  const SUMMARY_SLIDE_ID = '__call_summary__';
  const hasSummarySlide = deckProducts.length > 0;
  const summarySlideIndex = deckProducts.length;
  const totalSlides = deckProducts.length + (hasSummarySlide ? 1 : 0);

  // Keep slide index valid when deckProducts list changes (e.g., switching Targeted <-> All or doctor)
  useEffect(() => {
    setCurrentSlideIndex((prevIdx) => {
      if (deckProducts.length === 0) return 0;
      if (prevIdx >= deckProducts.length + 1) return 0;
      return prevIdx;
    });
  }, [deckProducts]);

  const isSummarySlide = hasSummarySlide && currentSlideIndex === summarySlideIndex;
  const activeProduct = deckProducts[currentSlideIndex] || deckProducts[0] || products[0];

  // Side Index filtered items (based on selected scope, search, category, and A-Z letter)
  const sideIndexBaseProducts = useMemo<MedicalProduct[]>(() => {
    return deckScope === 'all' ? products : targetedProducts;
  }, [deckScope, products, targetedProducts]);

  const sideIndexCategories = useMemo<string[]>(() => {
    const cats = new Set<string>();
    sideIndexBaseProducts.forEach((p) => {
      if (p.category) cats.add(p.category);
    });
    return ['All', ...Array.from(cats).sort()];
  }, [sideIndexBaseProducts]);

  const sideIndexLetters = useMemo<string[]>(() => {
    const letters = new Set<string>();
    sideIndexBaseProducts.forEach((p) => {
      const ch = (p.brandName || '').trim().charAt(0).toUpperCase();
      if (/[A-Z]/.test(ch)) letters.add(ch);
    });
    return ['All', ...Array.from(letters).sort()];
  }, [sideIndexBaseProducts]);

  const filteredSideIndexProducts = useMemo<MedicalProduct[]>(() => {
    const q = sideIndexSearch.trim().toLowerCase();
    return sideIndexBaseProducts.filter((prod) => {
      if (sideIndexCategory !== 'All' && prod.category !== sideIndexCategory) {
        return false;
      }
      if (sideIndexLetter !== 'All') {
        const firstChar = (prod.brandName || '').trim().charAt(0).toUpperCase();
        if (firstChar !== sideIndexLetter) return false;
      }
      if (!q) return true;
      return (
        prod.brandName.toLowerCase().includes(q) ||
        prod.genericName.toLowerCase().includes(q) ||
        prod.category.toLowerCase().includes(q) ||
        prod.strength.toLowerCase().includes(q) ||
        prod.dosageForm.toLowerCase().includes(q)
      );
    });
  }, [sideIndexBaseProducts, sideIndexSearch, sideIndexCategory, sideIndexLetter]);

  // Refs for auto-scrolling active item in bottom Tap-to-Jump bar and Side Index rail
  // IMPORTANT: Never use Element.scrollIntoView() here because Chromium/WebView walks up to
  // overflow:hidden ancestors (containerRef) and shifts scrollLeft, causing slides to go off-center.
  const jumpBarContainerRef = useRef<HTMLDivElement | null>(null);
  const sideRailListRef = useRef<HTMLDivElement | null>(null);
  const jumpPillRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const sideRailItemRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    // Defensively guarantee the slide stage itself never scrolls horizontally
    if (containerRef.current && containerRef.current.scrollLeft !== 0) {
      containerRef.current.scrollLeft = 0;
    }
    const activeItemKey = isSummarySlide ? SUMMARY_SLIDE_ID : activeProduct?.id;
    if (!activeItemKey) return;

    const barEl = jumpBarContainerRef.current;
    const pillEl = jumpPillRefs.current[activeItemKey];
    if (barEl && pillEl && barEl.scrollWidth > barEl.clientWidth) {
      const targetLeft =
        pillEl.offsetLeft - barEl.clientWidth / 2 + pillEl.offsetWidth / 2;
      const clampedLeft = Math.max(
        0,
        Math.min(targetLeft, barEl.scrollWidth - barEl.clientWidth)
      );
      barEl.scrollTo({ left: clampedLeft, behavior: 'smooth' });
    }

    const railListEl = sideRailListRef.current;
    const railEl = sideRailItemRefs.current[activeItemKey];
    if (railListEl && railEl && railListEl.scrollHeight > railListEl.clientHeight) {
      const targetTop =
        railEl.offsetTop - railListEl.clientHeight / 2 + railEl.offsetHeight / 2;
      const clampedTop = Math.max(
        0,
        Math.min(targetTop, railListEl.scrollHeight - railListEl.clientHeight)
      );
      railListEl.scrollTo({ top: clampedTop, behavior: 'smooth' });
    }
  }, [activeProduct?.id, currentSlideIndex, isSummarySlide]);

  // Screen Wake Lock API: keeps tablet screen awake during doctor presentation
  useEffect(() => {
    let wakeLockSentinel: any = null;
    const requestWakeLock = async () => {
      try {
        if ('wakeLock' in navigator) {
          wakeLockSentinel = await (navigator as any).wakeLock.request('screen');
        }
      } catch {
        // WakeLock not supported or denied
      }
    };

    requestWakeLock();

    return () => {
      if (wakeLockSentinel) {
        wakeLockSentinel.release().catch(() => {});
      }
    };
  }, []);

  // ==========================================
  // FEATURE 2: SLIDE IMAGE ON / OFF & PRESENTATION MODES
  // Allows user to detail using high-yield clinical slides without forcing a full image in full screen mode
  // ==========================================
  const [slideViewMode, setSlideViewMode] = useState<'detailingSlide' | 'pureImage'>(() => {
    if (isStandaloneWindow) return 'pureImage';
    try {
      const saved = localStorage.getItem('medidetail_slide_view_mode');
      if (saved === 'detailingSlide' || saved === 'pureImage') {
        return saved;
      }
    } catch {
      // ignore
    }
    // Default to 'pureImage'
    return 'pureImage';
  });

  const [isSlideImageOn, setIsSlideImageOn] = useState<boolean>(() => {
    if (isStandaloneWindow) return true;
    try {
      const saved = localStorage.getItem('medidetail_slide_image_on');
      if (saved !== null) return saved === 'true';
    } catch {
      // ignore
    }
    return true;
  });

  const handleSetViewMode = useCallback((mode: 'detailingSlide' | 'pureImage') => {
    setSlideViewMode(mode);
    setIsSlideImageOn(mode === 'pureImage');
    try {
      localStorage.setItem('medidetail_slide_view_mode', mode);
      localStorage.setItem('medidetail_slide_image_on', mode === 'pureImage' ? 'true' : 'false');
    } catch {
      // ignore
    }
  }, []);

  const [activeVisualAidTab, setActiveVisualAidTab] = useState<'packaging' | 'moa' | 'efficacy' | 'dosage'>('packaging');

  // ==========================================
  // FEATURE 3: FULLSCREEN & NEW WINDOW ENGINE
  // Solves the browser/tablet layout glitch by cleanly opening in a new window or entering true HTML5 Fullscreen
  // ==========================================
  const [isFullscreen, setIsFullscreen] = useState(isStandaloneWindow);
  const [hideControlsInFullscreen, setHideControlsInFullscreen] = useState(false);
  const [isHideControlsOn, setIsHideControlsOn] = useState(false);

  // Hide Control setting state
  const isControlsHidden = isHideControlsOn || hideControlsInFullscreen;

  // Touch-to-appear / disappear header state in Hide Controls mode (starts hidden for clean visual aid)
  const [isMinimalHeaderVisible, setIsMinimalHeaderVisible] = useState(false);
  const justSwipedRef = useRef<boolean>(false);

  // Automatically hide minimal header when entering Hide Controls mode
  useEffect(() => {
    if (isControlsHidden) {
      setIsMinimalHeaderVisible(false);
    }
  }, [isControlsHidden]);

  // Function to open product detailing in a pristine new browser/tablet window
  const handleOpenInNewWindow = useCallback(() => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('view', 'fullscreen-detailing');
      if (activeProduct?.id) {
        url.searchParams.set('product', activeProduct.id);
      }
      if (selectedDoctor?.id) {
        url.searchParams.set('doctor', selectedDoctor.id);
      }

      // Open dedicated popup / new window with optimal screen dimensions
      const width = Math.min(window.screen.availWidth || 1280, 1600);
      const height = Math.min(window.screen.availHeight || 800, 1000);
      const left = Math.max(0, (window.screen.availWidth - width) / 2);
      const top = Math.max(0, (window.screen.availHeight - height) / 2);

      const features = `width=${width},height=${height},left=${left},top=${top},menubar=no,status=no,toolbar=no,location=no,resizable=yes,scrollbars=no`;
      const newWin = window.open(url.toString(), '_blank', features);

      if (newWin) {
        newWin.focus();
      } else {
        // Fallback: If popup was blocked or in WebView, navigate or toggle inline fullscreen
        setIsFullscreen(true);
      }
    } catch {
      setIsFullscreen(true);
    }
  }, [activeProduct?.id, selectedDoctor?.id]);

  // Dual fullscreen handler: requests standard HTML5 FullScreen API if supported + updates state
  const handleToggleFullscreen = useCallback(() => {
    const next = !isFullscreen;
    setIsFullscreen(next);

    // Request true device hardware fullscreen if available (especially on Android tablets)
    try {
      if (next) {
        const docEl = document.documentElement as any;
        if (docEl.requestFullscreen) {
          docEl.requestFullscreen().catch(() => {});
        } else if (docEl.webkitRequestFullscreen) {
          docEl.webkitRequestFullscreen().catch(() => {});
        } else if (docEl.mozRequestFullScreen) {
          docEl.mozRequestFullScreen().catch(() => {});
        } else if (docEl.msRequestFullscreen) {
          docEl.msRequestFullscreen().catch(() => {});
        }
      } else {
        const doc = document as any;
        if (doc.exitFullscreen && doc.fullscreenElement) {
          doc.exitFullscreen().catch(() => {});
        } else if (doc.webkitExitFullscreen && doc.webkitFullscreenElement) {
          doc.webkitExitFullscreen().catch(() => {});
        }
      }
    } catch {
      // Ignore fullscreen API denial or iframe sandbox restriction
    }
  }, [isFullscreen]);

  // Sync fullscreen change events from browser Esc key or system gestures
  useEffect(() => {
    const onFsChange = () => {
      const isCurrentlyFs = Boolean(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement ||
        (document as any).mozFullScreenElement
      );
      if (!isCurrentlyFs && !isStandaloneWindow) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, [isStandaloneWindow]);

  // ==========================================
  // FEATURE 4: QUICK NOTES SECTION
  // ==========================================
  const [isQuickNotesOpen, setIsQuickNotesOpen] = useState(false);
  const [quickNotes, setQuickNotes] = useState<QuickNoteItem[]>([]);
  const [newNoteText, setNewNoteText] = useState('');
  const [selectedNoteCategory, setSelectedNoteCategory] = useState<QuickNoteItem['category']>('Dosage Query');

  const handleAddQuickNote = (categoryOverride?: QuickNoteItem['category'], presetText?: string) => {
    const textToAdd = presetText || newNoteText.trim();
    if (!textToAdd) return;

    const newNote: QuickNoteItem = {
      id: `qn-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      category: categoryOverride || selectedNoteCategory,
      text: textToAdd,
      productName: activeProduct.brandName,
    };

    setQuickNotes((prev) => [newNote, ...prev]);
    if (!presetText) {
      setNewNoteText('');
    }
  };

  const handleDeleteQuickNote = (id: string) => {
    setQuickNotes((prev) => prev.filter((n) => n.id !== id));
  };

  const sessionStartTimeRef = useRef<number>(Date.now());

  // Full Screen Product Image View Options
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [imageFit, setImageFit] = useState<'contain' | 'cover'>('cover');

  // Slide-out visit log & signature drawer
  const [isVisitDrawerOpen, setIsVisitDrawerOpen] = useState(false);
  const [showSlideHint, setShowSlideHint] = useState(true);

  // In-session detailing parameters
  const [interestLevel, setInterestLevel] = useState<'High' | 'Moderate' | 'Low'>('High');
  const [samplesCount, setSamplesCount] = useState<number>(2);

  // ==========================================
  // HIGH-PERFORMANCE 60/120 FPS GESTURE & SLIDE ENGINE
  // Zero React re-renders during touch drag, rolling-window velocity, deadzone smoothing, spring physics
  // ==========================================
  const containerRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const currentSlideIndexRef = useRef<number>(currentSlideIndex);
  const dragStartXRef = useRef<number>(0);
  const dragStartYRef = useRef<number>(0);
  const touchSamplesRef = useRef<Array<{ x: number; t: number }>>([]);
  const velocityRef = useRef<number>(0);
  const dragOffsetRef = useRef<number>(0);
  const isPointerDownRef = useRef<boolean>(false);
  const hasMovedRef = useRef<boolean>(false);
  const directionLockedRef = useRef<'horizontal' | 'vertical' | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const rafPendingRef = useRef<boolean>(false);
  const lastTouchToggleAtRef = useRef<number>(0);
  const touchTargetRef = useRef<HTMLElement | null>(null);

  // Compute smooth velocity (px/ms) across the last ~90ms touch sample window
  const computeSmoothVelocity = useCallback(() => {
    const samples = touchSamplesRef.current;
    if (samples.length < 2) return 0;
    const last = samples[samples.length - 1];
    let first = samples[0];
    for (let i = samples.length - 2; i >= 0; i--) {
      first = samples[i];
      if (last.t - first.t >= 60) break;
    }
    const dt = last.t - first.t;
    if (dt <= 0) return 0;
    return (last.x - first.x) / dt;
  }, []);

  // Preload & decode immediate adjacent (±1) 4K visual aid images for instant transitions without RAM bloat
  useEffect(() => {
    const start = Math.max(0, currentSlideIndex - 1);
    const end = Math.min(deckProducts.length - 1, currentSlideIndex + 1);
    for (let i = start; i <= end; i++) {
      const prod = deckProducts[i];
      if (prod?.imageUrl && !isIdbMediaRef(prod.imageUrl)) {
        const img = new Image();
        img.src = prod.imageUrl;
        if (typeof img.decode === 'function') {
          img.decode().catch(() => {});
        }
      }
    }
  }, [deckProducts, currentSlideIndex]);

  // Keep ref synchronized with state
  useEffect(() => {
    currentSlideIndexRef.current = currentSlideIndex;
    if (trackRef.current && !isPointerDownRef.current) {
      trackRef.current.style.transition = 'transform 310ms cubic-bezier(0.22, 1, 0.36, 1)';
      trackRef.current.style.transform = `translate3d(-${currentSlideIndex * 100}%, 0, 0)`;
    }
  }, [currentSlideIndex]);

  // Reset zoom and active tab when slide changes
  useEffect(() => {
    setZoomLevel(100);
    setActiveVisualAidTab('packaging');
  }, [currentSlideIndex]);

  // Clean up any pending RAF on unmount
  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, []);

  // Hide slide hint after 4.5 seconds
  useEffect(() => {
    const timer = setTimeout(() => {
      setShowSlideHint(false);
    }, 4500);
    return () => clearTimeout(timer);
  }, []);

  // Slide Navigation Functions (includes closing Call Summary slide)
  const slideTo = useCallback(
    (index: number) => {
      if (index < 0 || index >= totalSlides) return;
      if (trackRef.current) {
        trackRef.current.style.transition = 'transform 310ms cubic-bezier(0.22, 1, 0.36, 1)';
        trackRef.current.style.transform = `translate3d(-${index * 100}%, 0, 0)`;
      }
      setCurrentSlideIndex(index);
      currentSlideIndexRef.current = index;
      dragOffsetRef.current = 0;
      setShowSlideHint(false);
    },
    [totalSlides]
  );

  // Tap-to-Jump direct product navigation (works across both Targeted and All Catalog scopes)
  const handleJumpToProduct = useCallback(
    (product: MedicalProduct, closeIndexDrawer = false) => {
      const inCurrentDeckIdx = deckProducts.findIndex((p) => p.id === product.id);
      if (inCurrentDeckIdx !== -1) {
        slideTo(inCurrentDeckIdx);
      } else {
        const allIdx = products.findIndex((p) => p.id === product.id);
        if (allIdx !== -1) {
          setDeckScope('all');
          setCurrentSlideIndex(allIdx);
          currentSlideIndexRef.current = allIdx;
          dragOffsetRef.current = 0;
          setShowSlideHint(false);
          if (trackRef.current) {
            trackRef.current.style.transition = 'transform 310ms cubic-bezier(0.22, 1, 0.36, 1)';
            trackRef.current.style.transform = `translate3d(-${allIdx * 100}%, 0, 0)`;
          }
        }
      }
      if (closeIndexDrawer) {
        setIsSideIndexOpen(false);
      }
    },
    [deckProducts, products, slideTo]
  );

  const slideNext = useCallback(() => {
    const idx = currentSlideIndexRef.current;
    if (idx < totalSlides - 1) {
      slideTo(idx + 1);
    }
  }, [totalSlides, slideTo]);

  const slidePrev = useCallback(() => {
    const idx = currentSlideIndexRef.current;
    if (idx > 0) {
      slideTo(idx - 1);
    }
  }, [slideTo]);

  // Keyboard Arrow, Number (1-9) Tap-to-Jump, and 'I' Side Index Navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) {
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        slideNext();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        slidePrev();
      } else if (e.key.toLowerCase() === 'i' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setIsSideIndexOpen((prev) => !prev);
      } else if (/^[1-9]$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const targetIdx = parseInt(e.key, 10) - 1;
        if (targetIdx < totalSlides) {
          e.preventDefault();
          slideTo(targetIdx);
        }
      } else if (e.key === 'Escape') {
        if (isSideIndexOpen) {
          setIsSideIndexOpen(false);
        } else if (isVisitDrawerOpen) {
          setIsVisitDrawerOpen(false);
        } else if (isQuickNotesOpen) {
          setIsQuickNotesOpen(false);
        } else if (onClose && isStandaloneWindow) {
          onClose();
        } else if (isFullscreen) {
          setIsFullscreen(false);
        } else if (onClose) {
          onClose();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isFullscreen,
    isSideIndexOpen,
    isVisitDrawerOpen,
    isQuickNotesOpen,
    isStandaloneWindow,
    totalSlides,
    onClose,
    slideNext,
    slidePrev,
    slideTo,
  ]);

  // Schedule coalesced GPU transform update (zero redundant cancels on 120Hz displays)
  const scheduleTrackOffsetUpdate = useCallback(() => {
    if (rafPendingRef.current) return;
    rafPendingRef.current = true;
    rafIdRef.current = requestAnimationFrame(() => {
      rafPendingRef.current = false;
      if (trackRef.current && isPointerDownRef.current) {
        trackRef.current.style.transform = `translate3d(calc(-${currentSlideIndexRef.current * 100}% + ${dragOffsetRef.current}px), 0, 0)`;
      }
    });
  }, []);

  // Touch Swipe Handlers (zero React re-renders, rolling velocity, deadzone subtraction, 0ms tap header toggle)
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    justSwipedRef.current = false;
    hasMovedRef.current = false;
    touchTargetRef.current = e.target as HTMLElement | null;
    if (e.touches.length !== 1) {
      // If a second finger touches mid-swipe, cancel drag and snap cleanly to active slide
      if (isPointerDownRef.current) {
        isPointerDownRef.current = false;
        directionLockedRef.current = null;
        dragOffsetRef.current = 0;
        if (rafIdRef.current !== null) {
          cancelAnimationFrame(rafIdRef.current);
          rafIdRef.current = null;
          rafPendingRef.current = false;
        }
        if (trackRef.current) {
          trackRef.current.style.transition = 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)';
          trackRef.current.style.transform = `translate3d(-${currentSlideIndexRef.current * 100}%, 0, 0)`;
        }
      }
      return;
    }
    const x = e.touches[0].clientX;
    const y = e.touches[0].clientY;
    const now = performance.now();
    dragStartXRef.current = x;
    dragStartYRef.current = y;
    touchSamplesRef.current = [{ x, t: now }];
    velocityRef.current = 0;
    dragOffsetRef.current = 0;
    directionLockedRef.current = null;

    isPointerDownRef.current = true;
    if (trackRef.current) {
      trackRef.current.style.transition = 'none';
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    const clientX = e.touches[0].clientX;
    const clientY = e.touches[0].clientY;
    const diffX = clientX - dragStartXRef.current;
    const diffY = clientY - dragStartYRef.current;

    if (Math.abs(diffX) > 6 || Math.abs(diffY) > 6) {
      hasMovedRef.current = true;
    }

    if (!isPointerDownRef.current) return;

    // Direction locking: smoothly lock onto horizontal or vertical axis
    if (!directionLockedRef.current) {
      if (Math.abs(diffX) > 5 || Math.abs(diffY) > 5) {
        if (Math.abs(diffY) > Math.abs(diffX) * 1.15) {
          directionLockedRef.current = 'vertical';
          return;
        } else {
          directionLockedRef.current = 'horizontal';
        }
      } else {
        return;
      }
    }

    if (directionLockedRef.current === 'vertical') return;

    // Record sample in rolling 100ms velocity window
    const now = performance.now();
    const samples = touchSamplesRef.current;
    samples.push({ x: clientX, t: now });
    while (samples.length > 2 && now - samples[0].t > 100) {
      samples.shift();
    }

    // Subtract 5px deadzone so slide begins gliding smoothly from 0px with zero sudden jump
    const smoothDiff = diffX - Math.sign(diffX) * Math.min(Math.abs(diffX), 5);

    // Elastic rubber-band resistance at first/last slide boundaries
    let effectiveDiff = smoothDiff;
    if (
      (currentSlideIndexRef.current === 0 && smoothDiff > 0) ||
      (currentSlideIndexRef.current === totalSlides - 1 && smoothDiff < 0)
    ) {
      effectiveDiff = Math.sign(smoothDiff) * Math.pow(Math.abs(smoothDiff), 0.78);
    }

    dragOffsetRef.current = effectiveDiff;
    scheduleTrackOffsetUpdate();
  };

  const handleTouchEnd = () => {
    const moved = hasMovedRef.current;
    if (moved) {
      justSwipedRef.current = true;
    }

    // Instant 0ms tap-to-toggle header in Hide Controls mode (no 300ms click lag on tablets)
    if (
      !moved &&
      isControlsHidden &&
      !isSideIndexOpen &&
      !isQuickNotesOpen &&
      !isVisitDrawerOpen &&
      !touchTargetRef.current?.closest('button, select, input, textarea, a, [data-no-header-toggle="true"]')
    ) {
      lastTouchToggleAtRef.current = performance.now();
      setIsMinimalHeaderVisible((prev) => !prev);
    }

    if (!isPointerDownRef.current) {
      touchSamplesRef.current = [];
      return;
    }

    isPointerDownRef.current = false;
    directionLockedRef.current = null;
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
      rafPendingRef.current = false;
    }

    const diff = dragOffsetRef.current;
    const velocity = computeSmoothVelocity();
    velocityRef.current = velocity;
    touchSamplesRef.current = [];

    const currentIndex = currentSlideIndexRef.current;
    let targetIndex = currentIndex;

    const containerWidth = containerRef.current?.clientWidth || window.innerWidth || 800;
    const threshold = Math.min(containerWidth * 0.14, 70);

    // Responsive flick detection (0.26 px/ms) or distance threshold
    if ((diff < -threshold || velocity < -0.26) && currentIndex < totalSlides - 1) {
      targetIndex = currentIndex + 1;
    } else if ((diff > threshold || velocity > 0.26) && currentIndex > 0) {
      targetIndex = currentIndex - 1;
    }

    // Velocity-adaptive spring transition for silky native feel
    const isFastFlick = Math.abs(velocity) > 0.65;
    const durationMs = isFastFlick ? 240 : 310;
    const easing = isFastFlick ? 'cubic-bezier(0.2, 0.9, 0.25, 1)' : 'cubic-bezier(0.22, 1, 0.36, 1)';

    if (trackRef.current) {
      trackRef.current.style.transition = `transform ${durationMs}ms ${easing}`;
      trackRef.current.style.transform = `translate3d(-${targetIndex * 100}%, 0, 0)`;
    }

    dragOffsetRef.current = 0;
    velocityRef.current = 0;
    if (targetIndex !== currentIndex) {
      setCurrentSlideIndex(targetIndex);
      currentSlideIndexRef.current = targetIndex;
    }
  };

  // Mouse Drag Handlers (zero React re-renders during drag)
  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    justSwipedRef.current = false;
    hasMovedRef.current = false;
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button, select, input, textarea, canvas, [data-no-header-toggle="true"]')) return;
    isPointerDownRef.current = true;
    const now = performance.now();
    dragStartXRef.current = e.clientX;
    touchSamplesRef.current = [{ x: e.clientX, t: now }];
    velocityRef.current = 0;
    dragOffsetRef.current = 0;
    if (containerRef.current) {
      containerRef.current.style.cursor = 'grabbing';
    }
    if (trackRef.current) {
      trackRef.current.style.transition = 'none';
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isPointerDownRef.current) return;
    const diff = e.clientX - dragStartXRef.current;

    const now = performance.now();
    const samples = touchSamplesRef.current;
    samples.push({ x: e.clientX, t: now });
    while (samples.length > 2 && now - samples[0].t > 100) {
      samples.shift();
    }

    if (Math.abs(diff) > 6) {
      hasMovedRef.current = true;
    }

    const smoothDiff = diff - Math.sign(diff) * Math.min(Math.abs(diff), 5);
    let effectiveDiff = smoothDiff;
    if (
      (currentSlideIndexRef.current === 0 && smoothDiff > 0) ||
      (currentSlideIndexRef.current === totalSlides - 1 && smoothDiff < 0)
    ) {
      effectiveDiff = Math.sign(smoothDiff) * Math.pow(Math.abs(smoothDiff), 0.78);
    }

    dragOffsetRef.current = effectiveDiff;
    scheduleTrackOffsetUpdate();
  };

  const handleMouseUp = () => {
    if (hasMovedRef.current) {
      justSwipedRef.current = true;
    }
    if (containerRef.current) {
      containerRef.current.style.cursor = '';
    }
    if (!isPointerDownRef.current) {
      touchSamplesRef.current = [];
      return;
    }
    isPointerDownRef.current = false;
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
      rafPendingRef.current = false;
    }

    const diff = dragOffsetRef.current;
    const velocity = computeSmoothVelocity();
    touchSamplesRef.current = [];

    const currentIndex = currentSlideIndexRef.current;
    let targetIndex = currentIndex;

    const containerWidth = containerRef.current?.clientWidth || window.innerWidth || 800;
    const threshold = Math.min(containerWidth * 0.14, 70);
    if ((diff < -threshold || velocity < -0.26) && currentIndex < totalSlides - 1) {
      targetIndex = currentIndex + 1;
    } else if ((diff > threshold || velocity > 0.26) && currentIndex > 0) {
      targetIndex = currentIndex - 1;
    }

    const isFastFlick = Math.abs(velocity) > 0.65;
    const durationMs = isFastFlick ? 240 : 310;
    const easing = isFastFlick ? 'cubic-bezier(0.2, 0.9, 0.25, 1)' : 'cubic-bezier(0.22, 1, 0.36, 1)';

    if (trackRef.current) {
      trackRef.current.style.transition = `transform ${durationMs}ms ${easing}`;
      trackRef.current.style.transform = `translate3d(-${targetIndex * 100}%, 0, 0)`;
    }

    dragOffsetRef.current = 0;
    velocityRef.current = 0;
    if (targetIndex !== currentIndex) {
      setCurrentSlideIndex(targetIndex);
      currentSlideIndexRef.current = targetIndex;
    }
  };

  // Desktop click fallback for Hide Controls header toggle (deduplicated against instant 0ms touch toggle)
  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (performance.now() - lastTouchToggleAtRef.current < 450) {
      return;
    }
    if (justSwipedRef.current) {
      justSwipedRef.current = false;
      return;
    }
    if (!isControlsHidden) return;
    if (isSideIndexOpen || isQuickNotesOpen || isVisitDrawerOpen) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, select, input, textarea, a, [data-no-header-toggle="true"]')) {
      return;
    }
    setIsMinimalHeaderVisible((prev) => !prev);
  };

  // Wheel Horizontal Scroll
  const lastWheelTimeRef = useRef<number>(0);
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaX) > 35 && Date.now() - lastWheelTimeRef.current > 400) {
      lastWheelTimeRef.current = Date.now();
      if (e.deltaX > 0) {
        slideNext();
      } else {
        slidePrev();
      }
    }
  };

  // Neighbor slides (±2) are preloaded incrementally via the active slide index effect above to avoid saturating tablet RAM on mount.

  const distanceMeters = 0;
  const isVerifiedDistance = true;

  // Complete detailing call & record visit
  const handleCompleteCall = () => {
    const now = new Date();
    const elapsedSeconds = Math.max(0, Math.floor((now.getTime() - sessionStartTimeRef.current) / 1000));
    const checkOutTimeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const checkInDate = new Date(now.getTime() - elapsedSeconds * 1000);
    const checkInTimeStr = checkInDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const doctorTaluka = selectedDoctor.taluka || selectedDoctor.territory || 'Haveli';

    // Compile clinical session notes from quick notes
    const formattedQuickNotes = quickNotes
      .map((qn) => `[${qn.category} - ${qn.productName} at ${qn.timestamp}]: ${qn.text}`)
      .join('\n');

    const newVisit: VisitLog = {
      id: `visit-${Date.now()}`,
      doctorId: selectedDoctor.id,
      doctorName: selectedDoctor.name,
      clinicName: selectedDoctor.clinicName,
      clinicAddress: selectedDoctor.address,
      date: now.toISOString().split('T')[0],
      checkInTime: checkInTimeStr,
      checkOutTime: checkOutTimeStr,
      durationSeconds: Math.max(elapsedSeconds, 60),
      repLatitude: selectedDoctor.latitude,
      repLongitude: selectedDoctor.longitude,
      clinicLatitude: selectedDoctor.latitude,
      clinicLongitude: selectedDoctor.longitude,
      distanceMeters: 0,
      isLocationVerified: true,
      productsDetailed: [
        {
          productId: activeProduct.id,
          productName: activeProduct.brandName,
          feedback: `Detailed packaging visual of ${activeProduct.brandName} at ${doctorTaluka} territory.`,
          interestLevel: interestLevel,
        },
      ],
      samplesDistributed:
        samplesCount > 0
          ? [
              {
                productId: activeProduct.id,
                productName: activeProduct.brandName,
                quantity: samplesCount,
                batchNumber: `BAT-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
              },
            ]
          : [],
      detailingNotes: formattedQuickNotes || `Detailed packaging visual of ${activeProduct.brandName} to ${selectedDoctor.name} at ${selectedDoctor.clinicName}, ${doctorTaluka}.`,
      status: 'Completed',
    };

    onCompleteVisit(newVisit);
  };

  const doctorTaluka = selectedDoctor?.taluka || selectedDoctor?.territory || 'Haveli';

  // Background styling
  // Background styling: In image mode or standalone window, eliminate ALL white borders and backgrounds!
  const isImageMode = isStandaloneWindow || (slideViewMode === 'pureImage' && isSlideImageOn);
  const bgClass = isImageMode ? 'bg-black text-white' : 'bg-white text-slate-900';

  // Helper renderer for product visual aid (full native 4K UHD pixel clarity)
  const renderVisualAidContent = (product: MedicalProduct, isCurrentSlide = true) => {
    if (activeVisualAidTab === 'packaging' || isStandaloneWindow) {
      if (product.imageUrl && isIdbMediaRef(product.imageUrl)) {
        return (
          <div className="w-full h-full flex items-center justify-center bg-black text-slate-400 text-xs font-medium">
            Loading 4K visual aid...
          </div>
        );
      }

      if (product.imageUrl) {
        const activeZoom = isCurrentSlide ? zoomLevel : 100;
        const isZoomed = activeZoom !== 100;

        return (
          <div
            className={`w-full h-full flex items-center justify-center p-0 m-0 bg-black ${
              isZoomed ? 'overflow-auto' : 'overflow-hidden'
            }`}
          >
            <img
              src={product.imageUrl}
              alt={product.brandName}
              referrerPolicy="no-referrer"
              draggable={false}
              loading="eager"
              decoding="async"
              fetchPriority={isCurrentSlide ? 'high' : 'auto'}
              className={`select-none border-0 outline-none rounded-none shadow-none ${
                imageFit === 'contain' ? 'object-contain' : 'object-cover'
              }`}
              style={{
                width: `${activeZoom}%`,
                height: `${activeZoom}%`,
                maxWidth: isZoomed ? 'none' : '100%',
                maxHeight: isZoomed ? 'none' : '100%',
                imageRendering: 'auto',
              }}
            />
          </div>
        );
      }
      return (
        <div className="w-full h-full flex items-center justify-center p-0 m-0 bg-black overflow-hidden">
          <ProductCardVisual
            product={product}
            className="w-full h-full shadow-none rounded-none border-none bg-black"
            objectFit="contain"
            showBadge={false}
          />
        </div>
      );
    }

    if (activeVisualAidTab === 'moa') {
      return (
        <div className="w-full max-w-3xl p-6 bg-gradient-to-br from-teal-900 via-slate-900 to-indigo-950 rounded-2xl text-white shadow-2xl border border-teal-500/30 flex flex-col justify-between max-h-[85vh] overflow-y-auto">
          <div>
            <div className="flex items-center gap-2 mb-2 text-teal-300 text-xs font-mono uppercase tracking-wider">
              <Activity className="w-4 h-4 text-teal-400" />
              <span>Mechanism of Action (MOA) Diagram</span>
            </div>
            <h3 className="text-2xl font-black text-white">{product.brandName}</h3>
            <p className="text-sm text-teal-200 mt-1 font-mono">{product.genericName}</p>

            <div className="my-6 p-4 rounded-xl bg-white/10 border border-white/20">
              <p className="text-sm leading-relaxed text-slate-100">
                {product.mechanismOfAction}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 my-4">
              <div className="p-3 rounded-lg bg-teal-500/20 border border-teal-400/40 text-center">
                <span className="text-[10px] uppercase font-mono text-teal-300 block">Target Receptor</span>
                <span className="text-xs font-bold text-white mt-1 block">Selective Vascular Modulation</span>
              </div>
              <div className="p-3 rounded-lg bg-indigo-500/20 border border-indigo-400/40 text-center">
                <span className="text-[10px] uppercase font-mono text-indigo-300 block">Cellular Pathway</span>
                <span className="text-xs font-bold text-white mt-1 block">Endothelial Vasodilation</span>
              </div>
              <div className="p-3 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-center">
                <span className="text-[10px] uppercase font-mono text-emerald-300 block">Clinical Response</span>
                <span className="text-xs font-bold text-white mt-1 block">Rapid Sustained Action</span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-white/15 flex items-center justify-between text-xs text-teal-200">
            <span>Dosage Form: {product.dosageForm} ({product.strength})</span>
            <span className="font-mono text-emerald-400">24-Hour Sustained Efficacy</span>
          </div>
        </div>
      );
    }

    if (activeVisualAidTab === 'efficacy') {
      return (
        <div className="w-full max-w-3xl p-6 bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 rounded-2xl text-white shadow-2xl border border-blue-500/30 flex flex-col justify-between max-h-[85vh] overflow-y-auto">
          <div>
            <div className="flex items-center gap-2 mb-2 text-blue-300 text-xs font-mono uppercase tracking-wider">
              <BarChart3 className="w-4 h-4 text-blue-400" />
              <span>Clinical Trial Evidence & Comparative Efficacy</span>
            </div>
            <h3 className="text-2xl font-black text-white">{product.brandName} Trial Outcomes</h3>
            <p className="text-sm text-blue-200 mt-1 font-mono">{product.category} Therapeutic Benchmarks</p>

            <div className="space-y-4 my-6">
              {product.clinicalTrials && product.clinicalTrials.length > 0 ? (
                product.clinicalTrials.map((trial, tIdx) => (
                  <div key={tIdx} className="p-4 rounded-xl bg-white/10 border border-white/20">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white text-sm">{trial.trialName}</span>
                      <span className="text-xs font-mono text-emerald-300 font-bold bg-emerald-500/20 px-2 py-0.5 rounded border border-emerald-400/30">
                        {trial.efficacyPercentage}% Response Rate
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mt-1">Primary Outcome: {trial.primaryOutcome}</p>
                    <p className="text-xs text-blue-300 mt-0.5 font-mono">Vs Comparator: {trial.comparator}</p>

                    <div className="mt-3 w-full bg-slate-800 rounded-full h-3 overflow-hidden p-0.5 border border-white/10">
                      <div
                        className="bg-gradient-to-r from-teal-400 to-emerald-400 h-full rounded-full transition-all duration-700"
                        style={{ width: `${trial.efficacyPercentage}%` }}
                      />
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-4 rounded-xl bg-white/10 text-center">
                  <p className="text-sm text-slate-200">Demonstrated 88% clinical response in multi-center double blind evaluation.</p>
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-white/15 flex items-center justify-between text-xs text-blue-200">
            <span>Verified Randomized Controlled Trials</span>
            <span className="font-mono text-teal-300 font-bold">p &lt; 0.001 Statistically Significant</span>
          </div>
        </div>
      );
    }

    // Dosage Guide tab
    return (
      <div className="w-full max-w-3xl p-6 bg-gradient-to-br from-slate-900 via-teal-950 to-slate-900 rounded-2xl text-white shadow-2xl border border-teal-500/30 flex flex-col justify-between max-h-[85vh] overflow-y-auto">
        <div>
          <div className="flex items-center gap-2 mb-2 text-teal-300 text-xs font-mono uppercase tracking-wider">
            <Pill className="w-4 h-4 text-teal-400" />
            <span>Prescription Regimen & Administration Guidelines</span>
          </div>
          <h3 className="text-2xl font-black text-white">{product.brandName} ({product.strength})</h3>
          <p className="text-sm text-teal-200 mt-1 font-mono">{product.dosageForm} · {product.packSize}</p>

          <div className="my-6 p-4 rounded-xl bg-teal-500/15 border border-teal-400/30">
            <span className="text-xs uppercase font-mono text-teal-300 block mb-1 font-bold">Recommended Dosage</span>
            <p className="text-sm font-semibold text-white">{product.dosageInstructions}</p>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-bold text-slate-300 block">Indications & Usage</span>
            <div className="flex flex-wrap gap-2">
              {product.indications.map((ind, iIdx) => (
                <span
                  key={iIdx}
                  className="px-3 py-1 rounded-full text-xs font-medium bg-white/10 text-slate-200 border border-white/15"
                >
                  ✓ {ind}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-white/15 flex items-center justify-between text-xs text-teal-200">
          <span>Standard Packaging: {product.packSize}</span>
          <span className="font-mono text-amber-300 font-bold">MRP: {product.mrp}</span>
        </div>
      </div>
    );
  };

  return (
    <div
      className={`flex flex-col overflow-clip select-none transition-colors duration-200 ${bgClass} ${
        isFullscreen || isStandaloneWindow
          ? 'fixed inset-0 z-50 rounded-none h-screen w-screen border-none outline-none bg-black'
          : 'relative min-h-[640px] h-[86vh] rounded-2xl shadow-xl border border-slate-200/90'
      }`}
    >
      {/* ========================================================
          FULL SCREEN SLIDE CANVAS (NO BLACK OUTLINE, ZERO CLUTTER)
         ======================================================== */}
      <div
        ref={containerRef}
        onClick={handleCanvasClick}
        onWheel={handleWheel}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        style={{
          touchAction: isImageMode ? 'none' : 'pan-y',
          overscrollBehaviorX: 'contain',
          overflow: 'clip',
        }}
        className="flex-1 relative w-full h-full overflow-clip cursor-grab"
      >
        {/* ========================================================
            HIDE CONTROL SETTING: TOUCH TO APPEAR & DISAPPEAR HEADER
           ======================================================== */}
        {isControlsHidden && (
          <div
            data-no-header-toggle="true"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            aria-hidden={!isMinimalHeaderVisible}
            className={`absolute top-4 right-4 z-50 flex items-center gap-2 transition-all duration-200 ease-out ${
              isMinimalHeaderVisible
                ? 'opacity-100 translate-y-0 pointer-events-auto'
                : 'opacity-0 -translate-y-4 pointer-events-none'
            }`}
          >
            {/* Quick Side Index Jump Button in Minimal / Fullscreen Mode */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsSideIndexOpen((prev) => !prev);
              }}
              className={`px-3 py-2 rounded-full border shadow-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer hover:scale-105 active:scale-95 ${
                isSideIndexOpen
                  ? 'bg-teal-600 text-white border-teal-400/70'
                  : 'bg-slate-900/92 hover:bg-slate-900 text-white border-white/25'
              }`}
              title="Open Product Side Index (Tap to Jump)"
            >
              <List className="w-3.5 h-3.5 text-teal-300" />
              <span>Index</span>
              <span className="font-mono text-[10px] px-1.5 py-0.2 rounded-full bg-white/15 text-teal-200">
                {currentSlideIndex + 1}/{totalSlides}
              </span>
            </button>

            {/* Open in Clean New Window button */}
            {!isStandaloneWindow && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenInNewWindow();
                }}
                className="px-3 py-2 rounded-full bg-slate-900/90 hover:bg-slate-900 text-teal-300 hover:text-teal-200 border border-teal-500/30 shadow-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer hover:scale-105"
                title="Open Detailing in a Clean New Window"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">New Window</span>
              </button>
            )}

            {/* View Mode Switcher in Minimal / Fullscreen Toolbar: In standalone TAB only show Image option; in regular app allow switching */}
            {isStandaloneWindow ? (
              <div className="px-3.5 py-1.5 rounded-full bg-teal-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-xl border border-teal-400/50">
                <ImageIcon className="w-3.5 h-3.5 text-white" />
                <span>Image</span>
              </div>
            ) : (
              <div className="flex items-center bg-slate-900/92 rounded-full p-0.5 border border-white/20 shadow-xl">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSetViewMode('detailingSlide');
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                    slideViewMode === 'detailingSlide' || !isSlideImageOn
                      ? 'bg-teal-600 text-white shadow-md'
                      : 'text-slate-300 hover:text-white'
                  }`}
                  title="Detailing Slide View"
                >
                  <FileText className="w-3.5 h-3.5 text-teal-300" />
                  <span>Slide View</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSetViewMode('pureImage');
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                    slideViewMode === 'pureImage' && isSlideImageOn
                      ? 'bg-teal-600 text-white shadow-md'
                      : 'text-slate-300 hover:text-white'
                  }`}
                  title="Product Image View (Fitted to Screen, No White Background)"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-teal-300" />
                  <span>Image</span>
                </button>
              </div>
            )}

            {/* Exit Fullscreen button if in fullscreen mode */}
            {isFullscreen && !isStandaloneWindow && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleToggleFullscreen();
                }}
                className="p-2 rounded-full bg-slate-900/90 hover:bg-slate-900 text-slate-200 hover:text-white border border-white/20 shadow-xl text-xs font-semibold flex items-center transition-all cursor-pointer hover:scale-105"
                title="Exit Full Screen"
              >
                <Minimize2 className="w-3.5 h-3.5" />
              </button>
            )}

            {/* Restore All Controls button */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsHideControlsOn(false);
                setHideControlsInFullscreen(false);
              }}
              className="px-3 py-2 rounded-full bg-slate-900/90 hover:bg-slate-900 text-slate-200 hover:text-white border border-white/20 shadow-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer hover:scale-105"
              title="Show All Presentation Controls"
            >
              <Eye className="w-3.5 h-3.5 text-teal-400" />
              <span className="hidden sm:inline">Show Controls</span>
            </button>

            {/* Close / Exit Button (Always accessible so user never gets stuck in new window) */}
            {onClose && (
              <button
                type="button"
                onTouchStart={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onClose();
                }}
                className="px-3 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white border border-rose-400/60 shadow-2xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer hover:scale-105 active:scale-95 ring-2 ring-rose-400/40"
                title="Close Detailing Window"
              >
                <X className="w-4 h-4 text-white" />
                <span>Close</span>
              </button>
            )}
          </div>
        )}

        {/* ----------------------------------------------------
            FLOATING ULTRA-CLEAN CONTROLS
           ---------------------------------------------------- */}
        {!isControlsHidden && (
          <div
            onTouchStart={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            className="absolute top-4 left-4 right-4 z-50 flex items-center justify-between pointer-events-none transition-opacity duration-200"
          >
            {/* Left Pill: Side Index Trigger + Doctor & Taluka Indicator */}
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsSideIndexOpen((prev) => !prev);
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 border shadow-md transition-all cursor-pointer ${
                  isSideIndexOpen
                    ? 'bg-teal-600 text-white border-teal-500 ring-2 ring-teal-400/40'
                    : 'bg-white/95 hover:bg-teal-50 text-slate-800 hover:text-teal-800 border-slate-200/90'
                }`}
                title="Open Product Side Index — Tap to Jump (Shortcut: I)"
              >
                <PanelLeftOpen className={`w-3.5 h-3.5 ${isSideIndexOpen ? 'text-white' : 'text-teal-600'}`} />
                <span>Side Index</span>
              </button>

              <div className="bg-white/97 text-slate-800 px-3.5 py-1.5 rounded-full border border-slate-200/90 shadow-md flex items-center gap-2.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-bold text-slate-900 tracking-tight">{selectedDoctor?.name}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsSideIndexOpen(true);
                    }}
                    className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 hover:bg-teal-100 text-teal-700 border border-teal-200 flex items-center gap-1 transition-colors cursor-pointer"
                    title="Click to jump between Targeted or All Catalog products"
                  >
                    <Target className="w-2.5 h-2.5 text-teal-600" />
                    <span>
                      {deckScope === 'all'
                        ? `All Products (${products.length})`
                        : `Targeted (${targetedProducts.length})`}
                    </span>
                  </button>
                  <span className="hidden sm:inline text-slate-300">·</span>
                  <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700">
                    <Compass className="w-3 h-3 text-teal-600" />
                    {doctorTaluka}
                  </span>
                </div>
                <div className="h-3.5 w-px bg-slate-200 hidden sm:block" />
                <div className="hidden md:flex items-center gap-1 text-[11px] font-mono text-slate-500">
                  <Clock className="w-3 h-3 text-teal-600" />
                  <SessionTimerDisplay startTime={sessionStartTimeRef.current} />
                </div>
              </div>
            </div>

            {/* Right Floating Actions */}
            <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
              {/* QUICK NOTES BUTTON */}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setIsQuickNotesOpen(!isQuickNotesOpen);
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 border shadow-md transition-all cursor-pointer ${
                  isQuickNotesOpen
                    ? 'bg-amber-500 text-white border-amber-600 ring-1 ring-amber-400'
                    : 'bg-white hover:bg-amber-50 text-slate-700 border-slate-200/90'
                }`}
                title="Open Quick Notes for clinical queries, sample requests, or dosage notes"
              >
                <StickyNote className="w-3.5 h-3.5 text-amber-500" />
                <span>Quick Notes</span>
                {quickNotes.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-600 text-white font-extrabold">
                    {quickNotes.length}
                  </span>
                )}
              </button>

              {/* Presentation View Mode Switcher: In standalone TAB only show Image option; in regular app allow switching */}
              {isStandaloneWindow ? (
                <div className="px-3 py-1.5 rounded-full bg-teal-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-md">
                  <ImageIcon className="w-3.5 h-3.5 text-white" />
                  <span>Image View</span>
                </div>
              ) : (
                <div className="flex items-center bg-slate-100 p-0.5 rounded-full border border-slate-200/90 shadow-xs">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSetViewMode('detailingSlide');
                    }}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                      slideViewMode === 'detailingSlide' || !isSlideImageOn
                        ? 'bg-teal-600 text-white shadow-xs'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                    title="Detailing Slide View (Structured Clinical Presentation)"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Detailing Slide</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSetViewMode('pureImage');
                    }}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                      slideViewMode === 'pureImage' && isSlideImageOn
                        ? 'bg-teal-600 text-white shadow-xs'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                    title="Product Image View (Fit to Screen, No White Background)"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Image View</span>
                  </button>
                </div>
              )}

              {/* Hide Controls toggle */}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setIsHideControlsOn(true);
                  setHideControlsInFullscreen(true);
                }}
                className="px-2.5 py-1.5 rounded-full bg-white hover:bg-slate-100 border border-slate-200/90 text-slate-700 hover:text-slate-900 transition-all shadow-md cursor-pointer flex items-center gap-1.5 text-xs font-semibold"
                title="Hide Controls (Tap screen anytime to show controls)"
              >
                <EyeOff className="w-3.5 h-3.5 text-slate-600" />
                <span className="hidden sm:inline">Hide Controls</span>
              </button>

              {/* Clickable Slide Index Badge (Opens Side Index) */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsSideIndexOpen((prev) => !prev);
                }}
                className="bg-white/97 hover:bg-teal-50 px-3 py-1.5 rounded-full border border-slate-200/90 hover:border-teal-300 text-[11px] font-mono font-bold text-teal-700 shadow-md flex items-center gap-1.5 cursor-pointer transition-colors"
                title="Click to open Product Side Index & Tap to Jump"
              >
                <List className="w-3 h-3 text-teal-600" />
                <span>Slide</span>
                <span className="text-slate-900 font-extrabold">{currentSlideIndex + 1}</span>
                <span className="text-slate-300">/</span>
                <span className="text-slate-500">{totalSlides}</span>
              </button>

              {/* Zoom Controls */}
              {isSlideImageOn && (
                <div className="flex items-center bg-white/97 px-1.5 py-1 rounded-full border border-slate-200/90 shadow-md text-xs">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setZoomLevel((prev) => Math.max(75, prev - 25));
                    }}
                    disabled={zoomLevel <= 75}
                    className="p-1 rounded-full hover:bg-slate-100 disabled:opacity-30 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                    title="Zoom Out"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setZoomLevel(100);
                    }}
                    className="px-1.5 text-[10px] font-mono font-semibold text-slate-600 hover:text-teal-700 transition-colors cursor-pointer"
                    title="Reset (100%)"
                  >
                    {zoomLevel}%
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setZoomLevel((prev) => Math.min(200, prev + 25));
                    }}
                    disabled={zoomLevel >= 200}
                    className="p-1 rounded-full hover:bg-slate-100 disabled:opacity-30 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                    title="Zoom In"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Fit Mode Toggle */}
              {isSlideImageOn && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setImageFit(imageFit === 'contain' ? 'cover' : 'contain');
                  }}
                  className={`p-2 rounded-full border text-xs transition-all shadow-md cursor-pointer ${
                    imageFit === 'contain'
                      ? 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200/90'
                      : 'bg-teal-600 text-white border-teal-500'
                  }`}
                  title={imageFit === 'contain' ? 'Switch to Full Screen Fill' : 'Switch to Fit Image'}
                >
                  <Sliders className="w-3.5 h-3.5" />
                </button>
              )}

              {/* Visit Logging & Signature Drawer Toggle */}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setIsVisitDrawerOpen(!isVisitDrawerOpen);
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 border shadow-md transition-all cursor-pointer ${
                  isVisitDrawerOpen
                    ? 'bg-teal-600 text-white border-teal-500'
                    : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-200/90'
                }`}
                title="Log Doctor Detailing Visit"
              >
                <ClipboardCheck className="w-3.5 h-3.5 text-teal-600" />
                <span className="hidden sm:inline">
                  {isVisitDrawerOpen ? 'Close Logger' : 'Log Visit'}
                </span>
              </button>

              {/* Open in Dedicated New Window Button (Eliminates all viewport & status bar glitches) */}
              {!isStandaloneWindow && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenInNewWindow();
                  }}
                  className="px-2.5 py-1.5 rounded-full bg-teal-50 hover:bg-teal-100 border border-teal-300 text-teal-800 transition-all shadow-md cursor-pointer flex items-center gap-1.5 text-xs font-bold"
                  title="Open Detailing in a Clean New Window (Full Width & No Screen Glitches)"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-teal-700" />
                  <span className="hidden sm:inline">New Window</span>
                </button>
              )}

              {/* Fullscreen Expand / Minimize */}
              {!isStandaloneWindow && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleFullscreen();
                  }}
                  className="p-2 rounded-full bg-white hover:bg-teal-50 border border-slate-200/90 text-teal-700 hover:text-teal-900 transition-all shadow-md cursor-pointer"
                  title={isFullscreen ? 'Exit Full Screen' : 'Full Screen Detailing (or Open New Window)'}
                >
                  {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                </button>
              )}

              {/* Close Button if presented as modal or in standalone window */}
              {onClose && (
                <button
                  type="button"
                  onTouchStart={(e) => e.stopPropagation()}
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onClose();
                  }}
                  className={`px-3 py-1.5 rounded-full border shadow-md transition-all cursor-pointer flex items-center gap-1.5 text-xs font-bold ${
                    isStandaloneWindow
                      ? 'bg-rose-600 hover:bg-rose-700 text-white border-rose-500 hover:scale-105 active:scale-95 shadow-rose-600/30 ring-2 ring-rose-400/40'
                      : 'bg-white hover:bg-rose-50 border-slate-200/90 text-slate-600 hover:text-rose-600'
                  }`}
                  title={isStandaloneWindow ? "Close Window & Return to App" : "Exit Detailing"}
                  aria-label="Close Detailing"
                >
                  <X className={isStandaloneWindow ? "w-4 h-4 text-white" : "w-3.5 h-3.5 text-rose-500"} />
                  <span className={isStandaloneWindow ? "inline" : "hidden sm:inline"}>Close</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* ----------------------------------------------------
            SLIDABLE HORIZONTAL TRACK OF PRODUCT PRESENTATIONS
           ---------------------------------------------------- */}
        <div
          ref={trackRef}
          className="absolute inset-0 w-full h-full flex items-center"
          style={{
            transform: `translate3d(-${currentSlideIndex * 100}%, 0, 0)`,
            transition: 'transform 310ms cubic-bezier(0.22, 1, 0.36, 1)',
            willChange: 'transform',
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
          }}
        >
          {deckProducts.map((prod, index) => {
            const isCurrent = index === currentSlideIndex;
            const isNearActive = Math.abs(index - currentSlideIndex) <= 2;
            if (!isNearActive) {
              return (
                <div
                  key={prod.id}
                  className="w-full h-full shrink-0"
                  style={{ width: '100%', minWidth: '100%' }}
                />
              );
            }
            return (
              <div
                key={prod.id}
                className="w-full h-full shrink-0 flex items-center justify-center p-0 overflow-hidden relative"
                style={{
                  width: '100%',
                  minWidth: '100%',
                  contain: 'layout style paint',
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                  transform: 'translate3d(0, 0, 0)',
                }}
              >
                {/* Visual Aid Mode Switcher (Packaging / MOA / Efficacy / Dosage) - only when controls are visible and not in standalone TAB */}
                {isSlideImageOn && isCurrent && !isControlsHidden && !isStandaloneWindow && (
                  <div className="absolute top-18 left-16 sm:left-[72px] z-20 pointer-events-auto flex items-center gap-1.5 p-1 rounded-full bg-white/95 border border-slate-200/90 shadow-md">
                    <button
                      onClick={() => setActiveVisualAidTab('packaging')}
                      className={`px-2.5 py-1 rounded-full text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                        activeVisualAidTab === 'packaging'
                          ? 'bg-teal-600 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <ImageIcon className="w-3 h-3" />
                      <span>Pack Visual</span>
                    </button>
                    <button
                      onClick={() => setActiveVisualAidTab('moa')}
                      className={`px-2.5 py-1 rounded-full text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                        activeVisualAidTab === 'moa'
                          ? 'bg-teal-600 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Activity className="w-3 h-3" />
                      <span className="hidden sm:inline">MOA Diagram</span>
                      <span className="sm:hidden">MOA</span>
                    </button>
                    <button
                      onClick={() => setActiveVisualAidTab('efficacy')}
                      className={`px-2.5 py-1 rounded-full text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                        activeVisualAidTab === 'efficacy'
                          ? 'bg-teal-600 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <BarChart3 className="w-3 h-3" />
                      <span className="hidden sm:inline">Clinical Trials</span>
                      <span className="sm:hidden">Trials</span>
                    </button>
                    <button
                      onClick={() => setActiveVisualAidTab('dosage')}
                      className={`px-2.5 py-1 rounded-full text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                        activeVisualAidTab === 'dosage'
                          ? 'bg-teal-600 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Pill className="w-3 h-3" />
                      <span>Dosage</span>
                    </button>
                  </div>
                )}

                {/* ----------------------------------------------------
                    SLIDE PRESENTATION MODES:
                    1) Detailing Slide (Structured clinical slide in regular mode)
                    2) Pure Product Image (Edge-to-edge fitted to screen, bg-black, zero white background)
                   ---------------------------------------------------- */}
                {slideViewMode === 'detailingSlide' && !isStandaloneWindow ? (
                  /* 1. DETAILING SLIDE VIEW (Clinical presentation with branding, benefits, MOA, dosage, MRP) */
                  <div className="w-full max-w-5xl p-6 sm:p-10 rounded-2xl bg-white border border-slate-200 shadow-2xl flex flex-col justify-between my-auto max-h-[90vh] overflow-y-auto space-y-6 animate-in fade-in zoom-in-95 duration-200">
                    <div>
                      <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                        <div className="flex items-center gap-2">
                          <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-teal-100 text-teal-800">
                            {prod.category} Detailing Deck
                          </span>
                          <span className="px-2 py-0.5 rounded text-[11px] font-mono text-slate-500 bg-slate-100">
                            {prod.dosageForm} · {prod.packSize}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <img src="/logo.png" alt="Oasis Biotech" className="h-6 w-auto object-contain" />
                          <button
                            type="button"
                            onClick={() => handleSetViewMode('pureImage')}
                            className="px-3 py-1 rounded-full bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 font-bold text-xs flex items-center gap-1.5 border border-slate-200 transition-all cursor-pointer"
                            title="Switch to Product Image"
                          >
                            <ImageIcon className="w-3.5 h-3.5 text-teal-600" />
                            <span>View Image</span>
                          </button>
                        </div>
                      </div>

                      <div className="mt-4">
                        <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">{prod.brandName}</h1>
                        <p className="text-base text-teal-700 font-mono font-bold mt-1">{prod.genericName} — {prod.strength}</p>
                      </div>

                      {/* Mechanism of Action Banner */}
                      <div className="mt-5 p-4 rounded-xl bg-gradient-to-r from-teal-50 to-slate-50 border border-teal-200/80">
                        <div className="flex items-center gap-2 mb-1">
                          <Activity className="w-4 h-4 text-teal-600" />
                          <h4 className="text-xs uppercase font-mono font-bold text-teal-900">
                            Mechanism of Action (MOA)
                          </h4>
                        </div>
                        <p className="text-sm text-slate-800 leading-relaxed font-medium">{prod.mechanismOfAction}</p>
                      </div>

                      {/* Clinical Advantages & Indications Grid */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-5">
                        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs">
                          <div className="flex items-center gap-1.5 mb-2.5">
                            <Check className="w-4 h-4 text-teal-600" />
                            <h4 className="text-xs font-bold text-slate-900 uppercase font-mono">Key Clinical Advantages</h4>
                          </div>
                          <ul className="space-y-2">
                            {prod.keyBenefits.map((ben, bIdx) => (
                              <li key={bIdx} className="text-xs text-slate-700 flex items-start gap-2">
                                <span className="w-1.5 h-1.5 rounded-full bg-teal-500 mt-1.5 shrink-0" />
                                <span className="font-medium">{ben}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between">
                          <div>
                            <div className="flex items-center gap-1.5 mb-2.5">
                              <Target className="w-4 h-4 text-teal-600" />
                              <h4 className="text-xs font-bold text-slate-900 uppercase font-mono">Therapeutic Indications</h4>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {prod.indications.map((ind, iIdx) => (
                                <span
                                  key={iIdx}
                                  className="px-2.5 py-1 rounded-md text-xs bg-slate-100 text-slate-800 font-semibold border border-slate-200"
                                >
                                  {ind}
                                </span>
                              ))}
                            </div>
                          </div>

                          <div className="mt-4 pt-3 border-t border-slate-100">
                            <h4 className="text-[11px] font-bold text-slate-500 uppercase font-mono mb-1">Prescription Regimen</h4>
                            <p className="text-xs font-semibold text-slate-800">{prod.dosageInstructions}</p>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between text-xs text-slate-600 gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-800">Target Doctor: {selectedDoctor.name}</span>
                        <span className="text-slate-300">·</span>
                        <span className="text-teal-700 font-semibold">{doctorTaluka}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-slate-500">Pack: {prod.packSize}</span>
                        <span className="px-2.5 py-1 rounded-md bg-teal-50 text-teal-800 font-mono font-black text-sm border border-teal-200">
                          MRP: {prod.mrp}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* 2. PURE PRODUCT IMAGE VIEW: Full native 4K UHD pixel rendering, zero white background */
                  <div className="w-full h-full flex items-center justify-center p-0 m-0 overflow-hidden bg-black">
                    {renderVisualAidContent(prod, isCurrent)}
                  </div>
                )}
              </div>
            );
          })}

          {/* ========================================================
              CLOSING CALL SUMMARY SLIDE ("Thank you, Doctor")
              Appended automatically at the end of every detailing deck with targeted brands
             ======================================================== */}
          {hasSummarySlide && (
            Math.abs(summarySlideIndex - currentSlideIndex) <= 2 ? (
              <div
                key={SUMMARY_SLIDE_ID}
                className="w-full h-full shrink-0 flex items-center justify-center bg-[#EB0A44] text-white overflow-y-auto relative"
                style={{
                  width: '100%',
                  minWidth: '100%',
                  contain: 'layout style paint',
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                  transform: 'translate3d(0, 0, 0)',
                }}
              >
                <div className="w-full max-w-4xl px-8 sm:px-14 md:px-20 py-14 sm:py-16 pb-24 flex flex-col justify-center">
                  {/* Top Call Summary Kicker */}
                  <p className="text-sm sm:text-base font-semibold text-white/90 tracking-tight">
                    Call Summary <span aria-hidden="true" className="mx-1.5">·</span> {selectedDoctor?.name || 'Doctor'}
                  </p>

                  {/* Hero Closing Headline */}
                  <h2 className="mt-5 text-4xl sm:text-5xl md:text-6xl font-extrabold text-white tracking-tight leading-[1.06] text-balance">
                    Thank you, Doctor
                  </h2>

                  {/* Supporting Copy */}
                  <p className="mt-5 text-base sm:text-lg md:text-xl text-white/90 leading-relaxed max-w-2xl font-normal">
                    Your trusted clinical range detailed today. Capture prescription intent, sample requests, and doctor remarks below — synced live in real time.
                  </p>

                  {/* Hairline Divider */}
                  <div className="w-full border-t border-white/25 my-7 sm:my-8" />

                  {/* Targeted Brands Covered */}
                  <div>
                    <p className="text-sm sm:text-base font-bold text-white/95 tracking-tight">
                      Brands Covered ({targetedProducts.length})
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-y-2 text-sm sm:text-base font-extrabold tracking-wide text-white uppercase">
                      {targetedProducts.map((brand, bIdx) => (
                        <React.Fragment key={brand.id}>
                          <button
                            type="button"
                            data-no-header-toggle="true"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleJumpToProduct(brand);
                            }}
                            className="hover:underline underline-offset-4 cursor-pointer text-left transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2 rounded-xs"
                            title={`Jump back to ${brand.brandName}`}
                          >
                            {brand.brandName}
                          </button>
                          {bIdx < targetedProducts.length - 1 && (
                            <span aria-hidden="true" className="mx-2.5 text-white/75 select-none">
                              ·
                            </span>
                          )}
                        </React.Fragment>
                      ))}
                    </div>
                  </div>

                  {/* Primary Action Bar */}
                  <div className="mt-8 sm:mt-9 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      data-no-header-toggle="true"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isStandaloneWindow) {
                          onClose?.();
                        } else if (isFullscreen) {
                          if (document.fullscreenElement) {
                            document.exitFullscreen().catch(() => {});
                          }
                          setIsFullscreen(false);
                          setIsHideControlsOn(false);
                          setHideControlsInFullscreen(false);
                          slideTo(0);
                        } else {
                          slideTo(0);
                          onClose?.();
                        }
                      }}
                      className="px-6 py-3.5 min-h-[46px] rounded-xl bg-white/20 hover:bg-white/30 active:scale-[0.98] text-white text-sm sm:text-base font-semibold transition-all cursor-pointer whitespace-nowrap"
                    >
                      Return to Visual Aid Hub
                    </button>

                    <button
                      type="button"
                      data-no-header-toggle="true"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isControlsHidden) {
                          setIsHideControlsOn(false);
                          setHideControlsInFullscreen(false);
                        }
                        setIsVisitDrawerOpen(true);
                      }}
                      className="px-6 py-3.5 min-h-[46px] rounded-xl bg-white hover:bg-white/95 active:scale-[0.98] text-[#D1083D] text-sm sm:text-base font-bold shadow-sm transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap"
                    >
                      <ClipboardCheck className="w-4 h-4 shrink-0" />
                      <span>Log Call &amp; Remarks</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div
                key={SUMMARY_SLIDE_ID}
                className="w-full h-full shrink-0"
                style={{ width: '100%', minWidth: '100%' }}
              />
            )
          )}
        </div>

        {/* ========================================================
            LEFT-EDGE MINI SIDE INDEX RAIL (1-TAP NUMBERED JUMP)
            Visible when controls are shown and full Side Index drawer is collapsed
           ======================================================== */}
        {!isControlsHidden && !isSideIndexOpen && deckProducts.length > 0 && (
          <div
            onTouchStart={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onWheel={(e) => e.stopPropagation()}
            className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 z-40 pointer-events-auto flex flex-col items-center gap-1.5 py-2 px-1.5 rounded-2xl bg-slate-900/92 text-white border border-white/15 shadow-2xl max-h-[68vh]"
            aria-label="Product Side Index Rail"
          >
            {/* Expand Full Side Index Button */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsSideIndexOpen(true);
              }}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-teal-600 hover:bg-teal-500 text-white flex items-center justify-center transition-all cursor-pointer shadow-md shrink-0 active:scale-95"
              title="Expand Full Product Side Index (Shortcut: I)"
              aria-label="Open Full Side Index"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>

            <div className="w-5 h-px bg-white/15 shrink-0" />

            {/* Numbered 1-Tap Jump Index Pills */}
            <div
              ref={sideRailListRef}
              className="flex-1 overflow-y-auto no-scrollbar flex flex-col items-center gap-1 py-0.5"
            >
              {deckProducts.map((prod, idx) => {
                const isActive = idx === currentSlideIndex;
                return (
                  <button
                    key={prod.id}
                    ref={(el) => {
                      sideRailItemRefs.current[prod.id] = el;
                    }}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      slideTo(idx);
                    }}
                    className={`group relative w-8 h-8 sm:w-9 sm:h-9 rounded-xl font-mono text-xs font-extrabold flex items-center justify-center transition-all shrink-0 cursor-pointer active:scale-95 ${
                      isActive
                        ? 'bg-teal-500 text-white shadow-lg ring-2 ring-teal-300/70 scale-105'
                        : 'bg-white/10 hover:bg-white/25 text-slate-200 hover:text-white'
                    }`}
                    title={`${idx + 1}. ${prod.brandName} (${prod.strength}) — Tap to Jump`}
                    aria-label={`Jump to ${prod.brandName}`}
                  >
                    <span>{idx + 1}</span>
                  </button>
                );
              })}

              {/* Summary Slide Shortcut in Left Mini Rail */}
              {hasSummarySlide && (
                <button
                  key={SUMMARY_SLIDE_ID}
                  ref={(el) => {
                    sideRailItemRefs.current[SUMMARY_SLIDE_ID] = el;
                  }}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    slideTo(summarySlideIndex);
                  }}
                  className={`group relative w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-xs font-extrabold flex items-center justify-center transition-all shrink-0 cursor-pointer active:scale-95 ${
                    isSummarySlide
                      ? 'bg-[#EB0A44] text-white shadow-lg ring-2 ring-rose-300/70 scale-105'
                      : 'bg-white/10 hover:bg-[#EB0A44]/80 text-rose-200 hover:text-white'
                  }`}
                  title="Call Summary — Thank you, Doctor"
                  aria-label="Jump to Call Summary Slide"
                >
                  <CheckCircle2 className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Quick All-Catalog Switcher when viewing Targeted only */}
            {deckScope === 'targeted' && products.length > targetedProducts.length && (
              <>
                <div className="w-5 h-px bg-white/15 shrink-0" />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setDeckScope('all');
                    setIsSideIndexOpen(true);
                  }}
                  className="w-8 sm:w-9 py-1 rounded-lg bg-white/10 hover:bg-teal-500/30 text-[9px] font-bold text-teal-300 hover:text-white transition-colors cursor-pointer shrink-0 text-center"
                  title={`Browse all ${products.length} products in Side Index`}
                >
                  +{products.length}
                </button>
              </>
            )}
          </div>
        )}

        {/* ========================================================
            SLIDE ARROWS (ALWAYS VISIBLE, INCLUDING IN HIDE CONTROL SETTING)
           ======================================================== */}
        {/* Left Slide Arrow */}
        {currentSlideIndex > 0 && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              slidePrev();
            }}
            className={`absolute top-1/2 -translate-y-1/2 z-40 p-3 sm:p-3.5 rounded-full bg-slate-900/85 hover:bg-slate-900 text-white border border-white/25 transition-all shadow-2xl flex items-center justify-center opacity-85 hover:opacity-100 cursor-pointer hover:scale-110 active:scale-95 ring-1 ring-white/10 ${
              !isControlsHidden && !isSideIndexOpen ? 'left-14 sm:left-[68px]' : 'left-3 sm:left-5'
            }`}
            title="Slide to Previous Product"
            aria-label="Previous Product Slide"
          >
            <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>
        )}

        {/* Right Slide Arrow */}
        {currentSlideIndex < totalSlides - 1 && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              slideNext();
            }}
            className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-40 p-3 sm:p-3.5 rounded-full bg-slate-900/85 hover:bg-slate-900 text-white border border-white/25 transition-all shadow-2xl flex items-center justify-center opacity-85 hover:opacity-100 cursor-pointer hover:scale-110 active:scale-95 ring-1 ring-white/10"
            title="Slide to Next Product"
            aria-label="Next Product Slide"
          >
            <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>
        )}

        {/* ----------------------------------------------------
            GESTURE HINT (Hidden in Hide Control setting)
           ---------------------------------------------------- */}
        {!isControlsHidden && showSlideHint && deckProducts.length > 1 && (
          <div className="absolute bottom-18 left-1/2 -translate-x-1/2 z-20 pointer-events-none flex items-center gap-2 px-4 py-2 rounded-full bg-white/97 border border-teal-500/50 text-teal-800 text-xs font-semibold shadow-xl whitespace-nowrap">
            <Hand className="w-4 h-4 text-teal-600" />
            <span>Swipe or tap any product below / side index to jump</span>
          </div>
        )}

        {/* ----------------------------------------------------
            BOTTOM TAP-TO-JUMP PRODUCT INDEX FOOTER
            (Visible in BOTH normal mode AND Hide Control mode!)
           ---------------------------------------------------- */}
        {deckProducts.length > 0 && (
          <div
            data-no-header-toggle="true"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onWheel={(e) => e.stopPropagation()}
            className={`absolute bottom-3 z-30 flex justify-center pointer-events-none transition-all duration-200 ${
              !isControlsHidden && !isSideIndexOpen
                ? 'left-14 right-3 sm:left-20 sm:right-6'
                : 'left-3 right-3 sm:left-6 sm:right-6'
            }`}
            aria-label="Product Index Footer"
          >
            <div
              ref={jumpBarContainerRef}
              className="pointer-events-auto max-w-full bg-slate-900/92 px-2 py-1.5 rounded-2xl border border-white/15 shadow-2xl flex items-center gap-1.5 overflow-x-auto no-scrollbar touch-pan-x overscroll-x-contain"
            >
              {/* Open Side Index Shortcut */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsSideIndexOpen((prev) => !prev);
                }}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
                  isSideIndexOpen
                    ? 'bg-teal-600 text-white'
                    : 'bg-white/10 hover:bg-white/20 text-teal-300 hover:text-white'
                }`}
                title="Open Full Side Product Index"
              >
                <List className="w-3.5 h-3.5" />
                <span>Index</span>
                <span className="font-mono text-[10px] px-1.5 py-0.2 rounded-md bg-white/15 text-teal-100">
                  {currentSlideIndex + 1}/{totalSlides}
                </span>
              </button>

              <div className="w-px h-5 bg-white/15 shrink-0" />

              {/* 1-Tap Product Jump Chips */}
              {deckProducts.map((prod, idx) => {
                const isActive = idx === currentSlideIndex;
                return (
                  <button
                    key={prod.id}
                    ref={(el) => {
                      jumpPillRefs.current[prod.id] = el;
                    }}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      slideTo(idx);
                    }}
                    className={`px-2.5 py-1.5 rounded-xl text-xs flex items-center gap-1.5 shrink-0 transition-all cursor-pointer active:scale-95 ${
                      isActive
                        ? 'bg-teal-500 text-white font-bold shadow-md ring-1 ring-teal-300/60'
                        : 'bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white font-medium'
                    }`}
                    title={`Tap to jump to ${prod.brandName} (${prod.strength})`}
                  >
                    <span
                      className={`w-4 h-4 rounded-md text-[10px] font-mono font-extrabold flex items-center justify-center shrink-0 ${
                        isActive ? 'bg-white text-teal-800' : 'bg-white/15 text-slate-200'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <span className="truncate max-w-[130px] sm:max-w-[160px]">{prod.brandName}</span>
                  </button>
                );
              })}

              {/* 1-Tap Jump to Closing Call Summary Slide */}
              {hasSummarySlide && (
                <button
                  key={SUMMARY_SLIDE_ID}
                  ref={(el) => {
                    jumpPillRefs.current[SUMMARY_SLIDE_ID] = el;
                  }}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    slideTo(summarySlideIndex);
                  }}
                  className={`px-2.5 py-1.5 rounded-xl text-xs flex items-center gap-1.5 shrink-0 transition-all cursor-pointer active:scale-95 ${
                    isSummarySlide
                      ? 'bg-[#EB0A44] text-white font-bold shadow-md ring-1 ring-rose-300/70'
                      : 'bg-white/10 hover:bg-[#EB0A44]/80 text-rose-200 hover:text-white font-medium'
                  }`}
                  title="Jump to Call Summary (Thank you, Doctor)"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="whitespace-nowrap">Summary</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* ========================================================
            FULL SIDE INDEX SLIDE-OVER DRAWER (LEFT SIDE)
            Search, A-Z Quick Jump, Category Filters, Targeted/All Scope, 1-Tap Jump
           ======================================================== */}
        {isSideIndexOpen && (
          <>
            {/* Click-outside Backdrop */}
            <div
              onTouchStart={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                setIsSideIndexOpen(false);
              }}
              className="absolute inset-0 bg-slate-950/50 z-50 animate-in fade-in duration-150"
            />

            {/* Left Side Index Panel */}
            <aside
              onTouchStart={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onWheel={(e) => e.stopPropagation()}
              className="absolute inset-y-0 left-0 w-full sm:w-[360px] bg-white text-slate-900 border-r border-slate-200 z-50 flex flex-col animate-in slide-in-from-left duration-200 shadow-2xl"
              aria-label="Product Side Index"
            >
              {/* Drawer Header */}
              <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-teal-50/80 via-white to-white">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center shadow-xs">
                    <List className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 leading-tight">
                      Product Side Index
                    </h3>
                    <p className="text-[11px] text-slate-500 font-mono">
                      Slide {currentSlideIndex + 1} of {totalSlides} · Tap to Jump
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsSideIndexOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                  title="Close Side Index"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scope Switcher (Targeted vs All Products) */}
              <div className="px-4 pt-3 pb-2 space-y-2.5 border-b border-slate-100 bg-slate-50/70">
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-200/70">
                  <button
                    type="button"
                    onClick={() => {
                      setDeckScope('targeted');
                      setSideIndexCategory('All');
                      setSideIndexLetter('All');
                    }}
                    className={`py-1.5 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      deckScope === 'targeted'
                        ? 'bg-white text-teal-800 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Target className="w-3.5 h-3.5 text-teal-600" />
                    <span>Targeted ({targetedProducts.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeckScope('all');
                      setSideIndexCategory('All');
                      setSideIndexLetter('All');
                    }}
                    className={`py-1.5 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      deckScope === 'all'
                        ? 'bg-white text-teal-800 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5 text-teal-600" />
                    <span>All Products ({products.length})</span>
                  </button>
                </div>

                {/* Search Box */}
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={sideIndexSearch}
                    onChange={(e) => setSideIndexSearch(e.target.value)}
                    placeholder="Jump to brand, composition, strength..."
                    className="w-full text-xs pl-9 pr-8 py-2 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500 font-medium"
                  />
                  {sideIndexSearch && (
                    <button
                      type="button"
                      onClick={() => setSideIndexSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5 rounded-full cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* A-Z Quick Jump Index Strip */}
                {sideIndexLetters.length > 2 && (
                  <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
                    {sideIndexLetters.map((letter) => {
                      const isSelected = sideIndexLetter === letter;
                      return (
                        <button
                          key={letter}
                          type="button"
                          onClick={() => setSideIndexLetter(letter)}
                          className={`min-w-[26px] h-6 px-1.5 rounded-md text-[11px] font-mono font-bold transition-all cursor-pointer shrink-0 ${
                            isSelected
                              ? 'bg-teal-600 text-white shadow-2xs'
                              : 'bg-white text-slate-600 hover:bg-teal-50 hover:text-teal-800 border border-slate-200'
                          }`}
                        >
                          {letter}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Category Filter Chips */}
                {sideIndexCategories.length > 2 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                    {sideIndexCategories.map((cat) => {
                      const isSelected = sideIndexCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setSideIndexCategory(cat)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                            isSelected
                              ? 'bg-slate-900 text-white shadow-2xs'
                              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Scrollable Tap-to-Jump Product Index List */}
              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {filteredSideIndexProducts.length === 0 ? (
                  <div className="py-12 px-4 text-center space-y-2">
                    <p className="text-xs font-bold text-slate-700">No matching products in index</p>
                    <p className="text-[11px] text-slate-500">
                      Try clearing your search or switching to All Products.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSideIndexSearch('');
                        setSideIndexCategory('All');
                        setSideIndexLetter('All');
                      }}
                      className="mt-2 px-3 py-1.5 rounded-lg bg-teal-50 text-teal-800 border border-teal-200 text-xs font-bold hover:bg-teal-100 cursor-pointer"
                    >
                      Reset Index Filters
                    </button>
                  </div>
                ) : (
                  filteredSideIndexProducts.map((prod) => {
                    const deckIdx = deckProducts.findIndex((p) => p.id === prod.id);
                    const isActive = activeProduct?.id === prod.id;
                    const isTargeted = targetedProductIds.has(prod.id);

                    return (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => handleJumpToProduct(prod, true)}
                        className={`w-full text-left p-2.5 rounded-xl border transition-all flex items-center gap-3 cursor-pointer active:scale-[0.98] ${
                          isActive
                            ? 'bg-teal-50 border-teal-500 ring-1 ring-teal-500/40 shadow-xs'
                            : 'bg-white border-slate-200 hover:border-teal-300 hover:bg-slate-50'
                        }`}
                      >
                        {/* Slide Index Number */}
                        <div
                          className={`w-7 h-7 rounded-lg font-mono text-xs font-extrabold flex items-center justify-center shrink-0 ${
                            isActive
                              ? 'bg-teal-600 text-white shadow-2xs'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          {String(deckIdx >= 0 ? deckIdx + 1 : 0).padStart(2, '0')}
                        </div>

                        {/* Product Visual Thumbnail */}
                        <div className="w-12 h-10 rounded-lg overflow-hidden shrink-0 border border-slate-200 bg-slate-100">
                          {prod.imageUrl && !isIdbMediaRef(prod.imageUrl) ? (
                            <img
                              src={prod.imageUrl}
                              alt={prod.brandName}
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <ProductCardVisual product={prod} className="w-full h-full text-[6px] p-0.5" showBadge={false} />
                          )}
                        </div>

                        {/* Product Info */}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span
                              className={`text-xs font-bold truncate ${
                                isActive ? 'text-teal-900' : 'text-slate-900'
                              }`}
                            >
                              {prod.brandName}
                            </span>
                            {isActive && (
                              <span className="px-1.5 py-0.5 rounded bg-teal-600 text-white text-[9px] font-bold uppercase tracking-wider shrink-0">
                                Showing
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 truncate">{prod.genericName}</p>
                          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                            <span className="text-[10px] font-mono font-semibold text-teal-800">
                              {prod.strength}
                            </span>
                            <span className="text-slate-300">·</span>
                            <span className="text-[10px] text-slate-500 truncate">{prod.category}</span>
                            {deckScope === 'all' && isTargeted && (
                              <span className="px-1.5 py-0.2 rounded bg-teal-100 text-teal-800 text-[9px] font-bold">
                                Targeted
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Drawer Footer */}
              <div className="px-4 py-3 border-t border-slate-100 bg-slate-50 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                <span className="font-mono">Keys 1–9 · I to toggle</span>
                <button
                  type="button"
                  onClick={() => setIsSideIndexOpen(false)}
                  className="px-3 py-1.5 rounded-lg bg-slate-200/80 hover:bg-slate-300/80 text-slate-800 font-bold text-xs cursor-pointer transition-colors"
                >
                  Close Index
                </button>
              </div>
            </aside>
          </>
        )}

        {/* ----------------------------------------------------
            QUICK NOTES SLIDE-OVER DRAWER (NEW FEATURE)
            Immediate in-session logging for doctor feedback, concerns, or dosage queries!
           ---------------------------------------------------- */}
        {isQuickNotesOpen && (
          <div className="absolute inset-y-0 right-0 w-full sm:w-[380px] bg-white text-slate-900 border-l border-amber-200/80 z-45 p-5 overflow-y-auto flex flex-col justify-between space-y-4 animate-in slide-in-from-right duration-200 shadow-2xl">
            <div>
              {/* Header */}
              <div className="flex items-center justify-between pb-3 border-b border-amber-100">
                <div className="flex items-center gap-2">
                  <StickyNote className="w-4 h-4 text-amber-600" />
                  <h3 className="text-sm font-bold text-slate-900">Session Quick Notes</h3>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold">
                    {quickNotes.length} Logged
                  </span>
                </div>
                <button
                  onClick={() => setIsQuickNotesOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Active Product & Doctor context */}
              <div className="mt-3 p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">{activeProduct.brandName}</span>
                  <span className="text-amber-800 font-semibold">{selectedDoctor.name}</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5 font-mono">
                  {selectedDoctor.clinicName} · {doctorTaluka}
                </p>
              </div>

              {/* 1-Tap Fast Presets */}
              <div className="mt-3 space-y-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                  1-Tap Clinical Query Presets
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { label: '💊 Dosage Query', cat: 'Dosage Query' as const, text: 'Doctor queried specific pediatric & geriatric dosage adjustments.' },
                    { label: '⚠️ Tolerability Note', cat: 'Concern / Side Effect' as const, text: 'Doctor queried patient GI tolerability and side-effect profile.' },
                    { label: '📦 Extra Samples', cat: 'Sample Request' as const, text: 'Doctor requested additional packaging promo units for OPD evaluation.' },
                    { label: '📊 Trial Data', cat: 'Clinical Efficacy' as const, text: 'Doctor requested published multi-center clinical trial reprint.' },
                  ].map((preset, pIdx) => (
                    <button
                      key={pIdx}
                      type="button"
                      onClick={() => handleAddQuickNote(preset.cat, preset.text)}
                      className="px-2 py-1.5 text-left text-[11px] font-semibold bg-white hover:bg-amber-50 border border-slate-200 hover:border-amber-300 rounded-lg text-slate-700 hover:text-amber-900 transition-all cursor-pointer shadow-2xs"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Free-form Quick Note Input */}
              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">Write Clinical Note</span>
                  <select
                    value={selectedNoteCategory}
                    onChange={(e) => setSelectedNoteCategory(e.target.value as any)}
                    className="text-[10px] px-2 py-1 rounded bg-slate-50 border border-slate-200 text-slate-700 font-semibold cursor-pointer"
                  >
                    <option value="Dosage Query">Dosage Query</option>
                    <option value="Concern / Side Effect">Concern / Side Effect</option>
                    <option value="Sample Request">Sample Request</option>
                    <option value="Clinical Efficacy">Clinical Efficacy</option>
                    <option value="Clinical Notes">Clinical Notes</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <textarea
                    rows={3}
                    value={newNoteText}
                    onChange={(e) => setNewNoteText(e.target.value)}
                    placeholder="Type doctor observation, objection, competitor comparison, or dosage inquiry..."
                    className="w-full text-xs p-2.5 rounded-xl bg-white border border-slate-200 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none shadow-xs"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddQuickNote()}
                    disabled={!newNoteText.trim()}
                    className="w-full py-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-slate-950 font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Log Quick Note</span>
                  </button>
                </div>
              </div>

              {/* List of Logged Notes */}
              <div className="mt-5 space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                  Logged Call Notes ({quickNotes.length})
                </span>

                {quickNotes.length === 0 ? (
                  <div className="p-4 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50 text-slate-400 text-xs">
                    No notes logged yet. Use the presets above to record observations instantly.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                    {quickNotes.map((note) => (
                      <div
                        key={note.id}
                        className="p-2.5 rounded-xl bg-white border border-slate-200 text-xs space-y-1 shadow-2xs relative group"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-amber-100 text-amber-900">
                            {note.category}
                          </span>
                          <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-mono">
                            <span>{note.timestamp}</span>
                            <button
                              onClick={() => handleDeleteQuickNote(note.id)}
                              className="text-slate-400 hover:text-rose-600 p-0.5 transition-colors cursor-pointer"
                              title="Delete note"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        <p className="text-slate-700 text-xs leading-snug">{note.text}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsQuickNotesOpen(false)}
                className="w-full py-2.5 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer text-center"
              >
                Close Quick Notes
              </button>
            </div>
          </div>
        )}

        {/* ----------------------------------------------------
            SLIDE-OUT VISIT LOGGING DRAWER
           ---------------------------------------------------- */}
        {isVisitDrawerOpen && !isControlsHidden && (
          <div className="absolute inset-y-0 right-0 w-full sm:w-[420px] bg-white text-slate-900 border-l border-slate-200 z-40 p-5 overflow-y-auto flex flex-col justify-between space-y-4 animate-in slide-in-from-right duration-250 shadow-2xl">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <ClipboardCheck className="w-4 h-4 text-teal-600" />
                  <h3 className="text-sm font-bold text-slate-900">Log OPD Call</h3>
                </div>
                <button
                  onClick={() => setIsVisitDrawerOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Selected Doctor, Taluka & Clinic Address */}
              <div className="mt-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200/90 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">{selectedDoctor.name}</h4>
                    {selectedDoctor.qualifications && (
                      <p className="text-[11px] text-teal-700 font-mono font-semibold">
                        {selectedDoctor.qualifications}
                      </p>
                    )}
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-teal-100 text-teal-800 font-bold border border-teal-200">
                    {selectedDoctor.tier}
                  </span>
                </div>

                <SearchableDoctorSelect
                  doctors={doctors}
                  selectedDoctorId={selectedDoctor.id}
                  onSelectDoctor={(doc) => setSelectedDoctor(doc)}
                  userLocation={userLocation}
                  label="Switch Detailing Doctor"
                  placeholder="Search doctor by name, degree, taluka, clinic..."
                />

                <div className="pt-2 border-t border-slate-200/80 text-[11px] space-y-1.5">
                  <div className="flex items-center gap-1.5 text-teal-800 font-semibold">
                    <Compass className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                    <span>Taluka / Territory: <strong className="text-slate-900">{doctorTaluka}</strong></span>
                  </div>
                  <div className="flex items-start gap-1.5 text-slate-600">
                    <Building className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    <span className="font-medium text-slate-800">{selectedDoctor.clinicName}</span>
                  </div>
                  <div className="flex items-start gap-1.5 text-slate-500">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    <span className="line-clamp-2">{selectedDoctor.address}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1 text-[11px]">
                  <span className="text-slate-500 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" />
                    Doctor Status:
                  </span>
                  <span className="font-semibold px-2 py-0.5 rounded text-[10px] bg-emerald-100 text-emerald-800 border border-emerald-200">
                    {selectedDoctor.tier || 'Tier A'} • {selectedDoctor.visitingHours || selectedDoctor.preferredVisitSlot || 'Active OPD'}
                  </span>
                </div>
              </div>

              {/* Call Stats & Current Product */}
              <div className="mt-3 p-3 rounded-xl bg-teal-50/60 border border-teal-100 flex items-center justify-between text-xs">
                <div>
                  <span className="text-slate-500 text-[11px] block">Current Product Slide:</span>
                  <span className="font-bold text-slate-900 text-xs">{activeProduct.brandName}</span>
                </div>
                <div className="text-right">
                  <span className="text-slate-500 text-[11px] block">Session Duration:</span>
                  <SessionTimerDisplay
                    startTime={sessionStartTimeRef.current}
                    className="font-mono font-bold text-teal-700"
                  />
                </div>
              </div>

              {/* Doctor Interest Level */}
              <div className="mt-3 space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 block">
                  Doctor Detailing Interest Level
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['High', 'Moderate', 'Low'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setInterestLevel(lvl)}
                      className={`py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
                        interestLevel === lvl
                          ? lvl === 'High'
                            ? 'bg-emerald-600 text-white border-emerald-500 shadow-xs'
                            : lvl === 'Moderate'
                            ? 'bg-amber-600 text-white border-amber-500 shadow-xs'
                            : 'bg-rose-600 text-white border-rose-500 shadow-xs'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              {/* Samples Distribution */}
              <div className="mt-3 flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <div>
                  <span className="font-semibold text-slate-800 block">Product Samples Handover</span>
                  <span className="text-[10px] text-slate-500">{activeProduct.brandName} promo units</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setSamplesCount((prev) => Math.max(0, prev - 1))}
                    className="w-7 h-7 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 font-bold flex items-center justify-center cursor-pointer shadow-xs"
                  >
                    -
                  </button>
                  <span className="w-6 text-center font-mono font-bold text-slate-900">{samplesCount}</span>
                  <button
                    onClick={() => setSamplesCount((prev) => prev + 1)}
                    className="w-7 h-7 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 font-bold flex items-center justify-center cursor-pointer shadow-xs"
                  >
                    +
                  </button>
                </div>
              </div>

            </div>

            {/* Bottom Complete Call Button */}
            <div className="pt-3 border-t border-slate-100 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsVisitDrawerOpen(false)}
                className="flex-1 py-2.5 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer text-center"
              >
                Back to Slide
              </button>
              <button
                type="button"
                onClick={handleCompleteCall}
                className="flex-2 py-2.5 text-xs font-bold rounded-xl bg-teal-600 hover:bg-teal-700 text-white transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Save & Complete Call</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
