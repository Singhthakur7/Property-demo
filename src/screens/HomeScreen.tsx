import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  Building2,
  Compass,
  Home as HomeIcon,
  Hotel,
  Landmark,
  MessageCircle,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import {
  Category,
  CustomerAuthSession,
  NotificationItem,
  PortalView,
  Product,
  PromoBanner,
  PropertyListingType,
  StoreSettings,
} from '../types/store';
import { BrandLogo } from '../components/HardwareArtwork';
import { ProductCard } from '../components/ProductCard';
import { useBranding } from '../context/BrandingContext';

interface VendorFilterOption {
  id: string;
  name: string;
}

interface HomeScreenProps {
  settings: StoreSettings;
  categories: Category[];
  products: Product[];
  banners: PromoBanner[];
  notifications: NotificationItem[];
  vendorOptions: VendorFilterOption[];
  selectedVendorId: string;
  cartCount: number;
  wishlistIds?: string[];
  onToggleWishlist?: (productId: string) => void;
  onSelectVendor: (vendorId: string) => void;
  getCartQty: (productId: string) => number;
  onOpenProduct: (productId: string) => void;
  onOpenCategory: (categoryId: string) => void;
  onAddToCart: (product: Product) => void;
  onUpdateCartQty: (product: Product, qty: number) => void;
  onOpenNotifications: () => void;
  onOpenOffers: () => void;
  onOpenCartDrawer: () => void;
  onOpenPortal?: (portal: PortalView) => void;
  showEnableAlertsBanner?: boolean;
  onEnableOrderAlerts?: () => void;
  customerSession?: CustomerAuthSession | null;
  onOpenCustomerLogin?: () => void;
  unreadChatCount?: number;
  onOpenMessages?: () => void;
  onOpenPostProperty?: (initialMode?: 'post' | 'my-listings') => void;
}

const getCategoryChipIcon = (catId: string, idx: number) => {
  const lower = catId.toLowerCase();
  if (lower.includes('res') || lower.includes('house')) return HomeIcon;
  if (lower.includes('apart') || lower.includes('comm')) return Building2;
  if (lower.includes('rent') || lower.includes('hotel')) return Hotel;
  if (lower.includes('plot') || lower.includes('land')) return Compass;
  if (lower.includes('lux')) return Sparkles;
  const fallbackIcons = [HomeIcon, Building2, Hotel, Landmark, Compass, Sparkles];
  return fallbackIcons[idx % fallbackIcons.length];
};

const LISTING_TYPE_FILTERS: ('All' | PropertyListingType)[] = [
  'All',
  'Buy',
  'Rent',
  'Commercial',
  'Plot',
];

const BHK_FILTERS = ['All', '1 BHK', '2 BHK', '3 BHK', '4 BHK', 'Office', 'Plot'];

const PRICE_RANGE_FILTERS = [
  { id: 'all', label: 'Any Budget', min: 0, max: Infinity },
  { id: 'under-1lac', label: 'Rent ≤ ₹2L/mo', min: 0, max: 250000 },
  { id: 'under-1.5cr', label: 'Up to ₹1.5 Cr', min: 250001, max: 15000000 },
  { id: '1.5cr-3cr', label: '₹1.5 Cr – ₹3 Cr', min: 15000001, max: 30000000 },
  { id: 'above-3cr', label: 'Above ₹3 Cr', min: 30000001, max: Infinity },
];

