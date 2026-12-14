import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowRight,
  Check,
  Database,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Lock,
  LogOut,
  Megaphone,
  Pencil,
  Plus,
  Settings,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import {
  PORTAL_IMAGES,
  SERVICE_METADATA,
  formatStatusLabel,
  toPersianDigits,
  type AdminAuditEntry,
  type MediaUploadRecord,
  type NewsArticle,
  type NewsCategory,
  type NoticeBadgeVariant,
  type NoticeItem,
  type PortalSettings,
  type RequestStatus,
  type ServiceRequestRecord,
  type ServiceType,
} from '../utils/portalLogic';
import { resolveApiUrl, resolveAssetUrl } from '../utils/runtimeConfig';

type AdminTab = 'news' | 'notices' | 'services' | 'settings' | 'cloudflare';

interface AdminStatusPayload {
  initialized: boolean;
  envLocked: boolean;
  rateLimitedSeconds: number;
  d1Bound: boolean;
  r2Bound: boolean;
}

interface AdminOverviewPayload {
  news: NewsArticle[];
  notices: NoticeItem[];
  settings: PortalSettings;
  requests: ServiceRequestRecord[];
  media: MediaUploadRecord[];
  auditLogs: AdminAuditEntry[];
  capabilities: { d1Bound: boolean; r2Bound: boolean };
}

interface AdminPortalViewProps {
  adminToken: string | null;
  onTokenChange: (token: string | null) => void;
  onExitAdmin: () => void;
  onPortalMutated: () => Promise<void>;
}

const PRESET_IMAGES: { label: string; value: string }[] = [
  { label: 'تصویر ویژه یادواره و همایش پایگاه', value: PORTAL_IMAGES.heroCommemoration },
  { label: 'تصویر فعالیت جهادی و مواسات', value: PORTAL_IMAGES.jehadiAid },
  { label: 'تصویر کانون فرهنگی و کتابخانه', value: PORTAL_IMAGES.culturalLibrary },
  { label: 'تصویر گلزار شهدا و ایثارگران', value: PORTAL_IMAGES.martyrsMemorial },
  { label: 'تصویر جلد نشریه پایگاه', value: PORTAL_IMAGES.pubCover },
];

