import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bath,
  BedDouble,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Heart,
  Lock,
  MapPin,
  Maximize2,
  MessageCircle,
  Navigation,
  Phone,
  Play,
  Sparkles,
  Star,
  Video,
  X,
} from 'lucide-react';
import { Product, ProductVariant, StoreSettings } from '../types/store';
import {
  buildProductInquiryMessage,
  buildWhatsAppUrl,
  getDiscountPercent,
  openExternalSafe,
} from '../services/storeService';
import { marketplaceService } from '../services/marketplaceService';
import { BrandLogo, ProductImage } from '../components/HardwareArtwork';
import { useBranding } from '../context/BrandingContext';

interface ProductDetailsScreenProps {
  product: Product;
  settings: StoreSettings;
  isWishlisted: boolean;
  getVariantCartQty: (productId: string, variantId?: string) => number;
  onBack: () => void;
  onToggleWishlist: (productId: string) => void;
  onAddToCartWithQty: (
    product: Product,
    qty: number,
    variant: ProductVariant
  ) => void;
  onShowToast: (text: string, type?: 'success' | 'info' | 'error') => void;
  onOpenChatWithOwner?: (product: Product) => void;
  onStartCallWithOwner?: (product: Product, callType: 'voice' | 'video') => void;
  visitorName?: string;
  visitorPhone?: string;
}