export const HomeScreen: React.FC<HomeScreenProps> = ({
  settings,
  categories,
  products,
  notifications,
  vendorOptions,
  selectedVendorId,
  cartCount,
  wishlistIds = [],
  onToggleWishlist,
  onSelectVendor,
  getCartQty,
  onOpenProduct,
  onOpenCategory,
  onAddToCart,
  onUpdateCartQty,
  onOpenNotifications,
  onOpenCartDrawer,
  onOpenPortal,
  showEnableAlertsBanner = false,
  onEnableOrderAlerts,
  customerSession = null,
  onOpenCustomerLogin,
  unreadChatCount = 0,
  onOpenMessages,
  onOpenPostProperty,
}) => {
  const { branding, labels } = useBranding();
  const [searchQuery, setSearchQuery] = useState('');
  const [quickCategoryFilter, setQuickCategoryFilter] = useState<string>('all');
  const [listingTypeFilter, setListingTypeFilter] = useState<
    'All' | PropertyListingType
  >('All');
  const [cityFilter, setCityFilter] = useState<string>('All');
  const [bhkFilter, setBhkFilter] = useState<string>('All');
  const [priceRangeId, setPriceRangeId] = useState<string>('all');
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [alertsBannerDismissed, setAlertsBannerDismissed] = useState(false);

  const availableCities = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.city && p.city.trim()) {
        set.add(p.city.trim());
      }
    });
    return ['All', ...Array.from(set)];
  }, [products]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const searchResults = useMemo(() => {
    if (!trimmedQuery) return [];
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(trimmedQuery) ||
        (p.propertyLocation || '').toLowerCase().includes(trimmedQuery) ||
        (p.city || '').toLowerCase().includes(trimmedQuery) ||
        (p.locality || '').toLowerCase().includes(trimmedQuery) ||
        (p.listingType || '').toLowerCase().includes(trimmedQuery) ||
        (p.bhkRooms || '').toLowerCase().includes(trimmedQuery) ||
        p.categoryId.toLowerCase().includes(trimmedQuery) ||
        p.subCategory.toLowerCase().includes(trimmedQuery) ||
        p.vendorName.toLowerCase().includes(trimmedQuery) ||
        p.description.toLowerCase().includes(trimmedQuery) ||
        p.specifications.some(
          (s) =>
            s.key.toLowerCase().includes(trimmedQuery) ||
            s.value.toLowerCase().includes(trimmedQuery)
        )
    );
  }, [products, trimmedQuery]);

  const filteredProducts = useMemo(() => {
    const activeRange =
      PRICE_RANGE_FILTERS.find((r) => r.id === priceRangeId) ||
      PRICE_RANGE_FILTERS[0];
    return products.filter((p) => {
      const vendorOk =
        selectedVendorId === 'all' || p.vendorId === selectedVendorId;
      const catOk =
        quickCategoryFilter === 'all' || p.categoryId === quickCategoryFilter;
      const typeOk =
        listingTypeFilter === 'All' ||
        (p.listingType || 'Buy').toLowerCase() ===
          listingTypeFilter.toLowerCase();
      const cityOk =
        cityFilter === 'All' ||
        (p.city || p.propertyLocation || '')
          .toLowerCase()
          .includes(cityFilter.toLowerCase());
      const bhkOk =
        bhkFilter === 'All' ||
        (p.bhkRooms || '').toLowerCase().includes(bhkFilter.toLowerCase());
      const priceOk =
        p.price >= activeRange.min && p.price <= activeRange.max;
      return vendorOk && catOk && typeOk && cityOk && bhkOk && priceOk;
    });
  }, [
    products,
    selectedVendorId,
    quickCategoryFilter,
    listingTypeFilter,
    cityFilter,
    bhkFilter,
    priceRangeId,
  ]);

  const nearbyPlaceProducts = useMemo(() => {
    const popular = filteredProducts.filter((p) => p.popular);
    if (popular.length >= 2) return popular.slice(0, 6);
    return filteredProducts.slice(0, 6);
  }, [filteredProducts]);

  const recommendedProducts = useMemo(() => {
    if (filteredProducts.length <= 2) return filteredProducts;
    const remainder = filteredProducts.slice(2);
    return remainder.length > 0 ? remainder : filteredProducts;
  }, [filteredProducts]);

  const categoryChips = useMemo(() => {
    const defaultChips = [
      { id: 'all', name: 'All' },
      ...categories.map((c) => ({
        id: c.id,
        name:
          c.id === 'residential'
            ? 'House'
            : c.id === 'rentals'
            ? 'Apartment'
            : c.id === 'luxury'
            ? 'Hotel'
            : c.name,
      })),
    ];
    return defaultChips;
  }, [categories]);

  const brandDisplayName = branding.appName || settings.storeName || 'Property';
  const greetingName = customerSession?.name?.trim() || brandDisplayName;
  const activeFilterCount =
    (selectedVendorId !== 'all' ? 1 : 0) +
    (listingTypeFilter !== 'All' ? 1 : 0) +
    (quickCategoryFilter !== 'all' ? 1 : 0) +
    (cityFilter !== 'All' ? 1 : 0) +
    (bhkFilter !== 'All' ? 1 : 0) +
    (priceRangeId !== 'all' ? 1 : 0);

  const nearbySectionTitle =
    labels.featuredHeading &&
    labels.featuredHeading !== 'Featured Properties'
      ? labels.featuredHeading
      : 'Nearby Place';

  return (
    <div className="flex flex-col h-full bg-[var(--brand-bg)] text-[var(--brand-text)]">
      {/* Top Header matching UI Reference: Circular Avatar + Welcome / Name (left) + Actions (right) */}
      <header className="sticky top-0 z-20 bg-[var(--brand-bg)]/95 backdrop-blur-md safe-top">
        <div className="px-4 pt-3.5 pb-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-full bg-[var(--brand-surface)] border border-[var(--brand-border)] shadow-2xs overflow-hidden flex items-center justify-center shrink-0 p-1">
              <BrandLogo className="w-full h-full rounded-full object-cover" />
            </div>
            <div className="min-w-0">
              <p className="text-[12px] font-medium text-[var(--brand-text-muted)] leading-tight">
                Welcome
              </p>
              <h1 className="text-[15.5px] font-extrabold text-[var(--brand-text)] leading-tight truncate">
                {greetingName}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* OLX-Style + Post Property Button — strictly controlled by Super Admin allowUserListings toggle */}
            {branding.allowUserListings && onOpenPostProperty && (
              <button
                type="button"
                onClick={() => onOpenPostProperty('post')}
                className="h-9 px-3 rounded-full bg-[var(--brand-primary)] text-white text-[11.5px] font-extrabold shadow-xs hover:opacity-95 active:scale-95 transition whitespace-nowrap"
              >
                + Post Property
              </button>
            )}

            {!customerSession && onOpenCustomerLogin && (
              <button
                type="button"
                onClick={onOpenCustomerLogin}
                className="h-9 px-3 rounded-full bg-[var(--brand-secondary)] text-white text-[11.5px] font-bold active:scale-95 transition"
              >
                Login
              </button>
            )}

            {cartCount > 0 && (
              <button
                type="button"
                onClick={onOpenCartDrawer}
                aria-label={`Open ${labels.navCart}`}
                className="relative w-10 h-10 rounded-full bg-[#F5F5F7] dark:bg-slate-800 border border-[var(--brand-border)] flex items-center justify-center text-[var(--brand-text)] hover:opacity-85 active:scale-95 transition"
              >
                <ShoppingBag className="w-[18px] h-[18px] stroke-[2]" />
                <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[var(--brand-primary)] text-white text-[9.5px] font-extrabold flex items-center justify-center tabular-nums">
                  {cartCount > 99 ? '99+' : cartCount}
                </span>
              </button>
            )}

            {onOpenMessages && (
              <button
                type="button"
                onClick={onOpenMessages}
                aria-label="Messages & Chats"
                title="Messages & Chats"
                className="relative w-10 h-10 rounded-full bg-[#F5F5F7] dark:bg-slate-800 border border-[var(--brand-border)] flex items-center justify-center text-[var(--brand-text)] hover:opacity-85 active:scale-95 transition"
              >
                <MessageCircle className="w-[18px] h-[18px] stroke-[2]" />
                {unreadChatCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-emerald-600 text-white text-[9.5px] font-extrabold flex items-center justify-center tabular-nums">
                    {unreadChatCount > 99 ? '99+' : unreadChatCount}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label="Notifications"
              className="relative w-10 h-10 rounded-full bg-[#F5F5F7] dark:bg-slate-800 border border-[var(--brand-border)] flex items-center justify-center text-[var(--brand-text)] hover:opacity-85 active:scale-95 transition"
            >
              <Bell className="w-[19px] h-[19px] stroke-[2]" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-[var(--brand-bg)]" />
              )}
            </button>
          </div>
        </div>

        {/* Search Input + Filter Button Row (Exact Reference Match) */}
        <div className="px-4 pb-2.5 flex items-center gap-2.5">
          <div className="flex-1 h-[46px] rounded-2xl bg-[#F5F5F7] dark:bg-slate-800/90 border border-[var(--brand-border)] px-3.5 flex items-center gap-2.5">
            <Search className="w-[18px] h-[18px] text-[var(--brand-text-muted)] shrink-0" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={labels.searchPlaceholder || 'Search...'}
              className="flex-1 bg-transparent text-[13.5px] text-[var(--brand-text)] placeholder:text-[var(--brand-text-muted)] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--brand-text-muted)] hover:text-[var(--brand-text)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setFilterDrawerOpen((prev) => !prev)}
            aria-label="Toggle property filters"
            className={`relative w-[46px] h-[46px] rounded-2xl border flex items-center justify-center shrink-0 active:scale-95 transition ${
              filterDrawerOpen || activeFilterCount > 0
                ? 'bg-[var(--brand-secondary)] text-white border-transparent shadow-xs'
                : 'bg-[#F5F5F7] dark:bg-slate-800/90 text-[var(--brand-text)] border-[var(--brand-border)]'
            }`}
          >
            <SlidersHorizontal className="w-[18px] h-[18px] stroke-[2.1]" />
            {activeFilterCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[var(--brand-primary)] text-white text-[9px] font-extrabold flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Expandable Property Filter Drawer (Listing Type, City, BHK, Price Range & Agent Filter) */}
        {filterDrawerOpen && (
          <div className="mx-4 mb-2.5 p-3 rounded-2xl bg-[#F5F5F7] dark:bg-slate-800/95 border border-[var(--brand-border)] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--brand-text-muted)]">
                Listing Type
              </span>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setListingTypeFilter('All');
                    setQuickCategoryFilter('all');
                    setCityFilter('All');
                    setBhkFilter('All');
                    setPriceRangeId('all');
                    onSelectVendor('all');
                  }}
                  className="text-[11px] font-bold text-[var(--brand-primary)]"
                >
                  Reset All
                </button>
              )}
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {LISTING_TYPE_FILTERS.map((type) => {
                const active = listingTypeFilter === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setListingTypeFilter(type)}
                    className={`px-3 py-1.5 rounded-xl text-[11.5px] font-bold whitespace-nowrap transition ${
                      active
                        ? 'bg-[var(--brand-primary)] text-white shadow-2xs'
                        : 'bg-[var(--brand-surface)] text-[var(--brand-text)] border border-[var(--brand-border)]'
                    }`}
                  >
                    {type}
                  </button>
                );
              })}
            </div>

            {availableCities.length > 1 && (
              <div>
                <span className="block text-[11px] font-extrabold uppercase tracking-wider text-[var(--brand-text-muted)] mb-1">
                  City / Location
                </span>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {availableCities.map((c) => {
                    const active = cityFilter === c;
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setCityFilter(c)}
                        className={`px-3 py-1.5 rounded-xl text-[11.5px] font-bold whitespace-nowrap transition ${
                          active
                            ? 'bg-[var(--brand-secondary)] text-white'
                            : 'bg-[var(--brand-surface)] text-[var(--brand-text)] border border-[var(--brand-border)]'
                        }`}
                      >
                        {c}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <span className="block text-[11px] font-extrabold uppercase tracking-wider text-[var(--brand-text-muted)] mb-1">
                BHK / Property Config
              </span>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {BHK_FILTERS.map((bhk) => {
                  const active = bhkFilter === bhk;
                  return (
                    <button
                      key={bhk}
                      type="button"
                      onClick={() => setBhkFilter(bhk)}
                      className={`px-3 py-1.5 rounded-xl text-[11.5px] font-bold whitespace-nowrap transition ${
                        active
                          ? 'bg-[var(--brand-primary)] text-white'
                          : 'bg-[var(--brand-surface)] text-[var(--brand-text)] border border-[var(--brand-border)]'
                      }`}
                    >
                      {bhk}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block text-[11px] font-extrabold uppercase tracking-wider text-[var(--brand-text-muted)] mb-1">
                Price / Rent Budget
              </span>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {PRICE_RANGE_FILTERS.map((range) => {
                  const active = priceRangeId === range.id;
                  return (
                    <button
                      key={range.id}
                      type="button"
                      onClick={() => setPriceRangeId(range.id)}
                      className={`px-3 py-1.5 rounded-xl text-[11.5px] font-bold whitespace-nowrap transition ${
                        active
                          ? 'bg-[var(--brand-secondary)] text-white'
                          : 'bg-[var(--brand-surface)] text-[var(--brand-text)] border border-[var(--brand-border)]'
                      }`}
                    >
                      {range.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {vendorOptions.length > 1 && (
              <div>
                <span className="block text-[11px] font-extrabold uppercase tracking-wider text-[var(--brand-text-muted)] mb-1.5">
                  {labels.vendorFilterHeading}
                </span>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  <button
                    type="button"
                    onClick={() => onSelectVendor('all')}
                    className={`px-3 py-1.5 rounded-xl text-[11.5px] font-bold whitespace-nowrap transition ${
                      selectedVendorId === 'all'
                        ? 'bg-[var(--brand-secondary)] text-white'
                        : 'bg-[var(--brand-surface)] text-[var(--brand-text)] border border-[var(--brand-border)]'
                    }`}
                  >
                    All {labels.vendorPlural}
                  </button>
                  {vendorOptions.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => onSelectVendor(v.id)}
                      className={`px-3 py-1.5 rounded-xl text-[11.5px] font-bold whitespace-nowrap transition ${
                        selectedVendorId === v.id
                          ? 'bg-[var(--brand-secondary)] text-white'
                          : 'bg-[var(--brand-surface)] text-[var(--brand-text)] border border-[var(--brand-border)]'
                      }`}
                    >
                      {v.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </header>

      {/* Scrollable Main Content */}
      <div className="flex-1 overflow-y-auto no-scrollbar pb-24">
        {trimmedQuery ? (
          <section className="px-4 pt-2">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[15px] font-extrabold text-[var(--brand-text)]">
                Search Results ({searchResults.length})
              </h2>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-xs font-semibold text-[var(--brand-primary)]"
              >
                Clear
              </button>
            </div>
            {searchResults.length === 0 ? (
              <div className="py-12 text-center rounded-2xl bg-[#F5F5F7] dark:bg-slate-800/60 border border-[var(--brand-border)] px-4">
                <p className="text-sm font-bold text-[var(--brand-text)]">
                  No {labels.listingPlural.toLowerCase()} found for &ldquo;
                  {searchQuery}&rdquo;
                </p>
                <p className="mt-1 text-xs text-[var(--brand-text-muted)]">
                  Try searching by title, city/location, BHK, or{' '}
                  {labels.vendorSingular.toLowerCase()}.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3.5">
                {searchResults.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    cartQty={getCartQty(product.id)}
                    isWishlisted={wishlistIds.includes(product.id)}
                    onToggleWishlist={onToggleWishlist}
                    onOpen={onOpenProduct}
                    onAdd={onAddToCart}
                    onUpdateQty={onUpdateCartQty}
                  />
                ))}
              </div>
            )}
          </section>
        ) : (
          <>
            {/* Horizontal Category Pills Row (House, Apartment, Hotel, Commercial, Plots...) */}
            <section className="px-4 pt-1 pb-2">
              <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar py-0.5">
                {categoryChips.map((chip, idx) => {
                  const active = quickCategoryFilter === chip.id;
                  const ChipIcon = getCategoryChipIcon(chip.id, idx);
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setQuickCategoryFilter(chip.id)}
                      className={`h-[40px] px-3.5 rounded-xl border flex items-center gap-2 text-[12.5px] font-semibold whitespace-nowrap shrink-0 active:scale-95 transition ${
                        active
                          ? 'bg-[var(--brand-secondary)] text-white border-transparent shadow-xs'
                          : 'bg-[#F7F7F9] dark:bg-slate-800/80 text-[var(--brand-text)] border-[var(--brand-border)] hover:border-[var(--brand-primary)]/40'
                      }`}
                    >
                      <ChipIcon
                        className={`w-4 h-4 shrink-0 ${
                          active ? 'text-white' : 'text-[var(--brand-text-muted)]'
                        }`}
                      />
                      <span>{chip.name}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Unobtrusive Alerts Banner or Announcement if configured */}
            {showEnableAlertsBanner &&
              !alertsBannerDismissed &&
              onEnableOrderAlerts && (
                <div className="mx-4 mt-2 px-3.5 py-2.5 rounded-2xl bg-[var(--brand-secondary)] text-white flex items-center justify-between gap-2.5 shadow-2xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <BellRing className="w-4 h-4 text-[var(--brand-accent)] shrink-0" />
                    <p className="text-[11.5px] font-medium truncate">
                      Enable instant site-visit &amp; booking notifications
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={onEnableOrderAlerts}
                      className="px-2.5 py-1 rounded-lg bg-[var(--brand-primary)] text-white text-[10.5px] font-bold whitespace-nowrap"
                    >
                      Enable
                    </button>
                    <button
                      type="button"
                      aria-label="Dismiss alert prompt"
                      onClick={() => setAlertsBannerDismissed(true)}
                      className="w-6 h-6 flex items-center justify-center text-white/60 hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

            {settings.announcementBanner &&
              settings.announcementBanner.trim() !== '' && (
                <div className="mx-4 mt-2 px-3.5 py-2 rounded-xl bg-[var(--brand-primary)]/10 border border-[var(--brand-primary)]/25 text-[11.5px] font-semibold text-[var(--brand-primary)] text-center">
                  {settings.announcementBanner}
                </div>
              )}

            {/* Section 1: "Nearby Place" (Dynamic Featured Heading) */}
            <section className="px-4 pt-3.5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-[16.5px] font-extrabold text-[var(--brand-text)] tracking-tight">
                  {nearbySectionTitle}
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    onOpenCategory(
                      quickCategoryFilter === 'all' ? 'all' : quickCategoryFilter
                    )
                  }
                  className="text-[12px] font-semibold text-[var(--brand-text-muted)] hover:text-[var(--brand-primary)] transition"
                >
                  View all
                </button>
              </div>

              {nearbyPlaceProducts.length === 0 ? (
                <div className="py-10 text-center rounded-[24px] bg-[#F6F6F8] dark:bg-slate-800/70 border border-[var(--brand-border)] px-4">
                  <p className="text-sm font-bold text-[var(--brand-text)]">
                    {products.length === 0
                      ? `No ${labels.listingPlural.toLowerCase()} published yet`
                      : `No ${labels.listingPlural.toLowerCase()} match this filter`}
                  </p>
                  <p className="mt-1 text-xs text-[var(--brand-text-muted)]">
                    {products.length === 0
                      ? labels.heroSubtitle
                      : 'Try switching category or resetting active filters.'}
                  </p>
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuickCategoryFilter('all');
                        setListingTypeFilter('All');
                        onSelectVendor('all');
                      }}
                      className="mt-2.5 text-xs font-bold text-[var(--brand-primary)]"
                    >
                      Reset Filters
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3.5">
                  {nearbyPlaceProducts.slice(0, 2).map((product) => (
                    <ProductCard
                      key={`nearby-${product.id}`}
                      product={product}
                      cartQty={getCartQty(product.id)}
                      isWishlisted={wishlistIds.includes(product.id)}
                      onToggleWishlist={onToggleWishlist}
                      onOpen={onOpenProduct}
                      onAdd={onAddToCart}
                      onUpdateQty={onUpdateCartQty}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Section 2: "Recommendation" */}
            {recommendedProducts.length > 0 && (
              <section className="px-4 pt-5">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-[16.5px] font-extrabold text-[var(--brand-text)] tracking-tight">
                    Recommendation
                  </h2>
                  <button
                    type="button"
                    onClick={() => onOpenCategory('all')}
                    className="text-[12px] font-semibold text-[var(--brand-text-muted)] hover:text-[var(--brand-primary)] transition"
                  >
                    View all
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  {recommendedProducts.map((product) => (
                    <ProductCard
                      key={`rec-${product.id}`}
                      product={product}
                      cartQty={getCartQty(product.id)}
                      isWishlisted={wishlistIds.includes(product.id)}
                      onToggleWishlist={onToggleWishlist}
                      onOpen={onOpenProduct}
                      onAdd={onAddToCart}
                      onUpdateQty={onUpdateCartQty}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Dynamic White-Label Tagline & Portal Access Footer */}
            {onOpenPortal && (
              <footer className="mt-8 pt-4 border-t border-[var(--brand-border)] px-4 text-center">
                <p className="text-[11px] font-medium text-[var(--brand-text-muted)]">
                  {labels.heroTitle} · {branding.copyrightText}
                </p>
                <div className="mt-1.5 flex items-center justify-center gap-3 text-[11px] text-[var(--brand-text-muted)]">
                  <button
                    type="button"
                    onClick={() => onOpenPortal('vendor-admin')}
                    className="hover:text-[var(--brand-primary)] transition font-semibold"
                  >
                    {labels.vendorSingular} Portal
                  </button>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => onOpenPortal('super-admin')}
                    className="hover:text-[var(--brand-primary)] transition font-semibold"
                  >
                    Super Admin
                  </button>
                </div>
              </footer>
            )}
          </>
        )}
      </div>
    </div>
  );
};
