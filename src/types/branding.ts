export type ButtonRadiusOption = 'sharp' | 'rounded' | 'pill';
export type ThemeModeOption = 'light' | 'dark';
export type FontFamilyOption =
  | 'Plus Jakarta Sans'
  | 'Manrope'
  | 'DM Sans'
  | 'Outfit'
  | 'Playfair Display'
  | 'Bricolage Grotesque';

export interface CustomLabels {
  heroTitle: string;
  heroSubtitle: string;
  searchPlaceholder: string;
  navHome: string;
  navCategories: string;
  navCart: string;
  navWallet: string;
  navProfile: string;
  listingSingular: string;
  listingPlural: string;
  vendorSingular: string;
  vendorPlural: string;
  buyerSingular: string;
  buyerPlural: string;
  inquiryButtonText: string;
  categoriesHeading: string;
  featuredHeading: string;
  vendorFilterHeading: string;
  supportPhone: string;
  supportEmail: string;
  whatsappNumber: string;
  officeAddress: string;
}

export interface PublicApiConfig {
  supabaseStorageBucket: string;
  otpProviderName: string;
  firebaseChatEnabled: boolean;
  zegocloudAppId: string;
  zegocloudEnabled: boolean;
  oneSignalAppId: string;
  pushNotificationsEnabled: boolean;
  cloudinaryCloudName: string;
  cloudinaryUploadPreset: string;
  mediaUploadProvider: 'supabase' | 'cloudinary';
  allowUserListings?: boolean;
}

export interface PlatformBranding {
  id: number;
  // Brand Identity
  appName: string;
  shortName: string;
  tagline: string;
  logoUrl: string;
  darkLogoUrl: string;
  faviconUrl: string;
  splashText: string;
  copyrightText: string;
  // OLX-Style User Property Listing Master Toggle
  allowUserListings: boolean;
  // Theme Customizer
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  backgroundColor: string;
  cardSurfaceColor: string;
  textColor: string;
  buttonRadius: ButtonRadiusOption;
  fontFamily: FontFamilyOption;
  defaultThemeMode: ThemeModeOption;
  // A-to-Z Dynamic Labels / Terminology
  customLabels: CustomLabels;
  // Non-secret Public API Display Configuration
  publicApiConfig: PublicApiConfig;
  updatedAt?: string;
}

export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  backgroundColor: string;
  cardSurfaceColor: string;
  textColor: string;
  defaultThemeMode: ThemeModeOption;
  buttonRadius: ButtonRadiusOption;
  fontFamily: FontFamilyOption;
}

export const FONT_FAMILY_OPTIONS: Array<{
  value: FontFamilyOption;
  label: string;
  category: string;
  googleQuery: string;
}> = [
  {
    value: 'Plus Jakarta Sans',
    label: 'Plus Jakarta Sans',
    category: 'Modern Geometric',
    googleQuery: 'Plus+Jakarta+Sans:wght@400;500;600;700;800',
  },
  {
    value: 'Manrope',
    label: 'Manrope',
    category: 'Architectural Sans',
    googleQuery: 'Manrope:wght@400;500;600;700;800',
  },
  {
    value: 'DM Sans',
    label: 'DM Sans',
    category: 'Clean Editorial',
    googleQuery: 'DM+Sans:wght@400;500;600;700',
  },
  {
    value: 'Outfit',
    label: 'Outfit',
    category: 'Contemporary Display',
    googleQuery: 'Outfit:wght@400;500;600;700;800',
  },
  {
    value: 'Bricolage Grotesque',
    label: 'Bricolage Grotesque',
    category: 'Distinctive Brand',
    googleQuery: 'Bricolage+Grotesque:wght@400;500;600;700;800',
  },
  {
    value: 'Playfair Display',
    label: 'Playfair Display',
    category: 'Luxury Estate Serif',
    googleQuery: 'Playfair+Display:wght@500;600;700;800',
  },
];

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'emerald-estate',
    name: 'Emerald Estate',
    description: 'Architectural deep teal & warm sandstone gold',
    primaryColor: '#0F766E',
    secondaryColor: '#0F172A',
    accentColor: '#D97706',
    backgroundColor: '#F8FAFC',
    cardSurfaceColor: '#FFFFFF',
    textColor: '#0F172A',
    defaultThemeMode: 'light',
    buttonRadius: 'rounded',
    fontFamily: 'Plus Jakarta Sans',
  },
  {
    id: 'royal-navy',
    name: 'Royal Navy',
    description: 'Trustworthy brokerage blue & crisp slate',
    primaryColor: '#1D4ED8',
    secondaryColor: '#0F172A',
    accentColor: '#0EA5E9',
    backgroundColor: '#F8FAFC',
    cardSurfaceColor: '#FFFFFF',
    textColor: '#0F172A',
    defaultThemeMode: 'light',
    buttonRadius: 'rounded',
    fontFamily: 'Manrope',
  },
  {
    id: 'obsidian-luxe',
    name: 'Obsidian Luxe',
    description: 'Dark luxury showcase with champagne gold accents',
    primaryColor: '#C28E36',
    secondaryColor: '#1E293B',
    accentColor: '#EAB308',
    backgroundColor: '#0B1120',
    cardSurfaceColor: '#131C31',
    textColor: '#F8FAFC',
    defaultThemeMode: 'dark',
    buttonRadius: 'sharp',
    fontFamily: 'Outfit',
  },
  {
    id: 'urban-terracotta',
    name: 'Urban Terracotta',
    description: 'Warm residential brick & charcoal contrast',
    primaryColor: '#C2410C',
    secondaryColor: '#1C1917',
    accentColor: '#F59E0B',
    backgroundColor: '#FAFAF9',
    cardSurfaceColor: '#FFFFFF',
    textColor: '#1C1917',
    defaultThemeMode: 'light',
    buttonRadius: 'rounded',
    fontFamily: 'DM Sans',
  },
  {
    id: 'forest-manor',
    name: 'Forest Manor',
    description: 'Classic British green & refined editorial serif',
    primaryColor: '#166534',
    secondaryColor: '#14532D',
    accentColor: '#CA8A04',
    backgroundColor: '#F9FAF9',
    cardSurfaceColor: '#FFFFFF',
    textColor: '#111827',
    defaultThemeMode: 'light',
    buttonRadius: 'sharp',
    fontFamily: 'Playfair Display',
  },
  {
    id: 'midnight-indigo',
    name: 'Midnight Slate',
    description: 'Modern dark-first commercial real estate palette',
    primaryColor: '#10B981',
    secondaryColor: '#1E293B',
    accentColor: '#38BDF8',
    backgroundColor: '#090D16',
    cardSurfaceColor: '#111827',
    textColor: '#F1F5F9',
    defaultThemeMode: 'dark',
    buttonRadius: 'pill',
    fontFamily: 'Bricolage Grotesque',
  },
];

