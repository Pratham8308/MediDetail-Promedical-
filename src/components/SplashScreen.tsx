import React, { useEffect, useState } from 'react';

interface SplashScreenProps {
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const holdDuration = prefersReducedMotion ? 450 : 1850;
    const exitDuration = prefersReducedMotion ? 180 : 420;

    const exitTimer = window.setTimeout(() => {
      setIsExiting(true);
    }, holdDuration);

    const completeTimer = window.setTimeout(() => {
      onComplete();
    }, holdDuration + exitDuration);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(completeTimer);
    };
  }, [onComplete]);

  const handleDismiss = () => {
    if (isExiting) return;
    setIsExiting(true);
    window.setTimeout(onComplete, 260);
  };

  return (
    <div
      role="status"
      aria-label="Opening Oasis Biotech MediDetail Pro"
      onClick={handleDismiss}
      className={`fixed inset-0 z-[100] w-screen h-screen bg-white flex flex-col items-center justify-center overflow-hidden select-none cursor-pointer transition-all duration-400 ease-out ${
        isExiting ? 'opacity-0 scale-[1.03] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Subtle calibrated clinical background glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_46%,rgba(6,182,212,0.10)_0%,rgba(20,184,166,0.04)_36%,rgba(255,255,255,0)_70%)]"
      />

      {/* Precision concentric expanding rings */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute flex items-center justify-center"
      >
        <div className="splash-ring-1 w-[260px] h-[260px] sm:w-[380px] sm:h-[380px] md:w-[460px] md:h-[460px] rounded-full border border-cyan-400/35" />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute flex items-center justify-center"
      >
        <div className="splash-ring-2 w-[310px] h-[310px] sm:w-[440px] sm:h-[440px] md:w-[540px] md:h-[540px] rounded-full border border-teal-500/20" />
      </div>

      {/* Center Hero Logo Lockup */}
      <div className="relative z-10 flex flex-col items-center justify-center px-8 text-center max-w-2xl w-full">
        {/* Animated App Logo with light sheen sweep */}
        <div className="splash-logo-enter relative overflow-hidden px-4 py-3">
          <img
            src="/logo.png"
            alt="Oasis Biotech"
            loading="eager"
            fetchPriority="high"
            className="w-[240px] sm:w-[340px] md:w-[420px] max-w-[82vw] h-auto object-contain mx-auto retina-img"
          />
          <div
            aria-hidden="true"
            className="splash-sheen pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-transparent via-white/80 to-transparent opacity-0"
          />
        </div>

        {/* Clean Brand Wordmark & Subtitle */}
        <div className="splash-title-enter mt-6 flex flex-col items-center">
          <h1 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
            MediDetail Pro
          </h1>
          <div className="mt-2 flex items-center gap-2.5 text-xs sm:text-sm font-medium text-slate-500">
            <span>Field Detailing</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>Clinical Visual Aids</span>
          </div>

          {/* Calibrated Slim Progress Track */}
          <div className="mt-8 w-44 sm:w-56 h-[3px] rounded-full bg-slate-100 overflow-hidden">
            <div className="splash-progress-fill h-full w-full rounded-full bg-gradient-to-r from-cyan-500 via-teal-500 to-blue-600" />
          </div>
        </div>
      </div>
    </div>
  );
};
