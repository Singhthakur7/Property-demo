import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { Category, Product, PropertyListingType } from '../types/store';
import { HardwareArtwork } from '../components/HardwareArtwork';
import { ProductCard } from '../components/ProductCard';
import { useBranding } from '../context/BrandingContext';

interface CategoriesScreenProps {
  categories: Category[];
  products: Product[];
  selectedCategoryId: string;
  selectedSubCategory: string;
  vendorOptions: { id: string; name: string }[];
  selectedVendorId: string;
  wishlistIds?: string[];
  onToggleWishlist?: (productId: string) => void;
  onSelectVendor: (vendorId: string) => void;
  getCartQty: (productId: string) => number;
  onSelectCategory: (categoryId: string, subCategory?: string) => void;
  onOpenProduct: (productId: string) => void;
  onAddToCart: (product: Product) => void;
  onUpdateCartQty: (product: Product, qty: number) => void;
}

const LISTING_TYPES: ('All' | PropertyListingType)[] = [
  'All',
  'Buy',
  'Rent',
  'Commercial',
  'Plot',
];

export const CategoriesScreen: React.FC<CategoriesScreenProps> = ({
  categories,
  products,
  selectedCategoryId,
  selectedSubCategory,
  vendorOptions,
  selectedVendorId,
  wishlistIds = [],
  onToggleWishlist,
  onSelectVendor,
  getCartQty,
  onSelectCategory,
  onOpenProduct,
  onAddToCart,
  onUpdateCartQty,
}) => {
  const { labels } = useBranding();
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [listingTypeFilter, setListingTypeFilter] = useState<
    'All' | PropertyListingType
  >('All');

  const sidebarItems = useMemo(
    () => [
      {
        id: 'all',
        name: 'All',
        artworkKey: 'cat-all' as const,
        subCategories: [] as string[],
      },
      ...categories,
    ],
    [categories]
  );

  const activeCategory = useMemo(
    () =>
      sidebarItems.find((c) => c.id === selectedCategoryId) || sidebarItems[0],
    [sidebarItems, selectedCategoryId]
  );

  const subCategoryTabs = useMemo(() => {
    if (activeCategory.id === 'all') return [];
    return ['All', ...activeCategory.subCategories];
  }, [activeCategory]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      const catMatch =
        activeCategory.id === 'all' || p.categoryId === activeCategory.id;
      const subMatch =
        activeCategory.id === 'all' ||
        selectedSubCategory === 'All' ||
        p.subCategory === selectedSubCategory;
      const vendorMatch =
        selectedVendorId === 'all' || p.vendorId === selectedVendorId;
      const typeMatch =
        listingTypeFilter === 'All' ||
        (p.listingType || 'Buy').toLowerCase() ===
          listingTypeFilter.toLowerCase();
      const queryMatch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.propertyLocation || '').toLowerCase().includes(q) ||
        (p.bhkRooms || '').toLowerCase().includes(q) ||
        p.vendorName.toLowerCase().includes(q) ||
        p.subCategory.toLowerCase().includes(q);
      return catMatch && subMatch && vendorMatch && typeMatch && queryMatch;
    });
  }, [
    products,
    activeCategory.id,
    selectedSubCategory,
    selectedVendorId,
    listingTypeFilter,
    query,
  ]);

  return (
    <div className="flex flex-col h-full bg-[var(--brand-bg)] text-[var(--brand-text)]">
      {/* Top Bar */}
      <header className="shrink-0 bg-[var(--brand-bg)]/95 backdrop-blur-md border-b border-[var(--brand-border)] safe-top z-20">
        <div className="h-[54px] px-4 flex items-center justify-between gap-2">
          {searchOpen ? (
            <div className="flex-1 flex items-center gap-2 bg-[#F5F5F7] dark:bg-slate-800 rounded-2xl px-3.5 h-10 border border-[var(--brand-border)]">
              <Search className="w-4 h-4 text-[var(--brand-text-muted)] shrink-0" />
              <input
                type="search"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search ${labels.listingPlural.toLowerCase()}, city, BHK...`}
                className="flex-1 bg-transparent text-sm text-[var(--brand-text)] placeholder:text-[var(--brand-text-muted)] focus:outline-none"
              />
              <button
                type="button"
                aria-label="Close search"
                onClick={() => {
                  setQuery('');
                  setSearchOpen(false);
                }}
                className="w-7 h-7 flex items-center justify-center text-[var(--brand-text-muted)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <>
              <div className="w-10" />
              <h1 className="text-[16.5px] font-extrabold text-[var(--brand-text)] text-center">
                {labels.categoriesHeading || 'Explore Properties'}
              </h1>
              <button
                type="button"
                aria-label="Search properties"
                onClick={() => setSearchOpen(true)}
                className="w-10 h-10 flex items-center justify-center text-[var(--brand-text)] bg-[#F5F5F7] dark:bg-slate-800 border border-[var(--brand-border)] rounded-full active:scale-95 transition"
              >
                <Search className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </header>

      {/* Split-Pane Layout */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Vertical Scrollable Category Sidebar */}
        <aside
          aria-label={labels.categoriesHeading}
          className="w-[86px] shrink-0 bg-[#F7F7F9] dark:bg-slate-900/60 border-r border-[var(--brand-border)] overflow-y-auto no-scrollbar py-2.5 pb-24 flex flex-col gap-1.5"
        >
          {sidebarItems.map((cat) => {
            const isActive = cat.id === activeCategory.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id, 'All')}
                className={`relative w-full px-2 py-2.5 flex flex-col items-center text-center transition-colors ${
                  isActive
                    ? 'bg-[var(--brand-surface)]'
                    : 'hover:bg-[var(--brand-surface)]/60'
                }`}
              >
                {isActive && (
                  <span className="absolute left-0 top-2 bottom-2 w-[3.5px] rounded-r-full bg-[var(--brand-primary)]" />
                )}
                <div
                  className={`w-12 h-12 rounded-2xl p-1.5 flex items-center justify-center transition-all ${
                    isActive
                      ? 'bg-[var(--brand-surface)] ring-2 ring-[var(--brand-primary)]/40 shadow-xs'
                      : 'bg-[var(--brand-surface)] border border-[var(--brand-border)]'
                  }`}
                >
                  <HardwareArtwork artworkKey={cat.artworkKey} />
                </div>
                <span
                  className={`mt-1.5 text-[10.5px] leading-tight line-clamp-2 ${
                    isActive
                      ? 'font-extrabold text-[var(--brand-primary)]'
                      : 'font-semibold text-[var(--brand-text-muted)]'
                  }`}
                >
                  {cat.name}
                </span>
              </button>
            );
          })}
        </aside>

        {/* Right Pane: Listing Type & Sub-Category Filters + 2-Column Property Cards */}
        <main className="flex-1 flex flex-col min-w-0 bg-[var(--brand-bg)] overflow-hidden">
          {/* Listing Type Filter Row (All / Buy / Rent / Commercial / Plot) */}
          <div className="shrink-0 px-3 pt-2.5 pb-2 border-b border-[var(--brand-border)] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {LISTING_TYPES.map((type) => {
              const active = listingTypeFilter === type;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => setListingTypeFilter(type)}
                  className={`px-3 py-1.5 rounded-xl text-[11.5px] font-bold whitespace-nowrap shrink-0 transition ${
                    active
                      ? 'bg-[var(--brand-secondary)] text-white shadow-2xs'
                      : 'bg-[#F5F5F7] dark:bg-slate-800 text-[var(--brand-text)] border border-[var(--brand-border)]'
                  }`}
                >
                  {type}
                </button>
              );
            })}
          </div>

          {subCategoryTabs.length > 0 && (
            <div className="shrink-0 px-3 py-2 border-b border-[var(--brand-border)] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {subCategoryTabs.map((sub) => {
                const isSelected = selectedSubCategory === sub;
                return (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => onSelectCategory(activeCategory.id, sub)}
                    className={`px-2.5 py-1 rounded-lg text-[11.5px] font-bold whitespace-nowrap shrink-0 transition-colors ${
                      isSelected
                        ? 'bg-[var(--brand-primary)]/15 text-[var(--brand-primary)] border border-[var(--brand-primary)]/30'
                        : 'bg-[#F5F5F7] dark:bg-slate-800 text-[var(--brand-text-muted)]'
                    }`}
                  >
                    {sub}
                  </button>
                );
              })}
            </div>
          )}

          {vendorOptions.length > 1 && (
            <div className="shrink-0 px-3 py-2 border-b border-[var(--brand-border)] flex items-center justify-between gap-2 bg-[#F7F7F9] dark:bg-slate-900/40">
              <span className="text-[11px] font-bold text-[var(--brand-text-muted)] shrink-0">
                {labels.vendorSingular}:
              </span>
              <select
                aria-label={`Filter by ${labels.vendorSingular}`}
                value={selectedVendorId}
                onChange={(e) => onSelectVendor(e.target.value)}
                className="flex-1 h-8 px-2.5 rounded-xl border border-[var(--brand-border)] bg-[var(--brand-surface)] text-[11.5px] font-bold text-[var(--brand-text)] focus:outline-none"
              >
                <option value="all">All {labels.vendorPlural}</option>
                {vendorOptions.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex-1 overflow-y-auto no-scrollbar px-3 pt-3 pb-24">
            {filteredProducts.length === 0 ? (
              <div className="py-16 text-center px-4">
                <p className="text-sm font-bold text-[var(--brand-text)]">
                  {products.length === 0
                    ? `No ${labels.listingPlural.toLowerCase()} listed yet`
                    : `No ${labels.listingPlural.toLowerCase()} found here`}
                </p>
                <p className="mt-1 text-xs text-[var(--brand-text-muted)]">
                  {products.length === 0
                    ? `${labels.listingPlural} published by verified ${labels.vendorPlural.toLowerCase()} appear here automatically.`
                    : 'Try another category, listing type, or clear your search filter.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-x-2.5 gap-y-3.5">
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    cartQty={getCartQty(product.id)}
                    compact
                    isWishlisted={wishlistIds.includes(product.id)}
                    onToggleWishlist={onToggleWishlist}
                    onOpen={onOpenProduct}
                    onAdd={onAddToCart}
                    onUpdateQty={onUpdateCartQty}
                  />
                ))}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};
