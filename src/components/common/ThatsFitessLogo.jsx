import React, { useState, useId } from 'react';

/**
 * Splits a camelCase or compound fitness brand cleanly into base + highlighted metallic suffix.
 * Ensures "ThatsFitess" renders white "Thats" + champagne-gold "Fitess".
 */
function splitBrandWordmark(cleanName) {
  if (!cleanName) return ['Thats', 'Fitess'];
  const lower = cleanName.toLowerCase();
  if (lower.startsWith('thats')) {
    return [cleanName.slice(0, 5), cleanName.slice(5)];
  }
  const camelMatch = cleanName.slice(1).search(/[A-Z]/);
  if (camelMatch >= 1) {
    return [cleanName.slice(0, camelMatch + 1), cleanName.slice(camelMatch + 1)];
  }
  const idx = lower.startsWith('fit') ? 3 : Math.ceil(cleanName.length / 2);
  return [cleanName.slice(0, idx), cleanName.slice(idx)];
}

/**
 * Artistic Customizable Brand Emblem & Editorial Wordmark for ThatsFitess
 * Features the signature Flame & Kinetic Motion crest alongside vector & image presets.
 */
export function ThatsFitessLogo({
  brandName = 'ThatsFitess',
  tagline = 'AI Fitness · 30m HIIT · Verified Nutrition',
  logoStyle = 'emblem_badge', // 'emblem_badge' | 'flame_kinetic' | 'kinetic_arc' | 'crown_shield' | 'minimal_hex' | 'custom_url'
  customLogoUrl = '',
  showTagline = false,
  responsiveTagline = false,
  size = 'md', // 'sm' | 'md' | 'lg'
  className = '',
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const cleanName = (brandName || 'ThatsFitess').trim();
  const [firstPart, secondPart] = splitBrandWordmark(cleanName);

  const dims =
    size === 'sm'
      ? { box: 'w-8 h-8 rounded-xl', svg: 22, title: 'text-[15px]', sub: 'text-[7.5px]', dot: 'w-1.5 h-1.5' }
      : size === 'lg'
      ? { box: 'w-12 h-12 rounded-2xl', svg: 34, title: 'text-2xl', sub: 'text-[9.5px]', dot: 'w-2 h-2' }
      : {
          box: 'w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl',
          svg: 28,
          title: 'text-[17px] sm:text-xl lg:text-2xl',
          sub: 'text-[8.5px]',
          dot: 'w-1.5 h-1.5 sm:w-2 sm:h-2',
        };

  const renderSvgMark = () => {
    if (logoStyle === 'custom_url' && customLogoUrl && !imgFailed) {
      return (
        <img
          src={customLogoUrl}
          alt={cleanName}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover relative z-10"
        />
      );
    }

    if (logoStyle === 'emblem_badge' && !imgFailed) {
      return (
        <img
          src="/icons/thatsfitess-emblem.jpg"
          alt={`${cleanName} emblem`}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover relative z-10"
        />
      );
    }

    if (logoStyle === 'crown_shield') {
      return (
        <svg width={dims.svg} height={dims.svg} viewBox="0 0 48 48" fill="none" aria-hidden="true" className="relative z-10">
          <path
            d="M24 6L39 12V23C39 32.5 32.5 39.2 24 42C15.5 39.2 9 32.5 9 23V12L24 6Z"
            stroke="#F59E0B"
            strokeWidth="2.8"
            fill="rgba(245,158,11,0.12)"
          />
          <path d="M15 27L19 18L24 23L29 18L33 27H15Z" fill="#FDE047" />
          <circle cx="24" cy="14" r="2.2" fill="#FB923C" />
        </svg>
      );
    }

    if (logoStyle === 'minimal_hex') {
      return (
        <svg width={dims.svg} height={dims.svg} viewBox="0 0 48 48" fill="none" aria-hidden="true" className="relative z-10">
          <polygon
            points="24,6 39,15 39,33 24,42 9,33 9,15"
            stroke="#FBBF24"
            strokeWidth="2.8"
            fill="rgba(245,158,11,0.08)"
          />
          <path d="M16 29L24 15L32 29" stroke="#FEF08A" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="18" y1="25" x2="30" y2="25" stroke="#F97316" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    }

    if (logoStyle === 'kinetic_arc') {
      return (
        <svg width={dims.svg} height={dims.svg} viewBox="0 0 48 48" fill="none" aria-hidden="true" className="relative z-10">
          <defs>
            <linearGradient id={`arcGold_${uid}`} x1="6" y1="42" x2="42" y2="6" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ea580c" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#fef08a" />
            </linearGradient>
          </defs>
          <circle cx="24" cy="24" r="19" stroke="rgba(245,158,11,0.25)" strokeWidth="1.2" strokeDasharray="3 3" />
          <path d="M9 35.5C12.8 22.8 18.2 14.2 24.4 9.5C29.4 13.8 34.4 22.2 38.5 34.5" stroke={`url(#arcGold_${uid})`} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M14.5 25.5C20.5 21.8 28.5 21.2 37.5 23.2" stroke="#FDE047" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="24.4" cy="9.8" r="3" fill="#fef08a" />
        </svg>
      );
    }

    // Default signature emblem: Sleek Gold Abstract Flame & Dynamic Motion Mark
    return (
      <svg width={dims.svg} height={dims.svg} viewBox="0 0 48 48" fill="none" aria-hidden="true" className="relative z-10">
        <defs>
          <linearGradient id={`flameGrad_${uid}`} x1="10" y1="40" x2="29" y2="7" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#c2410c" />
            <stop offset="52%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#fef08a" />
          </linearGradient>
          <linearGradient id={`ribbonGrad_${uid}`} x1="18" y1="39" x2="40" y2="12" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#d97706" />
            <stop offset="55%" stopColor="#fbbf24" />
            <stop offset="100%" stopColor="#fef9c3" />
          </linearGradient>
        </defs>
        <path
          d="M22.2 40.2C14.2 35.8 9.8 28.8 11.4 21.6C12.4 16.6 16.4 12.6 20.6 9.8C19 14.2 20 18.2 22.8 19.8C21 14.4 23.6 9.4 28 7.2C26.4 12.4 28.4 16.6 30.6 20.6C32.2 23.6 31.4 28 28.4 30.6C27 28.2 26 24.4 23.4 22.8C20 25 18.8 32 22.2 40.2Z"
          fill={`url(#flameGrad_${uid})`}
        />
        <path
          d="M20.2 39.2C25.6 41.8 33.8 39 37.2 31.6C39.8 25.8 37.4 17.8 30.6 13.6C33.8 18.4 33.2 24.2 28.2 27C23.6 29.6 20.4 33.4 20.2 39.2Z"
          fill={`url(#ribbonGrad_${uid})`}
        />
        <circle cx="28" cy="7.2" r="2.2" fill="#fef08a" />
      </svg>
    );
  };

  const isEmblemImg = (logoStyle === 'emblem_badge' || (logoStyle === 'custom_url' && customLogoUrl)) && !imgFailed;

  return (
    <div className={`inline-flex items-center gap-2.5 sm:gap-3 select-none whitespace-nowrap ${className}`}>
      <div
        className={`${dims.box} ${
          isEmblemImg
            ? 'p-0 bg-[#07080c] shadow-[0_0_24px_rgba(245,158,11,0.42)]'
            : 'p-[1.5px] bg-gradient-to-br from-amber-300 via-orange-500 to-amber-800 shadow-[0_0_24px_rgba(245,158,11,0.38)]'
        } flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105 overflow-hidden`}
      >
        <div className="w-full h-full rounded-[inherit] bg-[#07080c] flex items-center justify-center relative overflow-hidden">
          {!isEmblemImg && (
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_25%,rgba(251,191,36,0.2),transparent_68%)]" />
          )}
          {renderSvgMark()}
        </div>
      </div>

      <div className="leading-none text-left min-w-0">
        <div className={`${dims.title} italic font-black tracking-tight text-white flex items-center`}>
          <span>{firstPart}</span>
          {secondPart && (
            <span className="gold-gradient-text font-black pr-0.5">{secondPart}</span>
          )}
          <span
            className={`ml-1.5 ${dims.dot} rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.95)] shrink-0`}
          />
        </div>
        {showTagline && tagline && (
          <div
            className={`${dims.sub} items-center gap-1.5 uppercase tracking-[0.10em] text-amber-300/90 font-semibold mt-1 whitespace-nowrap ${
              responsiveTagline ? 'hidden xl:flex' : 'flex'
            }`}
          >
            <span className="h-[1px] w-2.5 bg-gradient-to-r from-transparent to-amber-500/75 shrink-0" />
            <span>{tagline}</span>
            <span className="h-[1px] w-2.5 bg-gradient-to-l from-transparent to-amber-500/75 shrink-0" />
          </div>
        )}
      </div>
    </div>
  );
}
export default ThatsFitessLogo;
