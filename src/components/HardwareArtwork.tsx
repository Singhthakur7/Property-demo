import React, { useEffect, useState } from 'react';
import { ArtworkKey } from '../types/store';
import { BRAND_LOGO_URL } from '../data/initialData';
import { useBranding } from '../context/BrandingContext';

interface ArtworkProps {
  artworkKey: ArtworkKey;
  className?: string;
}

/**
 * Architectural Real Estate & Property 3D-Style Vector Illustrations
 * Designed to match the clean architectural home renders in the mobile UI reference.
 */
export const HardwareArtwork: React.FC<ArtworkProps> = ({
  artworkKey,
  className = 'w-full h-full',
}) => {
  switch (artworkKey) {
    // 1. Minimalist Scandinavian Timber Gable Home (Matches Hero House in UI Reference)
    case 'drywall-screw':
    case 'butt-hinge':
    case 'cat-door-fitting':
      return (
        <svg viewBox="0 0 260 200" className={className} fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="wall-cream" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F5EFE6" />
              <stop offset="100%" stopColor="#E4D7C5" />
            </linearGradient>
            <linearGradient id="roof-slate" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#475569" />
              <stop offset="100%" stopColor="#1E293B" />
            </linearGradient>
            <linearGradient id="glass-warm" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="65%" stopColor="#475569" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.45" />
            </linearGradient>
          </defs>
          {/* Soft ground shadow */}
          <ellipse cx="130" cy="176" rx="108" ry="8" fill="#0F172A" opacity="0.08" />
          {/* Left & Right Wing Roofs */}
          <polygon points="24,104 78,64 182,64 236,104" fill="url(#roof-slate)" />
          {/* Chimneys */}
          <rect x="64" y="48" width="10" height="26" rx="2" fill="#334155" />
          <rect x="190" y="34" width="12" height="40" rx="2" fill="#1E293B" />
          {/* Main Building Lower & Upper Facade */}
          <rect x="38" y="102" width="184" height="62" fill="url(#wall-cream)" stroke="#D6C7B2" strokeWidth="1.5" />
          {/* Center A-Frame Gable */}
          <polygon points="68,104 130,36 192,104" fill="url(#wall-cream)" stroke="#334155" strokeWidth="4" />
          <polygon points="60,104 130,28 200,104 193,109 130,40 67,109" fill="#1E293B" />
          {/* Upper Gable Windows */}
          <rect x="112" y="58" width="36" height="40" rx="2" fill="url(#glass-warm)" stroke="#1E293B" strokeWidth="2.5" />
          <line x1="130" y1="58" x2="130" y2="98" stroke="#1E293B" strokeWidth="2" />
          <polygon points="82,96 106,70 106,96" fill="url(#glass-warm)" stroke="#1E293B" strokeWidth="2" />
          <polygon points="178,96 154,70 154,96" fill="url(#glass-warm)" stroke="#1E293B" strokeWidth="2" />
          {/* Upper Balcony Railing */}
          <rect x="86" y="96" width="88" height="6" fill="#CBD5E1" stroke="#475569" strokeWidth="1.2" />
          {/* Lower Floor Windows & Center Patio Door */}
          <rect x="62" y="114" width="26" height="44" fill="url(#glass-warm)" stroke="#1E293B" strokeWidth="2.5" />
          <rect x="108" y="114" width="44" height="44" fill="url(#glass-warm)" stroke="#1E293B" strokeWidth="2.5" />
          <line x1="130" y1="114" x2="130" y2="158" stroke="#1E293B" strokeWidth="2" />
          <rect x="172" y="114" width="24" height="44" fill="url(#glass-warm)" stroke="#1E293B" strokeWidth="2.5" />
          {/* Front Wooden Deck & Railing */}
          <rect x="24" y="158" width="212" height="10" rx="2" fill="#C8B6A0" stroke="#8C7A65" strokeWidth="1.5" />
          <rect x="26" y="146" width="208" height="12" fill="none" stroke="#94A3B8" strokeWidth="1.5" />
          {[38, 54, 70, 86, 102, 118, 134, 150, 166, 182, 198, 214].map((x) => (
            <line key={x} x1={x} y1="146" x2={x} y2="158" stroke="#94A3B8" strokeWidth="1.2" />
          ))}
        </svg>
      );

    // 2. Modern Obsidian & Warm Amber Luxury Villa (Matches 2nd Card in UI Reference)
    case 'tower-bolt':
    case 'door-closer':
    case 'ss-aldrop':
    case 'cat-fasteners':
      return (
        <svg viewBox="0 0 260 200" className={className} fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="obsidian-wall" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1E293B" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
            <linearGradient id="warm-glow" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F59E0B" />
              <stop offset="55%" stopColor="#EA580C" />
              <stop offset="100%" stopColor="#7C2D12" />
            </linearGradient>
          </defs>
          <ellipse cx="130" cy="176" rx="108" ry="8" fill="#0F172A" opacity="0.1" />
          {/* Left Modern Wing */}
          <polygon points="28,112 94,76 232,92 232,162 28,162" fill="url(#obsidian-wall)" />
          {/* Central Tall Chimney Column */}
          <rect x="90" y="38" width="24" height="126" rx="2" fill="#090D16" />
          {/* Cantilevered Upper Floor */}
          <polygon points="86,86 156,54 236,78 236,118 86,118" fill="#1E293B" stroke="#334155" strokeWidth="1.5" />
          {/* Glowing Floor-to-Ceiling Glass Panes */}
          <rect x="122" y="72" width="44" height="38" rx="2" fill="url(#warm-glow)" />
          <rect x="174" y="78" width="44" height="32" rx="2" fill="url(#warm-glow)" opacity="0.88" />
          <rect x="44" y="120" width="40" height="36" rx="2" fill="url(#warm-glow)" opacity="0.8" />
          <rect x="118" y="122" width="52" height="36" rx="2" fill="url(#warm-glow)" />
          <rect x="178" y="124" width="42" height="34" rx="2" fill="url(#warm-glow)" opacity="0.9" />
          {/* Mullions */}
          <line x1="144" y1="72" x2="144" y2="158" stroke="#0F172A" strokeWidth="3" />
          <line x1="196" y1="78" x2="196" y2="158" stroke="#0F172A" strokeWidth="3" />
          {/* Base Stone Terrace */}
          <rect x="20" y="158" width="220" height="10" rx="3" fill="#334155" />
        </svg>
      );

    // 3. Classic Architectural Townhouse / Apartment Residence (Matches Bottom-Left Card in Reference)
    case 'hex-bolt':
    case 'self-drilling-screw':
    case 'anchor-fastener':
    case 'wall-plug':
    case 'cat-pipes':
    case 'upvc-pipe':
      return (
        <svg viewBox="0 0 260 200" className={className} fill="none" aria-hidden="true">
          <ellipse cx="130" cy="176" rx="102" ry="8" fill="#0F172A" opacity="0.08" />
          {/* Main Architectural Block */}
          <rect x="46" y="42" width="168" height="122" rx="4" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="2" />
          {/* Top Cornice & Roofline */}
          <rect x="38" y="34" width="184" height="10" rx="2" fill="#475569" />
          {/* Bay Window Projection */}
          <rect x="66" y="54" width="76" height="110" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="2" />
          {/* Upper Row Windows */}
          {[76, 94, 112].map((x) => (
            <rect key={x} x={x} y="64" width="12" height="18" rx="1.5" fill="#1E293B" />
          ))}
          {/* Lower Bay Tall Windows */}
          <rect x="74" y="100" width="18" height="44" rx="2" fill="#334155" />
          <rect x="96" y="100" width="18" height="44" rx="2" fill="#334155" />
          <rect x="118" y="100" width="18" height="44" rx="2" fill="#334155" />
          {/* Recessed Entry Porch & Door */}
          <rect x="156" y="110" width="38" height="54" fill="#334155" />
          <rect x="164" y="118" width="22" height="46" fill="#0F172A" />
          <rect x="156" y="64" width="36" height="28" rx="2" fill="#334155" />
          {/* Base Plinth */}
          <rect x="34" y="162" width="192" height="8" rx="2" fill="#64748B" />
        </svg>
      );

    // 4. Victorian / Heritage Manor Estate (Matches Bottom-Right Card in Reference)
    case 'mortise-lock':
    case 'brass-padlock':
    case 'rim-lock':
    case 'drawer-lock':
    case 'cat-locks':
    case 'cat-paints':
    case 'acrylic-paint':
      return (
        <svg viewBox="0 0 260 200" className={className} fill="none" aria-hidden="true">
          <ellipse cx="130" cy="176" rx="106" ry="8" fill="#0F172A" opacity="0.08" />
          {/* Sage Green Manor Body */}
          <rect x="44" y="88" width="172" height="76" fill="#CBD5C0" stroke="#8FA183" strokeWidth="2" />
          {/* Steep Gable Roofs & Turret Spire */}
          <polygon points="36,92 104,44 172,92" fill="#475569" />
          <polygon points="134,92 178,32 222,92" fill="#334155" />
          {/* Turret Tower */}
          <rect x="154" y="62" width="48" height="102" fill="#D8E2DC" stroke="#8FA183" strokeWidth="1.5" />
          <polygon points="148,64 178,22 208,64" fill="#1E293B" />
          {/* Gables & Windows */}
          <polygon points="62,92 104,54 146,92" fill="#E2ECE9" stroke="#8FA183" strokeWidth="1.5" />
          <rect x="94" y="68" width="20" height="22" rx="10" fill="#334155" />
          <rect x="168" y="74" width="20" height="26" rx="2" fill="#334155" />
          <rect x="64" y="112" width="24" height="32" rx="2" fill="#334155" />
          <rect x="102" y="112" width="26" height="46" rx="2" fill="#1E293B" />
          <rect x="168" y="114" width="22" height="32" rx="2" fill="#334155" />
          {/* Wrap-around Veranda */}
          <rect x="36" y="106" width="188" height="6" rx="2" fill="#F8FAFC" />
          <rect x="34" y="160" width="192" height="8" rx="2" fill="#64748B" />
        </svg>
      );

    // 5. High-Rise Sky Tower / Commercial & New Projects
    case 'opc-cement':
    case 'marine-plywood':
    case 'cat-cement-plywood':
    case 'cat-all':
    default:
      return (
        <svg viewBox="0 0 260 200" className={className} fill="none" aria-hidden="true">
          <ellipse cx="130" cy="176" rx="100" ry="8" fill="#0F172A" opacity="0.08" />
          {/* Left Glass Tower */}
          <rect x="52" y="34" width="74" height="132" rx="6" fill="#1E293B" />
          {/* Right Architectural Wing */}
          <rect x="116" y="62" width="92" height="104" rx="6" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="2" />
          {/* Glass Curtain Wall Grid */}
          {[46, 66, 86, 106, 126, 144].map((y) => (
            <rect key={y} x="62" y={y} width="54" height="12" rx="2" fill="#38BDF8" opacity="0.35" />
          ))}
          {/* Balcony Terraces on Right Wing */}
          {[76, 102, 128].map((y) => (
            <g key={y}>
              <rect x="128" y={y} width="68" height="16" rx="2" fill="#334155" />
              <rect x="124" y={y + 13} width="76" height="5" rx="2" fill="#94A3B8" />
            </g>
          ))}
          <rect x="36" y="164" width="188" height="8" rx="3" fill="#475569" />
        </svg>
      );
  }
};

