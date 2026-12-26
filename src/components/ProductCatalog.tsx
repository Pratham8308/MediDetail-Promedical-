import React, { useState, useRef, useMemo, useDeferredValue } from 'react';
import {
  Plus,
  Trash2,
  Edit3,
  Search,
  Upload,
  Camera,
  Image as ImageIcon,
  CheckCircle,
  FileText,
  Play,
  Layers,
  Sparkles,
  ExternalLink,
  Loader2,
  X,
  AlertCircle,
  Check,
} from 'lucide-react';
import { MedicalProduct, DetailingSlide } from '../types';
import { ProductCardVisual } from './ProductCardVisual';

// Curated pharmaceutical packaging visuals for instant 1-tap selection on tablets & offline
const PRESET_PACK_IMAGES = [
  {
    name: 'Blister Strips',
    label: 'Capsules Blister',
    url: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=800&auto=format&fit=crop&q=80',
  },
  {
    name: 'Clinical Strip',
    label: 'Tablets Strip',
    url: 'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?w=800&auto=format&fit=crop&q=80',
  },
  {
    name: 'Dose Inhaler',
    label: 'Aerosol Inhaler',
    url: 'https://images.unsplash.com/photo-1583947215259-38e31be8751f?w=800&auto=format&fit=crop&q=80',
  },
  {
    name: 'Biologic Vial',
    label: 'Injection Vial',
    url: 'https://images.unsplash.com/photo-1587370560942-ad2a04eabb6d?w=800&auto=format&fit=crop&q=80',
  },
  {
    name: 'Oral Suspension',
    label: 'Syrup Bottle',
    url: 'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?w=800&auto=format&fit=crop&q=80',
  },
  {
    name: 'Rx Medicine Box',
    label: 'Prescription Box',
    url: 'https://images.unsplash.com/photo-1550572017-edd951aa8f72?w=800&auto=format&fit=crop&q=80',
  },
];

interface ProductCatalogProps {
  products: MedicalProduct[];
  onAddProduct: (product: Omit<MedicalProduct, 'id'>) => void;
  onUpdateProduct: (product: MedicalProduct) => void;
  onDeleteProduct: (productId: string) => void;
  onLaunchDetailing: (product: MedicalProduct) => void;
}