export const DEFAULT_CUSTOM_LABELS: CustomLabels = {
  heroTitle: 'Find Your Ideal Property',
  heroSubtitle:
    'Verified residential, commercial, and investment listings from trusted local agents.',
  searchPlaceholder: 'Search properties, locations, types, or agents...',
  navHome: 'Home',
  navCategories: 'Categories',
  navCart: 'Bookings',
  navWallet: 'Wallet',
  navProfile: 'Profile',
  listingSingular: 'Property',
  listingPlural: 'Properties',
  vendorSingular: 'Agent',
  vendorPlural: 'Agents',
  buyerSingular: 'Buyer',
  buyerPlural: 'Buyers',
  inquiryButtonText: 'Book Visit / Inquire',
  categoriesHeading: 'Browse by Category',
  featuredHeading: 'Featured Properties',
  vendorFilterHeading: 'Browse by Verified Agent',
  supportPhone: '+91 98765 43210',
  supportEmail: 'support@property.com',
  whatsappNumber: '919876543210',
  officeAddress: 'Business Hub, Sector 18, India',
};

export const DEFAULT_PUBLIC_API_CONFIG: PublicApiConfig = {
  supabaseStorageBucket: 'product-images',
  otpProviderName: 'MessageCentral',
  firebaseChatEnabled: false,
  zegocloudAppId: '',
  zegocloudEnabled: false,
  oneSignalAppId: '',
  pushNotificationsEnabled: true,
  cloudinaryCloudName: '',
  cloudinaryUploadPreset: '',
  mediaUploadProvider: 'supabase',
  allowUserListings: true,
};

export const DEFAULT_PLATFORM_BRANDING: PlatformBranding = {
  id: 1,
  appName: 'Property',
  shortName: 'Property',
  tagline: 'Verified Real Estate & Property Marketplace',
  logoUrl: '',
  darkLogoUrl: '',
  faviconUrl: '/icon.svg',
  splashText: 'Discover verified properties & trusted agents',
  copyrightText: '© 2026 Property Marketplace. All rights reserved.',
  allowUserListings: true,
  primaryColor: '#0F766E',
  secondaryColor: '#0F172A',
  accentColor: '#D97706',
  backgroundColor: '#F8FAFC',
  cardSurfaceColor: '#FFFFFF',
  textColor: '#0F172A',
  buttonRadius: 'rounded',
  fontFamily: 'Plus Jakarta Sans',
  defaultThemeMode: 'light',
  customLabels: { ...DEFAULT_CUSTOM_LABELS },
  publicApiConfig: { ...DEFAULT_PUBLIC_API_CONFIG },
};
