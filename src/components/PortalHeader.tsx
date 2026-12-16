import { useEffect, useState, type FormEvent } from 'react';
import { Clock, Headset, Lock, Menu, Search, X } from 'lucide-react';
import { getIranClockSnapshot } from '../utils/iranTime';
import { PORTAL_IMAGES, getActiveDomesticMessengers, type PortalSettings } from '../utils/portalLogic';
import { resolveAssetUrl } from '../utils/runtimeConfig';
import type { MediaTabKey } from './MultimediaSection';

interface PortalHeaderProps {
  settings: PortalSettings;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSearchSubmit: (value: string) => void;
  onSelectMediaTab: (tab: MediaTabKey) => void;
  onOpenChannels: () => void;
  onOpenClock: () => void;
  onJumpToTracking: () => void;
  onOpenAdmin: () => void;
}

export function PortalHeader({
  settings,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  onSelectMediaTab,
  onOpenChannels,
  onOpenClock,
  onJumpToTracking,
  onOpenAdmin,
}: PortalHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeNav, setActiveNav] = useState<string>('top');
  const [iranClock, setIranClock] = useState(() => getIranClockSnapshot());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIranClock(getIranClockSnapshot());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    onSearchSubmit(searchQuery);
  }

  function handleNavSelect(id: string, mediaTab?: MediaTabKey) {
    setActiveNav(id);
    setMobileMenuOpen(false);
    if (mediaTab) {
      onSelectMediaTab(mediaTab);
    }
    if (id === 'tracking') {
      onJumpToTracking();
      return;
    }
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  const navItems: { id: string; label: string; href: string; mediaTab?: MediaTabKey }[] = [
    { id: 'top', label: 'صفحه اصلی', href: '#top' },
    { id: 'news', label: 'اخبار و اطلاعیه‌ها', href: '#news' },
    { id: 'multimedia', label: 'چندرسانه‌ای', href: '#multimedia', mediaTab: 'photos' },
    { id: 'multimedia-photos', label: 'گزارش تصویری', href: '#multimedia', mediaTab: 'photos' },
    { id: 'multimedia-audio', label: 'فیلم و میز صوت', href: '#multimedia', mediaTab: 'videos' },
    { id: 'multimedia-pubs', label: 'نشریات', href: '#multimedia', mediaTab: 'pubs' },
    { id: 'eservices', label: 'میز خدمات', href: '#eservices' },
    { id: 'tracking', label: 'پیگیری درخواست', href: '#tracking-panel' },
    { id: 'footer', label: 'درباره پایگاه و تماس با ما', href: '#footer' },
  ];

  return (
    <div id="top">
      {/* Top Utility Bar */}
      <div className="bg-light-primary text-light-on-primary border-b border-light-primary-container">
        <div className="max-w-7xl mx-auto px-gutter-md sm:px-gutter-lg py-gutter-xs flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex flex-wrap items-center gap-gutter-sm sm:gap-gutter-md">
            <span className="font-label text-label-sm font-semibold text-gold-accent">
              {settings.bismillahText}
            </span>
            <span className="text-light-on-primary/40" aria-hidden="true">
              |
            </span>
            <button
              type="button"
              onClick={onOpenClock}
              aria-label={`تقویم و ساعت دیواری رسمی ایران: ${iranClock.jalaliLong} ساعت ${iranClock.timeString24}`}
              title="مشاهده ساعت دیواری و تاریخ دقیق هجری شمسی، قمری و میلادی"
              className="inline-flex items-center gap-1.5 font-label text-label-sm tabular-nums hover:text-gold-accent transition-colors duration-150 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-accent"
            >
              <Clock className="w-3.5 h-3.5 text-gold-accent shrink-0" aria-hidden="true" />
              <span>{iranClock.jalaliLong}</span>
              <span className="text-light-on-primary/45" aria-hidden="true">
                ·
              </span>
              <span className="text-gold-accent font-medium">{iranClock.timeString24}</span>
              <span className="hidden sm:inline text-light-on-primary/80">به وقت ایران</span>
            </button>
            <span className="hidden md:inline text-light-on-primary/40" aria-hidden="true">
              |
            </span>
            <span className="hidden md:inline font-label text-label-sm">
              {settings.districtName}
            </span>
          </div>

          <div className="flex items-center gap-gutter-sm sm:gap-gutter-md">
            {(() => {
              const activeMessengers = getActiveDomesticMessengers(settings);
              if (activeMessengers.length === 0) return null;
              return (
                <>
                  <span className="font-label text-label-sm text-light-on-primary/90 hidden sm:inline">
                    شبکه‌های رسمی:
                  </span>
                  <nav aria-label="شبکه‌های اجتماعی رسمی" className="flex flex-wrap items-center gap-gutter-sm">
                    {activeMessengers.map((channel, index) => (
                      <span key={channel.key} className="inline-flex items-center gap-gutter-sm">
                        {index > 0 && (
                          <span className="text-light-on-primary/40" aria-hidden="true">
                            ·
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={onOpenChannels}
                          className="font-label text-label-sm hover:text-gold-accent transition-colors duration-150 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-accent"
                        >
                          {channel.shortName}
                        </button>
                      </span>
                    ))}
                  </nav>
                  <span className="text-light-on-primary/40" aria-hidden="true">
                    |
                  </span>
                </>
              );
            })()}
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center gap-1 font-label text-label-sm text-gold-accent hover:text-light-on-primary transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-accent"
            >
              <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>پنل مدیریت</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Institutional Header */}
      <header className="bg-light-surface-container-lowest border-b border-light-outline-variant">
        <div className="max-w-7xl mx-auto px-gutter-md sm:px-gutter-lg py-gutter-md flex flex-col lg:flex-row items-start lg:items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md">
            <img
              src={resolveAssetUrl(PORTAL_IMAGES.emblem)}
              alt={`نشان رسمی ${settings.siteTitle}`}
              className="w-16 h-16 sm:w-20 sm:h-20 object-contain rounded-full border border-light-outline-variant bg-light-surface-bright shrink-0"
            />
            <div className="flex flex-col gap-gutter-xs">
              <h1 className="font-headline text-headline-md sm:text-headline-lg font-bold text-light-primary">
                {settings.siteTitle}
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant">
                {settings.siteSubtitle}
              </p>
            </div>
          </div>

          <div className="w-full lg:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm">
            <form onSubmit={handleFormSubmit} className="flex items-center flex-1 lg:flex-initial">
              <label htmlFor="portal-search" className="sr-only">
                جستجو در اخبار و اطلاعیه‌ها
              </label>
              <div className="relative flex-1 lg:w-64">
                <input
                  id="portal-search"
                  type="text"
                  inputMode="search"
                  autoComplete="off"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="جستجو در اخبار و اطلاعیه‌ها..."
                  className="w-full bg-light-surface border border-light-outline-variant rounded-r pr-gutter-md pl-8 py-gutter-sm font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="پاک کردن جستجو"
                    onClick={() => onSearchChange('')}
                    className="absolute left-2 top-1/2 -translate-y-1/2 text-light-on-surface-variant hover:text-light-primary p-1 cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                aria-label="جستجو در پورتال"
                className="inline-flex items-center justify-center w-10 h-[42px] bg-light-surface-container-low text-light-primary hover:bg-light-surface-container rounded-l border border-r-0 border-light-outline-variant transition-colors duration-150 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary shrink-0"
              >
                <Search className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>

            <a
              href="#eservices"
              onClick={(e) => {
                e.preventDefault();
                handleNavSelect('eservices');
              }}
              className="inline-flex items-center justify-center gap-gutter-sm bg-light-secondary text-light-on-secondary hover:bg-light-primary px-gutter-lg py-gutter-sm rounded border border-light-secondary transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
            >
              <Headset className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="font-label text-label-lg font-medium">میز خدمات الکترونیک</span>
            </a>
          </div>
        </div>

        {/* Classic Horizontal Navigation Bar */}
        <nav
          aria-label="منوی اصلی پورتال"
          className="bg-light-primary-container text-light-on-primary-container border-t border-light-primary border-b-2 border-b-gold-accent"
        >
          <div className="max-w-7xl mx-auto px-gutter-md sm:px-gutter-lg">
            {/* Mobile bar toggle */}
            <div className="flex md:hidden items-center justify-between py-gutter-xs">
              <span className="font-label text-label-lg font-medium text-gold-accent">
                منوی درگاه پایگاه
              </span>
              <button
                type="button"
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-portal-menu"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-gutter-xs px-gutter-sm py-1.5 rounded border border-light-on-primary-container/30 text-light-on-primary-container font-label text-label-sm cursor-pointer"
              >
                {mobileMenuOpen ? <X className="w-4 h-4" aria-hidden="true" /> : <Menu className="w-4 h-4" aria-hidden="true" />}
                <span>{mobileMenuOpen ? 'بستن منو' : 'فهرست بخش‌ها'}</span>
              </button>
            </div>

            {/* Desktop Horizontal Menu */}
            <ul className="hidden md:flex flex-wrap items-center gap-gutter-xs">
              {navItems.map((item) => {
                const isActive = activeNav === item.id;
                const targetId = item.id.startsWith('multimedia') ? 'multimedia' : item.id;
                return (
                  <li key={item.id} className="shrink-0">
                    <a
                      href={item.href}
                      onClick={(e) => {
                        e.preventDefault();
                        setActiveNav(item.id);
                        if (item.mediaTab) onSelectMediaTab(item.mediaTab);
                        if (item.id === 'tracking') {
                          onJumpToTracking();
                          return;
                        }
                        document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className={
                        isActive
                          ? 'inline-flex items-center px-gutter-md py-gutter-sm bg-light-primary text-gold-accent border-b-2 border-gold-accent font-label text-label-lg font-medium whitespace-nowrap shrink-0'
                          : 'inline-flex items-center px-gutter-md py-gutter-sm hover:bg-light-primary text-light-on-primary-container font-label text-label-lg font-medium transition-colors duration-150 whitespace-nowrap shrink-0'
                      }
                    >
                      {item.label}
                    </a>
                  </li>
                );
              })}
            </ul>

            {/* Mobile Expanded Menu */}
            {mobileMenuOpen && (
              <ul
                id="mobile-portal-menu"
                className="md:hidden pb-gutter-sm pt-gutter-xs flex flex-col divide-y divide-light-primary border-t border-light-primary"
              >
                {navItems.map((item) => {
                  const targetId = item.id.startsWith('multimedia') ? 'multimedia' : item.id;
                  return (
                    <li key={item.id}>
                      <a
                        href={item.href}
                        onClick={(e) => {
                          e.preventDefault();
                          handleNavSelect(targetId, item.mediaTab);
                          if (item.id === 'tracking') {
                            onJumpToTracking();
                          }
                        }}
                        className="block px-gutter-sm py-gutter-sm font-label text-label-lg text-light-on-primary-container hover:bg-light-primary"
                      >
                        {item.label}
                      </a>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </nav>
      </header>
    </div>
  );
}
