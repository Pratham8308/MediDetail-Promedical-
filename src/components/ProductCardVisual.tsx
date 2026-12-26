import React from 'react';
import { Pill, Activity, ShieldCheck, Sparkles, Wind, Droplets } from 'lucide-react';
import { MedicalProduct } from '../types';
import { isIdbMediaRef } from '../utils/mediaStore';

interface ProductCardVisualProps {
  product: MedicalProduct;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  objectFit?: 'cover' | 'contain';
  showBadge?: boolean;
}

export const ProductCardVisual: React.FC<ProductCardVisualProps> = ({
  product,
  className = '',
  size = 'md',
  objectFit = 'cover',
  showBadge = true,
}) => {
  // If the product has a custom image URL or uploaded data URL, try to display it
  const [imgError, setImgError] = React.useState(false);

  // Reset img error if product or imageUrl changes
  React.useEffect(() => {
    setImgError(false);
  }, [product.imageUrl, product.id]);

  if (product.imageUrl && !isIdbMediaRef(product.imageUrl) && !imgError) {
    return (
      <div className={`relative overflow-hidden bg-transparent flex items-center justify-center ${className}`}>
        <img
          src={product.imageUrl}
          alt={product.brandName}
          referrerPolicy="no-referrer"
          decoding="async"
          onError={() => setImgError(true)}
          className={`w-full h-full rounded-none shadow-none ${objectFit === 'contain' ? 'object-contain' : 'object-cover'}`}
          style={{ imageRendering: 'auto' }}
        />
        {showBadge && (
          <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-slate-900/80 text-white backdrop-blur-xs">
            {product.dosageForm}
          </div>
        )}
      </div>
    );
  }

  // Domain-native stylized clinical pack visual fallback
  const getIcon = () => {
    switch (product.category) {
      case 'Cardiovascular':
        return <Activity className="w-8 h-8 text-white/90" />;
      case 'Diabetology':
        return <Droplets className="w-8 h-8 text-white/90" />;
      case 'Pulmonology':
        return <Wind className="w-8 h-8 text-white/90" />;
      case 'Anti-Infectives':
        return <ShieldCheck className="w-8 h-8 text-white/90" />;
      default:
        return <Pill className="w-8 h-8 text-white/90" />;
    }
  };

  const gradientClass = product.fallbackGradient || 'from-teal-600 to-slate-800';

  return (
    <div
      className={`relative overflow-hidden rounded-lg bg-gradient-to-br ${gradientClass} text-white flex flex-col justify-between p-4 shadow-xs border border-white/10 ${className}`}
    >
      {/* Background clinical watermark pattern */}
      <div className="absolute inset-0 opacity-10 pointer-events-none flex items-center justify-center">
        <svg className="w-full h-full" viewBox="0 0 100 100" fill="none" stroke="currentColor">
          <circle cx="50" cy="50" r="30" strokeWidth="1.5" strokeDasharray="3 3" />
          <path d="M20 50 H80 M50 20 V80" strokeWidth="1" />
          <polygon points="50,25 70,37 70,63 50,75 30,63 30,37" strokeWidth="1.5" />
        </svg>
      </div>

      {/* Top Header of Pack */}
      <div className="relative z-10 flex items-start justify-between">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-white/80">
            {product.category}
          </span>
          <p className="text-xs text-white/90 line-clamp-1 font-medium">{product.genericName}</p>
        </div>
        <div className="p-1.5 rounded-md bg-white/15 backdrop-blur-xs">{getIcon()}</div>
      </div>

      {/* Center 3D Simulated Blister / Pack Representation */}
      <div className="relative z-10 my-3 flex items-center justify-center">
        <div className="px-4 py-2 rounded bg-white/10 border border-white/20 backdrop-blur-sm flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-white/80 shadow-xs" />
          <span className="text-sm font-bold tracking-wide">{product.brandName}</span>
          <span className="text-xs font-mono text-white/80">{product.strength}</span>
        </div>
      </div>

      {/* Bottom Pack Specs */}
      <div className="relative z-10 flex items-center justify-between text-[11px] text-white/90 border-t border-white/15 pt-2">
        <span className="font-mono">{product.packSize}</span>
        <span className="font-semibold font-mono">{product.mrp}</span>
      </div>
    </div>
  );
};
