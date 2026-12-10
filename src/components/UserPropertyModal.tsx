import React, { useState } from 'react';
import {
  Building2,
  Camera,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  Film,
  Lock,
  MapPin,
  Navigation,
  Plus,
  ShieldCheck,
  Sparkles,
  Tag,
  Upload,
  X,
} from 'lucide-react';
import {
  Category,
  CustomerAuthSession,
  Product,
  PropertyFurnishingStatus,
  PropertyListingStatus,
  PropertyListingType,
} from '../types/store';
import { marketplaceService } from '../services/marketplaceService';
import { uploadImageToSupabaseStorage } from '../lib/supabaseClient';
import { formatRupees } from '../services/storeService';

interface UserPropertyModalProps {
  isOpen: boolean;
  initialMode?: 'post' | 'my-listings';
  editingProperty?: Product | null;
  customerSession: CustomerAuthSession | null;
  categories: Category[];
  allProducts: Product[];
  onClose: () => void;
  onRequireLogin: () => void;
  onSelectProperty?: (productId: string) => void;
}

const LISTING_TYPES: PropertyListingType[] = [
  'Buy',
  'Rent',
  'Commercial',
  'Plot',
];

const FURNISHING_OPTIONS: PropertyFurnishingStatus[] = [
  'Fully Furnished',
  'Semi-Furnished',
  'Unfurnished',
  'Warm Shell',
  'Ready Plot',
];

const BHK_OPTIONS = [
  '1 BHK',
  '2 BHK',
  '3 BHK',
  '4 BHK',
  '5+ BHK',
  'Studio',
  'Office',
  'Shop',
  'Plot',
];

const STATUS_OPTIONS: Array<{
  value: PropertyListingStatus;
  label: string;
  badgeClass: string;
  desc: string;
}> = [
  {
    value: 'active',
    label: 'Active',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30',
    desc: 'Visible to all buyers in public search',
  },
  {
    value: 'sold_out',
    label: 'Sold Out',
    badgeClass: 'bg-rose-500/15 text-rose-700 border-rose-500/30',
    desc: 'Displays crisp SOLD OUT badge on listing',
  },
  {
    value: 'rented_out',
    label: 'Rented Out',
    badgeClass: 'bg-amber-500/15 text-amber-700 border-amber-500/30',
    desc: 'Displays RENTED OUT badge on listing',
  },
  {
    value: 'hidden',
    label: 'Hidden',
    badgeClass: 'bg-slate-500/15 text-slate-700 border-slate-500/30',
    desc: 'Hidden from public search (visible only to you & Admin)',
  },
];

