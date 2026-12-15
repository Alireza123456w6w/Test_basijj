import { useEffect, useState, type FormEvent } from 'react';
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  MapPin,
  Play,
  X,
} from 'lucide-react';
import {
  SERVICE_METADATA,
  getActiveDomesticMessengers,
  parseVideoSource,
  toPersianDigits,
  validateServiceSubmission,
  type NewsArticle,
  type NoticeItem,
  type PhotoGalleryItem,
  type PortalSettings,
  type PublicationItem,
  type ServiceRequestRecord,
  type ServiceType,
  type VideoReportItem,
} from '../utils/portalLogic';
import { resolveApiUrl, resolveAssetUrl } from '../utils/runtimeConfig';

interface ModalShellProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

function ModalShell({ title, onClose, children }: ModalShellProps) {
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-light-on-background/60 flex items-center justify-center p-gutter-md overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-light-primary text-light-on-primary px-gutter-lg py-gutter-sm border-b-2 border-gold-accent flex items-center justify-between gap-gutter-md">
          <h2 className="font-title text-title-md font-semibold text-balance">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پنجره"
            className="inline-flex items-center justify-center w-8 h-8 rounded border border-light-on-primary/30 text-light-on-primary hover:bg-light-primary-container cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <div className="p-gutter-lg max-h-[82vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function ArticleModal({
  article,
  onClose,
}: {
  article: NewsArticle;
  onClose: () => void;
}) {
  return (
    <ModalShell title={article.categoryLabel} onClose={onClose}>
      <article className="flex flex-col gap-gutter-md">
        <figure className="flex flex-col gap-gutter-xs">
          <img
            src={resolveAssetUrl(article.img)}
            alt={article.alt}
            referrerPolicy="no-referrer"
            className="w-full aspect-video object-cover rounded border border-light-outline-variant"
          />
          <figcaption className="font-label text-label-sm text-light-on-surface-variant">
            {article.caption}
          </figcaption>
        </figure>

        <header className="flex flex-col gap-gutter-xs border-b border-light-outline-variant pb-gutter-sm">
          <div className="flex flex-wrap items-center gap-gutter-md font-label text-label-sm text-light-secondary tabular-nums">
            <span>تاریخ انتشار: {article.date}</span>
            <span>نویسنده: {article.author}</span>
            <span>زمان مطالعه: {toPersianDigits(article.readingMinutes)} دقیقه</span>
          </div>
          <h3 className="font-headline text-headline-md font-bold text-light-primary text-balance">
            {article.title}
          </h3>
        </header>

        <div className="max-w-prose flex flex-col gap-gutter-sm font-body text-body-lg text-light-on-surface leading-relaxed">
          {article.body.map((paragraph, index) => (
            <p key={index} className="text-pretty">
              {paragraph}
            </p>
          ))}
        </div>
      </article>
    </ModalShell>
  );
}

export function NoticeModal({
  notice,
  onClose,
  onLaunchService,
}: {
  notice: NoticeItem;
  onClose: () => void;
  onLaunchService: (serviceType: ServiceType) => void;
}) {
  return (
    <ModalShell title={notice.badgeText} onClose={onClose}>
      <div className="flex flex-col gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-secondary tabular-nums">
            تاریخ انتشار: {notice.date}
          </span>
          <h3 className="font-headline text-headline-md font-bold text-light-primary">
            {notice.title}
          </h3>
        </div>

        <p className="font-body text-body-lg text-light-on-surface leading-relaxed">
          {notice.summary}
        </p>

        <dl className="bg-light-surface-container-low border border-light-outline-variant rounded p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-start gap-gutter-sm">
            <Calendar className="w-4 h-4 text-light-primary shrink-0 mt-1" aria-hidden="true" />
            <div>
              <dt className="font-label text-label-sm text-light-on-surface-variant">زمان‌بندی</dt>
              <dd className="font-body text-body-md font-medium text-light-on-surface tabular-nums">
                {notice.schedule}
              </dd>
            </div>
          </div>
          <div className="flex items-start gap-gutter-sm">
            <MapPin className="w-4 h-4 text-light-primary shrink-0 mt-1" aria-hidden="true" />
            <div>
              <dt className="font-label text-label-sm text-light-on-surface-variant">مکان اجرا</dt>
              <dd className="font-body text-body-md font-medium text-light-on-surface">
                {notice.location}
              </dd>
            </div>
          </div>
        </dl>

        {notice.actionServiceType && (
          <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
            <button
              type="button"
              onClick={() => {
                onClose();
                onLaunchService(notice.actionServiceType!);
              }}
              className="inline-flex items-center gap-gutter-xs bg-light-primary hover:bg-light-primary-container text-light-on-primary px-gutter-lg py-gutter-sm rounded font-label text-label-lg font-medium cursor-pointer"
            >
              {notice.actionLabel ?? 'اقدام از طریق میز خدمات'}
            </button>
          </div>
        )}
      </div>
    </ModalShell>
  );
}

export function PhotoLightboxModal({
  gallery,
  onClose,
}: {
  gallery: PhotoGalleryItem;
  onClose: () => void;
}) {
  const [frameIndex, setFrameIndex] = useState(0);
  const frame = gallery.frames[frameIndex] ?? gallery.frames[0];

  return (
    <ModalShell title={gallery.title} onClose={onClose}>
      <div className="flex flex-col gap-gutter-md">
        <div className="bg-light-primary rounded overflow-hidden border border-light-outline-variant">
          <img
            src={resolveAssetUrl(frame.img)}
            alt={frame.caption}
            referrerPolicy="no-referrer"
            className="w-full aspect-[4/3] object-cover"
          />
        </div>
        <p className="font-body text-body-md text-light-on-surface">{frame.caption}</p>
        <div className="flex items-center justify-between pt-gutter-sm border-t border-light-outline-variant">
          <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
            تصویر {toPersianDigits(frameIndex + 1)} از {toPersianDigits(gallery.frames.length)} · {gallery.photographer}
          </span>
          <div className="flex items-center gap-gutter-xs">
            <button
              type="button"
              aria-label="تصویر قبلی"
              onClick={() =>
                setFrameIndex((prev) => (prev - 1 + gallery.frames.length) % gallery.frames.length)
              }
              className="w-8 h-8 inline-flex items-center justify-center rounded border border-light-outline-variant hover:border-light-primary text-light-primary cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="تصویر بعدی"
              onClick={() => setFrameIndex((prev) => (prev + 1) % gallery.frames.length)}
              className="w-8 h-8 inline-flex items-center justify-center rounded border border-light-outline-variant hover:border-light-primary text-light-primary cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </ModalShell>
  );
}

export function VideoPlayerModal({
  video,
  onClose,
}: {
  video: VideoReportItem;
  onClose: () => void;
}) {
  const [selectedChapter, setSelectedChapter] = useState(0);
  const parsedVideo = parseVideoSource(video.aparatUrl ?? '');

  return (
    <ModalShell title={`${video.kindLabel} — ${video.duration}`} onClose={onClose}>
      <div className="flex flex-col gap-gutter-md">
        <div className="relative aspect-video w-full bg-light-primary rounded overflow-hidden border border-light-outline-variant">
          {parsedVideo?.kind === 'aparat' ? (
            <iframe
              src={parsedVideo.embedUrl}
              title={video.title}
              className="w-full h-full border-0"
              allow="autoplay; fullscreen; picture-in-picture"
              loading="lazy"
            />
          ) : parsedVideo?.kind === 'direct_video' ? (
            <video
              src={parsedVideo.src}
              poster={resolveAssetUrl(video.thumbnail)}
              controls
              playsInline
              preload="metadata"
              className="w-full h-full bg-black"
            />
          ) : (
            <>
              <img
                src={resolveAssetUrl(video.thumbnail)}
                alt={video.alt}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover opacity-80"
              />
              <div className="absolute inset-x-0 bottom-0 bg-light-primary/95 text-light-on-primary p-gutter-md border-t-2 border-gold-accent flex items-center justify-between gap-gutter-md">
                <div className="flex items-center gap-gutter-sm">
                  <Play className="w-4 h-4 text-gold-accent fill-current shrink-0" aria-hidden="true" />
                  <span className="font-label text-label-sm">
                    فصل انتخابی: {video.chapters[selectedChapter]?.label}
                  </span>
                </div>
                <span className="font-mono text-mono-sm text-gold-accent tabular-nums">
                  {video.chapters[selectedChapter]?.time}
                </span>
              </div>
            </>
          )}
        </div>

        {parsedVideo?.kind === 'aparat' && (
          <div className="flex items-center justify-between gap-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded px-gutter-md py-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              پخش مستقیم از سرویس آپارات
            </span>
            <a
              href={parsedVideo.watchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-label text-label-sm font-medium text-light-primary hover:text-light-secondary"
            >
              <span>مشاهده در آپارات</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        )}

        <h3 className="font-title text-title-md font-semibold text-light-primary">
          {video.title}
        </h3>
        <p className="font-body text-body-md text-light-on-surface-variant">{video.summary}</p>

        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm font-medium text-light-on-surface">
            فهرست بخش‌های گزارش ویدیویی:
          </span>
          <div className="flex flex-wrap gap-gutter-xs">
            {video.chapters.map((chapter, idx) => (
              <button
                key={chapter.time}
                type="button"
                onClick={() => setSelectedChapter(idx)}
                className={
                  selectedChapter === idx
                    ? 'px-gutter-sm py-1 rounded bg-light-primary text-light-on-primary font-label text-label-sm cursor-pointer'
                    : 'px-gutter-sm py-1 rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:border-light-primary font-label text-label-sm cursor-pointer'
                }
              >
                <span className="tabular-nums">{chapter.time}</span> — {chapter.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-gutter-md bg-light-surface-container-low border border-light-outline-variant rounded">
          <h4 className="font-label text-label-sm font-semibold text-light-primary mb-1">
            متن و خلاصه گفتار:
          </h4>
          <p className="font-body text-body-md text-light-on-surface leading-relaxed">
            {video.transcript}
          </p>
        </div>
      </div>
    </ModalShell>
  );
}

export function PublicationModal({
  publication,
  onClose,
}: {
  publication: PublicationItem;
  onClose: () => void;
}) {
  return (
    <ModalShell title={publication.title} onClose={onClose}>
      <div className="flex flex-col gap-gutter-md">
        <div className="flex flex-col sm:flex-row gap-gutter-md">
          <img
            src={resolveAssetUrl(publication.coverImg)}
            alt={publication.alt}
            className="w-28 h-40 object-cover rounded-sm border border-light-outline-variant shrink-0"
          />
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm font-medium text-light-secondary tabular-nums">
              {publication.issueLabel} · {toPersianDigits(publication.pages)} صفحه
            </span>
            <h3 className="font-headline text-headline-md font-bold text-light-primary">
              {publication.title}
            </h3>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {publication.subtitle}
            </p>
          </div>
        </div>

        <div className="bg-light-surface-container-low border border-light-outline-variant rounded p-gutter-md flex flex-col gap-gutter-xs">
          <h4 className="font-title text-title-md font-semibold text-light-primary">
            سرفصل‌های این شماره:
          </h4>
          <ul className="list-disc pr-5 flex flex-col gap-gutter-xs font-body text-body-md text-light-on-surface">
            {publication.highlights.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>

        <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
          <a
            href={resolveApiUrl(`/api/publications/${publication.id}/pdf`)}
            download={publication.pdfFileName}
            className="inline-flex items-center gap-gutter-xs bg-light-primary hover:bg-light-primary-container text-light-on-primary px-gutter-lg py-gutter-sm rounded font-label text-label-lg font-medium"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>دریافت نسخه کامل PDF</span>
          </a>
        </div>
      </div>
    </ModalShell>
  );
}

export function ChannelsModal({
  settings,
  onClose,
}: {
  settings: PortalSettings;
  onClose: () => void;
}) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const channels = getActiveDomesticMessengers(settings);

  function copyHandle(handle: string) {
    navigator.clipboard?.writeText(handle).catch(() => {});
    setCopiedId(handle);
    window.setTimeout(() => setCopiedId(null), 1800);
  }

  return (
    <ModalShell title="شبکه‌های رسمی اطلاع‌رسانی پایگاه" onClose={onClose}>
      <div className="flex flex-col gap-gutter-md">
        <p className="font-body text-body-md text-light-on-surface-variant">
          برای دریافت فوری اطلاعیه‌ها و گزارش‌های تصویری پایگاه مقاومت بسیج شهید دستغیب کنگاور، شناسه‌های رسمی زیر را در پیام‌رسان‌های داخلی دنبال فرمایید:
        </p>
        {channels.length === 0 ? (
          <div className="p-gutter-md border border-light-outline-variant rounded bg-light-surface text-center font-body text-body-md text-light-on-surface-variant">
            در حال حاضر شناسه‌ای برای پیام‌رسان‌های داخلی ثبت نشده است.
          </div>
        ) : (
          <div className="flex flex-col divide-y divide-light-outline-variant border border-light-outline-variant rounded">
            {channels.map((ch) => (
              <div
                key={ch.key}
                className="p-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm bg-light-surface"
              >
                <div className="flex flex-col gap-0.5">
                  <span className="font-title text-title-md font-semibold text-light-primary">
                    {ch.name}
                  </span>
                  <span className="font-body text-body-md text-light-on-surface-variant">
                    {ch.desc}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => copyHandle(ch.handle)}
                  className="inline-flex items-center gap-gutter-xs px-gutter-sm py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary font-mono text-mono-sm text-light-primary cursor-pointer"
                >
                  {copiedId === ch.handle ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-light-tertiary" aria-hidden="true" />
                      <span>کپی شد</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span dir="ltr">{ch.handle}</span>
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </ModalShell>
  );
}

export function ServiceRequestModal({
  serviceType,
  onClose,
  onSubmitted,
}: {
  serviceType: ServiceType;
  onClose: () => void;
  onSubmitted: (record: ServiceRequestRecord) => void;
}) {
  const meta = SERVICE_METADATA[serviceType];
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [ageGroup, setAgeGroup] = useState('جوانان (۱۸ تا ۳۰ سال)');
  const [address, setAddress] = useState('');
  const [details, setDetails] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<ServiceRequestRecord | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    const localCheck = validateServiceSubmission({
      serviceType,
      fullName,
      phone,
      nationalId,
      ageGroup,
      address,
      details,
    });

    if (!localCheck.valid) {
      setFieldErrors(localCheck.errors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);
    try {
      const response = await fetch(resolveApiUrl('/api/services'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(localCheck.sanitized),
      });
      const payload = (await response.json()) as {
        item?: ServiceRequestRecord;
        error?: string;
        errors?: Record<string, string>;
      };

      if (!response.ok || !payload.item) {
        if (payload.errors) setFieldErrors(payload.errors);
        setSubmitError(payload.error ?? 'خطا در ثبت درخواست. لطفاً اطلاعات را بررسی کنید.');
        return;
      }

      setReceipt(payload.item);
      onSubmitted(payload.item);
    } catch {
      setSubmitError('ارتباط با سرور میز خدمات برقرار نشد. لطفاً دوباره تلاش کنید.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <ModalShell title={meta.title} onClose={onClose}>
      {receipt ? (
        <div className="flex flex-col gap-gutter-md">
          <div className="p-gutter-md bg-light-surface-container-low border border-light-outline-variant rounded flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm font-semibold text-light-tertiary">
              درخواست شما با موفقیت ثبت شد
            </span>
            <h3 className="font-headline text-headline-md font-bold text-light-primary">
              کد رهگیری: <span className="font-mono">{receipt.trackingCode}</span>
            </h3>
            <p className="font-body text-body-md text-light-on-surface">{receipt.unitNote}</p>
          </div>
          <div className="flex items-center justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={onClose}
              className="bg-light-primary hover:bg-light-primary-container text-light-on-primary px-gutter-lg py-gutter-sm rounded font-label text-label-lg font-medium cursor-pointer"
            >
              بستن و بازگشت به پورتال
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" noValidate>
          <p className="font-body text-body-md text-light-on-surface-variant">{meta.shortDesc}</p>

          {submitError && (
            <div className="p-gutter-sm bg-light-error-container text-light-on-error-container rounded border border-light-outline-variant font-body text-body-md">
              {submitError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="svc-fullName" className="font-label text-label-sm font-medium text-light-on-surface">
                نام و نام خانوادگی *
              </label>
              <input
                id="svc-fullName"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="مثال: علیرضا محمدی"
                className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
              />
              {fieldErrors.fullName && (
                <span className="font-label text-label-sm text-light-error">{fieldErrors.fullName}</span>
              )}
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="svc-phone" className="font-label text-label-sm font-medium text-light-on-surface">
                شماره تلفن همراه *
              </label>
              <input
                id="svc-phone"
                type="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="09181234567"
                className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-mono text-mono-sm text-light-on-surface focus:outline-none focus:border-light-primary"
              />
              {fieldErrors.phone && (
                <span className="font-label text-label-sm text-light-error">{fieldErrors.phone}</span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="svc-nationalId" className="font-label text-label-sm font-medium text-light-on-surface">
                کد ملی {meta.requiresNationalId ? '*' : '(اختیاری)'}
              </label>
              <input
                id="svc-nationalId"
                type="text"
                dir="ltr"
                value={nationalId}
                onChange={(e) => setNationalId(e.target.value)}
                placeholder="0013520849"
                className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-mono text-mono-sm text-light-on-surface focus:outline-none focus:border-light-primary"
              />
              {fieldErrors.nationalId && (
                <span className="font-label text-label-sm text-light-error">{fieldErrors.nationalId}</span>
              )}
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="svc-ageGroup" className="font-label text-label-sm font-medium text-light-on-surface">
                رده سنی
              </label>
              <select
                id="svc-ageGroup"
                value={ageGroup}
                onChange={(e) => setAgeGroup(e.target.value)}
                className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
              >
                <option value="نوجوانان (۱۲ تا ۱۷ سال)">نوجوانان (۱۲ تا ۱۷ سال)</option>
                <option value="جوانان (۱۸ تا ۳۰ سال)">جوانان (۱۸ تا ۳۰ سال)</option>
                <option value="بزرگسالان (۳۱ تا ۵۰ سال)">بزرگسالان (۳۱ تا ۵۰ سال)</option>
                <option value="پیشکسوتان (بالای ۵۰ سال)">پیشکسوتان (بالای ۵۰ سال)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="svc-address" className="font-label text-label-sm font-medium text-light-on-surface">
              نشانی در محله شهید دستغیب کنگاور (اختیاری)
            </label>
            <input
              id="svc-address"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="خیابان، کوچه، پلاک"
              className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            />
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="svc-details" className="font-label text-label-sm font-medium text-light-on-surface">
              {meta.detailLabel} {meta.requiresDetails ? '*' : ''}
            </label>
            <textarea
              id="svc-details"
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder={meta.detailPlaceholder}
              className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            />
            {fieldErrors.details && (
              <span className="font-label text-label-sm text-light-error">{fieldErrors.details}</span>
            )}
          </div>

          <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
            <button
              type="button"
              onClick={onClose}
              className="px-gutter-md py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface font-label text-label-lg cursor-pointer"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="bg-light-primary hover:bg-light-primary-container text-light-on-primary px-gutter-lg py-gutter-xs rounded font-label text-label-lg font-medium cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? 'در حال ثبت...' : 'ثبت درخواست'}
            </button>
          </div>
        </form>
      )}
    </ModalShell>
  );
}