interface ProductImageProps {
  imageUrl?: string;
  artworkKey: ArtworkKey;
  alt: string;
  className?: string;
}

export const ProductImage: React.FC<ProductImageProps> = ({
  imageUrl,
  artworkKey,
  alt,
  className = 'w-full h-full object-contain',
}) => {
  const [failed, setFailed] = useState(false);

  if (imageUrl && imageUrl.trim() !== '' && !failed) {
    return (
      <img
        src={imageUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={className}
      />
    );
  }

  return <HardwareArtwork artworkKey={artworkKey} className={className} />;
};

export const BrandLogo: React.FC<{ className?: string; logoUrlOverride?: string }> = ({
  className = 'w-9 h-9',
  logoUrlOverride,
}) => {
  const { branding, effectiveLogoUrl } = useBranding();
  const resolvedSrc = logoUrlOverride || effectiveLogoUrl || BRAND_LOGO_URL;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [resolvedSrc]);

  const initials = (branding.shortName || branding.appName || 'PR')
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  if (resolvedSrc && !failed) {
    return (
      <img
        src={resolvedSrc}
        alt={`${branding.appName || 'Property'} Logo`}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${className} rounded-full bg-white object-contain p-0.5 shadow-sm`}
      />
    );
  }

  return (
    <div
      className={`${className} rounded-full bg-white flex items-center justify-center font-extrabold text-[var(--brand-primary)] text-xs shadow-sm`}
    >
      {initials || 'PR'}
    </div>
  );
};

export const GoldCoinsIllustration: React.FC<{ className?: string }> = ({
  className = 'w-24 h-24',
}) => (
  <svg viewBox="0 0 120 110" className={className} fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="coin-gold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FEF08A" />
        <stop offset="50%" stopColor="#FACC15" />
        <stop offset="100%" stopColor="#D97706" />
      </linearGradient>
    </defs>
    {[86, 78, 70, 62, 54, 46].map((y, idx) => (
      <g key={idx}>
        <ellipse cx="48" cy={y + 4} rx="22" ry="7" fill="#B45309" />
        <ellipse cx="48" cy={y} rx="22" ry="7" fill="url(#coin-gold)" stroke="#FDE047" strokeWidth="1" />
      </g>
    ))}
    <g transform="translate(30, 8) rotate(-14)">
      <circle cx="18" cy="18" r="16" fill="#D97706" />
      <circle cx="16" cy="16" r="15" fill="url(#coin-gold)" stroke="#FEF08A" strokeWidth="1.5" />
      <text x="16" y="21" textAnchor="middle" fill="#92400E" fontSize="14" fontWeight="800" fontFamily="sans-serif">
        ₹
      </text>
    </g>
    {[90, 82, 74].map((y, idx) => (
      <g key={idx}>
        <ellipse cx="88" cy={y + 4} rx="18" ry="6" fill="#B45309" />
        <ellipse cx="88" cy={y} rx="18" ry="6" fill="url(#coin-gold)" stroke="#FDE047" strokeWidth="1" />
      </g>
    ))}
  </svg>
);

export const WhatsAppIcon: React.FC<{ className?: string }> = ({
  className = 'w-5 h-5',
}) => (
  <svg viewBox="0 0 32 32" className={className} fill="currentColor" aria-hidden="true">
    <path d="M16.01 3.2C8.94 3.2 3.2 8.94 3.2 16.01c0 2.26.59 4.46 1.71 6.4L3.1 28.9l6.65-1.74a12.76 12.76 0 0 0 6.26 1.63h.01c7.07 0 12.81-5.74 12.81-12.81S23.08 3.2 16.01 3.2zm7.48 18.08c-.31.88-1.82 1.68-2.51 1.78-.65.1-1.48.14-2.39-.15-.55-.18-1.26-.41-2.16-.8-3.81-1.65-6.29-5.49-6.48-5.74-.19-.25-1.55-2.06-1.55-3.93 0-1.87.98-2.79 1.33-3.17.35-.38.76-.48 1.01-.48.25 0 .51 0 .73.01.24.01.55-.09.86.66.31.76 1.07 2.61 1.16 2.8.1.19.16.41.03.66-.13.25-.19.41-.38.63-.19.22-.4.49-.57.66-.19.19-.39.4-.17.78.22.38.98 1.62 2.11 2.63 1.45 1.29 2.67 1.69 3.05 1.88.38.19.6.16.82-.1.22-.25.95-1.11 1.2-1.49.25-.38.51-.32.85-.19.35.13 2.21 1.04 2.59 1.23.38.19.63.28.73.44.09.16.09.92-.22 1.8z" />
  </svg>
);