export function AdminPortalView({
  adminToken,
  onTokenChange,
  onExitAdmin,
  onPortalMutated,
}: AdminPortalViewProps) {
  const [status, setStatus] = useState<AdminStatusPayload | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [authPassword, setAuthPassword] = useState('');
  const [authConfirm, setAuthConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('news');
  const [overview, setOverview] = useState<AdminOverviewPayload | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // News editor state
  const [editingNewsId, setEditingNewsId] = useState<string | null>(null);
  const [showNewsForm, setShowNewsForm] = useState(false);
  const [newsTitle, setNewsTitle] = useState('');
  const [newsCategory, setNewsCategory] = useState<Exclude<NewsCategory, 'all'>>('jehadi');
  const [newsDate, setNewsDate] = useState('۱۴۰۵/۰۹/۲۴');
  const [newsAuthor, setNewsAuthor] = useState('روابط عمومی پایگاه شهید دستغیب');
  const [newsReadMin, setNewsReadMin] = useState(3);
  const [newsImg, setNewsImg] = useState(PORTAL_IMAGES.heroCommemoration);
  const [newsCaption, setNewsCaption] = useState('');
  const [newsSummary, setNewsSummary] = useState('');
  const [newsBodyText, setNewsBodyText] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [savingNews, setSavingNews] = useState(false);

  // Notice editor state
  const [editingNoticeId, setEditingNoticeId] = useState<string | null>(null);
  const [showNoticeForm, setShowNoticeForm] = useState(false);
  const [noticeBadge, setNoticeBadge] = useState('اطلاعیه جدید');
  const [noticeVariant, setNoticeVariant] = useState<NoticeBadgeVariant>('important');
  const [noticeDate, setNoticeDate] = useState('۱۴۰۵/۰۹/۲۴');
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeSummary, setNoticeSummary] = useState('');
  const [noticeLocation, setNoticeLocation] = useState('محله شهید دستغیب کنگاور — مسجد پایگاه');
  const [noticeSchedule, setNoticeSchedule] = useState('');
  const [noticeServiceType, setNoticeServiceType] = useState<ServiceType | ''>('');
  const [noticeActionLabel, setNoticeActionLabel] = useState('');
  const [savingNotice, setSavingNotice] = useState(false);

  // Service request edits map
  const [serviceDrafts, setServiceDrafts] = useState<Record<string, { status: RequestStatus; unitNote: string }>>({});
  const [savingServiceCode, setSavingServiceCode] = useState<string | null>(null);

  // Portal settings draft
  const [settingsDraft, setSettingsDraft] = useState<PortalSettings | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  // Change password state
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [newPassConfirm, setNewPassConfirm] = useState('');
  const [changingPass, setChangingPass] = useState(false);

  async function fetchStatus() {
    setStatusError(null);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/status'));
      const data = (await res.json()) as AdminStatusPayload & { error?: string };
      if (!res.ok) {
        setStatusError(data.error ?? 'امکان بررسی وضعیت امنیتی سرور وجود ندارد.');
        return;
      }
      setStatus(data);
    } catch {
      setStatusError('ارتباط با سرور مدیریت برقرار نشد.');
    }
  }

  async function fetchOverview(token: string) {
    setLoadingOverview(true);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/overview'), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onTokenChange(null);
        setAuthError('نشست مدیریت منقضی شده است. لطفاً دوباره وارد شوید.');
        return;
      }
      const data = (await res.json()) as AdminOverviewPayload & { error?: string };
      if (!res.ok) {
        setBannerMsg({ type: 'err', text: data.error ?? 'خطا در دریافت اطلاعات مدیریت.' });
        return;
      }
      setOverview(data);
      setSettingsDraft(data.settings);
      const drafts: Record<string, { status: RequestStatus; unitNote: string }> = {};
      for (const req of data.requests) {
        drafts[req.trackingCode] = { status: req.status, unitNote: req.unitNote };
      }
      setServiceDrafts(drafts);
    } catch {
      setBannerMsg({ type: 'err', text: 'خطا در برقراری ارتباط با سرور مدیریت.' });
    } finally {
      setLoadingOverview(false);
    }
  }

  useEffect(() => {
    fetchStatus();
  }, []);

  useEffect(() => {
    if (adminToken) {
      fetchOverview(adminToken);
    }
  }, [adminToken]);

  async function handleSetupSubmit(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    if (authPassword !== authConfirm) {
      setAuthError('رمز عبور و تکرار آن یکسان نیستند.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/setup'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: authPassword }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error ?? 'خطا در تنظیم رمز عبور اولیه.');
        fetchStatus();
        return;
      }
      setAuthPassword('');
      setAuthConfirm('');
      onTokenChange(data.token);
      setBannerMsg({ type: 'ok', text: 'رمز عبور امن مدیریت با موفقیت ثبت شد و نشست شما فعال گردید.' });
    } catch {
      setAuthError('خطا در ارتباط با سرور.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleLoginSubmit(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    if (!authPassword.trim()) {
      setAuthError('لطفاً رمز عبور مدیریت را وارد نمایید.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: authPassword }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        if (res.status === 409) {
          // سرور هنوز رمز اولیه ندارد؛ وضعیت تازه‌سازی می‌شود تا فرم راه‌اندازی اولیه نمایش یابد.
          await fetchStatus();
          setAuthPassword('');
          setAuthError(data.error ?? 'هنوز رمز عبور مدیریت تعریف نشده است؛ فرم راه‌اندازی اولیه نمایش داده شد.');
          return;
        }
        setAuthError(data.error ?? 'ورود ناموفق بود.');
        return;
      }
      setAuthPassword('');
      onTokenChange(data.token);
      setBannerMsg(null);
    } catch {
      setAuthError('خطا در ارتباط با سرور.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleLogout() {
    if (adminToken) {
      try {
        await fetch(resolveApiUrl('/api/admin/logout'), {
          method: 'POST',
          headers: { Authorization: `Bearer ${adminToken}` },
        });
      } catch {
        // Clear local memory token regardless
      }
    }
    onTokenChange(null);
    setOverview(null);
    setBannerMsg(null);
  }

  function startNewNews() {
    setEditingNewsId(null);
    setNewsTitle('');
    setNewsCategory('jehadi');
    setNewsDate(settingsDraft?.updatedDateJalali ?? '۱۴۰۵/۰۹/۲۴');
    setNewsAuthor('روابط عمومی پایگاه شهید دستغیب');
    setNewsReadMin(3);
    setNewsImg(PORTAL_IMAGES.heroCommemoration);
    setNewsCaption('');
    setNewsSummary('');
    setNewsBodyText('');
    setShowNewsForm(true);
  }

  function startEditNews(article: NewsArticle) {
    setEditingNewsId(article.id);
    setNewsTitle(article.title);
    setNewsCategory(article.category);
    setNewsDate(article.date);
    setNewsAuthor(article.author);
    setNewsReadMin(article.readingMinutes);
    setNewsImg(article.img);
    setNewsCaption(article.caption);
    setNewsSummary(article.summary);
    setNewsBodyText(article.body.join('\n\n'));
    setShowNewsForm(true);
  }

  async function handleImageFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !adminToken) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setBannerMsg({ type: 'err', text: 'تنها فرمت‌های تصویر JPG، PNG و WebP پشتیبانی می‌شوند.' });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setBannerMsg({ type: 'err', text: 'حجم تصویر باید کمتر از ۲ مگابایت باشد.' });
      return;
    }

    setUploadingImage(true);
    setBannerMsg(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(new Error('read failed'));
        reader.readAsDataURL(file);
      });

      const res = await fetch(resolveApiUrl('/api/admin/media'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          filename: file.name,
          contentType: file.type,
          dataBase64: dataUrl,
        }),
      });
      const data = (await res.json()) as { item?: MediaUploadRecord; error?: string };
      if (!res.ok || !data.item) {
        setBannerMsg({ type: 'err', text: data.error ?? 'خطا در بارگذاری تصویر.' });
        return;
      }
      setNewsImg(data.item.url);
      setBannerMsg({ type: 'ok', text: `تصویر ${data.item.key} با موفقیت بارگذاری شد و در پست انتخاب گردید.` });
      await fetchOverview(adminToken);
    } catch {
      setBannerMsg({ type: 'err', text: 'خطا در ارسال فایل تصویر به سرور.' });
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleSaveNews(e: FormEvent) {
    e.preventDefault();
    if (!adminToken) return;
    setSavingNews(true);
    setBannerMsg(null);

    const paragraphs = newsBodyText
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean);

    const payload = {
      title: newsTitle,
      category: newsCategory,
      date: newsDate,
      author: newsAuthor,
      readingMinutes: newsReadMin,
      img: newsImg,
      alt: newsCaption || newsTitle,
      caption: newsCaption || newsTitle,
      summary: newsSummary,
      body: paragraphs,
    };

    try {
      const url = editingNewsId
        ? resolveApiUrl(`/api/admin/news/${encodeURIComponent(editingNewsId)}`)
        : resolveApiUrl('/api/admin/news');
      const res = await fetch(url, {
        method: editingNewsId ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { item?: NewsArticle; error?: string; errors?: Record<string, string> };
      if (!res.ok) {
        const firstErr = data.errors ? Object.values(data.errors)[0] : undefined;
        setBannerMsg({ type: 'err', text: firstErr ?? data.error ?? 'خطا در ذخیره خبر.' });
        return;
      }
      setShowNewsForm(false);
      setEditingNewsId(null);
      setBannerMsg({
        type: 'ok',
        text: editingNewsId ? 'خبر با موفقیت ویرایش و منتشر شد.' : 'خبر جدید با موفقیت در درگاه منتشر شد.',
      });
      await fetchOverview(adminToken);
      await onPortalMutated();
    } catch {
      setBannerMsg({ type: 'err', text: 'خطا در ارتباط با سرور.' });
    } finally {
      setSavingNews(false);
    }
  }

  async function handleDeleteNews(id: string) {
    if (!adminToken) return;
    setBannerMsg(null);
    try {
      const res = await fetch(resolveApiUrl(`/api/admin/news/${encodeURIComponent(id)}`), {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!res.ok) {
        setBannerMsg({ type: 'err', text: 'حذف خبر انجام نشد.' });
        return;
      }
      setBannerMsg({ type: 'ok', text: 'خبر مورد نظر حذف شد.' });
      await fetchOverview(adminToken);
      await onPortalMutated();
    } catch {
      setBannerMsg({ type: 'err', text: 'خطا در ارتباط با سرور.' });
    }
  }

  function startNewNotice() {
    setEditingNoticeId(null);
    setNoticeBadge('اطلاعیه مهم');
    setNoticeVariant('important');
    setNoticeDate(settingsDraft?.updatedDateJalali ?? '۱۴۰۵/۰۹/۲۴');
    setNoticeTitle('');
    setNoticeSummary('');
    setNoticeLocation('محله شهید دستغیب کنگاور — شبستان مسجد پایگاه');
    setNoticeSchedule('');
    setNoticeServiceType('');
    setNoticeActionLabel('');
    setShowNoticeForm(true);
  }

  function startEditNotice(notice: NoticeItem) {
    setEditingNoticeId(notice.id);
    setNoticeBadge(notice.badgeText);
    setNoticeVariant(notice.variant);
    setNoticeDate(notice.date);
    setNoticeTitle(notice.title);
    setNoticeSummary(notice.summary);
    setNoticeLocation(notice.location);
    setNoticeSchedule(notice.schedule);
    setNoticeServiceType(notice.actionServiceType ?? '');
    setNoticeActionLabel(notice.actionLabel ?? '');
    setShowNoticeForm(true);
  }

  async function handleSaveNotice(e: FormEvent) {
    e.preventDefault();
    if (!adminToken) return;
    setSavingNotice(true);
    setBannerMsg(null);

    try {
      const url = editingNoticeId
        ? resolveApiUrl(`/api/admin/notices/${encodeURIComponent(editingNoticeId)}`)
        : resolveApiUrl('/api/admin/notices');
      const res = await fetch(url, {
        method: editingNoticeId ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          badgeText: noticeBadge,
          variant: noticeVariant,
          date: noticeDate,
          title: noticeTitle,
          summary: noticeSummary,
          location: noticeLocation,
          schedule: noticeSchedule,
          actionServiceType: noticeServiceType || undefined,
          actionLabel: noticeServiceType ? noticeActionLabel : undefined,
        }),
      });
      const data = (await res.json()) as { error?: string; errors?: Record<string, string> };
      if (!res.ok) {
        const firstErr = data.errors ? Object.values(data.errors)[0] : undefined;
        setBannerMsg({ type: 'err', text: firstErr ?? data.error ?? 'خطا در ذخیره اطلاعیه.' });
        return;
      }
      setShowNoticeForm(false);
      setEditingNoticeId(null);
      setBannerMsg({ type: 'ok', text: 'اطلاعیه با موفقیت ذخیره شد.' });
      await fetchOverview(adminToken);
      await onPortalMutated();
    } catch {
      setBannerMsg({ type: 'err', text: 'خطا در ارتباط با سرور.' });
    } finally {
      setSavingNotice(false);
    }
  }

  async function handleDeleteNotice(id: string) {
    if (!adminToken) return;
    try {
      const res = await fetch(resolveApiUrl(`/api/admin/notices/${encodeURIComponent(id)}`), {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.ok) {
        setBannerMsg({ type: 'ok', text: 'اطلاعیه حذف شد.' });
        await fetchOverview(adminToken);
        await onPortalMutated();
      }
    } catch {
      setBannerMsg({ type: 'err', text: 'خطا در حذف اطلاعیه.' });
    }
  }

  async function handleSaveServiceStatus(trackingCode: string) {
    if (!adminToken) return;
    const draft = serviceDrafts[trackingCode];
    if (!draft) return;
    setSavingServiceCode(trackingCode);
    setBannerMsg(null);
    try {
      const res = await fetch(resolveApiUrl(`/api/admin/services/${encodeURIComponent(trackingCode)}`), {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(draft),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBannerMsg({ type: 'err', text: data.error ?? 'خطا در به‌روزرسانی پرونده.' });
        return;
      }
      setBannerMsg({ type: 'ok', text: `وضعیت پرونده ${trackingCode} به‌روزرسانی شد.` });
      await fetchOverview(adminToken);
    } catch {
      setBannerMsg({ type: 'err', text: 'خطا در ارتباط با سرور.' });
    } finally {
      setSavingServiceCode(null);
    }
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    if (!adminToken || !settingsDraft) return;
    setSavingSettings(true);
    setBannerMsg(null);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/settings'), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(settingsDraft),
      });
      const data = (await res.json()) as { settings?: PortalSettings; error?: string; errors?: Record<string, string> };
      if (!res.ok || !data.settings) {
        const firstErr = data.errors ? Object.values(data.errors)[0] : undefined;
        setBannerMsg({ type: 'err', text: firstErr ?? data.error ?? 'خطا در ذخیره تنظیمات.' });
        return;
      }
      setSettingsDraft(data.settings);
      setBannerMsg({ type: 'ok', text: 'تنظیمات عمومی درگاه با موفقیت ذخیره و اعمال شد.' });
      await fetchOverview(adminToken);
      await onPortalMutated();
    } catch {
      setBannerMsg({ type: 'err', text: 'خطا در ارتباط با سرور.' });
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    if (!adminToken) return;
    if (newPass !== newPassConfirm) {
      setBannerMsg({ type: 'err', text: 'رمز عبور جدید و تکرار آن یکسان نیستند.' });
      return;
    }
    setChangingPass(true);
    setBannerMsg(null);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/password'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ currentPassword: currentPass, newPassword: newPass }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBannerMsg({ type: 'err', text: data.error ?? 'خطا در تغییر رمز عبور.' });
        return;
      }
      setCurrentPass('');
      setNewPass('');
      setNewPassConfirm('');
      setBannerMsg({ type: 'ok', text: 'رمز عبور مدیریت با موفقیت تغییر یافت.' });
      await fetchOverview(adminToken);
    } catch {
      setBannerMsg({ type: 'err', text: 'خطا در ارتباط با سرور.' });
    } finally {
      setChangingPass(false);
    }
  }

  function toggleFeaturedNews(newsId: string) {
    if (!settingsDraft) return;
    const exists = settingsDraft.featuredNewsIds.includes(newsId);
    const next = exists
      ? settingsDraft.featuredNewsIds.filter((id) => id !== newsId)
      : [...settingsDraft.featuredNewsIds, newsId].slice(0, 3);
    setSettingsDraft({ ...settingsDraft, featuredNewsIds: next });
  }

  // ==================== AUTH GATE VIEW ====================
  if (!adminToken) {
    return (
      <div className="min-h-screen bg-light-surface text-light-on-surface flex flex-col">
        <header className="bg-light-primary text-light-on-primary border-b-2 border-gold-accent">
          <div className="max-w-6xl mx-auto px-gutter-md sm:px-gutter-lg py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <ShieldCheck className="w-6 h-6 text-gold-accent shrink-0" aria-hidden="true" />
              <h1 className="font-headline text-headline-md font-bold">
                بخش مدیریت امنیتی درگاه پایگاه مقاومت بسیج شهید دستغیب کنگاور
              </h1>
            </div>
            <button
              type="button"
              onClick={onExitAdmin}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded border border-light-on-primary/30 hover:bg-light-primary-container font-label text-label-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
              <span>بازگشت به درگاه عمومی</span>
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-gutter-md sm:p-gutter-xl">
          <div className="w-full max-w-lg bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
            <div className="bg-light-primary text-light-on-primary px-gutter-lg py-gutter-md border-b-2 border-gold-accent flex items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                <Lock className="w-5 h-5 text-gold-accent shrink-0" aria-hidden="true" />
                <h2 className="font-title text-title-lg font-semibold">
                  {status && !status.initialized ? 'راه‌اندازی اولیه رمز عبور مدیریت' : 'احراز هویت مدیر درگاه'}
                </h2>
              </div>
              <span className="font-label text-label-sm text-gold-accent">حفاظت PBKDF2 + HMAC</span>
            </div>

            <div className="p-gutter-lg flex flex-col gap-gutter-md">
              {statusError && (
                <div className="p-gutter-md bg-light-error-container text-light-on-error-container rounded border border-light-outline-variant font-body text-body-md">
                  {statusError}
                </div>
              )}

              {!status && !statusError && (
                <p className="font-body text-body-md text-light-on-surface-variant">
                  در حال بررسی وضعیت امنیتی سرور...
                </p>
              )}

              {status && !status.initialized && (
                <form onSubmit={handleSetupSubmit} className="flex flex-col gap-gutter-md">
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    برای نخستین ورود، یک رمز عبور قوی انتخاب کنید. این رمز تنها به‌صورت هش رمزنگاری‌شده در سرور ذخیره می‌شود و این فرم پس از ثبت قفل خواهد شد.
                  </p>

                  {authError && (
                    <div className="p-gutter-sm bg-light-error-container text-light-on-error-container rounded border border-light-outline-variant font-body text-body-md">
                      {authError}
                    </div>
                  )}

                  <div className="flex flex-col gap-gutter-xs">
                    <label htmlFor="admin-setup-pass" className="font-label text-label-sm font-medium text-light-on-surface">
                      رمز عبور جدید (حداقل ۱۰ کاراکتر شامل حروف انگلیسی و عدد)
                    </label>
                    <div className="relative">
                      <input
                        id="admin-setup-pass"
                        type={showPassword ? 'text' : 'password'}
                        dir="ltr"
                        value={authPassword}
                        onChange={(e) => setAuthPassword(e.target.value)}
                        placeholder="مثال: Kangavar1405Basij"
                        className="w-full bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-on-surface focus:outline-none focus:border-light-primary"
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? 'پنهان کردن رمز' : 'نمایش رمز'}
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-light-on-surface-variant hover:text-light-primary p-1 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-gutter-xs">
                    <label htmlFor="admin-setup-confirm" className="font-label text-label-sm font-medium text-light-on-surface">
                      تکرار رمز عبور
                    </label>
                    <input
                      id="admin-setup-confirm"
                      type={showPassword ? 'text' : 'password'}
                      dir="ltr"
                      value={authConfirm}
                      onChange={(e) => setAuthConfirm(e.target.value)}
                      className="w-full bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-on-surface focus:outline-none focus:border-light-primary"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full bg-light-primary hover:bg-light-primary-container text-light-on-primary px-gutter-lg py-gutter-sm rounded font-label text-label-lg font-medium cursor-pointer disabled:opacity-60"
                  >
                    {authBusy ? 'در حال ثبت رمز امنیتی...' : 'ثبت رمز عبور و ورود به پنل مدیریت'}
                  </button>
                </form>
              )}

              {status && status.initialized && (
                <form onSubmit={handleLoginSubmit} className="flex flex-col gap-gutter-md">
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    برای دسترسی به مدیریت اخبار، اطلاعیه‌ها، میز خدمات و تنظیمات پایگاه، رمز عبور مدیریت را وارد نمایید.
                  </p>

                  {authError && (
                    <div className="p-gutter-sm bg-light-error-container text-light-on-error-container rounded border border-light-outline-variant font-body text-body-md">
                      {authError}
                    </div>
                  )}

                  <div className="flex flex-col gap-gutter-xs">
                    <label htmlFor="admin-login-pass" className="font-label text-label-sm font-medium text-light-on-surface">
                      رمز عبور مدیریت
                    </label>
                    <div className="relative">
                      <input
                        id="admin-login-pass"
                        type={showPassword ? 'text' : 'password'}
                        dir="ltr"
                        value={authPassword}
                        onChange={(e) => setAuthPassword(e.target.value)}
                        placeholder="رمز عبور را وارد کنید"
                        className="w-full bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-on-surface focus:outline-none focus:border-light-primary"
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? 'پنهان کردن رمز' : 'نمایش رمز'}
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-light-on-surface-variant hover:text-light-primary p-1 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full bg-light-primary hover:bg-light-primary-container text-light-on-primary px-gutter-lg py-gutter-sm rounded font-label text-label-lg font-medium cursor-pointer disabled:opacity-60"
                  >
                    {authBusy ? 'در حال احراز هویت...' : 'ورود امن به پنل مدیریت'}
                  </button>
                </form>
              )}

              <div className="pt-gutter-sm border-t border-light-outline-variant text-light-on-surface-variant font-label text-label-sm flex flex-wrap items-center justify-between gap-gutter-xs">
                <span>حداکثر ۵ تلاش ناموفق · قفل خودکار ۱۵ دقیقه‌ای</span>
                <span>نشست کوتاه‌مدت در حافظه</span>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // ==================== AUTHENTICATED WORKSPACE ====================
  const tabs: { key: AdminTab; label: string; icon: typeof FileText }[] = [
    { key: 'news', label: 'اخبار و پست‌ها', icon: FileText },
    { key: 'notices', label: 'اطلاعیه‌های فوری', icon: Megaphone },
    { key: 'services', label: 'پرونده‌های میز خدمات', icon: Users },
    { key: 'settings', label: 'تنظیمات و امنیت', icon: Settings },
    { key: 'cloudflare', label: 'اتصال D1 و R2', icon: Database },
  ];

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface flex flex-col">
      <header className="bg-light-primary text-light-on-primary border-b-2 border-gold-accent">
        <div className="max-w-7xl mx-auto px-gutter-md sm:px-gutter-lg py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <ShieldCheck className="w-6 h-6 text-gold-accent shrink-0" aria-hidden="true" />
            <div className="flex flex-col">
              <h1 className="font-headline text-headline-md font-bold">
                منوی مدیریت درگاه پایگاه شهید دستغیب کنگاور
              </h1>
              <span className="font-label text-label-sm text-light-on-primary/80">
                انتشار محتوا، پیگیری درخواست‌های محله و تنظیمات امنیتی
              </span>
            </div>
          </div>

          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={onExitAdmin}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded border border-light-on-primary/30 hover:bg-light-primary-container font-label text-label-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
              <span>مشاهده سایت</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-secondary hover:bg-light-secondary-container hover:text-light-on-secondary-container text-light-on-secondary font-label text-label-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>خروج امن</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg flex flex-col gap-gutter-lg">
        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label="بخش‌های منوی مدیریت"
          className="flex flex-wrap items-center gap-gutter-xs border-b border-light-outline-variant pb-gutter-xs"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.key)}
                className={
                  active
                    ? 'inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg font-medium whitespace-nowrap shrink-0 cursor-pointer'
                    : 'inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:border-light-primary font-label text-label-lg font-medium whitespace-nowrap shrink-0 cursor-pointer'
                }
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {bannerMsg && (
          <div
            className={
              bannerMsg.type === 'ok'
                ? 'p-gutter-md rounded border border-light-outline-variant bg-light-surface-container-low text-light-tertiary font-body text-body-md flex items-center justify-between gap-gutter-sm'
                : 'p-gutter-md rounded border border-light-outline-variant bg-light-error-container text-light-on-error-container font-body text-body-md flex items-center justify-between gap-gutter-sm'
            }
          >
            <span>{bannerMsg.text}</span>
            <button
              type="button"
              onClick={() => setBannerMsg(null)}
              className="font-label text-label-sm underline cursor-pointer shrink-0"
            >
              بستن
            </button>
          </div>
        )}

        {loadingOverview && !overview ? (
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl text-center font-body text-body-md">
            در حال بارگذاری اطلاعات مدیریت...
          </div>
        ) : (
          overview && (
            <>
              {/* TAB 1: NEWS MANAGEMENT */}
              {activeTab === 'news' && (
                <section className="flex flex-col gap-gutter-lg">
                  <div className="flex flex-wrap items-center justify-between gap-gutter-md">
                    <div className="flex flex-col gap-gutter-xs">
                      <h2 className="font-headline text-headline-md font-bold text-light-primary">
                        مدیریت اخبار و گزارش‌ها ({toPersianDigits(overview.news.length)} پست)
                      </h2>
                      <p className="font-body text-body-md text-light-on-surface-variant">
                        پست جدید منتشر کنید، تصاویر جدید از کامپیوتر بارگذاری نمایید یا اخبار قبلی را ویرایش کنید.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={startNewNews}
                      className="inline-flex items-center gap-gutter-xs bg-light-primary hover:bg-light-primary-container text-light-on-primary px-gutter-lg py-gutter-sm rounded font-label text-label-lg font-medium whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>افزودن پست / خبر جدید</span>
                    </button>
                  </div>

                  {showNewsForm && (
                    <form
                      onSubmit={handleSaveNews}
                      className="bg-light-surface-container-lowest border border-light-primary rounded-md p-gutter-lg flex flex-col gap-gutter-md"
                    >
                      <h3 className="font-title text-title-lg font-semibold text-light-primary border-b border-light-outline-variant pb-gutter-xs">
                        {editingNewsId ? 'ویرایش خبر انتخاب‌شده' : 'انتشار پست و خبر جدید'}
                      </h3>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                        <div className="flex flex-col gap-gutter-xs md:col-span-2">
                          <label htmlFor="adm-news-title" className="font-label text-label-sm font-medium">
                            عنوان خبر *
                          </label>
                          <input
                            id="adm-news-title"
                            type="text"
                            value={newsTitle}
                            onChange={(e) => setNewsTitle(e.target.value)}
                            placeholder="تیتر رسمی خبر..."
                            className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                          />
                        </div>

                        <div className="flex flex-col gap-gutter-xs">
                          <label htmlFor="adm-news-cat" className="font-label text-label-sm font-medium">
                            دسته‌بندی موضوعی *
                          </label>
                          <select
                            id="adm-news-cat"
                            value={newsCategory}
                            onChange={(e) => setNewsCategory(e.target.value as Exclude<NewsCategory, 'all'>)}
                            className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                          >
                            <option value="jehadi">خدمات اجتماعی و جهادی</option>
                            <option value="cultural">فرهنگی و آموزشی</option>
                            <option value="martyrs">ایثار و شهادت</option>
                          </select>
                        </div>

                        <div className="grid grid-cols-2 gap-gutter-sm">
                          <div className="flex flex-col gap-gutter-xs">
                            <label htmlFor="adm-news-date" className="font-label text-label-sm font-medium">
                              تاریخ انتشار
                            </label>
                            <input
                              id="adm-news-date"
                              type="text"
                              value={newsDate}
                              onChange={(e) => setNewsDate(e.target.value)}
                              className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md tabular-nums"
                            />
                          </div>
                          <div className="flex flex-col gap-gutter-xs">
                            <label htmlFor="adm-news-mins" className="font-label text-label-sm font-medium">
                              زمان مطالعه (دقیقه)
                            </label>
                            <input
                              id="adm-news-mins"
                              type="number"
                              min={1}
                              max={30}
                              value={newsReadMin}
                              onChange={(e) => setNewsReadMin(Number(e.target.value) || 3)}
                              className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-mono text-mono-sm"
                            />
                          </div>
                        </div>

                        <div className="flex flex-col gap-gutter-xs">
                          <label htmlFor="adm-news-author" className="font-label text-label-sm font-medium">
                            واحد یا نویسنده
                          </label>
                          <input
                            id="adm-news-author"
                            type="text"
                            value={newsAuthor}
                            onChange={(e) => setNewsAuthor(e.target.value)}
                            className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                          />
                        </div>

                        <div className="flex flex-col gap-gutter-xs">
                          <label htmlFor="adm-news-caption" className="font-label text-label-sm font-medium">
                            شرح زیرنویس تصویر
                          </label>
                          <input
                            id="adm-news-caption"
                            type="text"
                            value={newsCaption}
                            onChange={(e) => setNewsCaption(e.target.value)}
                            placeholder="توضیح تصویر..."
                            className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                          />
                        </div>

                        <div className="flex flex-col gap-gutter-xs md:col-span-2">
                          <label htmlFor="adm-news-img" className="font-label text-label-sm font-medium">
                            تصویر خبر (انتخاب آماده، آدرس یا بارگذاری مستقیم به R2/سرور)
                          </label>
                          <div className="flex flex-wrap items-center gap-gutter-sm">
                            <select
                              aria-label="انتخاب تصویر آماده"
                              value={PRESET_IMAGES.some((p) => p.value === newsImg) ? newsImg : ''}
                              onChange={(e) => {
                                if (e.target.value) setNewsImg(e.target.value);
                              }}
                              className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                            >
                              <option value="">انتخاب از تصاویر آرشیو...</option>
                              {PRESET_IMAGES.map((p) => (
                                <option key={p.value} value={p.value}>
                                  {p.label}
                                </option>
                              ))}
                              {overview.media.map((m) => (
                                <option key={m.key} value={m.url}>
                                  آپلودی: {m.key}
                                </option>
                              ))}
                            </select>

                            <label className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded border border-light-primary text-light-primary hover:bg-light-surface-container-low font-label text-label-sm font-medium cursor-pointer whitespace-nowrap shrink-0">
                              <Upload className="w-4 h-4" aria-hidden="true" />
                              <span>{uploadingImage ? 'در حال بارگذاری...' : 'بارگذاری عکس جدید (تا ۲ مگابایت)'}</span>
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                className="sr-only"
                                disabled={uploadingImage}
                                onChange={handleImageFileUpload}
                              />
                            </label>
                          </div>
                          <input
                            id="adm-news-img"
                            type="text"
                            dir="ltr"
                            value={newsImg}
                            onChange={(e) => setNewsImg(e.target.value)}
                            className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-mono text-mono-sm"
                          />
                        </div>

                        <div className="flex flex-col gap-gutter-xs md:col-span-2">
                          <label htmlFor="adm-news-summary" className="font-label text-label-sm font-medium">
                            خلاصه خبر (نمایش در کارت صفحه اول) *
                          </label>
                          <textarea
                            id="adm-news-summary"
                            rows={2}
                            value={newsSummary}
                            onChange={(e) => setNewsSummary(e.target.value)}
                            className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                          />
                        </div>

                        <div className="flex flex-col gap-gutter-xs md:col-span-2">
                          <label htmlFor="adm-news-body" className="font-label text-label-sm font-medium">
                            متن کامل خبر (هر خط یک پاراگراف) *
                          </label>
                          <textarea
                            id="adm-news-body"
                            rows={5}
                            value={newsBodyText}
                            onChange={(e) => setNewsBodyText(e.target.value)}
                            className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
                        <button
                          type="button"
                          onClick={() => {
                            setShowNewsForm(false);
                            setEditingNewsId(null);
                          }}
                          className="px-gutter-md py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-low font-label text-label-lg cursor-pointer"
                        >
                          انصراف
                        </button>
                        <button
                          type="submit"
                          disabled={savingNews}
                          className="inline-flex items-center gap-gutter-xs bg-light-primary hover:bg-light-primary-container text-light-on-primary px-gutter-lg py-gutter-xs rounded font-label text-label-lg font-medium cursor-pointer disabled:opacity-60"
                        >
                          <Check className="w-4 h-4" aria-hidden="true" />
                          <span>{savingNews ? 'در حال ذخیره...' : editingNewsId ? 'ذخیره تغییرات خبر' : 'انتشار خبر'}</span>
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md divide-y divide-light-outline-variant">
                    {overview.news.map((article) => (
                      <div
                        key={article.id}
                        className="p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md"
                      >
                        <div className="flex items-start gap-gutter-md">
                          <img
                            src={resolveAssetUrl(article.img)}
                            alt={article.alt}
                            className="w-24 h-16 object-cover rounded-sm border border-light-outline-variant shrink-0"
                          />
                          <div className="flex flex-col gap-gutter-xs">
                            <div className="font-label text-label-sm text-light-secondary tabular-nums">
                              {article.date} · {article.categoryLabel} · {article.author}
                            </div>
                            <h3 className="font-title text-title-md font-semibold text-light-on-surface">
                              {article.title}
                            </h3>
                            <p className="font-body text-body-md text-light-on-surface-variant line-clamp-1">
                              {article.summary}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-gutter-xs shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditNews(article)}
                            className="inline-flex items-center gap-1 px-gutter-md py-gutter-xs rounded border border-light-outline-variant hover:border-light-primary text-light-primary font-label text-label-sm font-medium whitespace-nowrap cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>ویرایش</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteNews(article.id)}
                            className="inline-flex items-center gap-1 px-gutter-md py-gutter-xs rounded border border-light-outline-variant hover:border-light-error text-light-error font-label text-label-sm font-medium whitespace-nowrap cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>حذف</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* TAB 2: URGENT NOTICES */}
              {activeTab === 'notices' && (
                <section className="flex flex-col gap-gutter-lg">
                  <div className="flex flex-wrap items-center justify-between gap-gutter-md">
                    <div className="flex flex-col gap-gutter-xs">
                      <h2 className="font-headline text-headline-md font-bold text-light-primary">
                        مدیریت پویش‌ها و اطلاعیه‌های فوری ({toPersianDigits(overview.notices.length)} مورد)
                      </h2>
                      <p className="font-body text-body-md text-light-on-surface-variant">
                        اطلاعیه‌های ستون کناری صفحه اصلی را ایجاد، زمان‌بندی یا ویرایش کنید.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={startNewNotice}
                      className="inline-flex items-center gap-gutter-xs bg-light-primary hover:bg-light-primary-container text-light-on-primary px-gutter-lg py-gutter-sm rounded font-label text-label-lg font-medium whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>افزودن اطلاعیه فوری</span>
                    </button>
                  </div>

                  {showNoticeForm && (
                    <form
                      onSubmit={handleSaveNotice}
                      className="bg-light-surface-container-lowest border border-light-primary rounded-md p-gutter-lg flex flex-col gap-gutter-md"
                    >
                      <h3 className="font-title text-title-lg font-semibold text-light-primary border-b border-light-outline-variant pb-gutter-xs">
                        {editingNoticeId ? 'ویرایش اطلاعیه' : 'ثبت اطلاعیه جدید'}
                      </h3>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
                        <div className="flex flex-col gap-gutter-xs">
                          <label htmlFor="adm-notice-badge" className="font-label text-label-sm font-medium">
                            برچسب اطلاعیه *
                          </label>
                          <input
                            id="adm-notice-badge"
                            type="text"
                            value={noticeBadge}
                            onChange={(e) => setNoticeBadge(e.target.value)}
                            className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                          />
                        </div>

                        <div className="flex flex-col gap-gutter-xs">
                          <label htmlFor="adm-notice-variant" className="font-label text-label-sm font-medium">
                            سطح اهمیت *
                          </label>
                          <select
                            id="adm-notice-variant"
                            value={noticeVariant}
                            onChange={(e) => setNoticeVariant(e.target.value as NoticeBadgeVariant)}
                            className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                          >
                            <option value="important">اطلاعیه مهم</option>
                            <option value="active">ثبت‌نام فعال</option>
                            <option value="campaign">پویش فرهنگی</option>
                          </select>
                        </div>

                        <div className="flex flex-col gap-gutter-xs">
                          <label htmlFor="adm-notice-date" className="font-label text-label-sm font-medium">
                            تاریخ
                          </label>
                          <input
                            id="adm-notice-date"
                            type="text"
                            value={noticeDate}
                            onChange={(e) => setNoticeDate(e.target.value)}
                            className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md tabular-nums"
                          />
                        </div>

                        <div className="flex flex-col gap-gutter-xs md:col-span-3">
                          <label htmlFor="adm-notice-title" className="font-label text-label-sm font-medium">
                            عنوان اطلاعیه *
                          </label>
                          <input
                            id="adm-notice-title"
                            type="text"
                            value={noticeTitle}
                            onChange={(e) => setNoticeTitle(e.target.value)}
                            className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                          />
                        </div>

                        <div className="flex flex-col gap-gutter-xs md:col-span-3">
                          <label htmlFor="adm-notice-summary" className="font-label text-label-sm font-medium">
                            متن کامل اطلاعیه *
                          </label>
                          <textarea
                            id="adm-notice-summary"
                            rows={3}
                            value={noticeSummary}
                            onChange={(e) => setNoticeSummary(e.target.value)}
                            className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                          />
                        </div>

                        <div className="flex flex-col gap-gutter-xs">
                          <label htmlFor="adm-notice-loc" className="font-label text-label-sm font-medium">
                            مکان اجرا
                          </label>
                          <input
                            id="adm-notice-loc"
                            type="text"
                            value={noticeLocation}
                            onChange={(e) => setNoticeLocation(e.target.value)}
                            className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                          />
                        </div>

                        <div className="flex flex-col gap-gutter-xs">
                          <label htmlFor="adm-notice-sched" className="font-label text-label-sm font-medium">
                            زمان‌بندی
                          </label>
                          <input
                            id="adm-notice-sched"
                            type="text"
                            value={noticeSchedule}
                            onChange={(e) => setNoticeSchedule(e.target.value)}
                            placeholder="پنج‌شنبه · ساعت ۱۶:۰۰"
                            className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                          />
                        </div>

                        <div className="flex flex-col gap-gutter-xs">
                          <label htmlFor="adm-notice-svc" className="font-label text-label-sm font-medium">
                            اتصال به فرم میز خدمات (اختیاری)
                          </label>
                          <select
                            id="adm-notice-svc"
                            value={noticeServiceType}
                            onChange={(e) => setNoticeServiceType(e.target.value as ServiceType | '')}
                            className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                          >
                            <option value="">بدون دکمه فرم</option>
                            <option value="membership">ثبت‌نام عضویت بسیج</option>
                            <option value="jehadi_group">نام‌نویسی گروه جهادی</option>
                            <option value="counseling">مشاوره و مددکاری محله</option>
                            <option value="commander_contact">ارتباط با فرماندهی پایگاه</option>
                          </select>
                        </div>

                        {noticeServiceType && (
                          <div className="flex flex-col gap-gutter-xs md:col-span-3">
                            <label htmlFor="adm-notice-act-lbl" className="font-label text-label-sm font-medium">
                              متن دکمه اقدام
                            </label>
                            <input
                              id="adm-notice-act-lbl"
                              type="text"
                              value={noticeActionLabel}
                              onChange={(e) => setNoticeActionLabel(e.target.value)}
                              placeholder="مثال: ثبت‌نام فوری"
                              className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                            />
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
                        <button
                          type="button"
                          onClick={() => {
                            setShowNoticeForm(false);
                            setEditingNoticeId(null);
                          }}
                          className="px-gutter-md py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-low font-label text-label-lg cursor-pointer"
                        >
                          انصراف
                        </button>
                        <button
                          type="submit"
                          disabled={savingNotice}
                          className="bg-light-primary hover:bg-light-primary-container text-light-on-primary px-gutter-lg py-gutter-xs rounded font-label text-label-lg font-medium cursor-pointer disabled:opacity-60"
                        >
                          {savingNotice ? 'در حال ذخیره...' : 'ذخیره اطلاعیه'}
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md divide-y divide-light-outline-variant">
                    {overview.notices.map((notice) => (
                      <div
                        key={notice.id}
                        className="p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md"
                      >
                        <div className="flex flex-col gap-gutter-xs">
                          <span className="font-label text-label-sm text-light-secondary tabular-nums">
                            {notice.badgeText} · {notice.date}
                          </span>
                          <h3 className="font-title text-title-md font-semibold text-light-on-surface">
                            {notice.title}
                          </h3>
                          <p className="font-body text-body-md text-light-on-surface-variant">
                            {notice.schedule} — {notice.location}
                          </p>
                        </div>

                        <div className="flex items-center gap-gutter-xs shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditNotice(notice)}
                            className="inline-flex items-center gap-1 px-gutter-md py-gutter-xs rounded border border-light-outline-variant hover:border-light-primary text-light-primary font-label text-label-sm font-medium whitespace-nowrap cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>ویرایش</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteNotice(notice.id)}
                            className="inline-flex items-center gap-1 px-gutter-md py-gutter-xs rounded border border-light-outline-variant hover:border-light-error text-light-error font-label text-label-sm font-medium whitespace-nowrap cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>حذف</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* TAB 3: E-SERVICES WORKFLOW */}
              {activeTab === 'services' && (
                <section className="flex flex-col gap-gutter-md">
                  <div className="flex flex-col gap-gutter-xs">
                    <h2 className="font-headline text-headline-md font-bold text-light-primary">
                      مدیریت درخواست‌های میز خدمات الکترونیک ({toPersianDigits(overview.requests.length)} پرونده)
                    </h2>
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      وضعیت هر درخواست را تغییر دهید و یادداشت رسمی واحد مربوطه را برای نمایش در سامانه پیگیری ثبت کنید.
                    </p>
                  </div>

                  <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md divide-y divide-light-outline-variant">
                    {overview.requests.map((req) => {
                      const draft = serviceDrafts[req.trackingCode] ?? {
                        status: req.status,
                        unitNote: req.unitNote,
                      };
                      return (
                        <div key={req.trackingCode} className="p-gutter-md flex flex-col gap-gutter-sm">
                          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                            <div className="flex flex-wrap items-center gap-gutter-sm">
                              <strong className="font-mono text-mono-sm text-light-primary">
                                {req.trackingCode}
                              </strong>
                              <span className="font-title text-title-md font-semibold">
                                {req.fullName}
                              </span>
                              <span className="font-label text-label-sm text-light-secondary">
                                {SERVICE_METADATA[req.serviceType]?.title}
                              </span>
                            </div>
                            <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
                              تلفن: <span dir="ltr">{req.phone}</span> · تاریخ: {req.submittedAtJalali}
                            </span>
                          </div>

                          <p className="font-body text-body-md text-light-on-surface-variant">
                            {req.details || 'بدون توضیحات تکمیلی'} {req.address ? `— نشانی: ${req.address}` : ''}
                          </p>

                          <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-sm items-center pt-gutter-xs">
                            <div className="md:col-span-3">
                              <select
                                aria-label={`وضعیت پرونده ${req.trackingCode}`}
                                value={draft.status}
                                onChange={(e) =>
                                  setServiceDrafts((prev) => ({
                                    ...prev,
                                    [req.trackingCode]: {
                                      ...draft,
                                      status: e.target.value as RequestStatus,
                                    },
                                  }))
                                }
                                className="w-full bg-light-surface border border-light-outline-variant rounded px-gutter-sm py-gutter-xs font-label text-label-sm"
                              >
                                <option value="pending">{formatStatusLabel('pending')}</option>
                                <option value="reviewing">{formatStatusLabel('reviewing')}</option>
                                <option value="approved">{formatStatusLabel('approved')}</option>
                              </select>
                            </div>
                            <div className="md:col-span-7">
                              <input
                                type="text"
                                aria-label={`یادداشت کارگروه برای ${req.trackingCode}`}
                                value={draft.unitNote}
                                onChange={(e) =>
                                  setServiceDrafts((prev) => ({
                                    ...prev,
                                    [req.trackingCode]: { ...draft, unitNote: e.target.value },
                                  }))
                                }
                                className="w-full bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                              />
                            </div>
                            <div className="md:col-span-2 flex justify-end">
                              <button
                                type="button"
                                disabled={savingServiceCode === req.trackingCode}
                                onClick={() => handleSaveServiceStatus(req.trackingCode)}
                                className="w-full bg-light-primary hover:bg-light-primary-container text-light-on-primary px-gutter-md py-gutter-xs rounded font-label text-label-sm font-medium cursor-pointer disabled:opacity-60 whitespace-nowrap"
                              >
                                {savingServiceCode === req.trackingCode ? 'در حال ثبت...' : 'ذخیره وضعیت'}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* TAB 4: PORTAL SETTINGS & SECURITY */}
              {activeTab === 'settings' && settingsDraft && (
                <section className="flex flex-col gap-gutter-xl">
                  <form
                    onSubmit={handleSaveSettings}
                    className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
                  >
                    <h2 className="font-headline text-headline-md font-bold text-light-primary border-b border-light-outline-variant pb-gutter-xs">
                      تنظیمات عمومی، اطلاعات تماس و اسلایدر صفحه اول
                    </h2>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                      <div className="flex flex-col gap-gutter-xs">
                        <label htmlFor="set-title" className="font-label text-label-sm font-medium">
                          عنوان اصلی پایگاه
                        </label>
                        <input
                          id="set-title"
                          type="text"
                          value={settingsDraft.siteTitle}
                          onChange={(e) => setSettingsDraft({ ...settingsDraft, siteTitle: e.target.value })}
                          className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                        />
                      </div>

                      <div className="flex flex-col gap-gutter-xs">
                        <label htmlFor="set-district" className="font-label text-label-sm font-medium">
                          نام ناحیه مقاومت
                        </label>
                        <input
                          id="set-district"
                          type="text"
                          value={settingsDraft.districtName}
                          onChange={(e) => setSettingsDraft({ ...settingsDraft, districtName: e.target.value })}
                          className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                        />
                      </div>

                      <div className="flex flex-col gap-gutter-xs md:col-span-2">
                        <label htmlFor="set-subtitle" className="font-label text-label-sm font-medium">
                          توضیح کوتاه زیر عنوان هدر
                        </label>
                        <input
                          id="set-subtitle"
                          type="text"
                          value={settingsDraft.siteSubtitle}
                          onChange={(e) => setSettingsDraft({ ...settingsDraft, siteSubtitle: e.target.value })}
                          className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                        />
                      </div>

                      <div className="flex flex-col gap-gutter-xs">
                        <label htmlFor="set-date" className="font-label text-label-sm font-medium">
                          تاریخ نمایش‌داده‌شده در نوار بالا
                        </label>
                        <input
                          id="set-date"
                          type="text"
                          value={settingsDraft.currentDateJalali}
                          onChange={(e) => setSettingsDraft({ ...settingsDraft, currentDateJalali: e.target.value })}
                          className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                        />
                      </div>

                      <div className="flex flex-col gap-gutter-xs">
                        <label htmlFor="set-updated" className="font-label text-label-sm font-medium">
                          تاریخ آخرین به‌روزرسانی پاورقی
                        </label>
                        <input
                          id="set-updated"
                          type="text"
                          value={settingsDraft.updatedDateJalali}
                          onChange={(e) => setSettingsDraft({ ...settingsDraft, updatedDateJalali: e.target.value })}
                          className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md tabular-nums"
                        />
                      </div>

                      <div className="flex flex-col gap-gutter-xs">
                        <label htmlFor="set-phone" className="font-label text-label-sm font-medium">
                          تلفن تماس پایگاه
                        </label>
                        <input
                          id="set-phone"
                          type="text"
                          dir="ltr"
                          value={settingsDraft.phone}
                          onChange={(e) => setSettingsDraft({ ...settingsDraft, phone: e.target.value })}
                          className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-mono text-mono-sm"
                        />
                      </div>

                      <div className="flex flex-col gap-gutter-xs">
                        <label htmlFor="set-eitaa" className="font-label text-label-sm font-medium">
                          شناسه رسمی ایتا
                        </label>
                        <input
                          id="set-eitaa"
                          type="text"
                          dir="ltr"
                          value={settingsDraft.eitaaHandle}
                          onChange={(e) => setSettingsDraft({ ...settingsDraft, eitaaHandle: e.target.value })}
                          className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-mono text-mono-sm"
                        />
                      </div>

                      <div className="flex flex-col gap-gutter-xs md:col-span-2">
                        <label htmlFor="set-address" className="font-label text-label-sm font-medium">
                          نشانی پستی پایگاه
                        </label>
                        <input
                          id="set-address"
                          type="text"
                          value={settingsDraft.address}
                          onChange={(e) => setSettingsDraft({ ...settingsDraft, address: e.target.value })}
                          className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                        />
                      </div>

                      <div className="flex flex-col gap-gutter-xs md:col-span-2">
                        <label htmlFor="set-footer" className="font-label text-label-sm font-medium">
                          معرفی پایگاه در پاورقی
                        </label>
                        <textarea
                          id="set-footer"
                          rows={2}
                          value={settingsDraft.footerDescription}
                          onChange={(e) => setSettingsDraft({ ...settingsDraft, footerDescription: e.target.value })}
                          className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-gutter-xs pt-gutter-sm border-t border-light-outline-variant">
                      <span className="font-label text-label-sm font-semibold text-light-primary">
                        اخبار برگزیده برای نمایش در اسلایدر صفحه اول (حداکثر ۳ مورد):
                      </span>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-xs">
                        {overview.news.slice(0, 8).map((article) => {
                          const checked = settingsDraft.featuredNewsIds.includes(article.id);
                          return (
                            <label
                              key={article.id}
                              className="flex items-center gap-gutter-xs p-gutter-xs rounded border border-light-outline-variant bg-light-surface cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleFeaturedNews(article.id)}
                              />
                              <span className="font-body text-body-md line-clamp-1">{article.title}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex justify-end pt-gutter-sm border-t border-light-outline-variant">
                      <button
                        type="submit"
                        disabled={savingSettings}
                        className="bg-light-primary hover:bg-light-primary-container text-light-on-primary px-gutter-lg py-gutter-sm rounded font-label text-label-lg font-medium cursor-pointer disabled:opacity-60"
                      >
                        {savingSettings ? 'در حال ذخیره تنظیمات...' : 'ذخیره و اعمال تنظیمات درگاه'}
                      </button>
                    </div>
                  </form>

                  {/* Password Change & Audit Log */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
                    <form
                      onSubmit={handleChangePassword}
                      className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
                    >
                      <div className="flex items-center gap-gutter-xs border-b border-light-outline-variant pb-gutter-xs">
                        <KeyRound className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
                        <h3 className="font-title text-title-md font-semibold text-light-primary">
                          تغییر رمز عبور مدیریت
                        </h3>
                      </div>

                      {status?.envLocked ? (
                        <p className="font-body text-body-md text-light-on-surface-variant">
                          رمز عبور فعلاً از طریق متغیر امنیتی محیطی (Secret سرور) تنظیم شده است و از همان بخش قابل تغییر است.
                        </p>
                      ) : (
                        <>
                          <div className="flex flex-col gap-gutter-xs">
                            <label htmlFor="sec-cur-pass" className="font-label text-label-sm font-medium">
                              رمز عبور فعلی
                            </label>
                            <input
                              id="sec-cur-pass"
                              type="password"
                              dir="ltr"
                              value={currentPass}
                              onChange={(e) => setCurrentPass(e.target.value)}
                              className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-mono text-mono-sm"
                            />
                          </div>
                          <div className="flex flex-col gap-gutter-xs">
                            <label htmlFor="sec-new-pass" className="font-label text-label-sm font-medium">
                              رمز عبور جدید (حداقل ۱۰ کاراکتر با حروف و عدد)
                            </label>
                            <input
                              id="sec-new-pass"
                              type="password"
                              dir="ltr"
                              value={newPass}
                              onChange={(e) => setNewPass(e.target.value)}
                              className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-mono text-mono-sm"
                            />
                          </div>
                          <div className="flex flex-col gap-gutter-xs">
                            <label htmlFor="sec-new-confirm" className="font-label text-label-sm font-medium">
                              تکرار رمز عبور جدید
                            </label>
                            <input
                              id="sec-new-confirm"
                              type="password"
                              dir="ltr"
                              value={newPassConfirm}
                              onChange={(e) => setNewPassConfirm(e.target.value)}
                              className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-mono text-mono-sm"
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={changingPass}
                            className="bg-light-primary hover:bg-light-primary-container text-light-on-primary px-gutter-md py-gutter-xs rounded font-label text-label-sm font-medium cursor-pointer disabled:opacity-60"
                          >
                            {changingPass ? 'در حال تغییر...' : 'به‌روزرسانی رمز عبور'}
                          </button>
                        </>
                      )}
                    </form>

                    <div className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
                      <h3 className="font-title text-title-md font-semibold text-light-primary border-b border-light-outline-variant pb-gutter-xs">
                        گزارش رویدادهای امنیتی و تغییرات اخیر
                      </h3>
                      {overview.auditLogs.length === 0 ? (
                        <p className="font-body text-body-md text-light-on-surface-variant">
                          هنوز رویدادی ثبت نشده است.
                        </p>
                      ) : (
                        <ul className="divide-y divide-light-outline-variant max-h-72 overflow-y-auto">
                          {overview.auditLogs.map((log) => (
                            <li key={log.id} className="py-gutter-xs flex flex-col gap-0.5">
                              <div className="flex items-center justify-between gap-gutter-sm">
                                <span className="font-label text-label-sm font-semibold text-light-primary">
                                  {log.action}
                                </span>
                                <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" dir="ltr">
                                  {log.timestampIso.slice(0, 19).replace('T', ' ')}
                                </span>
                              </div>
                              <span className="font-body text-body-md text-light-on-surface-variant">
                                {log.detail} — {log.actor}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </section>
              )}

              {/* TAB 5: CLOUDFLARE MANUAL SETUP */}
              {activeTab === 'cloudflare' && (
                <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
                  <h2 className="font-headline text-headline-md font-bold text-light-primary border-b border-light-outline-variant pb-gutter-xs">
                    راهنمای نصب دستی Cloudflare Worker، D1 و R2
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface">
                    وضعیت فعلی سرور متصل‌شده: اتصال D1 ({overview.capabilities.d1Bound ? 'متصل' : 'حالت فایل محلی'}) · اتصال R2 ({overview.capabilities.r2Bound ? 'متصل' : 'ذخیره پشتیبان'}).
                  </p>
                  <div className="bg-light-surface border border-light-outline-variant rounded p-gutter-md font-mono text-mono-sm leading-relaxed overflow-x-auto" dir="ltr">
                    <pre>{`# 1. Login with Wrangler CLI
npx wrangler login

# 2. Create D1 database and copy database_id into worker/wrangler.toml
npx wrangler d1 create basij_kangavar_db
npx wrangler d1 execute basij_kangavar_db --remote --file=worker/schema.sql

# 3. Create R2 bucket for uploaded post images
npx wrangler r2 bucket create basij-kangavar-media

# 4. Set high-security Admin secrets in Cloudflare Worker
npx wrangler secret put ADMIN_PASSCODE
npx wrangler secret put ADMIN_TOKEN_SECRET

# 5. Deploy Worker
npx wrangler deploy --config worker/wrangler.toml`}</pre>
                  </div>
                </section>
              )}
            </>
          )
        )}
      </main>
    </div>
  );
}
