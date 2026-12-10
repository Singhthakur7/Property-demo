import React from 'react';
import { Home, LayoutGrid, ShoppingBag, User, Wallet } from 'lucide-react';
import { TabId } from '../types/store';
import { useBranding } from '../context/BrandingContext';

interface BottomNavProps {
  activeTab: TabId;
  cartCount: number;
  onSelectTab: (tab: TabId) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  cartCount,
  onSelectTab,
}) => {
  const { labels } = useBranding();

  const tabs: {
    id: TabId;
    label: string;
    Icon: React.FC<{ className?: string }>;
  }[] = [
    { id: 'home', label: labels.navHome || 'Home', Icon: Home },
    {
      id: 'categories',
      label: labels.navCategories || 'Explore',
      Icon: LayoutGrid,
    },
    { id: 'cart', label: labels.navCart || 'Bookings', Icon: ShoppingBag },
    { id: 'wallet', label: labels.navWallet || 'Wallet', Icon: Wallet },
    { id: 'profile', label: labels.navProfile || 'Profile', Icon: User },
  ];

  return (
    <nav
      aria-label="Primary Navigation"
      className="pointer-events-none absolute bottom-3 left-0 right-0 z-30 px-5 safe-bottom flex justify-center"
    >
      <div className="pointer-events-auto w-full max-w-[310px] h-[58px] rounded-full bg-[var(--brand-surface)]/95 backdrop-blur-md border border-[var(--brand-border)] shadow-[0_12px_32px_rgba(15,23,42,0.14)] px-2.5 flex items-center justify-between">
        {tabs.map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              aria-label={label}
              title={label}
              style={
                isActive
                  ? { backgroundColor: 'var(--brand-secondary)' }
                  : undefined
              }
              className={`relative w-11 h-11 rounded-full flex items-center justify-center transition-all active:scale-90 ${
                isActive
                  ? 'text-white shadow-md scale-105'
                  : 'text-[var(--brand-text-muted)] hover:text-[var(--brand-text)] hover:bg-neutral-100/70 dark:hover:bg-slate-800/70'
              }`}
            >
              <Icon
                className={`w-[20px] h-[20px] transition-transform ${
                  isActive ? 'stroke-[2.3]' : 'stroke-[1.9]'
                }`}
              />
              {id === 'cart' && cartCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[var(--brand-primary)] text-white text-[9.5px] font-extrabold flex items-center justify-center tabular-nums shadow-xs">
                  {cartCount > 99 ? '99+' : cartCount}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