export const ProductDetailsScreen: React.FC<ProductDetailsScreenProps> = ({
  product,
  settings,
  isWishlisted,
  getVariantCartQty,
  onBack,
  onToggleWishlist,
  onAddToCartWithQty,
  onShowToast,
  onOpenChatWithOwner,
  onStartCallWithOwner,
  visitorName,
  visitorPhone,
}) => {
  const { branding, labels } = useBranding();

  const variants: ProductVariant[] = useMemo(() => {
    if (Array.isArray(product.variants) && product.variants.length > 0) {
      return product.variants;
    }
    return [
      {
        id: `${product.id}-default`,
        label: product.unit || 'Standard Unit',
        unit: product.unit || 'Unit',
        brand: branding.appName || settings.storeName || 'Property',
        price: product.price,
        mrp: product.mrp,
        stock: product.stock || 10,
        sku: `PR-${product.id.slice(0, 6).toUpperCase()}`,
      },
    ];
  }, [product, branding.appName, settings.storeName]);

  const [selectedVariantId, setSelectedVariantId] = useState<string>(
    () => variants[0].id
  );
  const selectedVariant = useMemo(
    () => variants.find((v) => v.id === selectedVariantId) || variants[0],
    [variants, selectedVariantId]
  );

  const existingVariantQty = getVariantCartQty(product.id, selectedVariant.id);
  const [quantity, setQuantity] = useState<number>(
    existingVariantQty >= product.moq ? existingVariantQty : product.moq || 1
  );

  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [videoTourOpen, setVideoTourOpen] = useState(false);
  const [visitDate, setVisitDate] = useState(() => {
    const tomorrow = new Date(Date.now() + 86400000);
    return tomorrow.toISOString().split('T')[0];
  });
  const [visitSlot, setVisitSlot] = useState('11:00 AM - 01:00 PM');
  const [visitorNote, setVisitorNote] = useState('');

  const galleryImages = useMemo(() => {
    const list: string[] = [];
    if (Array.isArray(product.images)) {
      product.images.forEach((img) => {
        if (img && !list.includes(img)) list.push(img);
      });
    }
    if (product.imageUrl && !list.includes(product.imageUrl)) {
      list.unshift(product.imageUrl);
    }
    return list.slice(0, 8);
  }, [product.images, product.imageUrl]);

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    setSelectedVariantId(variants[0].id);
    setActiveImageIdx(0);
    setVideoTourOpen(false);
  }, [product.id, variants]);

  useEffect(() => {
    setQuantity(
      existingVariantQty >= product.moq ? existingVariantQty : product.moq || 1
    );
  }, [selectedVariant.id, product.moq, existingVariantQty]);

  const handlePrevImage = () => {
    if (galleryImages.length <= 1) return;
    setActiveImageIdx((prev) =>
      prev === 0 ? galleryImages.length - 1 : prev - 1
    );
  };

  const handleNextImage = () => {
    if (galleryImages.length <= 1) return;
    setActiveImageIdx((prev) =>
      prev === galleryImages.length - 1 ? 0 : prev + 1
    );
  };

  const handleGalleryTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleGalleryTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartXRef.current === null || galleryImages.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const deltaX = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (deltaX <= -35) {
      handleNextImage();
    } else if (deltaX >= 35) {
      handlePrevImage();
    }
  };

  const discount = getDiscountPercent(
    selectedVariant.price,
    selectedVariant.mrp
  );
  const isSoldOut = product.listingStatus === 'sold_out';
  const isRentedOut = product.listingStatus === 'rented_out';
  const isVariantInStock =
    !isSoldOut &&
    !isRentedOut &&
    product.inStock &&
    selectedVariant.stock > 0;

  // Rating breakdown
  const ratingMatch = (product.rating || '4.8 (124 reviews)').match(
    /^([\d.]+)\s*(.*)$/
  );
  const ratingScore =
    ratingMatch && Number(ratingMatch[1]) > 0 ? ratingMatch[1] : '4.8';
  const rawRest = ratingMatch?.[2]?.trim() || '(124)';
  const reviewCountNum = rawRest.match(/\d+/)?.[0] || '124';

  // Property domain specs
  const listingType = product.listingType || 'Buy';
  const locationLabel =
    product.propertyLocation?.trim() ||
    [product.locality, product.city].filter(Boolean).join(', ') ||
    product.subCategory?.trim() ||
    labels.officeAddress ||
    'Prime Metro Location';
  const fullAddress =
    product.address?.trim() ||
    [product.locality, product.city].filter(Boolean).join(', ') ||
    locationLabel;
  const bhkRaw = product.bhkRooms?.trim() || '3 BHK';
  const bedroomNumber = bhkRaw.match(/\d+/)?.[0] || bhkRaw;
  const bathroomCount =
    product.bathrooms && product.bathrooms > 0 ? product.bathrooms : 2;
  const areaSqft =
    product.areaSqft && product.areaSqft > 0 ? product.areaSqft : 1450;
  const furnishingStatus = product.furnishingStatus || 'Semi-Furnished';
  const amenities =
    Array.isArray(product.amenities) && product.amenities.length > 0
      ? product.amenities
      : [
          'Covered Parking',
          '24×7 Security',
          'Power Backup',
          'Verified Clear Title',
        ];

  const ownerName =
    product.vendorName?.trim() ||
    branding.appName ||
    settings.storeName ||
    'Verified Owner';

  // Strict Owner Phone Privacy: NEVER expose raw phone number when showPhone is false (default)
  const canShowOwnerPhone = Boolean(product.showPhone && product.ownerPhone?.trim());

  const mapSearchQuery = useMemo(() => {
    if (
      typeof product.latitude === 'number' &&
      typeof product.longitude === 'number' &&
      !Number.isNaN(product.latitude) &&
      !Number.isNaN(product.longitude)
    ) {
      return `${product.latitude},${product.longitude}`;
    }
    return fullAddress || locationLabel || 'India';
  }, [product.latitude, product.longitude, fullAddress, locationLabel]);

  const googleMapsExternalUrl = useMemo(() => {
    if (product.mapUrl && product.mapUrl.trim().startsWith('http')) {
      return product.mapUrl.trim();
    }
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      mapSearchQuery
    )}`;
  }, [product.mapUrl, mapSearchQuery]);

  const googleMapsEmbedUrl = useMemo(
    () =>
      `https://www.google.com/maps?q=${encodeURIComponent(
        mapSearchQuery
      )}&output=embed`,
    [mapSearchQuery]
  );

  const handleVoiceOrDirectCall = () => {
    if (onStartCallWithOwner) {
      onStartCallWithOwner(product, 'voice');
      return;
    }
    if (canShowOwnerPhone && product.ownerPhone) {
      openExternalSafe(`tel:${product.ownerPhone.replace(/\s+/g, '')}`);
    } else {
      onShowToast(
        'Owner phone is private. Use In-App Voice Call or Chat.',
        'info'
      );
    }
  };

  const handleWhatsAppEnquiry = () => {
    const msg = buildProductInquiryMessage(
      product,
      settings,
      quantity,
      selectedVariant
    );
    const targetWa = labels.whatsappNumber || settings.whatsappNumber;
    openExternalSafe(buildWhatsAppUrl(targetWa, msg));
  };

  const handleBookNowClick = () => {
    if (isSoldOut) {
      onShowToast('This property is marked SOLD OUT by the owner', 'error');
      return;
    }
    if (isRentedOut) {
      onShowToast('This property is marked RENTED OUT by the owner', 'error');
      return;
    }
    if (!isVariantInStock) {
      onShowToast('This property is currently reserved', 'error');
      return;
    }
    onAddToCartWithQty(product, quantity, selectedVariant);
  };

  const handleConfirmScheduleVisit = (e: React.FormEvent) => {
    e.preventDefault();
    const visitMessage = [
      `Hello ${branding.appName || 'Property'}, I would like to schedule a site visit / send an inquiry:`,
      `• Property: ${product.name} (${listingType})`,
      `• Location: ${locationLabel}`,
      `• Configuration: ${bhkRaw} · ${areaSqft} sq.ft · ${furnishingStatus}`,
      `• Price: ₹${selectedVariant.price.toLocaleString('en-IN')}`,
      `• Preferred Visit Date: ${visitDate} (${visitSlot})`,
      visitorNote.trim() ? `• Note: ${visitorNote.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    void marketplaceService.createPropertyInquiry({
      propertyId: product.id,
      propertyTitle: product.name,
      buyerPhone: visitorPhone || 'guest',
      buyerName: visitorName || 'Verified Buyer',
      visitDate: `${visitDate} (${visitSlot})`,
      message: visitorNote.trim() || visitMessage,
    });

    setScheduleModalOpen(false);
    onShowToast(
      `Site visit request saved for ${visitDate} (${visitSlot})`,
      'success'
    );
    if (onOpenChatWithOwner) {
      onOpenChatWithOwner(product);
    } else {
      const targetWa = labels.whatsappNumber || settings.whatsappNumber;
      openExternalSafe(buildWhatsAppUrl(targetWa, visitMessage));
    }
  };

  return (
    <div className="flex flex-col h-full bg-[var(--brand-bg)] text-[var(--brand-text)]">
      {/* Top Bar matching UI Reference Right Phone: Circular < Back Button (left) + Circular Red Heart Button (right) */}
      <header className="shrink-0 bg-[var(--brand-bg)]/95 backdrop-blur-md safe-top z-20">
        <div className="h-[58px] px-4 flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="w-10 h-10 rounded-full bg-[#F5F5F7] dark:bg-slate-800 border border-[var(--brand-border)] flex items-center justify-center text-[var(--brand-text)] hover:opacity-85 active:scale-95 transition"
          >
            <ChevronLeft className="w-5 h-5 stroke-[2.2]" />
          </button>

          <div className="flex items-center gap-2">
            {(isSoldOut || isRentedOut) && (
              <span
                className={`px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider text-white ${
                  isSoldOut ? 'bg-rose-600' : 'bg-amber-600'
                }`}
              >
                {isSoldOut ? 'SOLD OUT' : 'RENTED OUT'}
              </span>
            )}
            <span className="px-3 py-1 rounded-full bg-[#F5F5F7] dark:bg-slate-800 border border-[var(--brand-border)] text-[11px] font-extrabold uppercase tracking-wider text-[var(--brand-primary)]">
              {listingType}
            </span>
            <button
              type="button"
              onClick={() => onToggleWishlist(product.id)}
              aria-label={
                isWishlisted ? 'Remove from saved' : 'Save property'
              }
              className="w-10 h-10 rounded-full bg-[#F5F5F7] dark:bg-slate-800 border border-[var(--brand-border)] flex items-center justify-center hover:scale-105 active:scale-95 transition"
            >
              <Heart
                className={`w-5 h-5 transition-colors ${
                  isWishlisted
                    ? 'fill-rose-500 text-rose-500'
                    : 'text-rose-500 fill-rose-500/20 stroke-[2]'
                }`}
              />
            </button>
          </div>
        </div>
      </header>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto no-scrollbar pb-24">
        {/* Hero Architectural Property Image / Multi-Image Gallery */}
        <div className="px-4 pt-1 pb-2">
          <div
            onTouchStart={handleGalleryTouchStart}
            onTouchEnd={handleGalleryTouchEnd}
            className="relative w-full h-[225px] rounded-[26px] bg-gradient-to-b from-transparent to-[#F6F6F8]/80 dark:to-slate-800/50 flex items-center justify-center overflow-hidden select-none p-2"
          >
            <ProductImage
              imageUrl={galleryImages[activeImageIdx] || product.imageUrl}
              artworkKey={product.artworkKey}
              alt={`${product.name} - View ${activeImageIdx + 1}`}
              className="w-full h-full object-contain drop-shadow-sm transition-opacity duration-200"
            />

            {discount > 0 && !isSoldOut && !isRentedOut && (
              <span className="absolute top-3 left-3 bg-[var(--brand-accent)] text-white text-[11px] font-extrabold px-2.5 py-1 rounded-full shadow-xs">
                {discount}% Off
              </span>
            )}

            {(isSoldOut || isRentedOut) && (
              <div className="absolute inset-0 bg-black/40 backdrop-blur-[1px] flex items-center justify-center z-10 pointer-events-none">
                <span
                  className={`px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-widest text-white shadow-lg border border-white/30 ${
                    isSoldOut ? 'bg-rose-600' : 'bg-amber-600'
                  }`}
                >
                  {isSoldOut ? 'SOLD OUT' : 'RENTED OUT'}
                </span>
              </div>
            )}

            {product.shortVideoUrl && (
              <button
                type="button"
                onClick={() => setVideoTourOpen(true)}
                className="absolute bottom-3 left-3 z-20 px-3 py-1.5 rounded-full bg-black/80 hover:bg-black text-white text-[11px] font-extrabold flex items-center gap-1.5 shadow-md active:scale-95 transition"
              >
                <Play className="w-3.5 h-3.5 fill-white text-white" />
                <span>Watch Property Tour Video</span>
              </button>
            )}

            {galleryImages.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={handlePrevImage}
                  aria-label="Previous photo"
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 dark:bg-slate-900/90 border border-[var(--brand-border)] text-[var(--brand-text)] flex items-center justify-center shadow-xs active:scale-95 transition"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNextImage}
                  aria-label="Next photo"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 dark:bg-slate-900/90 border border-[var(--brand-border)] text-[var(--brand-text)] flex items-center justify-center shadow-xs active:scale-95 transition"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>

          {/* Multi-Image Gallery Thumbnails */}
          {galleryImages.length > 1 && (
            <div className="mt-2.5 flex items-center justify-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {galleryImages.map((imgUrl, idx) => {
                const isSelected = idx === activeImageIdx;
                return (
                  <button
                    key={`${imgUrl}-${idx}`}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    aria-label={`Select photo ${idx + 1}`}
                    className={`w-13 h-13 rounded-2xl bg-[#F5F5F7] dark:bg-slate-800 p-1 shrink-0 border-2 overflow-hidden transition ${
                      isSelected
                        ? 'border-[var(--brand-primary)] scale-105 shadow-2xs'
                        : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={imgUrl}
                      alt={`${product.name} thumbnail ${idx + 1}`}
                      className="w-full h-full object-contain rounded-xl"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Main Property Details Section matching UI Reference */}
        <div className="px-5 pt-2">
          {/* Row 1: Property Title (Left) + Price / Rent (Right) */}
          <div className="flex items-start justify-between gap-3">
            <h1 className="text-[20px] font-extrabold text-[var(--brand-text)] leading-snug">
              {product.name}
            </h1>
            <div className="text-right shrink-0 tabular-nums">
              <span className="text-[20px] font-extrabold text-[var(--brand-text)]">
                ₹{selectedVariant.price.toLocaleString('en-IN')}
              </span>
              {listingType === 'Rent' && (
                <span className="text-xs font-semibold text-[var(--brand-text-muted)]">
                  /mo
                </span>
              )}
              {selectedVariant.mrp > selectedVariant.price && (
                <div className="text-[11px] text-[var(--brand-text-muted)] line-through">
                  ₹{selectedVariant.mrp.toLocaleString('en-IN')}
                </div>
              )}
            </div>
          </div>

          {/* Row 2: Location / City (Left) + Yellow Star Rating (Right) */}
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <p className="text-[13px] font-medium text-[var(--brand-text-muted)] flex items-center gap-1 truncate">
              <MapPin className="w-3.5 h-3.5 text-[var(--brand-primary)] shrink-0" />
              <span className="truncate">{locationLabel}</span>
            </p>

            <div className="flex items-center gap-1 text-[12.5px] shrink-0 tabular-nums">
              <Star className="w-4 h-4 fill-[#FACC15] text-[#FACC15]" />
              <span className="font-bold text-[var(--brand-text)]">
                {ratingScore}
              </span>
              <span className="text-[var(--brand-text-muted)]">
                ({reviewCountNum})
              </span>
            </div>
          </div>

          {/* Row 3: 3-Column Spec Cards (Bedroom | Bathroom | Square FT) */}
          <div className="mt-4 grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl bg-[#F7F7F9] dark:bg-slate-800/90 border border-[var(--brand-border)] px-3 py-2.5 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-1">
                <BedDouble className="w-4 h-4 text-[var(--brand-text-muted)] shrink-0" />
                <span className="text-[13.5px] font-extrabold text-[var(--brand-text)] tabular-nums">
                  {bedroomNumber}
                </span>
              </div>
              <span className="mt-1.5 text-[11.5px] font-medium text-[var(--brand-text-muted)]">
                Bedroom
              </span>
            </div>

            <div className="rounded-2xl bg-[#F7F7F9] dark:bg-slate-800/90 border border-[var(--brand-border)] px-3 py-2.5 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-1">
                <Bath className="w-4 h-4 text-[var(--brand-text-muted)] shrink-0" />
                <span className="text-[13.5px] font-extrabold text-[var(--brand-text)] tabular-nums">
                  {bathroomCount}
                </span>
              </div>
              <span className="mt-1.5 text-[11.5px] font-medium text-[var(--brand-text-muted)]">
                Bathroom
              </span>
            </div>

            <div className="rounded-2xl bg-[#F7F7F9] dark:bg-slate-800/90 border border-[var(--brand-border)] px-3 py-2.5 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-1">
                <Maximize2 className="w-4 h-4 text-[var(--brand-text-muted)] shrink-0" />
                <span className="text-[13px] font-extrabold text-[var(--brand-text)] tabular-nums truncate">
                  {areaSqft}FT
                </span>
              </div>
              <span className="mt-1.5 text-[11.5px] font-medium text-[var(--brand-text-muted)]">
                Square FT
              </span>
            </div>
          </div>

          {/* Furnishing & Configuration Badges */}
          <div className="mt-3 flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#F7F7F9] dark:bg-slate-800 border border-[var(--brand-border)] text-[11px] font-bold text-[var(--brand-text)]">
              <Sparkles className="w-3 h-3 text-[var(--brand-primary)]" />
              {furnishingStatus}
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#F7F7F9] dark:bg-slate-800 border border-[var(--brand-border)] text-[11px] font-bold text-[var(--brand-text)]">
              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
              {bhkRaw}
            </span>
            {product.deliveryText && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                {product.deliveryText}
              </span>
            )}
          </div>

          {/* Multi-Variant / Floor Plan Selector (when > 1 option exists) */}
          {variants.length > 1 && (
            <div className="mt-3.5">
              <p className="text-[11.5px] font-bold text-[var(--brand-text-muted)] mb-1.5">
                Available Options / Floor Plans
              </p>
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {variants.map((variant) => {
                  const active = variant.id === selectedVariant.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => setSelectedVariantId(variant.id)}
                      className={`px-3 py-2 rounded-xl border text-left shrink-0 transition ${
                        active
                          ? 'bg-[var(--brand-secondary)] text-white border-transparent shadow-xs'
                          : 'bg-[#F7F7F9] dark:bg-slate-800 border-[var(--brand-border)] text-[var(--brand-text)]'
                      }`}
                    >
                      <div className="text-[12px] font-bold">{variant.label}</div>
                      <div
                        className={`text-[11px] font-semibold tabular-nums ${
                          active ? 'text-white/85' : 'text-[var(--brand-text-muted)]'
                        }`}
                      >
                        ₹{variant.price.toLocaleString('en-IN')}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Full-Width Primary CTA Button ("Book Now" / Dynamic inquiryButtonText) matching UI Reference */}
          <div className="mt-4 space-y-2">
            <button
              type="button"
              onClick={handleBookNowClick}
              disabled={!isVariantInStock}
              style={{
                backgroundColor:
                  isSoldOut || isRentedOut
                    ? '#64748B'
                    : 'var(--brand-secondary)',
                borderRadius: 'var(--brand-btn-radius, 16px)',
              }}
              className="w-full h-[50px] text-white font-extrabold text-[15px] shadow-md hover:opacity-95 active:scale-[0.985] transition-all disabled:opacity-60 flex items-center justify-center gap-2"
            >
              <span>
                {isSoldOut
                  ? 'SOLD OUT'
                  : isRentedOut
                  ? 'RENTED OUT'
                  : existingVariantQty > 0
                  ? `Update Booking (${existingVariantQty} Selected)`
                  : labels.inquiryButtonText || 'Book Now'}
              </span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  onOpenChatWithOwner
                    ? onOpenChatWithOwner(product)
                    : handleWhatsAppEnquiry()
                }
                style={{ borderColor: 'var(--brand-primary)' }}
                className="h-[42px] rounded-2xl bg-[var(--brand-primary)]/10 border text-[var(--brand-primary)] text-[12.5px] font-extrabold flex items-center justify-center gap-1.5 hover:bg-[var(--brand-primary)] hover:text-white active:scale-[0.99] transition"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span className="truncate">Chat with Owner / Agent</span>
              </button>

              <button
                type="button"
                onClick={() => setScheduleModalOpen(true)}
                className="h-[42px] rounded-2xl bg-[#F7F7F9] dark:bg-slate-800 border border-[var(--brand-border)] text-[var(--brand-text)] text-[12.5px] font-bold flex items-center justify-center gap-1.5 hover:border-[var(--brand-primary)] active:scale-[0.99] transition"
              >
                <Calendar className="w-3.5 h-3.5 text-[var(--brand-primary)] shrink-0" />
                <span className="truncate">Schedule Visit</span>
              </button>
            </div>
          </div>

          {/* Owner / Agent Profile Card + Description (Exact Reference Match + Live Zego Voice/Video Call & Firebase Chat) */}
          <section className="mt-5 pt-4 border-t border-[var(--brand-border)]">
            <h2 className="text-[16px] font-extrabold text-[var(--brand-text)] mb-3">
              Owner
            </h2>

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-full bg-[var(--brand-surface)] border border-[var(--brand-border)] shadow-2xs overflow-hidden flex items-center justify-center shrink-0 p-1">
                  <BrandLogo className="w-full h-full rounded-full object-cover" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-[14px] font-extrabold text-[var(--brand-text)] truncate">
                    {ownerName}
                  </h3>
                  <p className="text-[12px] font-medium text-[var(--brand-text-muted)] truncate">
                    Owner · Verified {labels.vendorSingular}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleVoiceOrDirectCall}
                  aria-label={`Voice Call ${ownerName}`}
                  title="1-on-1 Voice Call"
                  className="w-10 h-10 rounded-full bg-[#F5F5F7] dark:bg-slate-800 border border-[var(--brand-border)] flex items-center justify-center text-[var(--brand-text)] hover:bg-[var(--brand-primary)] hover:text-white active:scale-95 transition"
                >
                  <Phone className="w-4 h-4 stroke-[2]" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onStartCallWithOwner
                      ? onStartCallWithOwner(product, 'video')
                      : handleVoiceOrDirectCall()
                  }
                  aria-label={`Video Call ${ownerName}`}
                  title="1-on-1 Video Call"
                  className="w-10 h-10 rounded-full bg-[#F5F5F7] dark:bg-slate-800 border border-[var(--brand-border)] flex items-center justify-center text-[var(--brand-text)] hover:bg-[var(--brand-primary)] hover:text-white active:scale-95 transition"
                >
                  <Video className="w-4 h-4 stroke-[2]" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onOpenChatWithOwner
                      ? onOpenChatWithOwner(product)
                      : handleWhatsAppEnquiry()
                  }
                  aria-label={`Chat with ${ownerName}`}
                  title="Real-Time Chat"
                  className="w-10 h-10 rounded-full bg-[#F5F5F7] dark:bg-slate-800 border border-[var(--brand-border)] flex items-center justify-center text-[var(--brand-text)] hover:bg-emerald-600 hover:text-white active:scale-95 transition"
                >
                  <MessageCircle className="w-4 h-4 stroke-[2]" />
                </button>
              </div>
            </div>

            {/* Strict Owner Phone Privacy Banner */}
            <div className="mt-2.5">
              {canShowOwnerPhone ? (
                <a
                  href={`tel:${product.ownerPhone?.replace(/\s+/g, '')}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[11.5px] font-bold"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Direct Contact: {product.ownerPhone}</span>
                </a>
              ) : (
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F7F7F9] dark:bg-slate-800/80 border border-[var(--brand-border)] text-[11px] font-semibold text-[var(--brand-text-muted)]">
                  <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>
                    Owner Phone Hidden for Privacy — Connect via In-App Chat, Voice or Video Call
                  </span>
                </div>
              )}
            </div>

            {/* Property / Owner Description */}
            <p className="mt-3 text-[13px] text-[var(--brand-text-muted)] leading-[1.65]">
              {product.description ||
                'A dedicated and experienced property owner committed to providing verified documentation, transparent pricing, and a seamless site-visit experience.'}
            </p>
          </section>

          {/* Short Video Walkthrough Card (when available) */}
          {product.shortVideoUrl && (
            <section className="mt-5 pt-4 border-t border-[var(--brand-border)]">
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-[14.5px] font-extrabold text-[var(--brand-text)] flex items-center gap-1.5">
                  <Video className="w-4 h-4 text-[var(--brand-primary)]" />
                  <span>Property Video Walkthrough</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setVideoTourOpen(true)}
                  className="text-xs font-extrabold text-[var(--brand-primary)] hover:underline"
                >
                  Fullscreen Tour
                </button>
              </div>
              <div className="rounded-2xl overflow-hidden border border-[var(--brand-border)] bg-black">
                <video
                  src={product.shortVideoUrl}
                  controls
                  playsInline
                  preload="metadata"
                  className="w-full max-h-[220px] object-cover"
                />
              </div>
            </section>
          )}

          {/* Interactive Map Location & One-Tap Google Maps Navigation */}
          <section className="mt-5 pt-4 border-t border-[var(--brand-border)]">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div>
                <h3 className="text-[14.5px] font-extrabold text-[var(--brand-text)] flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[var(--brand-primary)]" />
                  <span>Location &amp; Map</span>
                </h3>
                <p className="text-[11.5px] text-[var(--brand-text-muted)] mt-0.5">
                  {fullAddress}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openExternalSafe(googleMapsExternalUrl)}
                style={{ backgroundColor: 'var(--brand-primary)' }}
                className="px-3 py-2 rounded-xl text-white text-[11.5px] font-extrabold flex items-center gap-1.5 shrink-0 shadow-xs hover:opacity-95 active:scale-95 transition"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>Open in Google Maps</span>
                <ExternalLink className="w-3 h-3 opacity-80" />
              </button>
            </div>

            <div className="rounded-2xl overflow-hidden border border-[var(--brand-border)] bg-[#F7F7F9] dark:bg-slate-800 h-[175px] relative">
              <iframe
                title={`Map Location for ${product.name}`}
                src={googleMapsEmbedUrl}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="w-full h-full border-0"
              />
            </div>
          </section>

          {/* Amenities Tags */}
          {amenities.length > 0 && (
            <section className="mt-5 pt-4 border-t border-[var(--brand-border)]">
              <h3 className="text-[14.5px] font-extrabold text-[var(--brand-text)] mb-2.5">
                Amenities &amp; Highlights
              </h3>
              <div className="flex flex-wrap gap-2">
                {amenities.map((item, idx) => (
                  <span
                    key={`${item}-${idx}`}
                    className="px-3 py-1.5 rounded-xl bg-[#F7F7F9] dark:bg-slate-800 border border-[var(--brand-border)] text-[11.5px] font-semibold text-[var(--brand-text)]"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </section>
          )}

          {/* Additional Specifications Table if present */}
          {product.specifications.length > 0 && (
            <section className="mt-5 pt-4 border-t border-[var(--brand-border)]">
              <h3 className="text-[14.5px] font-extrabold text-[var(--brand-text)] mb-2.5">
                {labels.listingSingular} Overview
              </h3>
              <div className="rounded-2xl border border-[var(--brand-border)] overflow-hidden bg-[var(--brand-surface)]">
                {product.specifications.map((spec, idx) => (
                  <div
                    key={`${spec.key}-${idx}`}
                    className={`flex items-center justify-between px-3.5 py-2.5 text-[12.5px] ${
                      idx !== product.specifications.length - 1
                        ? 'border-b border-[var(--brand-border)]'
                        : ''
                    }`}
                  >
                    <span className="text-[var(--brand-text-muted)] font-medium">
                      {spec.key}
                    </span>
                    <span className="text-[var(--brand-text)] font-bold text-right">
                      {spec.value}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Schedule Site Visit / Send Inquiry Modal */}
      {scheduleModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-4">
          <div className="w-full max-w-[430px] rounded-t-3xl md:rounded-3xl bg-[var(--brand-surface)] text-[var(--brand-text)] border border-[var(--brand-border)] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[16px] font-extrabold">
                  Schedule Visit / Send Inquiry
                </h3>
                <p className="text-xs text-[var(--brand-text-muted)] truncate">
                  {product.name} · {locationLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setScheduleModalOpen(false)}
                className="w-8 h-8 rounded-full bg-[#F5F5F7] dark:bg-slate-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmScheduleVisit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold mb-1">
                  Preferred Visit Date
                </label>
                <input
                  type="date"
                  required
                  value={visitDate}
                  onChange={(e) => setVisitDate(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#F5F5F7] dark:bg-slate-800 border border-[var(--brand-border)] text-sm font-semibold focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">
                  Preferred Time Slot
                </label>
                <select
                  value={visitSlot}
                  onChange={(e) => setVisitSlot(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#F5F5F7] dark:bg-slate-800 border border-[var(--brand-border)] text-sm font-semibold focus:outline-none"
                >
                  <option value="10:00 AM - 12:00 PM">10:00 AM - 12:00 PM</option>
                  <option value="11:00 AM - 01:00 PM">11:00 AM - 01:00 PM</option>
                  <option value="02:00 PM - 04:00 PM">02:00 PM - 04:00 PM</option>
                  <option value="04:00 PM - 06:30 PM">04:00 PM - 06:30 PM</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">
                  Message for {ownerName} (Optional)
                </label>
                <textarea
                  rows={2}
                  value={visitorNote}
                  onChange={(e) => setVisitorNote(e.target.value)}
                  placeholder="Ask about exact floor, loan eligibility, or negotiation..."
                  className="w-full p-2.5 rounded-xl bg-[#F5F5F7] dark:bg-slate-800 border border-[var(--brand-border)] text-xs focus:outline-none"
                />
              </div>

              <div className="pt-1 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setScheduleModalOpen(false)}
                  className="flex-1 h-11 rounded-xl border border-[var(--brand-border)] text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{ backgroundColor: 'var(--brand-primary)' }}
                  className="flex-1 h-11 rounded-xl text-white text-xs font-extrabold shadow-sm"
                >
                  Send Visit Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Property Video Walkthrough Tour Modal */}
      {videoTourOpen && product.shortVideoUrl && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-[430px] rounded-3xl bg-slate-900 border border-slate-700 overflow-hidden shadow-2xl">
            <div className="px-4 py-3 flex items-center justify-between border-b border-slate-800 text-white">
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold truncate">
                  {product.name} — Video Tour
                </h3>
                <p className="text-[11px] text-slate-400 truncate">
                  {locationLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setVideoTourOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-800 text-white flex items-center justify-center hover:bg-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-black flex items-center justify-center">
              <video
                src={product.shortVideoUrl}
                controls
                autoPlay
                playsInline
                className="w-full max-h-[70vh] object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

