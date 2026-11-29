import React from 'react';
import {
  Home,
  Dumbbell,
  Utensils,
  ShoppingBag,
  LayoutDashboard,
  Scale,
  Flame,
  Camera,
  ChevronDown,
  Megaphone,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ThatsFitessLogo } from '../common/ThatsFitessLogo';

export function Navbar() {
  const {
    activeTab,
    setActiveTab,
    user,
    totalCaloriesBurned,
    setIsWeightModalOpen,
    openAuthModal,
    setIsMealScannerOpen,
    siteSettings,
    hasPaidPlan,
    t,
  } = useApp();

  const shopEnabled = siteSettings?.shopEnabled !== false;
  const brandName = siteSettings?.brandName || 'ThatsFitess';

  const navItems = [
    {
      id: 'home',
      desktopLabel: (t?.('nav.home') || 'Home').toUpperCase(),
      tabletLabel: t?.('nav.home') || 'Home',
      icon: Home,
      isEmerald: false,
    },
    {
      id: 'fitness',
      desktopLabel: (t?.('nav.fitness') || 'Fitness').toUpperCase(),
      tabletLabel: t?.('nav.fitness') || 'Fit',
      icon: Dumbbell,
      isEmerald: false,
    },
    {
      id: 'food',
      desktopLabel: (t?.('nav.food') || 'Food').toUpperCase(),
      tabletLabel: t?.('nav.food') || 'Food',
      icon: Utensils,
      isEmerald: false,
    },
    ...(shopEnabled
      ? [
          {
            id: 'shop',
            desktopLabel: (t?.('nav.shop') || 'Shop').toUpperCase(),
            tabletLabel: t?.('nav.shop') || 'Shop',
            icon: ShoppingBag,
            isEmerald: true,
          },
        ]
      : []),
    {
      id: 'dashboard',
      desktopLabel: (t?.('nav.dashboard') || 'Overview').toUpperCase(),
      tabletLabel: t?.('nav.dashboard') || 'Stats',
      icon: LayoutDashboard,
      isEmerald: false,
    },
  ];

  return (
    <>
      {siteSettings?.maintenanceMode && (
        <div className="w-full bg-rose-950/90 border-b border-rose-500/40 text-rose-200 text-[11px] font-bold px-4 py-1.5 flex items-center justify-center gap-2 z-50">
          <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
          <span>Scheduled Platform Maintenance Active — Public services temporarily paused</span>
        </div>
      )}

      {siteSettings?.announcementEnabled && siteSettings?.announcementText && !hasPaidPlan && (
        <div className="hidden md:flex w-full bg-gradient-to-r from-amber-950/80 via-obsidian-900 to-emerald-950/70 border-b border-amber-500/20 text-amber-200 text-[11px] px-4 py-1.5 items-center justify-center gap-2.5 z-40">
          <Megaphone className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="truncate font-semibold">{siteSettings.announcementText}</span>
          {shopEnabled && (
            <button
              type="button"
              onClick={() => setActiveTab('shop')}
              className="hidden sm:inline-flex px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 font-bold hover:bg-amber-500/30 transition shrink-0"
            >
              Visit Shop →
            </button>
          )}
        </div>
      )}

      <header className="sticky top-0 z-40 w-full glass-panel border-b border-amber-500/20 backdrop-blur-xl transition-all">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-2 sm:gap-3">
          {/* Artistic Emblem & Editorial Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            aria-label={`${brandName} Home`}
            className="cursor-pointer group shrink-0 active:scale-95 transition text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-2xl"
          >
            <ThatsFitessLogo
              brandName={brandName}
              tagline={siteSettings?.tagline || 'AI Fitness · 30m HIIT · Verified Nutrition'}
              logoStyle={siteSettings?.logoStyle || 'flame_kinetic'}
              customLogoUrl={siteSettings?.customLogoUrl || ''}
              showTagline
              responsiveTagline
            />
          </button>

          {/* PRIMARY DESKTOP NAV (lg+) */}
          <nav
            aria-label="Primary Navigation"
            className="hidden lg:flex items-center gap-1 bg-black/55 p-1.5 rounded-2xl border border-amber-500/20 shadow-inner"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const activeCls = item.isEmerald
                ? 'bg-gradient-to-r from-emerald-400 to-teal-500 text-black shadow-[0_0_16px_rgba(16,185,129,0.4)] font-bold'
                : 'bg-gradient-to-r from-amber-500 to-amber-600 text-black shadow-gold-glow-sm font-bold';
              const idleCls = item.isEmerald
                ? 'text-emerald-300 hover:text-white hover:bg-emerald-500/10'
                : 'text-slate-300 hover:text-white hover:bg-white/5';

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold tracking-wide transition flex items-center gap-1.5 whitespace-nowrap ${
                    isActive ? activeCls : idleCls
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-black' : item.isEmerald ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  />
                  <span>{item.desktopLabel}</span>
                </button>
              );
            })}
          </nav>

          {/* Compact Tablet Switcher (md only) */}
          <nav
            aria-label="Tablet Navigation"
            className="hidden md:flex lg:hidden items-center gap-1 bg-black/55 p-1 rounded-2xl border border-amber-500/20"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap ${
                    isActive
                      ? item.isEmerald
                        ? 'bg-emerald-500 text-black'
                        : 'bg-amber-500 text-black'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {item.tabletLabel}
                </button>
              );
            })}
          </nav>

          {/* Right Side Utility Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="hidden sm:flex md:hidden items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-300 text-xs font-bold whitespace-nowrap">
              <Flame className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
              <span>{totalCaloriesBurned}</span>
            </div>

            <button
              type="button"
              onClick={() => setIsWeightModalOpen(true)}
              className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-obsidian-850/90 border border-amber-500/25 hover:border-amber-400 hover:bg-amber-500/10 transition group whitespace-nowrap"
              title="Log or adjust today's weight"
            >
              <Scale className="w-4 h-4 text-amber-400 group-hover:scale-110 transition shrink-0" />
              <div className="text-left leading-none">
                <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">
                  {t?.('nav.weight') || 'Weight'}
                </span>
                <span className="text-xs font-bold text-amber-300">{user.currentWeight} kg</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setIsMealScannerOpen(true)}
              className="hidden sm:flex p-2 sm:px-3 sm:py-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 hover:bg-amber-500/25 transition items-center gap-1.5 active:scale-95 whitespace-nowrap"
              title="Upload or snap photo of your food"
            >
              <Camera className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="hidden xl:inline text-xs font-semibold">
                {t?.('nav.scanFood') || 'Scan Food'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => openAuthModal('biometrics')}
              className="flex items-center gap-1.5 sm:gap-2 p-1 sm:p-1.5 rounded-xl bg-obsidian-800/80 border border-white/10 hover:border-amber-500/40 transition active:scale-95 shrink-0"
              title="Athlete Vault & Profile Settings"
              aria-label="Athlete Vault Settings"
            >
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-gradient-to-br from-amber-400 to-amber-600 text-black font-extrabold text-[11px] sm:text-xs flex items-center justify-center shadow-gold-glow-sm overflow-hidden shrink-0">
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name || 'Profile'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  user.name?.slice(0, 2).toUpperCase() || 'AV'
                )}
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
            </button>
          </div>
        </div>
        <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-amber-500/45 to-transparent pointer-events-none" />
      </header>
    </>
  );
}
