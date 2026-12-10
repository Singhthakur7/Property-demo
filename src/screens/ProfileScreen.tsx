import React, { useRef } from 'react';
import {
  ArrowUpRight,
  Building2,
  ChevronRight,
  ClipboardList,
  Download,
  Gift,
  Heart,
  HelpCircle,
  LogOut,
  MapPin,
  MessageCircle,
  MessageSquarePlus,
  Pencil,
  Plus,
  Receipt,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import {
  CustomerAuthSession,
  ProfileSubScreen,
  StoreSettings,
  UserProfile,
} from '../types/store';
import { formatRupees } from '../services/storeService';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useBranding } from '../context/BrandingContext';

interface ProfileScreenProps {
  profile: UserProfile;
  settings: StoreSettings;
  walletBalance: number;
  ordersCount: number;
  wishlistCount: number;
  myListingsCount?: number;
  onEditProfile: () => void;
  onOpenWallet: () => void;
  onOpenSubScreen: (sub: ProfileSubScreen) => void;
  onOpenLogoutConfirm: () => void;
  onTriggerAdminPin: () => void;
  onOpenPortal: (portal: 'super-admin' | 'vendor-admin') => void;
  onShowToast: (text: string, type?: 'success' | 'info' | 'error') => void;
  customerSession?: CustomerAuthSession | null;
  onOpenCustomerLogin?: () => void;
  unreadChatCount?: number;
  onOpenMessages?: () => void;
  onOpenPostProperty?: (initialMode?: 'post' | 'my-listings') => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  profile,
  settings,
  walletBalance,
  ordersCount,
  wishlistCount,
  myListingsCount = 0,
  onEditProfile,
  onOpenWallet,
  onOpenSubScreen,
  onOpenLogoutConfirm,
  onTriggerAdminPin,
  onOpenPortal,
  onShowToast,
  customerSession = null,
  onOpenCustomerLogin,
  unreadChatCount = 0,
  onOpenMessages,
  onOpenPostProperty,
}) => {
  // Hidden Admin Panel trigger: 5 taps on footer within 3 seconds
  const tapTimestampsRef = useRef<number[]>([]);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { branding } = useBranding();

  const handleFooterTap = () => {
    const now = Date.now();
    const recent = tapTimestampsRef.current.filter((ts) => now - ts <= 3000);
    recent.push(now);
    tapTimestampsRef.current = recent;

    if (recent.length >= 5) {
      tapTimestampsRef.current = [];
      onTriggerAdminPin();
    }
  };

  const handleInstallClick = async () => {
    const appTitle = settings.storeName || 'Property';
    if (isInstallable) {
      const ok = await install();
      if (ok) onShowToast(`${appTitle} app installed!`, 'success');
    } else if (isIOS) {
      onShowToast(
        `Tap Safari Share icon → "Add to Home Screen" to install ${appTitle}.`,
        'info'
      );
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#FAFAFB]">
      <div className="flex-1 overflow-y-auto no-scrollbar pb-8">
        {/* Orange Gradient Top Header (Exact Video Match + Verified Customer Session) */}
        <div className="brand-gradient safe-top px-4 pt-4 pb-5 text-white rounded-b-[22px] shadow-sm">
          {customerSession ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h1 className="text-[20px] font-extrabold text-white truncate">
                      {profile.name || customerSession.name}
                    </h1>
                    <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
                  </div>
                  <p className="mt-0.5 text-[13px] font-medium text-orange-100 tabular-nums">
                    +91 {profile.phone || customerSession.phone}
                  </p>
                  {(profile.email || customerSession.email) && (
                    <p className="text-[11.5px] text-orange-100/90 truncate">
                      {profile.email || customerSession.email}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onEditProfile}
                  className="shrink-0 px-3.5 py-1.5 rounded-full bg-white/20 hover:bg-white/30 text-white text-[12px] font-semibold backdrop-blur-xs active:scale-95 transition whitespace-nowrap"
                >
                  Edit Profile
                </button>
              </div>

              {/* Editable Address Bar matching reference video */}
              <button
                type="button"
                onClick={onEditProfile}
                className="mt-4 w-full px-3.5 py-2.5 rounded-xl bg-white/18 hover:bg-white/24 flex items-center justify-between gap-2 text-left transition active:scale-[0.99]"
              >
                <span className="text-[12.5px] text-white/95 truncate">
                  <span className="font-semibold">Add. </span>
                  {profile.address || 'Add delivery address at checkout'}
                </span>
                <Pencil className="w-4 h-4 text-white shrink-0" />
              </button>
            </>
          ) : (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h1 className="text-[20px] font-extrabold text-white truncate">
                    Welcome to {settings.storeName}
                  </h1>
                  <p className="mt-0.5 text-[12.5px] text-orange-100">
                    Sign in with mobile OTP to order &amp; view order history
                  </p>
                </div>
              </div>
              {onOpenCustomerLogin && (
                <button
                  type="button"
                  onClick={onOpenCustomerLogin}
                  className="w-full h-11 rounded-xl bg-white text-[#E85D1A] text-sm font-extrabold shadow-sm active:scale-[0.99] transition"
                >
                  Login with Mobile OTP
                </button>
              )}
            </div>
          )}
        </div>

        {/* 3 Quick Action Cards Row (Order History, Transactions, Help Center) */}
        <div className="px-4 mt-4 grid grid-cols-3 gap-2.5">
          {[
            {
              id: 'orders' as const,
              label: 'Order History',
              badge: ordersCount > 0 ? ordersCount : undefined,
              Icon: ClipboardList,
            },
            {
              id: 'transactions' as const,
              label: 'Transactions',
              badge: undefined,
              Icon: Receipt,
            },
            {
              id: 'help' as const,
              label: 'Help Center',
              badge: undefined,
              Icon: HelpCircle,
            },
          ].map(({ id, label, badge, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onOpenSubScreen(id)}
              className="relative bg-white rounded-2xl border border-neutral-200/70 py-3.5 px-2 flex flex-col items-center justify-center gap-2 shadow-2xs active:scale-95 transition"
            >
              {badge !== undefined && (
                <span className="absolute top-2 right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E85D1A] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {badge}
                </span>
              )}
              <Icon className="w-[22px] h-[22px] text-neutral-700 stroke-[1.8]" />
              <span className="text-[11.5px] font-semibold text-neutral-800 whitespace-nowrap">
                {label}
              </span>
            </button>
          ))}
        </div>

        {/* Live 1-to-1 Messages / Chats Tab (Owner/Agent & Admin Support) */}
        {onOpenMessages && (
          <div className="px-4 mt-4">
            <button
              type="button"
              onClick={onOpenMessages}
              className="w-full px-4 py-3.5 rounded-2xl bg-white border border-neutral-200/80 shadow-2xs flex items-center justify-between gap-3 active:scale-[0.99] transition"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-[var(--brand-primary)]/15 text-[var(--brand-primary)] flex items-center justify-center shrink-0">
                  <MessageCircle className="w-5 h-5" />
                </span>
                <div className="text-left min-w-0">
                  <div className="text-[14px] font-extrabold text-neutral-900 flex items-center gap-2">
                    <span>Messages / Chats</span>
                    {unreadChatCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold tabular-nums">
                        {unreadChatCount} new
                      </span>
                    )}
                  </div>
                  <p className="text-[11.5px] text-neutral-500 truncate">
                    1-to-1 live chat, voice &amp; video calls with Owners &amp; Admin
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-neutral-500 shrink-0" />
            </button>
          </div>
        )}

        {/* OLX-Style My Listed Properties & + Post Property Card */}
        {onOpenPostProperty && (branding.allowUserListings || myListingsCount > 0) && (
          <div className="px-4 mt-3">
            <div className="rounded-2xl bg-white border border-neutral-200/80 shadow-2xs p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-700 flex items-center justify-center shrink-0">
                    <Building2 className="w-5 h-5" />
                  </span>
                  <div className="text-left min-w-0">
                    <div className="text-[14px] font-extrabold text-neutral-900 flex items-center gap-2">
                      <span>My Listed Properties</span>
                      <span className="px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-700 text-[10px] font-extrabold tabular-nums">
                        {myListingsCount}
                      </span>
                    </div>
                    <p className="text-[11.5px] text-neutral-500 truncate">
                      Update status: Active, Sold Out, Rented Out, or Hidden
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenPostProperty('my-listings')}
                  className="h-9 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-extrabold transition"
                >
                  Manage My Listings ({myListingsCount})
                </button>
                {branding.allowUserListings && (
                  <button
                    type="button"
                    onClick={() => onOpenPostProperty('post')}
                    className="h-9 rounded-xl bg-[var(--brand-primary)] text-white text-xs font-extrabold flex items-center justify-center gap-1 shadow-xs hover:opacity-95 transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Post Property</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Soft-Peach My Wallet Summary Card (Exact Video Match) */}
        <div className="px-4 mt-4">
          <div className="bg-[#FFF4EB] border border-[#FED7AA]/70 rounded-2xl overflow-hidden shadow-2xs">
            <button
              type="button"
              onClick={onOpenWallet}
              className="w-full px-4 py-3 flex items-center justify-between border-b border-[#FED7AA]/60 active:bg-orange-100/40 transition"
            >
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-[#E85D1A]/15 text-[#E85D1A] flex items-center justify-center">
                  <Wallet className="w-4 h-4" />
                </span>
                <span className="text-[14.5px] font-bold text-neutral-900">
                  My Wallet
                </span>
              </div>
              <ChevronRight className="w-4 h-4 text-neutral-600" />
            </button>

            <div className="px-4 py-3.5 flex items-center justify-between gap-3">
              <div className="text-[13.5px] text-neutral-700">
                Your Balance{' '}
                <span className="font-extrabold text-neutral-950 text-[15px] tabular-nums ml-1">
                  {formatRupees(walletBalance, true)}
                </span>
              </div>
              <button
                type="button"
                onClick={onOpenWallet}
                className="px-3.5 py-2 rounded-lg bg-white border border-neutral-200 text-[12px] font-bold text-neutral-800 shadow-2xs active:scale-95 transition whitespace-nowrap"
              >
                Add Balance
              </button>
            </div>
          </div>
        </div>

        {/* "Your Information" Card */}
        <section className="px-4 mt-5">
          <h2 className="text-[15px] font-bold text-neutral-900 mb-2.5">
            Your Information
          </h2>
          <div className="bg-white rounded-2xl border border-neutral-200/70 divide-y divide-neutral-100 shadow-2xs overflow-hidden">
            {[
              {
                id: 'transactions' as const,
                label: 'Recent Transactions',
                Icon: Receipt,
                extra: null,
              },
              {
                id: 'suggest' as const,
                label: 'Suggest a Product',
                Icon: MessageSquarePlus,
                extra: null,
              },
              {
                id: 'wishlist' as const,
                label: 'My Wishlist',
                Icon: Heart,
                extra:
                  wishlistCount > 0 ? (
                    <span className="text-xs font-bold text-[#E85D1A] tabular-nums">
                      {wishlistCount}
                    </span>
                  ) : null,
              },
            ].map(({ id, label, Icon, extra }) => (
              <button
                key={label}
                type="button"
                onClick={() => onOpenSubScreen(id)}
                className="w-full px-4 min-h-[52px] flex items-center justify-between gap-3 hover:bg-neutral-50 active:bg-neutral-100/70 transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon className="w-[19px] h-[19px] text-neutral-600 shrink-0 stroke-[1.8]" />
                  <span className="text-[13.5px] font-medium text-neutral-800 truncate">
                    {label}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {extra}
                  <ArrowUpRight className="w-4 h-4 text-neutral-400" />
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* "Other Information" Card */}
        <section className="px-4 mt-5">
          <h2 className="text-[15px] font-bold text-neutral-900 mb-2.5">
            Other Information
          </h2>
          <div className="bg-white rounded-2xl border border-neutral-200/70 divide-y divide-neutral-100 shadow-2xs overflow-hidden">
            {[
              {
                id: 'serviceable' as const,
                label: 'Serviceable Area List',
                Icon: MapPin,
              },
              {
                id: 'refer' as const,
                label: 'Refer & Earn',
                Icon: Gift,
              },
              {
                id: 'terms' as const,
                label: 'Terms & Privacy Policy',
                Icon: ShieldCheck,
              },
            ].map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => onOpenSubScreen(id)}
                className="w-full px-4 min-h-[52px] flex items-center justify-between gap-3 hover:bg-neutral-50 active:bg-neutral-100/70 transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon className="w-[19px] h-[19px] text-neutral-600 shrink-0 stroke-[1.8]" />
                  <span className="text-[13.5px] font-medium text-neutral-800 truncate">
                    {label}
                  </span>
                </div>
                <ArrowUpRight className="w-4 h-4 text-neutral-400 shrink-0" />
              </button>
            ))}

            {/* Optional In-App Install Row (only visible when installable and not already standalone) */}
            {!isInstalled && (isInstallable || isIOS) && (
              <button
                type="button"
                onClick={handleInstallClick}
                className="w-full px-4 min-h-[52px] flex items-center justify-between gap-3 hover:bg-orange-50/50 active:bg-orange-50 transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Download className="w-[19px] h-[19px] text-[var(--brand-primary)] shrink-0 stroke-[1.9]" />
                  <span className="text-[13.5px] font-semibold text-[var(--brand-primary)] truncate">
                    Install {settings.storeName || 'Property'} App
                  </span>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[var(--brand-primary)] shrink-0" />
              </button>
            )}

            <button
              type="button"
              onClick={onOpenLogoutConfirm}
              className="w-full px-4 min-h-[52px] flex items-center justify-between gap-3 hover:bg-rose-50/40 active:bg-rose-50 transition"
            >
              <div className="flex items-center gap-3 min-w-0">
                <LogOut className="w-[19px] h-[19px] text-neutral-600 shrink-0 stroke-[1.8]" />
                <span className="text-[13.5px] font-medium text-neutral-800 truncate">
                  {customerSession ? 'Logout' : 'Reset Session'}
                </span>
              </div>
              <ArrowUpRight className="w-4 h-4 text-neutral-400 shrink-0" />
            </button>
          </div>
        </section>

        {/* Footer Caption — Tap 5 times within 3 seconds to open Hidden Admin PIN modal */}
        <div className="mt-7 px-4 text-center space-y-1.5">
          <button
            type="button"
            onClick={handleFooterTap}
            className="text-[12px] font-medium text-neutral-500 py-1.5 px-4 rounded-lg active:text-neutral-700"
          >
            {settings.storeName} • {settings.location}
          </button>
          <div className="flex items-center justify-center gap-3 text-[11px] text-neutral-400">
            <button
              type="button"
              onClick={() => onOpenPortal('vendor-admin')}
              className="hover:text-[#E85D1A] transition"
            >
              Vendor Portal
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onOpenPortal('super-admin')}
              className="hover:text-[#E85D1A] transition"
            >
              Super Admin
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
