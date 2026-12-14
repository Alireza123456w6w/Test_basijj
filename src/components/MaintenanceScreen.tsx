import { Construction } from 'lucide-react';
import { PORTAL_IMAGES } from '../utils/portalLogic';
import { resolveAssetUrl } from '../utils/runtimeConfig';

interface MaintenanceScreenProps {
  siteTitle: string;
  onOpenAdmin: () => void;
}

export function MaintenanceScreen({ siteTitle, onOpenAdmin }: MaintenanceScreenProps) {
  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <div className="flex-1 flex items-center justify-center p-gutter-md sm:p-gutter-lg">
        <div className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden text-center">
          <div className="bg-light-primary px-gutter-lg py-gutter-xl flex flex-col items-center gap-gutter-sm border-b-2 border-gold-accent">
            <img
              src={resolveAssetUrl(PORTAL_IMAGES.emblem)}
              alt={`نشان ${siteTitle}`}
              className="w-16 h-16 object-contain rounded-full bg-light-surface-bright"
            />
            <h1 className="font-title text-title-lg font-semibold text-light-on-primary">{siteTitle}</h1>
          </div>
          <div className="p-gutter-xl flex flex-col items-center gap-gutter-md">
            <Construction className="w-10 h-10 text-light-secondary" aria-hidden="true" />
            <p className="font-title text-title-md font-semibold">سایت در حال بروزرسانی است</p>
            <p className="font-body text-body-md text-light-on-surface-variant leading-8 text-pretty">
              هم‌اکنون بخش‌های درگاه در دست بازسازی و به‌روزرسانی است. لطفاً پس از مدتی کوتاه دوباره سر بزنید؛
              به‌زودی با امکانات تازه در خدمت شما هستیم.
            </p>
            <p className="font-label text-label-sm text-light-on-surface-variant/70">
              درگاه پایگاه مقاومت بسیج شهید دستغیب کنگاور
            </p>
          </div>
        </div>
      </div>
      <div className="py-gutter-md px-gutter-lg flex items-center justify-center">
        <button
          type="button"
          onClick={onOpenAdmin}
          className="font-label text-label-sm text-light-on-surface-variant/60 hover:text-light-primary transition-colors cursor-pointer"
        >
          ورود مدیر
        </button>
      </div>
    </div>
  );
}