export const UserPropertyModal: React.FC<UserPropertyModalProps> = ({
  isOpen,
  initialMode = 'post',
  editingProperty = null,
  customerSession,
  categories,
  allProducts,
  onClose,
  onRequireLogin,
  onSelectProperty,
}) => {
  const [activeTab, setActiveTab] = useState<'post' | 'my-listings'>(
    initialMode
  );
  const [editTarget, setEditTarget] = useState<Product | null>(editingProperty);

  const [title, setTitle] = useState(editingProperty?.name || '');
  const [listingType, setListingType] = useState<PropertyListingType>(
    editingProperty?.listingType || 'Buy'
  );
  const [price, setPrice] = useState(
    editingProperty?.price ? String(editingProperty.price) : ''
  );
  const [categoryId, setCategoryId] = useState(
    editingProperty?.categoryId || categories[0]?.id || 'residential'
  );
  const [city, setCity] = useState(
    editingProperty?.city || customerSession?.city || 'Gurugram'
  );
  const [locality, setLocality] = useState(
    editingProperty?.locality || 'DLF Phase 5'
  );
  const [address, setAddress] = useState(
    editingProperty?.address || editingProperty?.propertyLocation || ''
  );
  const [areaSqft, setAreaSqft] = useState(
    editingProperty?.areaSqft ? String(editingProperty.areaSqft) : '1450'
  );
  const [bhkRooms, setBhkRooms] = useState(
    editingProperty?.bhkRooms || '3 BHK'
  );
  const [bathrooms, setBathrooms] = useState(
    editingProperty?.bathrooms ? String(editingProperty.bathrooms) : '2'
  );
  const [furnishingStatus, setFurnishingStatus] =
    useState<PropertyFurnishingStatus>(
      editingProperty?.furnishingStatus || 'Semi-Furnished'
    );
  const [description, setDescription] = useState(
    editingProperty?.description || ''
  );
  const [amenitiesText, setAmenitiesText] = useState(
    (
      editingProperty?.amenities || [
        'Covered Parking',
        '24×7 Security',
        'Power Backup',
        'Gated Community',
      ]
    ).join(', ')
  );
  const [images, setImages] = useState<string[]>(
    editingProperty?.images ||
      (editingProperty?.imageUrl ? [editingProperty.imageUrl] : [])
  );
  const [newImageUrl, setNewImageUrl] = useState('');
  const [shortVideoUrl, setShortVideoUrl] = useState(
    editingProperty?.shortVideoUrl || ''
  );
  const [mapUrl, setMapUrl] = useState(editingProperty?.mapUrl || '');
  const [latitude, setLatitude] = useState(
    editingProperty?.latitude !== undefined
      ? String(editingProperty.latitude)
      : ''
  );
  const [longitude, setLongitude] = useState(
    editingProperty?.longitude !== undefined
      ? String(editingProperty.longitude)
      : ''
  );
  // Owner privacy toggle: default false (hidden to protect from spam calls)
  const [showPhone, setShowPhone] = useState<boolean>(
    Boolean(editingProperty?.showPhone ?? false)
  );
  const [listingStatus, setListingStatus] = useState<PropertyListingStatus>(
    editingProperty?.listingStatus || 'active'
  );

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusUpdatingId, setStatusUpdatingId] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const userPhone = (customerSession?.phone || '').replace(/\D/g, '').slice(-10);
  const userOwnerId = userPhone ? `user_${userPhone}` : '';

  const myListedProperties = allProducts.filter((p) => {
    if (!userPhone) return false;
    return (
      p.ownerUserId === userPhone ||
      p.ownerUserId === userOwnerId ||
      p.ownerPhone === userPhone ||
      p.vendorId === userOwnerId
    );
  });

  const populateFormForEdit = (prop: Product) => {
    setEditTarget(prop);
    setTitle(prop.name || '');
    setListingType(prop.listingType || 'Buy');
    setPrice(String(prop.price || ''));
    setCategoryId(prop.categoryId || 'residential');
    setCity(prop.city || '');
    setLocality(prop.locality || '');
    setAddress(prop.address || prop.propertyLocation || '');
    setAreaSqft(String(prop.areaSqft || 1450));
    setBhkRooms(prop.bhkRooms || '3 BHK');
    setBathrooms(String(prop.bathrooms || 2));
    setFurnishingStatus(prop.furnishingStatus || 'Semi-Furnished');
    setDescription(prop.description || '');
    setAmenitiesText((prop.amenities || []).join(', '));
    setImages(
      Array.isArray(prop.images) && prop.images.length > 0
        ? prop.images
        : prop.imageUrl
          ? [prop.imageUrl]
          : []
    );
    setShortVideoUrl(prop.shortVideoUrl || '');
    setMapUrl(prop.mapUrl || '');
    setLatitude(prop.latitude !== undefined ? String(prop.latitude) : '');
    setLongitude(prop.longitude !== undefined ? String(prop.longitude) : '');
    setShowPhone(Boolean(prop.showPhone ?? false));
    setListingStatus(prop.listingStatus || 'active');
    setActiveTab('post');
  };

  const resetFormToNew = () => {
    setEditTarget(null);
    setTitle('');
    setListingType('Buy');
    setPrice('');
    setCity(customerSession?.city || 'Gurugram');
    setLocality('');
    setAddress('');
    setAreaSqft('1450');
    setBhkRooms('3 BHK');
    setBathrooms('2');
    setFurnishingStatus('Semi-Furnished');
    setDescription('');
    setImages([]);
    setShortVideoUrl('');
    setMapUrl('');
    setLatitude('');
    setLongitude('');
    setShowPhone(false);
    setListingStatus('active');
    setErrorMsg(null);
  };

  const handlePhotoFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadingPhoto(true);
    setErrorMsg(null);
    try {
      const uploadedUrls: string[] = [];
      for (let i = 0; i < Math.min(files.length, 6 - images.length); i++) {
        const publicUrl = await uploadImageToSupabaseStorage(
          files[i],
          'products'
        );
        if (publicUrl) {
          uploadedUrls.push(publicUrl);
        }
      }
      if (uploadedUrls.length > 0) {
        setImages((prev) => [...prev, ...uploadedUrls].slice(0, 6));
      }
    } catch {
      setErrorMsg('Could not upload photo. You can also paste an image URL.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleVideoFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingVideo(true);
    setErrorMsg(null);
    try {
      const publicUrl = await uploadImageToSupabaseStorage(file, 'products');
      if (publicUrl) {
        setShortVideoUrl(publicUrl);
      }
    } catch {
      setErrorMsg('Could not upload video file. Paste a video URL instead.');
    } finally {
      setUploadingVideo(false);
      e.target.value = '';
    }
  };

  const handleDetectGpsLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setErrorMsg('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setLatitude(String(lat));
        setLongitude(String(lng));
        setMapUrl(
          `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`
        );
        setFeedbackMsg('GPS coordinates captured!');
        setTimeout(() => setFeedbackMsg(null), 3000);
      },
      () => {
        setErrorMsg(
          'Could not read GPS coordinates. You can enter Google Maps URL or City/Locality directly.'
        );
      }
    );
  };

  const handleSaveProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerSession || !userPhone) {
      onRequireLogin();
      return;
    }

    const cleanTitle = title.trim();
    const numericPrice = Number(String(price).replace(/[^\d.]/g, '')) || 0;
    if (!cleanTitle || numericPrice <= 0) {
      setErrorMsg('Please enter a valid property title and price/rent.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const propId =
        editTarget?.id ||
        `user-prop-${userPhone}-${Date.now().toString(36)}`;
      const selectedCat =
        categories.find((c) => c.id === categoryId) || categories[0];
      const combinedLocation =
        [locality.trim(), city.trim()].filter(Boolean).join(', ') ||
        address.trim() ||
        'India';
      const parsedLat =
        latitude.trim() !== '' && !Number.isNaN(Number(latitude))
          ? Number(latitude)
          : undefined;
      const parsedLng =
        longitude.trim() !== '' && !Number.isNaN(Number(longitude))
          ? Number(longitude)
          : undefined;
      const computedMapUrl =
        mapUrl.trim() ||
        (parsedLat !== undefined && parsedLng !== undefined
          ? `https://www.google.com/maps/search/?api=1&query=${parsedLat},${parsedLng}`
          : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
              address.trim() || combinedLocation
            )}`);

      const amenitiesList = amenitiesText
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean);

      const newProduct: Product = {
        id: propId,
        productId: propId,
        vendorId: editTarget?.vendorId || userOwnerId,
        vendorCode: editTarget?.vendorCode || 'USER',
        vendorName: customerSession.name || 'Verified Owner',
        name: cleanTitle,
        title: cleanTitle,
        categoryId: selectedCat?.id || 'residential',
        category: selectedCat?.name || 'Residential',
        subCategory: listingType === 'Rent' ? 'Furnished Flats' : 'Apartments',
        price: numericPrice,
        vendorPrice: numericPrice,
        sellingPrice: numericPrice,
        mrp: Math.round(numericPrice * 1.05),
        stock: 1,
        sku: `USR-${propId.slice(-6).toUpperCase()}`,
        unit: listingType === 'Rent' ? 'Per Month' : '1 Unit',
        moq: 1,
        inStock: listingStatus === 'active',
        isActive: true,
        approvalStatus: 'approved',
        ordersPlaced: 'Direct Owner Listing',
        rating: '4.9',
        deliveryText: 'Direct owner site visit available',
        description:
          description.trim() ||
          `${cleanTitle} in ${combinedLocation}. Contact owner via in-app chat or call.`,
        specifications: [
          { key: 'Listing Type', value: listingType },
          { key: 'City', value: city.trim() || 'India' },
          { key: 'Locality', value: locality.trim() || '-' },
          {
            key: 'Owner Contact Mode',
            value: showPhone
              ? 'In-App Chat, Call & Direct Phone'
              : 'Privacy Protected (In-App Chat & Calls Only)',
          },
        ],
        variants: [
          {
            id: `${propId}-v1`,
            label: `${bhkRooms} · ${Number(areaSqft) || 1450} Sq.ft`,
            unit: listingType === 'Rent' ? 'Per Month' : '1 Unit',
            brand: customerSession.name || 'Direct Owner',
            price: numericPrice,
            vendorPrice: numericPrice,
            sellingPrice: numericPrice,
            mrp: Math.round(numericPrice * 1.05),
            stock: 1,
            sku: `USR-${propId.slice(-6).toUpperCase()}`,
          },
        ],
        imageUrl: images[0] || '',
        images,
        artworkKey:
          listingType === 'Commercial'
            ? 'drywall-screw'
            : listingType === 'Plot'
              ? 'mortise-lock'
              : listingType === 'Rent'
                ? 'upvc-pipe'
                : 'butt-hinge',
        popular: true,
        createdAt: editTarget?.createdAt || new Date().toISOString(),
        listingType,
        listingStatus,
        propertyLocation: combinedLocation,
        city: city.trim(),
        locality: locality.trim(),
        address: address.trim() || combinedLocation,
        areaSqft: Number(areaSqft) || 1450,
        bhkRooms,
        bathrooms: Number(bathrooms) || 2,
        furnishingStatus,
        amenities: amenitiesList,
        shortVideoUrl: shortVideoUrl.trim() || undefined,
        mapUrl: computedMapUrl,
        latitude: parsedLat,
        longitude: parsedLng,
        showPhone,
        ownerUserId: userPhone,
        ownerPhone: userPhone,
        isDemo: false,
      };

      await marketplaceService.saveProduct(newProduct);
      setFeedbackMsg(
        editTarget
          ? 'Property details updated live!'
          : 'Your property is now listed live!'
      );
      setEditTarget(null);
      setActiveTab('my-listings');
      setTimeout(() => setFeedbackMsg(null), 4000);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not save property listing.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (
    propertyId: string,
    nextStatus: PropertyListingStatus
  ) => {
    setStatusUpdatingId(propertyId);
    try {
      await marketplaceService.updateUserPropertyStatus(propertyId, nextStatus);
      setFeedbackMsg(
        `Listing status updated to "${
          STATUS_OPTIONS.find((s) => s.value === nextStatus)?.label || nextStatus
        }".`
      );
      setTimeout(() => setFeedbackMsg(null), 3000);
    } catch {
      setErrorMsg('Could not update property status right now.');
    } finally {
      setStatusUpdatingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[88] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in">
      <div className="w-full max-w-2xl max-h-[92vh] bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="shrink-0 px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-900">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[var(--brand-primary)] text-white flex items-center justify-center shadow-sm">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                {editTarget
                  ? 'Edit Your Property Listing'
                  : 'Owner Property Hub (OLX-Style)'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                List your property with photos, tour video, map & phone privacy
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center hover:bg-slate-300/70 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher Tabs */}
        <div className="shrink-0 px-5 pt-3 pb-2 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2 bg-white dark:bg-slate-900">
          <button
            type="button"
            onClick={() => {
              resetFormToNew();
              setActiveTab('post');
            }}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition ${
              activeTab === 'post'
                ? 'bg-[var(--brand-primary)] text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{editTarget ? 'Editing Property' : '+ Post Property'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('my-listings')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition ${
              activeTab === 'my-listings'
                ? 'bg-[var(--brand-primary)] text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            <span>My Listed Properties ({myListedProperties.length})</span>
          </button>
        </div>

        {/* Feedback / Error Banners */}
        {feedbackMsg && (
          <div className="mx-5 mt-3 px-3.5 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedbackMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div className="mx-5 mt-3 px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center justify-between gap-2">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-rose-500 hover:underline text-[11px]"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {!customerSession ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-6 text-center space-y-3">
              <ShieldCheck className="w-10 h-10 text-[var(--brand-primary)] mx-auto" />
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Verify Mobile via OTP to Post Your Property
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                To keep listings 100% genuine and connect buyers with you via
                In-App Chat & Voice/Video Calls, please sign in with your mobile
                number first.
              </p>
              <button
                type="button"
                onClick={onRequireLogin}
                className="h-11 px-6 rounded-xl bg-[var(--brand-primary)] text-white text-xs font-extrabold shadow-md"
              >
                Login / Verify Mobile OTP
              </button>
            </div>
          ) : activeTab === 'post' ? (
            <form onSubmit={handleSaveProperty} className="space-y-4">
              {/* Listing Type & Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                    Listing Type *
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {LISTING_TYPES.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setListingType(t)}
                        className={`h-9 rounded-xl text-xs font-bold border transition ${
                          listingType === t
                            ? 'bg-[var(--brand-primary)] text-white border-[var(--brand-primary)]'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                    Listing Status
                  </label>
                  <select
                    value={listingStatus}
                    onChange={(e) =>
                      setListingStatus(e.target.value as PropertyListingStatus)
                    }
                    className="w-full h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white"
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st.value} value={st.value}>
                        {st.label} — {st.desc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Property Title & Price */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                    Property Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. 3 BHK Park-Facing Apartment in DLF Phase 5"
                    className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                    {listingType === 'Rent' ? 'Monthly Rent (₹) *' : 'Price (₹) *'}
                  </label>
                  <input
                    type="number"
                    required
                    min={1000}
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="e.g. 14500000"
                    className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-extrabold text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* City, Locality & Full Address */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                    City *
                  </label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Gurugram / Mumbai"
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                    Locality / Sector *
                  </label>
                  <input
                    type="text"
                    required
                    value={locality}
                    onChange={(e) => setLocality(e.target.value)}
                    placeholder="e.g. Sector 150 / Bandra West"
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                    Category
                  </label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                  Complete Street / Society Address
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Tower / Plot No, Society Name, Landmark, City"
                  className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
                />
              </div>

              {/* BHK, Bathrooms, Area Sq.ft, Furnishing */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                    BHK / Config
                  </label>
                  <select
                    value={bhkRooms}
                    onChange={(e) => setBhkRooms(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white"
                  >
                    {BHK_OPTIONS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                    Bathrooms
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={15}
                    value={bathrooms}
                    onChange={(e) => setBathrooms(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                    Area (Sq.ft)
                  </label>
                  <input
                    type="number"
                    min={100}
                    value={areaSqft}
                    onChange={(e) => setAreaSqft(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                    Furnishing
                  </label>
                  <select
                    value={furnishingStatus}
                    onChange={(e) =>
                      setFurnishingStatus(
                        e.target.value as PropertyFurnishingStatus
                      )
                    }
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white"
                  >
                    {FURNISHING_OPTIONS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Multi-Photo Uploader */}
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Camera className="w-4 h-4 text-[var(--brand-primary)]" />
                    <span className="text-xs font-extrabold text-slate-800 dark:text-white">
                      Multiple Property Photos ({images.length}/6)
                    </span>
                  </div>
                  <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--brand-primary)] text-white text-[11px] font-extrabold shadow-sm hover:opacity-95 transition">
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {uploadingPhoto ? 'Uploading...' : 'Upload Photos'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handlePhotoFileUpload}
                      className="hidden"
                      disabled={uploadingPhoto || images.length >= 6}
                    />
                  </label>
                </div>

                <div className="flex gap-2">
                  <input
                    type="url"
                    value={newImageUrl}
                    onChange={(e) => setNewImageUrl(e.target.value)}
                    placeholder="Or paste image URL (https://...)"
                    className="flex-1 h-9 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newImageUrl.trim() && images.length < 6) {
                        setImages((prev) => [...prev, newImageUrl.trim()]);
                        setNewImageUrl('');
                      }
                    }}
                    className="px-3 h-9 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-bold"
                  >
                    Add URL
                  </button>
                </div>

                {images.length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-1">
                    {images.map((img, idx) => (
                      <div
                        key={`${img}-${idx}`}
                        className="relative aspect-square rounded-xl overflow-hidden border border-slate-200 bg-white"
                      >
                        <img
                          src={img}
                          alt={`Property ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setImages((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center text-[10px]"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Short Walkthrough Video Upload / URL */}
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Film className="w-4 h-4 text-[var(--brand-primary)]" />
                    <span className="text-xs font-extrabold text-slate-800 dark:text-white">
                      Short Property Walkthrough Video (MP4 / Reel Tour)
                    </span>
                  </div>
                  <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-[11px] font-extrabold hover:opacity-95 transition">
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {uploadingVideo ? 'Uploading Video...' : 'Upload Video'}
                    </span>
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime"
                      onChange={handleVideoFileUpload}
                      className="hidden"
                      disabled={uploadingVideo}
                    />
                  </label>
                </div>
                <input
                  type="url"
                  value={shortVideoUrl}
                  onChange={(e) => setShortVideoUrl(e.target.value)}
                  placeholder="Or paste walkthrough video URL (https://.../tour.mp4)"
                  className="w-full h-9 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                />
              </div>

              {/* Interactive Map Location & Coordinates */}
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-[var(--brand-primary)]" />
                    <span className="text-xs font-extrabold text-slate-800 dark:text-white">
                      Google Maps Pin & GPS Coordinates
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleDetectGpsLocation}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-[11px] font-extrabold shadow-sm hover:bg-emerald-500 transition"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    <span>Use Current GPS</span>
                  </button>
                </div>

                <input
                  type="url"
                  value={mapUrl}
                  onChange={(e) => setMapUrl(e.target.value)}
                  placeholder="Google Maps Link (https://maps.google.com/...)"
                  className="w-full h-9 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                />

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    placeholder="Latitude (e.g. 28.4505)"
                    className="h-9 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                  <input
                    type="text"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    placeholder="Longitude (e.g. 77.0972)"
                    className="h-9 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                </div>
              </div>

              {/* Owner Phone Privacy Toggle (show_phone, default false) */}
              <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-xs font-extrabold text-slate-900 dark:text-white">
                      Owner Phone Number Privacy Protection
                    </h4>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                      {showPhone
                        ? 'Your mobile number will be visible on the listing.'
                        : 'Your phone number is HIDDEN (Recommended). Buyers can contact you strictly via In-App Chat, Voice Call & Video Call without exposing your number to spam.'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowPhone((prev) => !prev)}
                  className={`shrink-0 px-3 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 border transition ${
                    showPhone
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-800 dark:text-amber-300'
                      : 'bg-emerald-600 border-emerald-600 text-white'
                  }`}
                >
                  {showPhone ? (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      <span>Phone Public</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>Phone Hidden</span>
                    </>
                  )}
                </button>
              </div>

              {/* Description & Amenities */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                    Property Description
                  </label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Highlight key USPs, facing, nearby metro/schools, parking..."
                    className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                    Amenities (Comma Separated)
                  </label>
                  <textarea
                    rows={3}
                    value={amenitiesText}
                    onChange={(e) => setAmenitiesText(e.target.value)}
                    placeholder="Swimming Pool, Covered Parking, 24×7 Security, Power Backup"
                    className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                {editTarget && (
                  <button
                    type="button"
                    onClick={resetFormToNew}
                    className="h-11 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold"
                  >
                    Cancel Edit
                  </button>
                )}
                <button
                  type="submit"
                  disabled={saving}
                  className="h-11 px-6 rounded-xl bg-[var(--brand-primary)] text-white text-xs font-extrabold flex items-center gap-2 shadow-md hover:opacity-95 active:scale-95 transition disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {saving
                      ? 'Publishing...'
                      : editTarget
                        ? 'Save Property Changes'
                        : 'Publish Property Live'}
                  </span>
                </button>
              </div>
            </form>
          ) : (
            /* MY LISTED PROPERTIES TAB (STRICT STATUS CONTROLS — NO DELETE FOR USERS) */
            <div className="space-y-4">
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-3.5 flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[var(--brand-primary)] shrink-0 mt-0.5" />
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  <strong>Listing Status Policy:</strong> You can update your
                  property details or switch its status between{' '}
                  <strong>Active</strong>, <strong>Sold Out</strong>,{' '}
                  <strong>Rented Out</strong>, or <strong>Hidden</strong> at any
                  time. Permanent deletion is restricted to Platform Super Admin
                  for buyer-seller transparency.
                </p>
              </div>

              {myListedProperties.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center space-y-3">
                  <Building2 className="w-9 h-9 text-slate-400 mx-auto" />
                  <h3 className="text-sm font-extrabold text-slate-800 dark:text-white">
                    You haven&apos;t posted any properties yet
                  </h3>
                  <p className="text-xs text-slate-500">
                    Click &ldquo;+ Post Property&rdquo; above to list your
                    apartment, villa, commercial space, or plot in under 60
                    seconds.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('post')}
                    className="h-10 px-5 rounded-xl bg-[var(--brand-primary)] text-white text-xs font-extrabold"
                  >
                    + Post Your First Property
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {myListedProperties.map((prop) => {
                    const currentStatus: PropertyListingStatus =
                      prop.listingStatus || 'active';
                    return (
                      <div
                        key={prop.id}
                        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm space-y-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 mb-1">
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px] font-extrabold text-slate-700 dark:text-slate-300">
                                {prop.listingType || 'Buy'}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border ${
                                  STATUS_OPTIONS.find(
                                    (s) => s.value === currentStatus
                                  )?.badgeClass || ''
                                }`}
                              >
                                {STATUS_OPTIONS.find(
                                  (s) => s.value === currentStatus
                                )?.label || 'Active'}
                              </span>
                              <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                                {prop.showPhone
                                  ? 'Phone Visible'
                                  : 'Phone Hidden (Private)'}
                              </span>
                            </div>

                            <h4
                              onClick={() => {
                                if (onSelectProperty) {
                                  onSelectProperty(prop.id);
                                  onClose();
                                }
                              }}
                              className="text-sm font-extrabold text-slate-900 dark:text-white hover:text-[var(--brand-primary)] cursor-pointer truncate"
                            >
                              {prop.name}
                            </h4>
                            <p className="text-xs text-slate-500 truncate">
                              {prop.propertyLocation} · {prop.bhkRooms} ·{' '}
                              {prop.areaSqft} Sq.ft
                            </p>
                            <p className="text-sm font-extrabold text-[var(--brand-primary)] mt-1">
                              {formatRupees(prop.price)}
                              {prop.listingType === 'Rent' ? ' / month' : ''}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => populateFormForEdit(prop)}
                            className="shrink-0 h-9 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-slate-200 text-xs font-extrabold flex items-center gap-1.5"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Edit Details</span>
                          </button>
                        </div>

                        {/* Strict 4-Status Selector (Active | Sold Out | Rented Out | Hidden) — ZERO DELETE BUTTON */}
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                          <span className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">
                            Set Listing Status (Instant Live Update):
                          </span>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                            {STATUS_OPTIONS.map((st) => {
                              const isSelected = currentStatus === st.value;
                              return (
                                <button
                                  key={st.value}
                                  type="button"
                                  disabled={statusUpdatingId === prop.id}
                                  onClick={() =>
                                    handleStatusChange(prop.id, st.value)
                                  }
                                  className={`h-8 px-2.5 rounded-xl text-[11px] font-extrabold border transition ${
                                    isSelected
                                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-sm'
                                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                                  }`}
                                >
                                  {st.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
