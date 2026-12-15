import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  HandHeart,
  HeartHandshake,
  Landmark,
  MessageSquareText,
  Search,
  UserCheck,
} from 'lucide-react';
import {
  SERVICE_METADATA,
  formatStatusLabel,
  type ServiceRequestRecord,
  type ServiceType,
} from '../utils/portalLogic';
import { resolveApiUrl } from '../utils/runtimeConfig';

interface EServicesSectionProps {
  onSelectService: (serviceType: ServiceType) => void;
  lastSubmitted: ServiceRequestRecord | null;
}

const SERVICE_CARDS: {
  type: ServiceType;
  icon: typeof UserCheck;
}[] = [
  { type: 'membership', icon: UserCheck },
  { type: 'jehadi_group', icon: HandHeart },
  { type: 'counseling', icon: HeartHandshake },
  { type: 'commander_contact', icon: MessageSquareText },
];

export function EServicesSection({ onSelectService, lastSubmitted }: EServicesSectionProps) {
  const [trackingInput, setTrackingInput] = useState(lastSubmitted?.trackingCode ?? '');
  const [lookupResult, setLookupResult] = useState<ServiceRequestRecord | null>(lastSubmitted);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  useEffect(() => {
    if (lastSubmitted) {
      setTrackingInput(lastSubmitted.trackingCode);
      setLookupResult(lastSubmitted);
      setLookupError(null);
    }
  }, [lastSubmitted]);

  async function handleLookup(e: FormEvent) {
    e.preventDefault();
    const clean = trackingInput.trim();
    if (!clean) {
      setLookupError('لطفاً کد رهگیری را وارد نمایید.');
      setLookupResult(null);
      return;
    }

    setIsChecking(true);
    setLookupError(null);
    try {
      const response = await fetch(resolveApiUrl(`/api/services/${encodeURIComponent(clean)}`));
      const payload = (await response.json()) as { item?: ServiceRequestRecord; error?: string };
      if (!response.ok || !payload.item) {
        setLookupResult(null);
        setLookupError(payload.error ?? 'درخواستی با این کد رهگیری یافت نشد.');
      } else {
        setLookupResult(payload.item);
      }
    } catch {
      setLookupResult(null);
      setLookupError('خطا در برقراری ارتباط با سامانه پیگیری. لطفاً دوباره تلاش کنید.');
    } finally {
      setIsChecking(false);
    }
  }

  return (
    <section id="eservices" aria-label="میز خدمات الکترونیک پایگاه" className="flex flex-col gap-gutter-lg scroll-mt-6">
      <div className="flex items-center justify-between gap-gutter-md border-b-2 border-light-primary pb-gutter-sm">
        <div className="flex items-center gap-gutter-sm">
          <Landmark className="w-6 h-6 text-light-primary shrink-0" aria-hidden="true" />
          <h2 className="font-headline text-headline-lg font-bold text-light-primary">
            میز خدمات الکترونیک
          </h2>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
        {SERVICE_CARDS.map(({ type, icon: Icon }) => {
          const meta = SERVICE_METADATA[type];
          return (
            <button
              key={type}
              type="button"
              onClick={() => onSelectService(type)}
              className="h-full text-right bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm cursor-pointer transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
            >
              <div className="flex flex-col gap-gutter-sm">
                <header className="flex items-center gap-gutter-sm">
                  <Icon className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
                  <h3 className="font-title text-title-md font-semibold text-light-on-surface">
                    {meta.title}
                  </h3>
                </header>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {meta.shortDesc}
                </p>
              </div>
              <span className="font-label text-label-sm font-medium text-light-primary pt-gutter-xs border-t border-light-outline-variant">
                ثبت درخواست غیرحضوری
              </span>
            </button>
          );
        })}
      </div>

      {/* Request Tracking Panel */}
      <div
        id="tracking-panel"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md scroll-mt-6"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h3 className="font-title text-title-md font-semibold text-light-primary">
              سامانه پیگیری وضعیت درخواست‌های ثبت‌شده
            </h3>
            <p className="font-body text-body-md text-light-on-surface-variant">
              کد رهگیری اختصاصی دریافت‌شده هنگام ثبت فرم (مانند{' '}
              <span className="font-mono text-mono-sm text-light-primary" dir="ltr">KNG-1405-XXXXXXXXXX</span>) را وارد کنید تا آخرین وضعیت بررسی پرونده نمایش داده شود.
            </p>
          </div>

          <form onSubmit={handleLookup} className="flex items-center gap-gutter-xs w-full lg:w-auto">
            <label htmlFor="tracking-code-input" className="sr-only">
              کد رهگیری درخواست
            </label>
            <input
              id="tracking-code-input"
              type="text"
              dir="ltr"
              value={trackingInput}
              onChange={(e) => setTrackingInput(e.target.value)}
              placeholder="KNG-1405-XXXXXXXXXX"
              className="flex-1 lg:w-52 bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-mono text-mono-sm text-light-on-surface focus:outline-none focus:border-light-primary"
            />
            <button
              type="submit"
              disabled={isChecking}
              className="inline-flex items-center gap-gutter-xs bg-light-primary hover:bg-light-primary-container text-light-on-primary px-gutter-md py-gutter-xs rounded font-label text-label-sm font-medium cursor-pointer transition-colors duration-150 whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              <span>{isChecking ? 'در حال استعلام...' : 'استعلام وضعیت'}</span>
            </button>
          </form>
        </div>

        {lookupError && (
          <div className="p-gutter-md bg-light-error-container text-light-on-error-container border border-light-outline-variant rounded font-body text-body-md">
            {lookupError}
          </div>
        )}

        {lookupResult && !lookupError && (
          <div className="p-gutter-md bg-light-surface-container-low border border-light-outline-variant rounded flex flex-col gap-gutter-xs">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-xs">
              <div className="flex items-center gap-gutter-xs">
                <CheckCircle2 className="w-4 h-4 text-light-tertiary shrink-0" aria-hidden="true" />
                <span className="font-title text-title-md font-semibold text-light-on-surface">
                  {SERVICE_METADATA[lookupResult.serviceType]?.title ?? 'درخواست ثبت‌شده'} — {lookupResult.fullName}
                </span>
              </div>
              <span className="inline-flex items-center px-gutter-sm py-0.5 bg-light-tertiary text-light-on-tertiary rounded-sm font-label text-label-sm font-medium">
                {formatStatusLabel(lookupResult.status)}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-gutter-md font-label text-label-sm text-light-on-surface-variant tabular-nums">
              <span>
                کد رهگیری:{' '}
                <strong className="font-mono text-mono-sm text-light-primary">{lookupResult.trackingCode}</strong>
              </span>
              <span>تاریخ ثبت: {lookupResult.submittedAtJalali}</span>
            </div>
            <p className="font-body text-body-md text-light-on-surface">
              {lookupResult.unitNote}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