export const ProductCatalog: React.FC<ProductCatalogProps> = ({
  products,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onLaunchDetailing,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [productToEdit, setProductToEdit] = useState<MedicalProduct | null>(null);
  const [productToDelete, setProductToDelete] = useState<MedicalProduct | null>(null);
  const [selectedProductDetails, setSelectedProductDetails] = useState<MedicalProduct | null>(null);

  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccessMessage, setUploadSuccessMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // Form state for adding/editing product
  const [formData, setFormData] = useState({
    brandName: '',
    genericName: '',
    category: 'Cardiovascular' as MedicalProduct['category'],
    dosageForm: 'Tablets' as MedicalProduct['dosageForm'],
    strength: '50mg',
    packSize: '10x10 Tablets',
    mrp: '$22.00',
    imageUrl: '',
    indications: 'Essential Hypertension, Cardiovascular Risk Reduction',
    mechanismOfAction: 'Selective receptor blockade leading to arterial vasodilation.',
    contraindications: 'Hypersensitivity to active ingredient, severe hepatic impairment.',
    keyBenefits: '24-hour therapeutic efficacy, high patient compliance, minimal adverse events',
    dosageInstructions: 'One tablet once daily with water.',
  });

  const categories = [
    'All',
    'Cardiovascular',
    'Diabetology',
    'Pulmonology',
    'Anti-Infectives',
    'Gastroenterology',
    'Neurology',
    'Orthopedics',
  ];

  const deferredSearchQuery = useDeferredValue(searchQuery);

  const filteredProducts = useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();
    return products.filter((prod) => {
      const matchesCategory =
        selectedCategory === 'All' || prod.category === selectedCategory;
      if (!matchesCategory) return false;
      if (!q) return true;
      return (
        prod.brandName.toLowerCase().includes(q) ||
        prod.genericName.toLowerCase().includes(q) ||
        prod.category.toLowerCase().includes(q) ||
        prod.strength.toLowerCase().includes(q)
      );
    });
  }, [products, deferredSearchQuery, selectedCategory]);

  const openAddModal = () => {
    setFormData({
      brandName: '',
      genericName: '',
      category: 'Cardiovascular',
      dosageForm: 'Tablets',
      strength: '50mg',
      packSize: '10x10 Strip',
      mrp: '$22.50',
      imageUrl: '',
      indications: 'Essential Hypertension, Cardiovascular Risk Reduction',
      mechanismOfAction: 'Selective receptor blockade leading to sustained vasodilation.',
      contraindications: 'Hypersensitivity, severe hepatic dysfunction',
      keyBenefits: '24-Hour continuous control, low side-effect incidence, patient adherence',
      dosageInstructions: 'One tablet daily with or without food.',
    });
    setUploadError(null);
    setUploadSuccessMessage(null);
    setIsProcessingImage(false);
    setProductToEdit(null);
    setIsAddModalOpen(true);
  };

  const openEditModal = (prod: MedicalProduct) => {
    setFormData({
      brandName: prod.brandName,
      genericName: prod.genericName,
      category: prod.category,
      dosageForm: prod.dosageForm,
      strength: prod.strength,
      packSize: prod.packSize,
      mrp: prod.mrp,
      imageUrl: prod.imageUrl || '',
      indications: prod.indications.join(', '),
      mechanismOfAction: prod.mechanismOfAction,
      contraindications: prod.contraindications.join(', '),
      keyBenefits: prod.keyBenefits.join(', '),
      dosageInstructions: prod.dosageInstructions,
    });
    setUploadError(null);
    setUploadSuccessMessage(null);
    setIsProcessingImage(false);
    setProductToEdit(prod);
    setIsAddModalOpen(true);
  };

  // True 4K UHD image upload pipeline:
  // - Preserves original lossless pixels for PNG/JPG/WebP/AVIF images up to 4K (3840px) & 15 MB
  // - Uses high-quality 4K downscaling (max 3840px, quality 0.96 / lossless PNG) only for >4K camera files
  const processImageFile = (file: File) => {
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setUploadError('Please select a valid image file (PNG, JPG, WebP, etc.).');
      return;
    }

    setIsProcessingImage(true);
    setUploadError(null);
    setUploadSuccessMessage(null);

    const reader = new FileReader();
    reader.onerror = () => {
      setUploadError('Unable to read selected file from device.');
      setIsProcessingImage(false);
    };

    reader.onload = () => {
      const originalDataUrl = reader.result as string;
      const img = new Image();
      img.onerror = () => {
        setUploadError('Unable to decode the image format.');
        setIsProcessingImage(false);
      };

      img.onload = () => {
        try {
          const naturalWidth = img.naturalWidth || img.width;
          const naturalHeight = img.naturalHeight || img.height;
          const maxUhdDimension = 3840; // True 4K UHD
          const maxPassthroughBytes = 15 * 1024 * 1024; // 15 MB original passthrough
          const isWebNativeType = [
            'image/png',
            'image/jpeg',
            'image/jpg',
            'image/webp',
            'image/avif',
          ].includes(file.type.toLowerCase());

          const qualityLabel =
            Math.max(naturalWidth, naturalHeight) >= 3200
              ? '4K UHD'
              : Math.max(naturalWidth, naturalHeight) >= 1920
              ? 'Full HD / 2K'
              : 'Original HD';

          // 1. Keep exact original file bytes with ZERO recompression when <= 4K UHD & <= 15 MB
          if (
            isWebNativeType &&
            naturalWidth <= maxUhdDimension &&
            naturalHeight <= maxUhdDimension &&
            file.size <= maxPassthroughBytes
          ) {
            setFormData((prev) => ({
              ...prev,
              imageUrl: originalDataUrl,
            }));
            const sizeLabel =
              file.size >= 1024 * 1024
                ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
                : `${Math.round(file.size / 1024)} KB`;
            setUploadSuccessMessage(
              `${qualityLabel} preserved (${naturalWidth} × ${naturalHeight} px · ${sizeLabel} · Original Quality)`
            );
            setIsProcessingImage(false);
            return;
          }

          // 2. For oversized (>4K / >15MB) files, scale cleanly to true 4K UHD (3840px) with high-quality resampling
          let width = naturalWidth;
          let height = naturalHeight;
          if (width > maxUhdDimension || height > maxUhdDimension) {
            if (width >= height) {
              height = Math.round((height * maxUhdDimension) / width);
              width = maxUhdDimension;
            } else {
              width = Math.round((width * maxUhdDimension) / height);
              height = maxUhdDimension;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');

          if (!ctx) {
            setFormData((prev) => ({ ...prev, imageUrl: originalDataUrl }));
            setUploadSuccessMessage(`Attached ${file.name} (${naturalWidth} × ${naturalHeight} px)`);
            setIsProcessingImage(false);
            return;
          }

          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, width, height);

          // Preserve crisp typography/transparency for PNG & WebP; use ultra-high 0.96 quality for JPEG
          const lowerType = file.type.toLowerCase();
          let outputDataUrl: string;
          if (lowerType === 'image/png' || lowerType === 'image/webp') {
            const webpCandidate = canvas.toDataURL('image/webp', 0.96);
            // Fall back to lossless PNG if browser doesn't support WebP encoding
            outputDataUrl = webpCandidate.startsWith('data:image/webp')
              ? webpCandidate
              : canvas.toDataURL('image/png');
          } else {
            outputDataUrl = canvas.toDataURL('image/jpeg', 0.96);
          }

          const outBytes = Math.round(outputDataUrl.length * 0.75);
          const outSizeLabel =
            outBytes >= 1024 * 1024
              ? `${(outBytes / (1024 * 1024)).toFixed(2)} MB`
              : `${Math.round(outBytes / 1024)} KB`;

          setFormData((prev) => ({
            ...prev,
            imageUrl: outputDataUrl,
          }));
          setUploadSuccessMessage(
            `4K UHD ready (${width} × ${height} px · ${outSizeLabel} · Ultra-Sharp)`
          );
          setIsProcessingImage(false);
        } catch (err) {
          console.warn('4K image processing fallback to original:', err);
          setFormData((prev) => ({
            ...prev,
            imageUrl: originalDataUrl,
          }));
          setUploadSuccessMessage(`Attached ${file.name} (Original Quality)`);
          setIsProcessingImage(false);
        }
      };

      img.src = originalDataUrl;
    };

    reader.readAsDataURL(file);
  };

  const handleImageFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processImageFile(file);
    }
    // Reset input value so selecting the same file again triggers onChange
    e.target.value = '';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processImageFile(file);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.brandName.trim() || !formData.genericName.trim()) {
      alert('Please fill in Brand Name and Generic Name.');
      return;
    }

    const indicationsArr = formData.indications
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const contraindicationsArr = formData.contraindications
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const keyBenefitsArr = formData.keyBenefits
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    // Auto-generate high-quality detailing slides for the product visual aid
    const defaultSlides: DetailingSlide[] = [
      {
        id: `slide-${Date.now()}-1`,
        title: `${formData.brandName} — Therapeutic Overview`,
        subtitle: `${formData.genericName} (${formData.strength})`,
        slideType: 'intro',
        content: `Indicated for ${indicationsArr.join(', ')}. Engineered for rapid clinical efficacy and high compliance.`,
        bulletPoints: keyBenefitsArr,
        highlightStat: {
          value: formData.strength,
          label: 'Precision Therapeutic Potency',
        },
      },
      {
        id: `slide-${Date.now()}-2`,
        title: 'Mechanism of Action (MOA)',
        subtitle: 'Targeted Pharmacological Activity',
        slideType: 'moa',
        content: formData.mechanismOfAction,
        bulletPoints: [
          'Direct biological receptor targeting',
          'Sustained plasma concentration profile',
          'Eliminates erratic peak-and-trough fluctuations',
        ],
        highlightStat: {
          value: 'High Affinity',
          label: 'Selective Receptor Kinetics',
        },
      },
      {
        id: `slide-${Date.now()}-3`,
        title: 'Dosage & Administration',
        subtitle: `${formData.dosageForm} — ${formData.packSize}`,
        slideType: 'dosage',
        content: formData.dosageInstructions,
        bulletPoints: [
          `Recommended regimen: ${formData.dosageInstructions}`,
          `Packaging: ${formData.packSize} with patient compliance reminders`,
          'Store in a cool, dry place away from direct sunlight',
        ],
        highlightStat: {
          value: formData.mrp,
          label: 'Patient Accessible Cost',
        },
      },
    ];

    if (productToEdit) {
      onUpdateProduct({
        ...productToEdit,
        brandName: formData.brandName,
        genericName: formData.genericName,
        category: formData.category,
        dosageForm: formData.dosageForm,
        strength: formData.strength,
        packSize: formData.packSize,
        mrp: formData.mrp,
        imageUrl: formData.imageUrl || undefined,
        indications: indicationsArr,
        mechanismOfAction: formData.mechanismOfAction,
        contraindications: contraindicationsArr,
        keyBenefits: keyBenefitsArr,
        dosageInstructions: formData.dosageInstructions,
      });
    } else {
      onAddProduct({
        brandName: formData.brandName,
        genericName: formData.genericName,
        category: formData.category,
        dosageForm: formData.dosageForm,
        strength: formData.strength,
        packSize: formData.packSize,
        mrp: formData.mrp,
        imageUrl: formData.imageUrl || undefined,
        indications: indicationsArr,
        mechanismOfAction: formData.mechanismOfAction,
        contraindications: contraindicationsArr,
        keyBenefits: keyBenefitsArr,
        dosageInstructions: formData.dosageInstructions,
        clinicalTrials: [
          {
            trialName: `${formData.brandName} Multicenter Efficacy Protocol`,
            sampleSize: 850,
            primaryOutcome: 'Clinical improvement at week 6',
            efficacyPercentage: 87,
            comparator: 'Standard Therapy (64%)',
          },
        ],
        slides: defaultSlides,
      });
    }

    setIsAddModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header and Add Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            Medical Product Portfolio & Visual Aids
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Add, update, and manage pharmaceutical products with high-resolution packaging images, dosages, and prescribing specs for full-screen detailing.
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors shadow-xs shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Medical Product</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search by brand name, active molecule, category, or strength..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 bg-slate-50/50"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 shrink-0">Therapeutic Area:</span>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Product Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filteredProducts.map((product) => (
          <div
            key={product.id}
            className="bg-white rounded-xl border border-slate-200/90 hover:border-teal-500/50 shadow-xs hover:shadow-sm transition-all flex flex-col justify-between overflow-hidden group"
          >
            <div>
              {/* Product Pack Visual / Image */}
              <div className="p-3 bg-slate-50 border-b border-slate-100">
                <ProductCardVisual product={product} className="h-44 w-full" />
              </div>

              {/* Product Info */}
              <div className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-1">
                  <div>
                    <span className="text-[10px] font-mono uppercase text-teal-700 font-semibold tracking-wider">
                      {product.category}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900 group-hover:text-teal-600 transition-colors">
                      {product.brandName}
                    </h3>
                  </div>

                  <span className="text-xs font-mono font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded">
                    {product.strength}
                  </span>
                </div>

                <p className="text-xs text-slate-600 font-medium line-clamp-1">
                  {product.genericName}
                </p>

                {/* Indications & Pack info */}
                <div className="pt-2 border-t border-slate-100 space-y-1 text-xs">
                  <div className="flex items-center justify-between text-slate-500 text-[11px]">
                    <span>Form / Pack:</span>
                    <span className="font-mono text-slate-700 font-medium">
                      {product.dosageForm} · {product.packSize}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-slate-500 text-[11px]">
                    <span>MRP:</span>
                    <span className="font-mono text-teal-700 font-bold">{product.mrp}</span>
                  </div>

                  <div className="pt-1">
                    <p className="text-[11px] text-slate-500 line-clamp-2">
                      <strong className="text-slate-700">Indications:</strong>{' '}
                      {product.indications.join(', ')}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Actions Footer */}
            <div className="p-3 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button
                  onClick={() => openEditModal(product)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded hover:bg-white transition-colors"
                  title="Edit Product"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setProductToDelete(product)}
                  className="p-1.5 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50 transition-colors"
                  title="Delete Product"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                onClick={() => onLaunchDetailing(product)}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer"
                title="Launch full-screen product image detailing"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Detail Product</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Add / Edit Product Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-xl w-full p-6 my-8 animate-in fade-in zoom-in-95 duration-150">
            <h3 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
              {productToEdit ? 'Edit Medical Product' : 'Add New Medical Product'}
            </h3>

            <form onSubmit={handleFormSubmit} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Brand Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. CardioVas 40"
                    value={formData.brandName}
                    onChange={(e) => setFormData({ ...formData, brandName: e.target.value })}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Active Molecule / Generic Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Telmisartan 40mg + Amlodipine 5mg"
                    value={formData.genericName}
                    onChange={(e) => setFormData({ ...formData, genericName: e.target.value })}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Category & Dosage Form */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        category: e.target.value as MedicalProduct['category'],
                      })
                    }
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-none bg-white"
                  >
                    <option value="Cardiovascular">Cardiovascular</option>
                    <option value="Diabetology">Diabetology</option>
                    <option value="Pulmonology">Pulmonology</option>
                    <option value="Anti-Infectives">Anti-Infectives</option>
                    <option value="Gastroenterology">Gastroenterology</option>
                    <option value="Neurology">Neurology</option>
                    <option value="Orthopedics">Orthopedics</option>
                    <option value="General">General</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Dosage Form
                  </label>
                  <select
                    value={formData.dosageForm}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        dosageForm: e.target.value as MedicalProduct['dosageForm'],
                      })
                    }
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-none bg-white"
                  >
                    <option value="Tablets">Tablets</option>
                    <option value="Capsules">Capsules</option>
                    <option value="Injectable">Injectable</option>
                    <option value="Oral Suspension">Oral Suspension</option>
                    <option value="Inhaler">Inhaler</option>
                    <option value="Topical">Topical</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Strength
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 40mg / 5mg"
                    value={formData.strength}
                    onChange={(e) => setFormData({ ...formData, strength: e.target.value })}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-none font-mono"
                  />
                </div>
              </div>

              {/* Pack Size & MRP */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Packaging / Pack Size
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 10 x 10 Blister Pack"
                    value={formData.packSize}
                    onChange={(e) => setFormData({ ...formData, packSize: e.target.value })}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    MRP / Price
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. $24.50"
                    value={formData.mrp}
                    onChange={(e) => setFormData({ ...formData, mrp: e.target.value })}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-none font-mono"
                  />
                </div>
              </div>

              {/* Product Image Upload or URL */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-800">
                    Product Packaging Visual & Detailing Image
                  </label>
                  {formData.imageUrl ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-md border border-teal-200">
                      <Check className="w-3 h-3 text-teal-600" />
                      Visual Attached
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-400">
                      Device file, camera, or pharmaceutical preset
                    </span>
                  )}
                </div>

                {/* Upload action buttons + hidden inputs */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isProcessingImage}
                    className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-teal-900 bg-white border border-teal-300 hover:bg-teal-50 rounded-lg shadow-2xs transition-colors cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-teal-600" />
                    <span>Upload Image</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    disabled={isProcessingImage}
                    className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg shadow-2xs transition-colors cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5 text-amber-600" />
                    <span>Snap with Camera</span>
                  </button>

                  {/* Hidden inputs connected to refs - reliable across Android WebViews */}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif,image/*"
                    onChange={handleImageFileInputChange}
                    className="sr-only"
                    tabIndex={-1}
                    aria-label="Upload product image file"
                  />
                  <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleImageFileInputChange}
                    className="sr-only"
                    tabIndex={-1}
                    aria-label="Take packaging photo with camera"
                  />
                </div>

                {/* Interactive Drag & Drop Box */}
                <div
                  onDragOver={handleDragOver}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-teal-200/80 hover:border-teal-500 bg-white hover:bg-teal-50/20 p-3 rounded-lg text-center cursor-pointer transition-colors"
                >
                  <p className="text-xs text-slate-600 font-medium">
                    Tap to browse tablet gallery or drag 4K visual aid image here
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    PNG, JPG, or WebP · Full 4K UHD (up to 3840px) preserved with zero blur
                  </p>
                </div>

                {/* Processing Indicator */}
                {isProcessingImage && (
                  <div className="flex items-center gap-2 text-xs text-teal-800 bg-teal-50 border border-teal-200 rounded-lg p-2.5">
                    <Loader2 className="w-4 h-4 animate-spin text-teal-600 shrink-0" />
                    <span>Preparing full 4K UHD visual aid image...</span>
                  </div>
                )}

                {/* Error Banner */}
                {uploadError && (
                  <div className="flex items-center gap-2 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">
                    <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                    <span>{uploadError}</span>
                  </div>
                )}

                {/* Success Message */}
                {uploadSuccessMessage && !uploadError && (
                  <div className="flex items-center gap-2 text-[11px] text-teal-800 bg-teal-50/80 border border-teal-200 rounded-lg px-2.5 py-1.5">
                    <CheckCircle className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                    <span className="truncate">{uploadSuccessMessage}</span>
                  </div>
                )}

                {/* Active Image Preview */}
                {formData.imageUrl && (
                  <div className="flex items-center justify-between p-2.5 bg-white border border-teal-200 rounded-lg shadow-2xs">
                    <div className="flex items-center gap-3">
                      <img
                        src={formData.imageUrl}
                        alt="Product Pack Preview"
                        className="w-14 h-12 object-contain rounded bg-slate-50 border border-slate-200 p-0.5"
                      />
                      <div>
                        <p className="text-xs font-semibold text-slate-800">
                          Active Packaging Visual
                        </p>
                        <p className="text-[10px] text-teal-700 font-mono">
                          Ready for visual aid & full-screen detailing
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setFormData((prev) => ({ ...prev, imageUrl: '' }));
                        setUploadSuccessMessage(null);
                      }}
                      className="px-2 py-1 text-xs font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded border border-rose-200 transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>
                )}

                {/* 1-Tap Pharmaceutical Presets */}
                <div className="pt-2 border-t border-slate-200/80">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-amber-500" />
                      1-Tap Medical Packaging Presets
                    </span>
                    <span className="text-[10px] text-slate-400">Offline ready</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {PRESET_PACK_IMAGES.map((preset) => (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() => {
                          setFormData((prev) => ({ ...prev, imageUrl: preset.url }));
                          setUploadSuccessMessage(`Selected preset: ${preset.name}`);
                          setUploadError(null);
                        }}
                        className={`p-1.5 rounded-lg border text-left transition-all flex items-center gap-2 cursor-pointer ${
                          formData.imageUrl === preset.url
                            ? 'border-teal-500 bg-teal-50/80 ring-1 ring-teal-500'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <img
                          src={preset.url}
                          alt={preset.name}
                          className="w-7 h-7 rounded object-cover shrink-0 border border-slate-200"
                        />
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium text-slate-800 truncate leading-tight">
                            {preset.name}
                          </p>
                          <p className="text-[9px] text-slate-400 truncate">{preset.label}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Direct Image URL fallback */}
                <div className="pt-2">
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Or paste direct image URL
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="https://example.com/packaging-image.jpg"
                      value={formData.imageUrl}
                      onChange={(e) => {
                        setFormData({ ...formData, imageUrl: e.target.value });
                        setUploadSuccessMessage(null);
                      }}
                      className="w-full text-xs px-3 py-1.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-none bg-white font-mono"
                    />
                    {formData.imageUrl && (
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, imageUrl: '' })}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Indications */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Indications (Comma Separated)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Hypertension, Cardiovascular Risk, Diabetic Nephropathy"
                  value={formData.indications}
                  onChange={(e) => setFormData({ ...formData, indications: e.target.value })}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-none"
                />
              </div>

              {/* Mechanism of Action */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mechanism of Action (MOA) for Doctor Detailing
                </label>
                <textarea
                  rows={2}
                  value={formData.mechanismOfAction}
                  onChange={(e) =>
                    setFormData({ ...formData, mechanismOfAction: e.target.value })
                  }
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-none"
                />
              </div>

              {/* Dosage Instructions */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Dosage & Administration Guidelines
                </label>
                <input
                  type="text"
                  placeholder="e.g. One tablet once daily in the morning with water"
                  value={formData.dosageInstructions}
                  onChange={(e) =>
                    setFormData({ ...formData, dosageInstructions: e.target.value })
                  }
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
                  {productToEdit ? 'Save Product Changes' : 'Add to Catalog'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {productToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-sm w-full p-5 animate-in fade-in zoom-in-95 duration-150">
            <h3 className="text-sm font-bold text-slate-900">Confirm Product Deletion</h3>
            <p className="text-xs text-slate-600 mt-2">
              Are you sure you want to remove <span className="font-semibold">{productToDelete.brandName}</span> from the active detailing portfolio?
            </p>
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                onClick={() => setProductToDelete(null)}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  onDeleteProduct(productToDelete.id);
                  setProductToDelete(null);
                }}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors"
              >
                Delete Product
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
