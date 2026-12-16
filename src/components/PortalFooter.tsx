import { AtSign, Lock, MapPin, Phone } from 'lucide-react';
import { formatIranUpdateDisplay } from '../utils/iranTime';
import { PORTAL_IMAGES, getFooterMessengerInfo, type PortalSettings } from '../utils/portalLogic';
import { resolveAssetUrl } from '../utils/runtimeConfig';
import type { MediaTabKey } from './MultimediaSection';

interface PortalFooterProps {
  settings: PortalSettings;
  onSelectMediaTab: (tab: MediaTabKey) => void;
  onOpenChannels: () => void;
  onOpenClock: () => void;
  onOpenAdmin: () => void;
}

export function PortalFooter({
  settings,
  onSelectMediaTab,
  onOpenChannels,
  onOpenClock,
  onOpenAdmin,
}: PortalFooterProps) {
  function scrollToSection(id: string, mediaTab?: MediaTabKey) {
    if (mediaTab) onSelectMediaTab(mediaTab);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  }

  return (
    <footer id="footer" className="bg-light-primary text-light-on-primary border-t-4 border-gold-accent mt-gutter-xl">
      <div className="max-w-7xl mx-auto px-gutter-md sm:px-gutter-lg py-gutter-xl grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter-xl">
        <div className="flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <img
              src={resolveAssetUrl(PORTAL_IMAGES.emblem)}
              alt={`نشان ${settings.siteTitle}`}
              className="w-12 h-12 object-contain rounded-full bg-light-surface-bright shrink-0"
            />
            <h3 className="font-title text-title-md font-semibold text-gold-accent">
              {settings.siteTitle}
            </h3>
          </div>
          <p className="font-body text-body-md text-light-on-primary/90 text-pretty">
            {settings.footerDescription}
          </p>
        </div>

        <div className="flex flex-col gap-gutter-sm">
          <h3 className="font-title text-title-md font-semibold text-gold-accent border-b border-light-primary-container pb-gutter-xs">
            دسترسی سریع
          </h3>
          <ul className="flex flex-col gap-gutter-xs">
            <li>
              <a
                href="#top"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('top');
                }}
                className="font-body text-body-md text-light-on-primary/90 hover:text-gold-accent"
              >
                صفحه اصلی
              </a>
            </li>
            <li>
              <a
                href="#news"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('news');
                }}
                className="font-body text-body-md text-light-on-primary/90 hover:text-gold-accent"
              >
                اخبار و اطلاعیه‌ها
              </a>
            </li>
            <li>
              <a
                href="#multimedia"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('multimedia', 'photos');
                }}
                className="font-body text-body-md text-light-on-primary/90 hover:text-gold-accent"
              >
                گزارش تصویری و فیلم
              </a>
            </li>
            <li>
              <a
                href="#multimedia"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('multimedia', 'pubs');
                }}
                className="font-body text-body-md text-light-on-primary/90 hover:text-gold-accent"
              >
                نشریات و میز صوت
              </a>
            </li>
            <li>
              <a
                href="#eservices"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('eservices');
                }}
                className="font-body text-body-md text-light-on-primary/90 hover:text-gold-accent"
              >
                میز خدمات الکترونیک
              </a>
            </li>
          </ul>
        </div>

        <div className="flex flex-col gap-gutter-sm">
          <h3 className="font-title text-title-md font-semibold text-gold-accent border-b border-light-primary-container pb-gutter-xs">
            پیوندهای رسمی
          </h3>
          <ul className="flex flex-col gap-gutter-xs">
            <li>
              <a
                href="https://farsi.khamenei.ir"
                target="_blank"
                rel="noopener noreferrer"
                className="font-body text-body-md text-light-on-primary/90 hover:text-gold-accent"
              >
                پایگاه اطلاع‌رسانی رهبر معظم انقلاب
              </a>
            </li>
            <li>
              <a
                href="https://basij.ir"
                target="_blank"
                rel="noopener noreferrer"
                className="font-body text-body-md text-light-on-primary/90 hover:text-gold-accent"
              >
                پایگاه اطلاع‌رسانی سازمان بسیج مستضعفین
              </a>
            </li>
            <li>
              <a
                href="https://basij.nehzat.ir"
                target="_blank"
                rel="noopener noreferrer"
                className="font-body text-body-md text-light-on-primary/90 hover:text-gold-accent"
              >
                بسیج سازمان تبلیغات اسلامی
              </a>
            </li>
            <li>
              <a
                href="https://defapress.ir"
                target="_blank"
                rel="noopener noreferrer"
                className="font-body text-body-md text-light-on-primary/90 hover:text-gold-accent"
              >
                خبرگزاری دفاع مقدس
              </a>
            </li>
          </ul>
        </div>

        <div className="flex flex-col gap-gutter-sm">
          <h3 className="font-title text-title-md font-semibold text-gold-accent border-b border-light-primary-container pb-gutter-xs">
            نشانی و تماس
          </h3>
          <ul className="flex flex-col gap-gutter-xs font-body text-body-md text-light-on-primary/90">
            <li className="flex items-start gap-gutter-xs">
              <MapPin className="w-4 h-4 text-gold-accent shrink-0 mt-1" aria-hidden="true" />
              <span>{settings.address}</span>
            </li>
            <li className="flex items-center gap-gutter-xs tabular-nums">
              <Phone className="w-4 h-4 text-gold-accent shrink-0" aria-hidden="true" />
              <span dir="ltr">{settings.phone}</span>
            </li>
            {(() => {
              const footerMessenger = getFooterMessengerInfo(settings);
              if (!footerMessenger) return null;
              return (
                <li className="flex items-center gap-gutter-xs">
                  <AtSign className="w-4 h-4 text-gold-accent shrink-0" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={onOpenChannels}
                    title={footerMessenger.label}
                    className="font-mono text-mono-sm hover:text-gold-accent cursor-pointer text-left"
                    dir="ltr"
                  >
                    {footerMessenger.displayHandle}
                  </button>
                </li>
              );
            })()}
          </ul>
        </div>
      </div>

      <div className="bg-light-primary-container border-t border-light-primary">
        <div className="max-w-7xl mx-auto px-gutter-md sm:px-gutter-lg py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
          <p className="font-label text-label-sm text-light-on-primary-container">
            کلیه حقوق مادی و معنوی این درگاه متعلق به {settings.siteTitle} می‌باشد.{' '}
            <span
              title="سازنده: W6W"
              className="ms-2 font-mono text-[10px] text-light-on-primary/20 hover:text-light-on-primary/65 transition-colors select-none"
              dir="ltr"
            >
              W6W
            </span>
          </p>
          <div className="flex items-center gap-gutter-md">
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center gap-1 font-label text-label-sm text-light-on-primary-container hover:text-gold-accent cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ورود به پنل مدیریت</span>
            </button>
            <button
              type="button"
              onClick={onOpenClock}
              title="مشاهده ساعت دیواری و جزئیات زمان آخرین به‌روزرسانی"
              className="font-label text-label-sm text-gold-accent hover:text-light-on-primary tabular-nums cursor-pointer transition-colors duration-150"
            >
              آخرین به‌روزرسانی:{' '}
              {formatIranUpdateDisplay(settings.updatedAtIso, settings.updatedDateJalali).fullText}
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
