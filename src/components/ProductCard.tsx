import React from 'react';
import { ChevronRight, Heart, Star } from 'lucide-react';
import { Product } from '../types/store';
import { getDiscountPercent } from '../services/storeService';
import { ProductImage } from './HardwareArtwork';

interface ProductCardProps {
  product: Product;
  cartQty: number;
  compact?: boolean;
  isWishlisted?: boolean;
  onToggleWishlist?: (productId: string) => void;
  onOpen: (productId: string) => void;
  onAdd: (product: Product) => void;
  onUpdateQty: (product: Product, nextQty: number) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  cartQty,
  compact = false,
  isWishlisted = false,
  onToggleWishlist,
  onOpen,
}) => {
  const primaryVariant = product.variants?.[0];
  const displayPrice = primaryVariant ? primaryVariant.price : product.price;
  const displayMrp = primaryVariant ? primaryVariant.mrp : product.mrp;
  const discount = getDiscountPercent(displayPrice, displayMrp);

  const ratingMatch = (product.rating || '4.8').match(/^([\d.]+)/);
  const ratingScore =
    ratingMatch && Number(ratingMatch[1]) > 0 ? ratingMatch[1] : '4.8';

  const locationLabel =
    product.propertyLocation?.trim() ||
    product.subCategory?.trim() ||
    'Prime Metro Location';
  const listingType = product.listingType || 'Buy';
  const bhkLabel = product.bhkRooms?.trim() || '3 BHK';
  const areaSqft = product.areaSqft && product.areaSqft > 0 ? product.areaSqft : 1450;

  const handleHeartClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onToggleWishlist) {
      onToggleWishlist(product.id);
    } else {
      onOpen(product.id);
    }
  };

  return (
    <div
      onClick={() => onOpen(product.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(product.id);
        }
      }}
      style={{ borderRadius: 'var(--brand-card-radius, 24px)' }}
      className="group relative bg-[#F6F6F8] dark:bg-slate-800/90 border border-[var(--brand-border)] p-3 flex flex-col justify-between text-left cursor-pointer hover:border-[var(--brand-primary)]/40 hover:shadow-md active:scale-[0.985] transition-all"
    >
      {/* Top Row: Star Rating Badge (left) + Heart Wishlist Button (right) */}
      <div className="flex items-center justify-between gap-1.5 z-10">
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 dark:bg-slate-900/90 shadow-2xs text-[11px] font-bold text-neutral-900 dark:text-slate-100 tabular-nums">
          <Star className="w-3 h-3 fill-[#FACC15] text-[#FACC15] shrink-0" />
          <span>{ratingScore}</span>
        </span>

        <div className="flex items-center gap-1">
          {listingType && (
            <span className="px-2 py-0.5 rounded-full bg-white/90 dark:bg-slate-900/80 text-[9.5px] font-extrabold uppercase tracking-wider text-[var(--brand-primary)] border border-[var(--brand-border)]">
              {listingType}
            </span>
          )}
          <button
            type="button"
            aria-label={isWishlisted ? 'Remove from saved' : 'Save property'}
            onClick={handleHeartClick}
            className="w-7 h-7 rounded-full bg-white/95 dark:bg-slate-900/90 shadow-2xs flex items-center justify-center hover:scale-105 active:scale-90 transition"
          >
            <Heart
              className={`w-3.5 h-3.5 transition-colors ${
                isWishlisted
                  ? 'fill-rose-500 text-rose-500'
                  : 'text-rose-400 stroke-[2]'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Center Architectural Property Visual */}
      <div
        className={`relative w-full ${
          compact ? 'h-[104px]' : 'h-[122px]'
        } my-1.5 rounded-2xl overflow-hidden flex items-center justify-center`}
      >
        <ProductImage
          imageUrl={product.imageUrl}
          artworkKey={product.artworkKey}
          alt={product.name}
          className="w-full h-full object-contain drop-shadow-xs group-hover:scale-[1.03] transition-transform duration-300"
        />

        {discount > 0 &&
          product.listingStatus !== 'sold_out' &&
          product.listingStatus !== 'rented_out' && (
            <span className="absolute bottom-1.5 left-1.5 bg-[var(--brand-accent)] text-white text-[9.5px] font-extrabold px-2 py-0.5 rounded-full tracking-tight shadow-2xs">
              {discount}% Off
            </span>
          )}

        {product.shortVideoUrl &&
          product.listingStatus !== 'sold_out' &&
          product.listingStatus !== 'rented_out' && (
            <span className="absolute bottom-1.5 right-1.5 bg-black/75 text-white text-[9px] font-extrabold px-2 py-0.5 rounded-full tracking-tight shadow-2xs">
              ▶ Video Tour
            </span>
          )}

        {product.listingStatus === 'sold_out' ? (
          <div className="absolute inset-0 rounded-2xl bg-black/60 backdrop-blur-[1px] flex items-center justify-center">
            <span className="bg-rose-600 text-white text-[11px] font-extrabold uppercase tracking-wider px-3.5 py-1 rounded-full shadow-lg border border-white/30">
              SOLD OUT
            </span>
          </div>
        ) : product.listingStatus === 'rented_out' ? (
          <div className="absolute inset-0 rounded-2xl bg-black/60 backdrop-blur-[1px] flex items-center justify-center">
            <span className="bg-amber-600 text-white text-[11px] font-extrabold uppercase tracking-wider px-3.5 py-1 rounded-full shadow-lg border border-white/30">
              RENTED OUT
            </span>
          </div>
        ) : (
          !product.inStock && (
            <div className="absolute inset-0 rounded-2xl bg-black/55 flex items-center justify-center">
              <span className="bg-neutral-900 text-white text-[10px] font-bold px-2.5 py-1 rounded-full">
                Reserved
              </span>
            </div>
          )
        )}
      </div>

      {/* Bottom Row: Property Title, Location, Specs & Price (Left) + Dark Circular Arrow Button (Right) */}
      <div className="mt-1 flex items-end justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="text-[13.5px] font-extrabold text-[var(--brand-text)] leading-snug truncate">
            {product.name}
          </h3>
          <p className="mt-0.5 text-[11px] font-medium text-[var(--brand-text-muted)] truncate">
            {locationLabel}
          </p>
          <p className="mt-0.5 text-[10px] font-semibold text-[var(--brand-text-muted)] truncate tabular-nums">
            {bhkLabel} · {areaSqft.toLocaleString('en-IN')} FT
          </p>
          <div className="mt-1 flex items-baseline gap-1 tabular-nums">
            <span className="text-[15px] font-extrabold text-[var(--brand-text)]">
              ₹{displayPrice.toLocaleString('en-IN')}
            </span>
            {listingType === 'Rent' && (
              <span className="text-[10.5px] font-semibold text-[var(--brand-text-muted)]">
                /mo
              </span>
            )}
            {displayMrp > displayPrice && (
              <span className="text-[10px] text-[var(--brand-text-muted)] line-through">
                ₹{displayMrp.toLocaleString('en-IN')}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpen(product.id);
          }}
          aria-label={`View ${product.name}`}
          style={{
            backgroundColor:
              cartQty > 0 ? 'var(--brand-primary)' : 'var(--brand-secondary)',
          }}
          className="relative w-9 h-9 rounded-full text-white flex items-center justify-center shrink-0 shadow-sm group-hover:opacity-95 active:scale-90 transition"
        >
          <ChevronRight className="w-4 h-4 stroke-[2.5]" />
          {cartQty > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-[var(--brand-accent)] text-white text-[9px] font-extrabold flex items-center justify-center tabular-nums">
              {cartQty}
            </span>
          )}
        </button>
      </div>
    </div>
  );
};
