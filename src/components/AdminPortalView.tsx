import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  BookOpen,
  Check,
  CheckCheck,
  Database,
  Eye,
  EyeOff,
  FileText,
  Film,
  Headphones,
  Image,
  KeyRound,
  Lock,
  LogOut,
  Megaphone,
  Pencil,
  Pin,
  Plus,
  RefreshCw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  Upload,
  Users,
  Wrench,
} from 'lucide-react';
import { getIranClockSnapshot } from '../utils/iranTime';
import {
  DOMESTIC_MESSENGERS_CATALOG,
  PORTAL_IMAGES,
  SERVICE_METADATA,
  clampIntegerInput,
  formatStatusLabel,
  getActiveDomesticMessengers,
  sanitizeNumericInput,
  toPersianDigits,
  type AdminAuditEntry,
  type AudioTrackItem,
  type MediaUploadRecord,
  type MultimediaDataset,
  type NewsArticle,
  type NewsCategory,
  type NoticeBadgeVariant,
  type NoticeItem,
  type PhotoGalleryItem,
  type PortalSettings,
  type PublicationItem,
  type RequestStatus,
  type ServiceRequestRecord,
  type ServiceType,
  type VideoReportItem,
} from '../utils/portalLogic';
import type { IpLockRecord, SecurityIncidentRecord } from '../utils/portalSecurity';
import { resolveApiUrl, resolveAssetUrl } from '../utils/runtimeConfig';
import { FramedImage } from './FramedImage';

type AdminTab = 'news' | 'notices' | 'multimedia' | 'services' | 'security' | 'settings' | 'cloudflare';
type MultimediaSubTab = 'photos' | 'videos' | 'audio' | 'publications';

interface AdminStatusPayload {
  initialized: boolean;
  envLocked: boolean;
  rateLimitedSeconds: number;
  lockedReason?: string;
  d1Bound: boolean;
  r2Bound: boolean;
}

interface BotChallengeData {
  challengeToken: string;
  promptText: string;
  svgMarkup: string;
  expiresInSeconds: number;
}

interface AdminOverviewPayload {
  news: NewsArticle[];
  notices: NoticeItem[];
  multimedia: MultimediaDataset;
  settings: PortalSettings;
  requests: ServiceRequestRecord[];
  media: MediaUploadRecord[];
  auditLogs: AdminAuditEntry[];
  ipBlocks: IpLockRecord[];
  incidents: SecurityIncidentRecord[];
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
  const [challenge, setChallenge] = useState<BotChallengeData | null>(null);
  const [challengeError, setChallengeError] = useState<string | null>(null);
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [honeypot, setHoneypot] = useState('');

  const [authPassword, setAuthPassword] = useState('');
  const [authConfirm, setAuthConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('news');
  const [overview, setOverview] = useState<AdminOverviewPayload | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [togglingMaintenance, setTogglingMaintenance] = useState(false);

  // News editor state
  const [editingNewsId, setEditingNewsId] = useState<string | null>(null);
  const [showNewsForm, setShowNewsForm] = useState(false);
  const [newsTitle, setNewsTitle] = useState('');
  const [newsCategory, setNewsCategory] = useState<Exclude<NewsCategory, 'all'>>('jehadi');
  const [newsDate, setNewsDate] = useState(() => getIranClockSnapshot().jalaliNumeric);
  const [newsAuthor, setNewsAuthor] = useState('روابط عمومی پایگاه شهید دستغیب');
  const [newsReadMin, setNewsReadMin] = useState('3');
  const [newsImg, setNewsImg] = useState(PORTAL_IMAGES.heroCommemoration);
  const [newsCaption, setNewsCaption] = useState('');
  const [newsSummary, setNewsSummary] = useState('');
  const [newsBodyText, setNewsBodyText] = useState('');
  const [newsHidden, setNewsHidden] = useState(false);
  const [newsPinned, setNewsPinned] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [savingNews, setSavingNews] = useState(false);

  // Notice editor state
  const [editingNoticeId, setEditingNoticeId] = useState<string | null>(null);
  const [showNoticeForm, setShowNoticeForm] = useState(false);
  const [noticeBadge, setNoticeBadge] = useState('اطلاعیه جدید');
  const [noticeVariant, setNoticeVariant] = useState<NoticeBadgeVariant>('important');
  const [noticeDate, setNoticeDate] = useState(() => getIranClockSnapshot().jalaliNumeric);
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeSummary, setNoticeSummary] = useState('');
  const [noticeLocation, setNoticeLocation] = useState('محله شهید دستغیب کنگاور — مسجد پایگاه');
  const [noticeSchedule, setNoticeSchedule] = useState('');
  const [noticeServiceType, setNoticeServiceType] = useState<ServiceType | ''>('');
  const [noticeActionLabel, setNoticeActionLabel] = useState('');
  const [noticeHidden, setNoticeHidden] = useState(false);
  const [savingNotice, setSavingNotice] = useState(false);

  // Multimedia manager state
  const [mmSubTab, setMmSubTab] = useState<MultimediaSubTab>('photos');
  const [mmSaving, setMmSaving] = useState(false);
  const [photoDraft, setPhotoDraft] = useState<{
    id?: string;
    title: string;
    date: string;
    photographer: string;
    coverImg: string;
    photoCount: string;
    imageUrlsText: string;
  }>(() => ({
    title: '',
    date: getIranClockSnapshot().jalaliNumeric,
    photographer: 'واحد رسانه پایگاه کنگاور',
    coverImg: PORTAL_IMAGES.jehadiAid,
    photoCount: '12',
    imageUrlsText: '',
  }));
  const [videoDraft, setVideoDraft] = useState<{
    id?: string;
    title: string;
    kindLabel: string;
    duration: string;
    date: string;
    summary: string;
    thumbnail: string;
    aparatUrl: string;
  }>(() => ({
    title: '',
    kindLabel: 'گزارش خبری',
    duration: '۰۴:۲۰',
    date: getIranClockSnapshot().jalaliNumeric,
    summary: '',
    thumbnail: PORTAL_IMAGES.heroCommemoration,
    aparatUrl: '',
  }));
  const [audioDraft, setAudioDraft] = useState<{
    id?: string;
    title: string;
    icon: 'headphones' | 'mic';
    duration: string;
    durationSeconds: number;
    date: string;
    speaker: string;
    description: string;
  }>(() => ({
    title: '',
    icon: 'headphones',
    duration: '۰۵:۰۰',
    durationSeconds: 300,
    date: getIranClockSnapshot().jalaliNumeric,
    speaker: 'واحد فرهنگی پایگاه شهید دستغیب',
    description: '',
  }));
  const [pubDraft, setPubDraft] = useState<{
    id?: string;
    issueLabel: string;
    title: string;
    subtitle: string;
    pages: number;
    fileSizeKb: number;
    coverImg: string;
    highlightsText: string;
  }>({
    issueLabel: 'شماره جدید ۱۴۰۵',
    title: '',
    subtitle: 'ویژه‌نامه پایگاه مقاومت بسیج شهید دستغیب کنگاور',
    pages: 16,
    fileSizeKb: 420,
    coverImg: PORTAL_IMAGES.pubCover,
    highlightsText: '',
  });

  // Service request edits map
  const [serviceDrafts, setServiceDrafts] = useState<Record<string, { status: RequestStatus; unitNote: string }>>({});
  const [savingServiceCode, setSavingServiceCode] = useState<string | null>(null);
  const [deletingServiceCode, setDeletingServiceCode] = useState<string | null>(null);

  // Security manual block form
  const [blockIpInput, setBlockIpInput] = useState('');
  const [blockMinutesInput, setBlockMinutesInput] = useState('60');
  const [blockReasonInput, setBlockReasonInput] = useState('مسدودسازی امنیتی توسط فرماندهی پایگاه');
  const [securityBusy, setSecurityBusy] = useState(false);

  // Portal settings draft
  const [settingsDraft, setSettingsDraft] = useState<PortalSettings | null>(null);
  const [maxFailedInput, setMaxFailedInput] = useState('3');
  const [ipBanInput, setIpBanInput] = useState('30');
  const [savingSettings, setSavingSettings] = useState(false);

  // Change password state
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [newPassConfirm, setNewPassConfirm] = useState('');
  const [changingPass, setChangingPass] = useState(false);

  const fetchChallenge = useCallback(async () => {
    setChallengeError(null);
    setCaptchaAnswer('');
    try {
      const res = await fetch(resolveApiUrl('/api/admin/challenge'));
      const data = (await res.json()) as BotChallengeData & { error?: string; retryAfterSeconds?: number };
      if (!res.ok) {
        setChallenge(null);
        setChallengeError(data.error ?? 'امکان دریافت کد امنیتی ضدربات وجود ندارد.');
        return;
      }
      setChallenge(data);
    } catch {
      setChallengeError('خطا در دریافت چالش امنیتی ضدربات از سرور.');
    }
  }, []);

  const fetchStatus = useCallback(async () => {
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
  }, []);

  async function fetchOverview(token: string) {
    setLoadingOverview(true);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/overview'), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401 || res.status === 423) {
        onTokenChange(null);
        setAuthError(
          res.status === 423
            ? 'نشانی IP شما موقتاً مسدود شده است.'
            : 'نشست مدیریت منقضی شده است. لطفاً دوباره وارد شوید.'
        );
        void fetchStatus();
        void fetchChallenge();
        return;
      }
      const data = (await res.json()) as AdminOverviewPayload & { error?: string };
      if (!res.ok) {
        setBannerMsg({ type: 'err', text: data.error ?? 'خطا در دریافت اطلاعات مدیریت.' });
        return;
      }
      setOverview(data);
      setSettingsDraft(data.settings);
      setMaxFailedInput(String(data.settings.maxFailedAttempts));
      setIpBanInput(String(data.settings.ipBanMinutes));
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
    void fetchStatus();
  }, [fetchStatus]);

  useEffect(() => {
    if (!adminToken) {
      void fetchChallenge();
    } else {
      void fetchOverview(adminToken);
    }
  }, [adminToken, fetchChallenge]);

  async function handleSetupSubmit(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    if (authPassword !== authConfirm) {
      setAuthError('رمز عبور و تکرار آن یکسان نیستند.');
      return;
    }
    if (!captchaAnswer.trim() || !challenge?.challengeToken) {
      setAuthError('لطفاً پاسخ پرسش امنیتی ضدربات را وارد نمایید.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/setup'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          password: authPassword,
          challengeToken: challenge.challengeToken,
          captchaAnswer,
          honeypot,
        }),
      });
      const data = (await res.json()) as { token?: string; error?: string; retryAfterSeconds?: number };
      if (!res.ok || !data.token) {
        setAuthError(data.error ?? 'خطا در تنظیم رمز عبور اولیه.');
        await fetchStatus();
        await fetchChallenge();
        return;
      }
      setAuthPassword('');
      setAuthConfirm('');
      setCaptchaAnswer('');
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
    if (!captchaAnswer.trim() || !challenge?.challengeToken) {
      setAuthError('لطفاً پاسخ پرسش امنیتی ضدربات را وارد نمایید.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          password: authPassword,
          challengeToken: challenge.challengeToken,
          captchaAnswer,
          honeypot,
        }),
      });
      const data = (await res.json()) as { token?: string; error?: string; retryAfterSeconds?: number };
      if (!res.ok || !data.token) {
        if (res.status === 409) {
          // سرور هنوز رمز اولیه ندارد؛ وضعیت تازه‌سازی می‌شود تا فرم راه‌اندازی اولیه نمایش یابد.
          await fetchStatus();
          setAuthPassword('');
          setAuthError(data.error ?? 'هنوز رمز عبور مدیریت تعریف نشده است؛ فرم راه‌اندازی اولیه نمایش داده شد.');
          return;
        }
        setAuthError(data.error ?? 'ورود ناموفق بود.');
        await fetchStatus();
        await fetchChallenge();
        return;
      }
      setAuthPassword('');
      setCaptchaAnswer('');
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
    setNewsDate(getIranClockSnapshot().jalaliNumeric);
    setNewsAuthor('روابط عمومی پایگاه شهید دستغیب');
    setNewsReadMin('3');
    setNewsImg(PORTAL_IMAGES.heroCommemoration);
    setNewsCaption('');
    setNewsSummary('');
    setNewsBodyText('');
    setNewsHidden(false);
    setNewsPinned(false);
    setShowNewsForm(true);
  }

  function startEditNews(article: NewsArticle) {
    setEditingNewsId(article.id);
    setNewsTitle(article.title);
    setNewsCategory(article.category);
    setNewsDate(article.date);
    setNewsAuthor(article.author);
    setNewsReadMin(String(article.readingMinutes));
    setNewsImg(article.img);
    setNewsCaption(article.caption);
    setNewsSummary(article.summary);
    setNewsBodyText(article.body.join('\n\n'));
    setNewsHidden(Boolean(article.hidden));
    setNewsPinned(Boolean(article.pinned));
    setShowNewsForm(true);
  }

  async function handleImageFileUpload(
    e: ChangeEvent<HTMLInputElement>,
    onUploaded?: (url: string) => void
  ) {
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
      if (onUploaded) {
        onUploaded(data.item.url);
      } else {
        setNewsImg(data.item.url);
      }
      setBannerMsg({ type: 'ok', text: `تصویر ${data.item.key} با موفقیت بارگذاری و انتخاب گردید.` });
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
      readingMinutes: clampIntegerInput(newsReadMin, 1, 30, 3),
      img: newsImg,
      alt: newsCaption || newsTitle,
      caption: newsCaption || newsTitle,
      summary: newsSummary,
      body: paragraphs,
      hidden: newsHidden,
      pinned: newsPinned,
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
        text: editingNewsId ? 'خبر با موفقیت ویرایش و منتشر شد.' : 'خبر جدید با موفقیت در درگاه ثبت شد.',
      });
      await fetchOverview(adminToken);
      await onPortalMutated();
    } catch {
      setBannerMsg({ type: 'err', text: 'خطا در ارتباط با سرور.' });
    } finally {
      setSavingNews(false);
    }
  }

  async function handleQuickToggleNews(article: NewsArticle, field: 'hidden' | 'pinned') {
    if (!adminToken) return;
    setBannerMsg(null);
    try {
      const res = await fetch(resolveApiUrl(`/api/admin/news/${encodeURIComponent(article.id)}`), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          ...article,
          hidden: field === 'hidden' ? !article.hidden : Boolean(article.hidden),
          pinned: field === 'pinned' ? !article.pinned : Boolean(article.pinned),
        }),
      });
      if (!res.ok) {
        setBannerMsg({ type: 'err', text: 'تغییر وضعیت خبر انجام نشد.' });
        return;
      }
      await fetchOverview(adminToken);
      await onPortalMutated();
    } catch {
      setBannerMsg({ type: 'err', text: 'خطا در ارتباط با سرور.' });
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
    setNoticeDate(getIranClockSnapshot().jalaliNumeric);
    setNoticeTitle('');
    setNoticeSummary('');
    setNoticeLocation('محله شهید دستغیب کنگاور — شبستان مسجد پایگاه');
    setNoticeSchedule('');
    setNoticeServiceType('');
    setNoticeActionLabel('');
    setNoticeHidden(false);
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
    setNoticeHidden(Boolean(notice.hidden));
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
          hidden: noticeHidden,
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

  async function handleQuickToggleNoticeHidden(notice: NoticeItem) {
    if (!adminToken) return;
    try {
      const res = await fetch(resolveApiUrl(`/api/admin/notices/${encodeURIComponent(notice.id)}`), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ ...notice, hidden: !notice.hidden }),
      });
      if (res.ok) {
        await fetchOverview(adminToken);
        await onPortalMutated();
      }
    } catch {
      setBannerMsg({ type: 'err', text: 'خطا در تغییر وضعیت اطلاعیه.' });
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

  async function handleDeleteServiceRequest(trackingCode: string) {
    if (!adminToken) return;
    setDeletingServiceCode(trackingCode);
    setBannerMsg(null);
    try {
      const res = await fetch(resolveApiUrl(`/api/admin/services/${encodeURIComponent(trackingCode)}`), {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBannerMsg({ type: 'err', text: data.error ?? 'خطا در حذف درخواست.' });
        return;
      }
      setBannerMsg({ type: 'ok', text: `پرونده با کد رهگیری ${trackingCode} با موفقیت حذف شد.` });
      await fetchOverview(adminToken);
    } catch {
      setBannerMsg({ type: 'err', text: 'خطا در ارتباط با سرور.' });
    } finally {
      setDeletingServiceCode(null);
    }
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    if (!adminToken || !settingsDraft) return;
    setSavingSettings(true);
    setBannerMsg(null);
    const nextSettings: PortalSettings = {
      ...settingsDraft,
      maxFailedAttempts: clampIntegerInput(maxFailedInput, 2, 10, settingsDraft.maxFailedAttempts),
      ipBanMinutes: clampIntegerInput(ipBanInput, 5, 1440, settingsDraft.ipBanMinutes),
    };
    try {
      const res = await fetch(resolveApiUrl('/api/admin/settings'), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(nextSettings),
      });
      const data = (await res.json()) as { settings?: PortalSettings; error?: string; errors?: Record<string, string> };
      if (!res.ok || !data.settings) {
        const firstErr = data.errors ? Object.values(data.errors)[0] : undefined;
        setBannerMsg({ type: 'err', text: firstErr ?? data.error ?? 'خطا در ذخیره تنظیمات.' });
        return;
      }
      setSettingsDraft(data.settings);
      setMaxFailedInput(String(data.settings.maxFailedAttempts));
      setIpBanInput(String(data.settings.ipBanMinutes));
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

  async function handleToggleMaintenanceQuick() {
    if (!adminToken || !overview) return;
    setTogglingMaintenance(true);
    setBannerMsg(null);
    const nextMode = !overview.settings.maintenanceMode;
    try {
      const res = await fetch(resolveApiUrl('/api/admin/maintenance'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          maintenanceMode: nextMode,
          maintenanceTitle: settingsDraft?.maintenanceTitle ?? overview.settings.maintenanceTitle,
          maintenanceMessage: settingsDraft?.maintenanceMessage ?? overview.settings.maintenanceMessage,
          maintenanceEta: settingsDraft?.maintenanceEta ?? overview.settings.maintenanceEta,
        }),
      });
      const data = (await res.json()) as { settings?: PortalSettings; error?: string };
      if (!res.ok || !data.settings) {
        setBannerMsg({ type: 'err', text: data.error ?? 'تغییر وضعیت بروزرسانی انجام نشد.' });
        return;
      }
      setSettingsDraft(data.settings);
      setBannerMsg({
        type: 'ok',
        text: nextMode
          ? 'حالت «سایت در حال بروزرسانی است» برای بازدیدکنندگان عمومی فعال شد.'
          : 'حالت بروزرسانی غیرفعال شد و درگاه عمومی دوباره در دسترس است.',
      });
      await fetchOverview(adminToken);
      await onPortalMutated();
    } catch {
      setBannerMsg({ type: 'err', text: 'خطا در ارتباط با سرور.' });
    } finally {
      setTogglingMaintenance(false);
    }
  }

  async function handleMarkIncidentsRead(incidentId?: string) {
    if (!adminToken) return;
    setSecurityBusy(true);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/security/incidents/read'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(incidentId ? { id: incidentId } : {}),
      });
      if (res.ok) {
        await fetchOverview(adminToken);
      }
    } catch {
      setBannerMsg({ type: 'err', text: 'خطا در ثبت بررسی گزارش امنیتی.' });
    } finally {
      setSecurityBusy(false);
    }
  }

  async function handleUnblockIp(ip: string) {
    if (!adminToken) return;
    setSecurityBusy(true);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/security/unblock'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ ip }),
      });
      if (res.ok) {
        setBannerMsg({ type: 'ok', text: `مسدودیت نشانی ${ip} با موفقیت برداشته شد.` });
        await fetchOverview(adminToken);
      }
    } catch {
      setBannerMsg({ type: 'err', text: 'خطا در رفع مسدودیت IP.' });
    } finally {
      setSecurityBusy(false);
    }
  }

  async function handleManualBlockIp(e: FormEvent) {
    e.preventDefault();
    if (!adminToken) return;
    setSecurityBusy(true);
    setBannerMsg(null);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/security/block'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          ip: blockIpInput.trim(),
          minutes: clampIntegerInput(blockMinutesInput, 5, 10080, 60),
          reason: blockReasonInput.trim(),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBannerMsg({ type: 'err', text: data.error ?? 'مسدودسازی IP انجام نشد.' });
        return;
      }
      setBlockIpInput('');
      setBannerMsg({ type: 'ok', text: 'نشانی IP مورد نظر در فهرست مسدود قرار گرفت.' });
      await fetchOverview(adminToken);
    } catch {
      setBannerMsg({ type: 'err', text: 'خطا در ارتباط با سرور.' });
    } finally {
      setSecurityBusy(false);
    }
  }

  async function handleSaveMultimedia(kind: MultimediaSubTab, e: FormEvent) {
    e.preventDefault();
    if (!adminToken) return;
    setMmSaving(true);
    setBannerMsg(null);

    let payload: Record<string, unknown>;
    if (kind === 'photos') {
      const parsedFrames = photoDraft.imageUrlsText
        .split(/\n+/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [rawImg, ...capParts] = line.split('|');
          const img = rawImg.trim();
          const caption = capParts.join('|').trim() || photoDraft.title;
          return { img, caption };
        })
        .filter((f) => f.img.length > 0);
      const effectiveFrames =
        parsedFrames.length > 0
          ? parsedFrames
          : [{ img: photoDraft.coverImg, caption: photoDraft.title }];
      payload = {
        ...photoDraft,
        photoCount: Math.max(
          clampIntegerInput(photoDraft.photoCount, 1, 500, effectiveFrames.length),
          effectiveFrames.length
        ),
        frames: effectiveFrames,
      };
    } else if (kind === 'videos') {
      payload = { ...videoDraft };
    } else if (kind === 'audio') {
      payload = { ...audioDraft };
    } else {
      payload = {
        ...pubDraft,
        highlights: pubDraft.highlightsText
          .split(/\n+/)
          .map((x) => x.trim())
          .filter(Boolean),
      };
    }

    try {
      const res = await fetch(resolveApiUrl(`/api/admin/multimedia/${kind}`), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBannerMsg({ type: 'err', text: data.error ?? 'خطا در ذخیره مورد چندرسانه‌ای.' });
        return;
      }
      if (kind === 'photos') {
        setPhotoDraft({
          title: '',
          date: getIranClockSnapshot().jalaliNumeric,
          photographer: 'واحد رسانه پایگاه کنگاور',
          coverImg: PORTAL_IMAGES.jehadiAid,
          photoCount: '12',
          imageUrlsText: '',
        });
      } else if (kind === 'videos') {
        setVideoDraft({
          title: '',
          kindLabel: 'گزارش خبری',
          duration: '۰۴:۲۰',
          date: getIranClockSnapshot().jalaliNumeric,
          summary: '',
          thumbnail: PORTAL_IMAGES.heroCommemoration,
          aparatUrl: '',
        });
      } else if (kind === 'audio') {
        setAudioDraft({
          title: '',
          icon: 'headphones',
          duration: '۰۵:۰۰',
          durationSeconds: 300,
          date: getIranClockSnapshot().jalaliNumeric,
          speaker: 'واحد فرهنگی پایگاه شهید دستغیب',
          description: '',
        });
      } else {
        setPubDraft({
          issueLabel: 'شماره جدید ۱۴۰۵',
          title: '',
          subtitle: 'ویژه‌نامه پایگاه مقاومت بسیج شهید دستغیب کنگاور',
          pages: 16,
          fileSizeKb: 420,
          coverImg: PORTAL_IMAGES.pubCover,
          highlightsText: '',
        });
      }
      setBannerMsg({ type: 'ok', text: 'محتوای چندرسانه‌ای با موفقیت ثبت و به‌روزرسانی شد.' });
      await fetchOverview(adminToken);
      await onPortalMutated();
    } catch {
      setBannerMsg({ type: 'err', text: 'خطا در ارتباط با سرور.' });
    } finally {
      setMmSaving(false);
    }
  }

  async function handleDeleteMultimedia(kind: MultimediaSubTab, id: string) {
    if (!adminToken) return;
    try {
      const res = await fetch(resolveApiUrl(`/api/admin/multimedia/${kind}/${encodeURIComponent(id)}`), {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.ok) {
        setBannerMsg({ type: 'ok', text: 'مورد انتخاب‌شده از بخش چندرسانه‌ای حذف گردید.' });
        await fetchOverview(adminToken);
        await onPortalMutated();
      }
    } catch {
      setBannerMsg({ type: 'err', text: 'خطا در حذف مورد چندرسانه‌ای.' });
    }
  }

  // ==================== AUTH GATE VIEW ====================
  if (!adminToken) {
    const isIpBlocked = Boolean(status && status.rateLimitedSeconds > 0);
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
              <span className="font-label text-label-sm text-gold-accent">ضدربات + قفل IP</span>
            </div>

            <div className="p-gutter-lg flex flex-col gap-gutter-md">
              {statusError && (
                <div className="p-gutter-md bg-light-error-container text-light-on-error-container rounded border border-light-outline-variant font-body text-body-md">
                  {statusError}
                </div>
              )}

              {isIpBlocked && status && (
                <div
                  role="alert"
                  className="p-gutter-md bg-light-error-container text-light-on-error-container rounded border border-light-error flex flex-col gap-1 font-body text-body-md"
                >
                  <div className="flex items-center gap-gutter-xs font-semibold">
                    <Ban className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>دسترسی این نشانی IP موقتاً مسدود شده است</span>
                  </div>
                  <span>
                    مدت زمان باقی‌مانده: {toPersianDigits(Math.ceil(status.rateLimitedSeconds / 60))} دقیقه ({toPersianDigits(status.rateLimitedSeconds)} ثانیه). این رخداد در کارتابل امنیتی فرماندهی/رییس پایگاه ثبت شده است.
                  </span>
                </div>
              )}

              {!status && !statusError && (
                <p className="font-body text-body-md text-light-on-surface-variant">
                  در حال بررسی وضعیت امنیتی سرور...
                </p>
              )}

              {status && !status.initialized && !isIpBlocked && (
                <form onSubmit={handleSetupSubmit} className="relative flex flex-col gap-gutter-md">
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    برای نخستین ورود، یک رمز عبور قوی انتخاب کنید و چالش امنیتی ضدربات را حل نمایید.
                  </p>

                  {authError && (
                    <div className="p-gutter-sm bg-light-error-container text-light-on-error-container rounded border border-light-outline-variant font-body text-body-md">
                      {authError}
                    </div>
                  )}

                  {/* Honeypot field invisible to human users to detect automated bots */}
                  <input
                    id="admin-setup-website"
                    type="text"
                    name="website_url"
                    tabIndex={-1}
                    autoComplete="off"
                    aria-hidden="true"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                    className="absolute -left-[9999px] top-0 w-px h-px opacity-0 pointer-events-none"
                  />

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

                  {/* Signed Bot Detection CAPTCHA */}
                  <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded flex flex-col gap-gutter-xs">
                    <div className="flex items-center justify-between gap-gutter-xs">
                      <span className="font-label text-label-sm font-semibold text-light-primary">
                        تأیید هویت انسانی (ضدربات)
                      </span>
                      <button
                        type="button"
                        onClick={() => void fetchChallenge()}
                        className="inline-flex items-center gap-1 font-label text-label-sm text-light-primary hover:underline cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>کد جدید</span>
                      </button>
                    </div>
                    {challengeError ? (
                      <p className="font-body text-body-md text-light-error">{challengeError}</p>
                    ) : challenge ? (
                      <div className="flex flex-wrap items-center gap-gutter-sm">
                        <img
                          src={`data:image/svg+xml;utf8,${encodeURIComponent(challenge.svgMarkup)}`}
                          alt="کد امنیتی تصویری ضدربات"
                          width={210}
                          height={54}
                          className="rounded border border-light-outline-variant bg-light-surface shrink-0"
                        />
                        <div className="flex-1 min-w-[140px] flex flex-col gap-1">
                          <label htmlFor="admin-setup-captcha" className="font-label text-label-sm text-light-on-surface-variant">
                            حاصل عبارت عددی را وارد کنید:
                          </label>
                          <input
                            id="admin-setup-captcha"
                            type="text"
                            inputMode="numeric"
                            dir="ltr"
                            value={captchaAnswer}
                            onChange={(e) => setCaptchaAnswer(e.target.value)}
                            placeholder="پاسخ عددی"
                            className="w-full bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-mono text-mono-sm text-light-on-surface focus:outline-none focus:border-light-primary"
                          />
                        </div>
                      </div>
                    ) : (
                      <p className="font-body text-body-md text-light-on-surface-variant">در حال دریافت چالش امنیتی...</p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={authBusy || !challenge}
                    className="w-full bg-light-primary hover:bg-light-primary-container text-light-on-primary px-gutter-lg py-gutter-sm rounded font-label text-label-lg font-medium cursor-pointer disabled:opacity-60"
                  >
                    {authBusy ? 'در حال ثبت رمز امنیتی...' : 'ثبت رمز عبور و ورود به پنل مدیریت'}
                  </button>
                </form>
              )}

              {status && status.initialized && !isIpBlocked && (
                <form onSubmit={handleLoginSubmit} className="relative flex flex-col gap-gutter-md">
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    برای دسترسی به مدیریت درگاه، رمز عبور و کد امنیتی ضدربات را وارد نمایید.
                  </p>

                  {authError && (
                    <div className="p-gutter-sm bg-light-error-container text-light-on-error-container rounded border border-light-outline-variant font-body text-body-md">
                      {authError}
                    </div>
                  )}

                  {/* Honeypot field invisible to human users to detect automated bots */}
                  <input
                    id="admin-login-website"
                    type="text"
                    name="website_url"
                    tabIndex={-1}
                    autoComplete="off"
                    aria-hidden="true"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                    className="absolute -left-[9999px] top-0 w-px h-px opacity-0 pointer-events-none"
                  />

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

                  {/* Signed Bot Detection CAPTCHA */}
                  <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded flex flex-col gap-gutter-xs">
                    <div className="flex items-center justify-between gap-gutter-xs">
                      <span className="font-label text-label-sm font-semibold text-light-primary">
                        تأیید هویت انسانی (ضدربات)
                      </span>
                      <button
                        type="button"
                        onClick={() => void fetchChallenge()}
                        className="inline-flex items-center gap-1 font-label text-label-sm text-light-primary hover:underline cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>کد جدید</span>
                      </button>
                    </div>
                    {challengeError ? (
                      <p className="font-body text-body-md text-light-error">{challengeError}</p>
                    ) : challenge ? (
                      <div className="flex flex-wrap items-center gap-gutter-sm">
                        <img
                          src={`data:image/svg+xml;utf8,${encodeURIComponent(challenge.svgMarkup)}`}
                          alt="کد امنیتی تصویری ضدربات"
                          width={210}
                          height={54}
                          className="rounded border border-light-outline-variant bg-light-surface shrink-0"
                        />
                        <div className="flex-1 min-w-[140px] flex flex-col gap-1">
                          <label htmlFor="admin-login-captcha" className="font-label text-label-sm text-light-on-surface-variant">
                            حاصل عبارت عددی را وارد کنید:
                          </label>
                          <input
                            id="admin-login-captcha"
                            type="text"
                            inputMode="numeric"
                            dir="ltr"
                            value={captchaAnswer}
                            onChange={(e) => setCaptchaAnswer(e.target.value)}
                            placeholder="پاسخ عددی"
                            className="w-full bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-mono text-mono-sm text-light-on-surface focus:outline-none focus:border-light-primary"
                          />
                        </div>
                      </div>
                    ) : (
                      <p className="font-body text-body-md text-light-on-surface-variant">در حال دریافت چالش امنیتی...</p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={authBusy || !challenge}
                    className="w-full bg-light-primary hover:bg-light-primary-container text-light-on-primary px-gutter-lg py-gutter-sm rounded font-label text-label-lg font-medium cursor-pointer disabled:opacity-60"
                  >
                    {authBusy ? 'در حال احراز هویت...' : 'ورود امن به پنل مدیریت'}
                  </button>
                </form>
              )}

              <div className="pt-gutter-sm border-t border-light-outline-variant text-light-on-surface-variant font-label text-label-sm flex flex-wrap items-center justify-between gap-gutter-xs">
                <span>سیستم ضدربات + قفل خودکار IP مهاجم</span>
                <span>گزارش خودکار به رییس پایگاه</span>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // ==================== AUTHENTICATED WORKSPACE ====================
  const unreadIncidentsCount = (overview?.incidents ?? []).filter((i) => i.status === 'unread').length;
  const activeIpLockCount = (overview?.ipBlocks ?? []).length;

  const tabs: { key: AdminTab; label: string; icon: typeof FileText; badge?: number }[] = [
    { key: 'news', label: 'اخبار و پست‌ها', icon: FileText },
    { key: 'notices', label: 'اطلاعیه‌های فوری', icon: Megaphone },
    { key: 'multimedia', label: 'چندرسانه‌ای و نشریات', icon: Image },
    { key: 'services', label: 'میز خدمات', icon: Users },
    {
      key: 'security',
      label: 'امنیت و گزارش به رییس',
      icon: ShieldAlert,
      badge: unreadIncidentsCount > 0 ? unreadIncidentsCount : undefined,
    },
    { key: 'settings', label: 'تنظیمات و بروزرسانی', icon: Settings },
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
                مدیریت جامع محتوا، وضعیت بروزرسانی سایت، ضدربات و گزارش‌های امنیتی
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-xs sm:gap-gutter-sm">
            {unreadIncidentsCount > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('security')}
                className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs rounded bg-light-error-container text-light-on-error-container font-label text-label-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>گزارش امنیتی: {toPersianDigits(unreadIncidentsCount)}</span>
              </button>
            )}

            {overview && (
              <button
                type="button"
                disabled={togglingMaintenance}
                onClick={() => void handleToggleMaintenanceQuick()}
                className={
                  overview.settings.maintenanceMode
                    ? 'inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs rounded bg-gold-accent text-light-primary font-label text-label-sm font-bold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60'
                    : 'inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs rounded border border-light-on-primary/35 hover:bg-light-primary-container font-label text-label-sm font-medium whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60'
                }
              >
                <Wrench className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {overview.settings.maintenanceMode ? 'حالت بروزرسانی: فعال (تغییر)' : 'فعال‌سازی حالت بروزرسانی'}
                </span>
              </button>
            )}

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
                {tab.badge !== undefined && (
                  <span className="px-1.5 py-0.5 rounded bg-light-error text-white font-mono text-[11px] leading-none">
                    {toPersianDigits(tab.badge)}
                  </span>
                )}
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
                              type="text"
                              inputMode="numeric"
                              dir="ltr"
                              value={newsReadMin}
                              onChange={(e) => setNewsReadMin(sanitizeNumericInput(e.target.value))}
                              onBlur={() => setNewsReadMin((prev) => String(clampIntegerInput(prev, 1, 30, 3)))}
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

                        <div className="md:col-span-2 flex flex-wrap items-center gap-gutter-md pt-gutter-xs">
                          <label className="inline-flex items-center gap-2 font-label text-label-sm cursor-pointer">
                            <input
                              type="checkbox"
                              checked={newsPinned}
                              onChange={(e) => setNewsPinned(e.target.checked)}
                            />
                            <span>سنجاق در صدر اخبار صفحه اول</span>
                          </label>
                          <label className="inline-flex items-center gap-2 font-label text-label-sm cursor-pointer">
                            <input
                              type="checkbox"
                              checked={newsHidden}
                              onChange={(e) => setNewsHidden(e.target.checked)}
                            />
                            <span>مخفی‌سازی موقت (پیش‌نویس — عدم نمایش در درگاه عمومی)</span>
                          </label>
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
                          <FramedImage
                            src={resolveAssetUrl(article.img)}
                            alt={article.alt}
                            className="w-24 h-16 rounded-sm border border-light-outline-variant shrink-0"
                          />
                          <div className="flex flex-col gap-gutter-xs">
                            <div className="flex flex-wrap items-center gap-gutter-xs font-label text-label-sm text-light-secondary tabular-nums">
                              <span>
                                {article.date} · {article.categoryLabel} · {article.author}
                              </span>
                              {article.pinned && (
                                <span className="px-1.5 py-0.5 rounded bg-gold-accent/25 text-light-primary font-semibold">
                                  سنجاق‌شده
                                </span>
                              )}
                              {article.hidden && (
                                <span className="px-1.5 py-0.5 rounded bg-light-error-container text-light-on-error-container font-semibold">
                                  مخفی در سایت
                                </span>
                              )}
                            </div>
                            <h3 className="font-title text-title-md font-semibold text-light-on-surface">
                              {article.title}
                            </h3>
                            <p className="font-body text-body-md text-light-on-surface-variant line-clamp-1">
                              {article.summary}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-gutter-xs shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleQuickToggleNews(article, 'pinned')}
                            className="inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded border border-light-outline-variant hover:border-light-primary text-light-on-surface font-label text-label-sm whitespace-nowrap cursor-pointer"
                          >
                            <Pin className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{article.pinned ? 'لغو سنجاق' : 'سنجاق'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleQuickToggleNews(article, 'hidden')}
                            className="inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded border border-light-outline-variant hover:border-light-primary text-light-on-surface font-label text-label-sm whitespace-nowrap cursor-pointer"
                          >
                            {article.hidden ? <Eye className="w-3.5 h-3.5" aria-hidden="true" /> : <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />}
                            <span>{article.hidden ? 'انتشار' : 'مخفی'}</span>
                          </button>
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

                        <div className="md:col-span-3 pt-gutter-xs">
                          <label className="inline-flex items-center gap-2 font-label text-label-sm cursor-pointer">
                            <input
                              type="checkbox"
                              checked={noticeHidden}
                              onChange={(e) => setNoticeHidden(e.target.checked)}
                            />
                            <span>مخفی‌سازی اطلاعیه (عدم نمایش در صفحه اول)</span>
                          </label>
                        </div>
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
                          <div className="flex flex-wrap items-center gap-gutter-xs font-label text-label-sm text-light-secondary tabular-nums">
                            <span>
                              {notice.badgeText} · {notice.date}
                            </span>
                            {notice.hidden && (
                              <span className="px-1.5 py-0.5 rounded bg-light-error-container text-light-on-error-container font-semibold">
                                مخفی در سایت
                              </span>
                            )}
                          </div>
                          <h3 className="font-title text-title-md font-semibold text-light-on-surface">
                            {notice.title}
                          </h3>
                          <p className="font-body text-body-md text-light-on-surface-variant">
                            {notice.schedule} — {notice.location}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-gutter-xs shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleQuickToggleNoticeHidden(notice)}
                            className="inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded border border-light-outline-variant hover:border-light-primary text-light-on-surface font-label text-label-sm whitespace-nowrap cursor-pointer"
                          >
                            {notice.hidden ? <Eye className="w-3.5 h-3.5" aria-hidden="true" /> : <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />}
                            <span>{notice.hidden ? 'انتشار' : 'مخفی'}</span>
                          </button>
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

              {/* TAB 2B: MULTIMEDIA & PUBLICATIONS CRUD */}
              {activeTab === 'multimedia' && (
                <section className="flex flex-col gap-gutter-lg">
                  <div className="flex flex-wrap items-center justify-between gap-gutter-md">
                    <div>
                      <h2 className="font-headline text-headline-md font-bold text-light-primary">
                        مدیریت جامع چندرسانه‌ای و نشریات پایگاه
                      </h2>
                      <p className="font-body text-body-md text-light-on-surface-variant">
                        گزارش‌های تصویری، ویدیوها، فایل‌های صوتی و نشریات الکترونیکی پایگاه را اضافه، ویرایش یا حذف کنید.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-gutter-xs">
                      {(
                        [
                          { id: 'photos', label: 'گزارش تصویری', icon: Image },
                          { id: 'videos', label: 'ویدیوها', icon: Film },
                          { id: 'audio', label: 'صوت و نوا', icon: Headphones },
                          { id: 'publications', label: 'نشریات', icon: BookOpen },
                        ] as const
                      ).map((sub) => {
                        const SubIcon = sub.icon;
                        const active = mmSubTab === sub.id;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => setMmSubTab(sub.id)}
                            className={
                              active
                                ? 'inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-sm font-medium cursor-pointer'
                                : 'inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:border-light-primary font-label text-label-sm font-medium cursor-pointer'
                            }
                          >
                            <SubIcon className="w-4 h-4" aria-hidden="true" />
                            <span>{sub.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {mmSubTab === 'photos' && (
                    <div className="flex flex-col gap-gutter-md">
                      <form
                        onSubmit={(e) => void handleSaveMultimedia('photos', e)}
                        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg grid grid-cols-1 md:grid-cols-2 gap-gutter-md"
                      >
                        <h3 className="md:col-span-2 font-title text-title-md font-semibold text-light-primary border-b border-light-outline-variant pb-gutter-xs">
                          افزودن یا ویرایش آلبوم گزارش تصویری
                        </h3>
                        <div className="flex flex-col gap-1">
                          <label htmlFor="mm-photo-title" className="font-label text-label-sm font-medium">عنوان آلبوم *</label>
                          <input
                            id="mm-photo-title"
                            type="text"
                            value={photoDraft.title}
                            onChange={(e) => setPhotoDraft({ ...photoDraft, title: e.target.value })}
                            className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label htmlFor="mm-photo-author" className="font-label text-label-sm font-medium">عکاس / واحد</label>
                          <input
                            id="mm-photo-author"
                            type="text"
                            value={photoDraft.photographer}
                            onChange={(e) => setPhotoDraft({ ...photoDraft, photographer: e.target.value })}
                            className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label htmlFor="mm-photo-date" className="font-label text-label-sm font-medium">تاریخ</label>
                          <input
                            id="mm-photo-date"
                            type="text"
                            value={photoDraft.date}
                            onChange={(e) => setPhotoDraft({ ...photoDraft, date: e.target.value })}
                            className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label htmlFor="mm-photo-count" className="font-label text-label-sm font-medium">تعداد تصاویر آلبوم</label>
                          <input
                            id="mm-photo-count"
                            type="text"
                            inputMode="numeric"
                            dir="ltr"
                            value={photoDraft.photoCount}
                            onChange={(e) => setPhotoDraft({ ...photoDraft, photoCount: sanitizeNumericInput(e.target.value) })}
                            onBlur={() =>
                              setPhotoDraft((prev) => ({
                                ...prev,
                                photoCount: String(clampIntegerInput(prev.photoCount, 1, 500, 1)),
                              }))
                            }
                            className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-mono text-mono-sm"
                          />
                        </div>
                        <div className="md:col-span-2 flex flex-col gap-1">
                          <label htmlFor="mm-photo-cover" className="font-label text-label-sm font-medium">
                            لینک مستقیم تصویر جلد آلبوم (https://...) یا فایل آپلودی *
                          </label>
                          <div className="flex flex-wrap items-center gap-gutter-sm">
                            <input
                              id="mm-photo-cover"
                              type="text"
                              dir="ltr"
                              placeholder="https://example.com/cover.jpg"
                              value={photoDraft.coverImg}
                              onChange={(e) => setPhotoDraft({ ...photoDraft, coverImg: e.target.value })}
                              className="flex-1 bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-mono text-mono-sm"
                            />
                            <label className="inline-flex items-center gap-1 px-gutter-md py-gutter-xs rounded border border-light-primary text-light-primary font-label text-label-sm cursor-pointer">
                              <Upload className="w-4 h-4" aria-hidden="true" />
                              <span>آپلود تصویر جلد</span>
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                className="sr-only"
                                onChange={(e) => void handleImageFileUpload(e, (url) => setPhotoDraft((p) => ({ ...p, coverImg: url })))}
                              />
                            </label>
                          </div>
                        </div>
                        <div className="md:col-span-2 flex flex-col gap-1">
                          <label htmlFor="mm-photo-frames" className="font-label text-label-sm font-medium">
                            لینک‌های مستقیم تصاویر گالری (هر خط یک لینک مستقیم تصویر؛ اختیاری: لینک | توضیح)
                          </label>
                          <textarea
                            id="mm-photo-frames"
                            rows={3}
                            dir="ltr"
                            placeholder={'https://example.com/photo-1.jpg | نمای اول مراسم\nhttps://example.com/photo-2.jpg | نمای دوم'}
                            value={photoDraft.imageUrlsText}
                            onChange={(e) => setPhotoDraft({ ...photoDraft, imageUrlsText: e.target.value })}
                            className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-mono text-mono-sm"
                          />
                        </div>
                        <div className="md:col-span-2 flex justify-end">
                          <button
                            type="submit"
                            disabled={mmSaving}
                            className="bg-light-primary hover:bg-light-primary-container text-light-on-primary px-gutter-lg py-gutter-xs rounded font-label text-label-sm font-medium cursor-pointer disabled:opacity-60"
                          >
                            {mmSaving ? 'در حال ثبت...' : photoDraft.id ? 'ذخیره ویرایش آلبوم' : 'افزودن گزارش تصویری'}
                          </button>
                        </div>
                      </form>

                      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md divide-y divide-light-outline-variant">
                        {overview.multimedia.photos.map((item) => (
                          <div key={item.id} className="p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
                            <div className="flex items-center gap-gutter-sm">
                              <FramedImage src={resolveAssetUrl(item.coverImg)} alt={item.alt} className="w-16 h-12 rounded border border-light-outline-variant shrink-0" />
                              <div>
                                <div className="font-title text-title-md font-semibold">{item.title}</div>
                                <div className="font-label text-label-sm text-light-on-surface-variant">{item.date} · {item.photographer}</div>
                              </div>
                            </div>
                            <div className="flex items-center gap-gutter-xs">
                              <button
                                type="button"
                                onClick={() =>
                                  setPhotoDraft({
                                    id: item.id,
                                    title: item.title,
                                    date: item.date,
                                    photographer: item.photographer,
                                    coverImg: item.coverImg,
                                    photoCount: String(item.photoCount),
                                    imageUrlsText: (item.frames ?? [])
                                      .map((f) => (f.caption && f.caption !== item.title ? `${f.img} | ${f.caption}` : f.img))
                                      .join('\n'),
                                  })
                                }
                                className="px-gutter-sm py-1 rounded border border-light-outline-variant hover:border-light-primary text-light-primary font-label text-label-sm cursor-pointer"
                              >
                                ویرایش
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteMultimedia('photos', item.id)}
                                className="px-gutter-sm py-1 rounded border border-light-outline-variant hover:border-light-error text-light-error font-label text-label-sm cursor-pointer"
                              >
                                حذف
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {mmSubTab === 'videos' && (
                    <div className="flex flex-col gap-gutter-md">
                      <form
                        onSubmit={(e) => void handleSaveMultimedia('videos', e)}
                        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg grid grid-cols-1 md:grid-cols-2 gap-gutter-md"
                      >
                        <h3 className="md:col-span-2 font-title text-title-md font-semibold text-light-primary border-b border-light-outline-variant pb-gutter-xs">
                          افزودن یا ویرایش گزارش ویدیویی
                        </h3>
                        <input
                          type="text"
                          aria-label="عنوان گزارش ویدیویی"
                          placeholder="عنوان گزارش ویدیویی *"
                          value={videoDraft.title}
                          onChange={(e) => setVideoDraft({ ...videoDraft, title: e.target.value })}
                          className="md:col-span-2 bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                        />
                        <input
                          type="text"
                          aria-label="نوع ویدیو"
                          placeholder="نوع برنامه (مثلاً گزارش خبری)"
                          value={videoDraft.kindLabel}
                          onChange={(e) => setVideoDraft({ ...videoDraft, kindLabel: e.target.value })}
                          className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                        />
                        <input
                          type="text"
                          aria-label="مدت زمان ویدیو"
                          placeholder="مدت زمان (مثلاً ۰۴:۲۰)"
                          value={videoDraft.duration}
                          onChange={(e) => setVideoDraft({ ...videoDraft, duration: e.target.value })}
                          className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                        />
                        <div className="md:col-span-2 flex flex-col gap-1">
                          <label htmlFor="mm-video-aparat" className="font-label text-label-sm font-medium">
                            لینک آپارات (برای پخش مستقیم) یا لینک مستقیم فایل ویدیو (MP4)
                          </label>
                          <input
                            id="mm-video-aparat"
                            type="text"
                            dir="ltr"
                            placeholder="https://www.aparat.com/v/AbCdEf یا کد iframe آپارات یا لینک مستقیم mp4"
                            value={videoDraft.aparatUrl}
                            onChange={(e) => setVideoDraft({ ...videoDraft, aparatUrl: e.target.value })}
                            className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-mono text-mono-sm"
                          />
                        </div>
                        <textarea
                          rows={2}
                          aria-label="خلاصه ویدیو"
                          placeholder="شرح گزارش ویدیویی..."
                          value={videoDraft.summary}
                          onChange={(e) => setVideoDraft({ ...videoDraft, summary: e.target.value })}
                          className="md:col-span-2 bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                        />
                        <div className="md:col-span-2 flex flex-col gap-1">
                          <label htmlFor="mm-video-thumb" className="font-label text-label-sm font-medium">
                            لینک مستقیم تصویر بندانگشتی (پوستر ویدیو)
                          </label>
                          <div className="flex flex-wrap items-center gap-gutter-sm">
                            <input
                              id="mm-video-thumb"
                              type="text"
                              dir="ltr"
                              value={videoDraft.thumbnail}
                              onChange={(e) => setVideoDraft({ ...videoDraft, thumbnail: e.target.value })}
                              className="flex-1 bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-mono text-mono-sm"
                            />
                            <label className="inline-flex items-center gap-1 px-gutter-md py-gutter-xs rounded border border-light-primary text-light-primary font-label text-label-sm cursor-pointer">
                              <Upload className="w-4 h-4" aria-hidden="true" />
                              <span>آپلود پوستر</span>
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                className="sr-only"
                                onChange={(e) => void handleImageFileUpload(e, (url) => setVideoDraft((v) => ({ ...v, thumbnail: url })))}
                              />
                            </label>
                            <button
                              type="submit"
                              disabled={mmSaving}
                              className="bg-light-primary hover:bg-light-primary-container text-light-on-primary px-gutter-lg py-gutter-xs rounded font-label text-label-sm font-medium cursor-pointer disabled:opacity-60"
                            >
                              {mmSaving ? 'در حال ثبت...' : videoDraft.id ? 'ذخیره ویرایش ویدیو' : 'افزودن ویدیو'}
                            </button>
                          </div>
                        </div>
                      </form>

                      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md divide-y divide-light-outline-variant">
                        {overview.multimedia.videos.map((item) => (
                          <div key={item.id} className="p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
                            <div>
                              <div className="font-title text-title-md font-semibold">{item.title}</div>
                              <div className="font-label text-label-sm text-light-on-surface-variant">
                                {item.kindLabel} · {item.duration} · {item.date}
                                {item.aparatUrl ? ' · دارای لینک پخش مستقیم' : ''}
                              </div>
                            </div>
                            <div className="flex items-center gap-gutter-xs">
                              <button
                                type="button"
                                onClick={() => setVideoDraft({ id: item.id, title: item.title, kindLabel: item.kindLabel, duration: item.duration, date: item.date, summary: item.summary, thumbnail: item.thumbnail, aparatUrl: item.aparatUrl ?? '' })}
                                className="px-gutter-sm py-1 rounded border border-light-outline-variant hover:border-light-primary text-light-primary font-label text-label-sm cursor-pointer"
                              >
                                ویرایش
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteMultimedia('videos', item.id)}
                                className="px-gutter-sm py-1 rounded border border-light-outline-variant hover:border-light-error text-light-error font-label text-label-sm cursor-pointer"
                              >
                                حذف
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {mmSubTab === 'audio' && (
                    <div className="flex flex-col gap-gutter-md">
                      <form
                        onSubmit={(e) => void handleSaveMultimedia('audio', e)}
                        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg grid grid-cols-1 md:grid-cols-2 gap-gutter-md"
                      >
                        <h3 className="md:col-span-2 font-title text-title-md font-semibold text-light-primary border-b border-light-outline-variant pb-gutter-xs">
                          افزودن یا ویرایش فایل صوتی / نوا
                        </h3>
                        <input
                          type="text"
                          aria-label="عنوان صوت"
                          placeholder="عنوان فایل صوتی یا سرود *"
                          value={audioDraft.title}
                          onChange={(e) => setAudioDraft({ ...audioDraft, title: e.target.value })}
                          className="md:col-span-2 bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                        />
                        <input
                          type="text"
                          aria-label="گوینده یا گروه اجرا"
                          placeholder="گوینده / گروه اجرا"
                          value={audioDraft.speaker}
                          onChange={(e) => setAudioDraft({ ...audioDraft, speaker: e.target.value })}
                          className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                        />
                        <input
                          type="text"
                          aria-label="مدت زمان صوت"
                          placeholder="مدت زمان (مثلاً ۰۵:۳۰)"
                          value={audioDraft.duration}
                          onChange={(e) => setAudioDraft({ ...audioDraft, duration: e.target.value })}
                          className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                        />
                        <textarea
                          rows={2}
                          aria-label="توضیحات صوت"
                          placeholder="توضیح فایل صوتی..."
                          value={audioDraft.description}
                          onChange={(e) => setAudioDraft({ ...audioDraft, description: e.target.value })}
                          className="md:col-span-2 bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                        />
                        <div className="md:col-span-2 flex justify-end">
                          <button
                            type="submit"
                            disabled={mmSaving}
                            className="bg-light-primary hover:bg-light-primary-container text-light-on-primary px-gutter-lg py-gutter-xs rounded font-label text-label-sm font-medium cursor-pointer disabled:opacity-60"
                          >
                            {mmSaving ? 'در حال ثبت...' : audioDraft.id ? 'ذخیره ویرایش صوت' : 'افزودن فایل صوتی'}
                          </button>
                        </div>
                      </form>

                      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md divide-y divide-light-outline-variant">
                        {overview.multimedia.audio.map((item) => (
                          <div key={item.id} className="p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
                            <div>
                              <div className="font-title text-title-md font-semibold">{item.title}</div>
                              <div className="font-label text-label-sm text-light-on-surface-variant">{item.speaker} · {item.duration}</div>
                            </div>
                            <div className="flex items-center gap-gutter-xs">
                              <button
                                type="button"
                                onClick={() => setAudioDraft({ id: item.id, title: item.title, icon: item.icon, duration: item.duration, durationSeconds: item.durationSeconds, date: item.date, speaker: item.speaker, description: item.description })}
                                className="px-gutter-sm py-1 rounded border border-light-outline-variant hover:border-light-primary text-light-primary font-label text-label-sm cursor-pointer"
                              >
                                ویرایش
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteMultimedia('audio', item.id)}
                                className="px-gutter-sm py-1 rounded border border-light-outline-variant hover:border-light-error text-light-error font-label text-label-sm cursor-pointer"
                              >
                                حذف
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {mmSubTab === 'publications' && (
                    <div className="flex flex-col gap-gutter-md">
                      <form
                        onSubmit={(e) => void handleSaveMultimedia('publications', e)}
                        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg grid grid-cols-1 md:grid-cols-2 gap-gutter-md"
                      >
                        <h3 className="md:col-span-2 font-title text-title-md font-semibold text-light-primary border-b border-light-outline-variant pb-gutter-xs">
                          افزودن یا ویرایش نشریه الکترونیکی پایگاه
                        </h3>
                        <input
                          type="text"
                          aria-label="عنوان نشریه"
                          placeholder="عنوان نشریه *"
                          value={pubDraft.title}
                          onChange={(e) => setPubDraft({ ...pubDraft, title: e.target.value })}
                          className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                        />
                        <input
                          type="text"
                          aria-label="شماره نشریه"
                          placeholder="شماره و دوره انتشار"
                          value={pubDraft.issueLabel}
                          onChange={(e) => setPubDraft({ ...pubDraft, issueLabel: e.target.value })}
                          className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                        />
                        <input
                          type="text"
                          aria-label="زیرعنوان نشریه"
                          placeholder="توضیح کوتاه نشریه"
                          value={pubDraft.subtitle}
                          onChange={(e) => setPubDraft({ ...pubDraft, subtitle: e.target.value })}
                          className="md:col-span-2 bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                        />
                        <textarea
                          rows={2}
                          aria-label="سرفصل‌های نشریه"
                          placeholder="سرفصل‌های مهم نشریه (هر سطر یک مورد)"
                          value={pubDraft.highlightsText}
                          onChange={(e) => setPubDraft({ ...pubDraft, highlightsText: e.target.value })}
                          className="md:col-span-2 bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                        />
                        <div className="md:col-span-2 flex justify-end">
                          <button
                            type="submit"
                            disabled={mmSaving}
                            className="bg-light-primary hover:bg-light-primary-container text-light-on-primary px-gutter-lg py-gutter-xs rounded font-label text-label-sm font-medium cursor-pointer disabled:opacity-60"
                          >
                            {mmSaving ? 'در حال ثبت...' : pubDraft.id ? 'ذخیره ویرایش نشریه' : 'انتشار نشریه'}
                          </button>
                        </div>
                      </form>

                      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md divide-y divide-light-outline-variant">
                        {overview.multimedia.publications.map((item) => (
                          <div key={item.id} className="p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
                            <div>
                              <div className="font-title text-title-md font-semibold">{item.title} ({item.issueLabel})</div>
                              <div className="font-label text-label-sm text-light-on-surface-variant">{item.subtitle}</div>
                            </div>
                            <div className="flex items-center gap-gutter-xs">
                              <button
                                type="button"
                                onClick={() => setPubDraft({ id: item.id, issueLabel: item.issueLabel, title: item.title, subtitle: item.subtitle, pages: item.pages, fileSizeKb: item.fileSizeKb, coverImg: item.coverImg, highlightsText: item.highlights.join('\n') })}
                                className="px-gutter-sm py-1 rounded border border-light-outline-variant hover:border-light-primary text-light-primary font-label text-label-sm cursor-pointer"
                              >
                                ویرایش
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteMultimedia('publications', item.id)}
                                className="px-gutter-sm py-1 rounded border border-light-outline-variant hover:border-light-error text-light-error font-label text-label-sm cursor-pointer"
                              >
                                حذف
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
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
                    {overview.requests.length === 0 ? (
                      <p className="p-gutter-lg text-center font-body text-body-md text-light-on-surface-variant">
                        در حال حاضر درخواستی در سامانه ثبت نشده است.
                      </p>
                    ) : (
                      overview.requests.map((req) => {
                        const draft = serviceDrafts[req.trackingCode] ?? {
                          status: req.status,
                          unitNote: req.unitNote,
                        };
                        return (
                          <div key={req.trackingCode} className="p-gutter-md flex flex-col gap-gutter-sm">
                            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                              <div className="flex flex-wrap items-center gap-gutter-sm">
                                <strong className="font-mono text-mono-sm text-light-primary" dir="ltr">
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
                              <div className="md:col-span-6">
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
                              <div className="md:col-span-3 flex items-center justify-end gap-gutter-xs">
                                <button
                                  type="button"
                                  disabled={savingServiceCode === req.trackingCode || deletingServiceCode === req.trackingCode}
                                  onClick={() => handleSaveServiceStatus(req.trackingCode)}
                                  className="flex-1 bg-light-primary hover:bg-light-primary-container text-light-on-primary px-gutter-md py-gutter-xs rounded font-label text-label-sm font-medium cursor-pointer disabled:opacity-60 whitespace-nowrap"
                                >
                                  {savingServiceCode === req.trackingCode ? 'در حال ثبت...' : 'ذخیره وضعیت'}
                                </button>
                                <button
                                  type="button"
                                  aria-label={`حذف پرونده ${req.trackingCode}`}
                                  disabled={deletingServiceCode === req.trackingCode || savingServiceCode === req.trackingCode}
                                  onClick={() => void handleDeleteServiceRequest(req.trackingCode)}
                                  className="px-gutter-md py-gutter-xs rounded border border-light-outline-variant hover:border-light-error text-light-error font-label text-label-sm font-medium cursor-pointer disabled:opacity-60 whitespace-nowrap"
                                >
                                  {deletingServiceCode === req.trackingCode ? 'حذف...' : 'حذف'}
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </section>
              )}

              {/* TAB 4: SECURITY CENTER & INCIDENT REPORTS TO CHIEF */}
              {activeTab === 'security' && (
                <section className="flex flex-col gap-gutter-xl">
                  {/* Chief / Commander Incident Reports */}
                  <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
                    <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-xs">
                      <div className="flex items-center gap-gutter-xs">
                        <ShieldAlert className="w-5 h-5 text-light-error shrink-0" aria-hidden="true" />
                        <h2 className="font-headline text-headline-md font-bold text-light-primary">
                          کارتابل گزارش رخدادهای امنیتی به رییس و فرمانده پایگاه ({toPersianDigits(overview.incidents.length)})
                        </h2>
                      </div>
                      {unreadIncidentsCount > 0 && (
                        <button
                          type="button"
                          disabled={securityBusy}
                          onClick={() => void handleMarkIncidentsRead()}
                          className="inline-flex items-center gap-1 px-gutter-md py-gutter-xs rounded bg-light-primary hover:bg-light-primary-container text-light-on-primary font-label text-label-sm cursor-pointer disabled:opacity-60"
                        >
                          <CheckCheck className="w-4 h-4" aria-hidden="true" />
                          <span>تأیید بررسی همه گزارش‌ها</span>
                        </button>
                      )}
                    </div>

                    {overview.incidents.length === 0 ? (
                      <p className="font-body text-body-md text-light-on-surface-variant">
                        تاکنون هیچ تلاش غیرمجاز یا رفتار رباتی برای ورود به سامانه گزارش نشده است.
                      </p>
                    ) : (
                      <div className="divide-y divide-light-outline-variant">
                        {overview.incidents.map((inc) => (
                          <div key={inc.id} className="py-gutter-sm flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
                            <div className="flex flex-col gap-1">
                              <div className="flex flex-wrap items-center gap-gutter-xs font-label text-label-sm">
                                <span
                                  className={
                                    inc.severity === 'critical'
                                      ? 'px-2 py-0.5 rounded bg-light-error text-white font-semibold'
                                      : inc.severity === 'high'
                                        ? 'px-2 py-0.5 rounded bg-light-error-container text-light-on-error-container font-semibold'
                                        : 'px-2 py-0.5 rounded bg-gold-accent/25 text-light-primary font-semibold'
                                  }
                                >
                                  {inc.severity === 'critical' ? 'بحرانی' : inc.severity === 'high' ? 'هشدار بالا' : 'متوسط'}
                                </span>
                                <span className="font-mono text-mono-sm text-light-primary" dir="ltr">
                                  IP: {inc.ip}
                                </span>
                                <span className="text-light-on-surface-variant tabular-nums">
                                  تلاش: {toPersianDigits(inc.attemptCount)}
                                </span>
                                <span className="font-mono text-mono-sm text-light-on-surface-variant" dir="ltr">
                                  {inc.timestampIso.slice(0, 19).replace('T', ' ')}
                                </span>
                                {inc.status === 'unread' && (
                                  <span className="px-1.5 py-0.5 rounded bg-light-secondary text-white text-[11px]">
                                    جدید — خوانده‌نشده
                                  </span>
                                )}
                              </div>
                              <p className="font-body text-body-md font-medium text-light-on-surface">{inc.detail}</p>
                              <span className="font-mono text-mono-sm text-light-on-surface-variant line-clamp-1" dir="ltr">
                                UA: {inc.userAgent}
                              </span>
                            </div>
                            {inc.status === 'unread' && (
                              <button
                                type="button"
                                disabled={securityBusy}
                                onClick={() => void handleMarkIncidentsRead(inc.id)}
                                className="inline-flex items-center gap-1 px-gutter-md py-gutter-xs rounded border border-light-outline-variant hover:border-light-primary text-light-primary font-label text-label-sm whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>تأیید بررسی</span>
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Active IP Lockouts + Manual Ban */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
                    <div className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
                      <div className="flex items-center gap-gutter-xs border-b border-light-outline-variant pb-gutter-xs">
                        <Ban className="w-5 h-5 text-light-error shrink-0" aria-hidden="true" />
                        <h3 className="font-title text-title-md font-semibold text-light-primary">
                          نشانی‌های IP قفل‌شده فعال ({toPersianDigits(activeIpLockCount)})
                        </h3>
                      </div>
                      {overview.ipBlocks.length === 0 ? (
                        <p className="font-body text-body-md text-light-on-surface-variant">
                          در حال حاضر هیچ نشانی IP در فهرست قفل موقت قرار ندارد.
                        </p>
                      ) : (
                        <div className="divide-y divide-light-outline-variant">
                          {overview.ipBlocks.map((block) => (
                            <div key={block.ip} className="py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm">
                              <div className="flex flex-col gap-0.5">
                                <div className="flex items-center gap-gutter-xs">
                                  <strong className="font-mono text-mono-sm text-light-error" dir="ltr">{block.ip}</strong>
                                  <span className="font-label text-label-sm text-light-secondary">
                                    ({block.source === 'auto' ? 'قفل خودکار سیستم' : 'مسدودسازی دستی'})
                                  </span>
                                </div>
                                <span className="font-body text-body-md text-light-on-surface-variant">{block.reason}</span>
                                <span className="font-mono text-mono-sm text-light-on-surface-variant" dir="ltr">
                                  Until: {new Date(block.lockedUntilMs).toISOString().slice(0, 19).replace('T', ' ')}
                                </span>
                              </div>
                              <button
                                type="button"
                                disabled={securityBusy}
                                onClick={() => void handleUnblockIp(block.ip)}
                                className="inline-flex items-center gap-1 px-gutter-md py-gutter-xs rounded border border-light-primary text-light-primary hover:bg-light-surface-container-low font-label text-label-sm font-medium cursor-pointer"
                              >
                                <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>رفع مسدودیت</span>
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <form
                      onSubmit={(e) => void handleManualBlockIp(e)}
                      className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-sm"
                    >
                      <h3 className="font-title text-title-md font-semibold text-light-primary border-b border-light-outline-variant pb-gutter-xs">
                        مسدودسازی دستی IP مشکوک
                      </h3>
                      <div className="flex flex-col gap-1">
                        <label htmlFor="sec-block-ip" className="font-label text-label-sm font-medium">نشانی IP</label>
                        <input
                          id="sec-block-ip"
                          type="text"
                          dir="ltr"
                          value={blockIpInput}
                          onChange={(e) => setBlockIpInput(e.target.value)}
                          placeholder="مثلاً 192.168.1.50"
                          className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-mono text-mono-sm"
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <label htmlFor="sec-block-mins" className="font-label text-label-sm font-medium">مدت قفل (دقیقه)</label>
                        <input
                          id="sec-block-mins"
                          type="text"
                          inputMode="numeric"
                          dir="ltr"
                          value={blockMinutesInput}
                          onChange={(e) => setBlockMinutesInput(sanitizeNumericInput(e.target.value))}
                          onBlur={() => setBlockMinutesInput((prev) => String(clampIntegerInput(prev, 5, 10080, 60)))}
                          className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-mono text-mono-sm"
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <label htmlFor="sec-block-reason" className="font-label text-label-sm font-medium">علت مسدودسازی</label>
                        <input
                          id="sec-block-reason"
                          type="text"
                          value={blockReasonInput}
                          onChange={(e) => setBlockReasonInput(e.target.value)}
                          className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={securityBusy}
                        className="bg-light-error text-white px-gutter-md py-gutter-xs rounded font-label text-label-sm font-medium cursor-pointer disabled:opacity-60"
                      >
                        اعمال مسدودیت فوری IP
                      </button>
                    </form>
                  </div>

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

              {/* TAB 5: PORTAL SETTINGS, MAINTENANCE MODE & GRANULAR SECTION CONTROLS */}
              {activeTab === 'settings' && settingsDraft && (
                <section className="flex flex-col gap-gutter-xl">
                  <form
                    onSubmit={handleSaveSettings}
                    className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-lg"
                  >
                    {/* Maintenance Mode Block */}
                    <div className="p-gutter-md rounded border border-gold-accent bg-light-surface-container-low flex flex-col gap-gutter-md">
                      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                        <div className="flex items-center gap-gutter-xs">
                          <Wrench className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
                          <h2 className="font-title text-title-md font-bold text-light-primary">
                            تنظیمات حالت «سایت در حال بروزرسانی است»
                          </h2>
                        </div>
                        <label className="inline-flex items-center gap-2 font-label text-label-sm font-semibold text-light-primary cursor-pointer">
                          <input
                            type="checkbox"
                            checked={settingsDraft.maintenanceMode}
                            onChange={(e) => setSettingsDraft({ ...settingsDraft, maintenanceMode: e.target.checked })}
                          />
                          <span>نمایش صفحه بروزرسانی به جای سایت عمومی</span>
                        </label>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                        <div className="flex flex-col gap-1">
                          <label htmlFor="set-maint-title" className="font-label text-label-sm font-medium">تیتر صفحه بروزرسانی</label>
                          <input
                            id="set-maint-title"
                            type="text"
                            value={settingsDraft.maintenanceTitle}
                            onChange={(e) => setSettingsDraft({ ...settingsDraft, maintenanceTitle: e.target.value })}
                            className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label htmlFor="set-maint-eta" className="font-label text-label-sm font-medium">زمان تقریبی پایان بروزرسانی</label>
                          <input
                            id="set-maint-eta"
                            type="text"
                            value={settingsDraft.maintenanceEta}
                            onChange={(e) => setSettingsDraft({ ...settingsDraft, maintenanceEta: e.target.value })}
                            className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                          />
                        </div>
                        <div className="flex flex-col gap-1 md:col-span-2">
                          <label htmlFor="set-maint-msg" className="font-label text-label-sm font-medium">پیام رسمی به کاربران</label>
                          <textarea
                            id="set-maint-msg"
                            rows={2}
                            value={settingsDraft.maintenanceMessage}
                            onChange={(e) => setSettingsDraft({ ...settingsDraft, maintenanceMessage: e.target.value })}
                            className="bg-light-surface border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Section Visibility & Anti-Bot Policy */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md">
                      <div className="p-gutter-md rounded border border-light-outline-variant bg-light-surface flex flex-col gap-gutter-xs">
                        <span className="font-label text-label-sm font-semibold text-light-primary">
                          نمایش یا عدم نمایش بخش‌های صفحه اول سایت:
                        </span>
                        <label className="inline-flex items-center gap-2 font-body text-body-md cursor-pointer">
                          <input type="checkbox" checked={settingsDraft.showHero} onChange={(e) => setSettingsDraft({ ...settingsDraft, showHero: e.target.checked })} />
                          <span>اسلایدر ویژه و بخش بالای صفحه</span>
                        </label>
                        <label className="inline-flex items-center gap-2 font-body text-body-md cursor-pointer">
                          <input type="checkbox" checked={settingsDraft.showNotices} onChange={(e) => setSettingsDraft({ ...settingsDraft, showNotices: e.target.checked })} />
                          <span>اطلاعیه‌های فوری و پویش‌ها</span>
                        </label>
                        <label className="inline-flex items-center gap-2 font-body text-body-md cursor-pointer">
                          <input type="checkbox" checked={settingsDraft.showNews} onChange={(e) => setSettingsDraft({ ...settingsDraft, showNews: e.target.checked })} />
                          <span>بخش اخبار و گزارش‌ها</span>
                        </label>
                        <label className="inline-flex items-center gap-2 font-body text-body-md cursor-pointer">
                          <input type="checkbox" checked={settingsDraft.showMultimedia} onChange={(e) => setSettingsDraft({ ...settingsDraft, showMultimedia: e.target.checked })} />
                          <span>بخش چندرسانه‌ای و نشریات</span>
                        </label>
                        <label className="inline-flex items-center gap-2 font-body text-body-md cursor-pointer">
                          <input type="checkbox" checked={settingsDraft.showServices} onChange={(e) => setSettingsDraft({ ...settingsDraft, showServices: e.target.checked })} />
                          <span>میز خدمات الکترونیک و پیگیری پرونده</span>
                        </label>
                      </div>

                      <div className="p-gutter-md rounded border border-light-outline-variant bg-light-surface flex flex-col gap-gutter-sm">
                        <span className="font-label text-label-sm font-semibold text-light-primary">
                          سیاست قفل خودکار IP و حفاظت ورود:
                        </span>
                        <div className="flex flex-col gap-1">
                          <label htmlFor="set-max-fail" className="font-label text-label-sm font-medium">
                            حداکثر خطای مجاز پیش از قفل شدن IP
                          </label>
                          <input
                            id="set-max-fail"
                            type="text"
                            inputMode="numeric"
                            dir="ltr"
                            value={maxFailedInput}
                            onChange={(e) => setMaxFailedInput(sanitizeNumericInput(e.target.value))}
                            onBlur={() => {
                              const clamped = clampIntegerInput(maxFailedInput, 2, 10, 3);
                              setMaxFailedInput(String(clamped));
                              setSettingsDraft((prev) => (prev ? { ...prev, maxFailedAttempts: clamped } : prev));
                            }}
                            className="bg-light-surface-container-lowest border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-mono text-mono-sm"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label htmlFor="set-ban-mins" className="font-label text-label-sm font-medium">
                            مدت قفل خودکار IP مهاجم (دقیقه)
                          </label>
                          <input
                            id="set-ban-mins"
                            type="text"
                            inputMode="numeric"
                            dir="ltr"
                            value={ipBanInput}
                            onChange={(e) => setIpBanInput(sanitizeNumericInput(e.target.value))}
                            onBlur={() => {
                              const clamped = clampIntegerInput(ipBanInput, 5, 1440, 30);
                              setIpBanInput(String(clamped));
                              setSettingsDraft((prev) => (prev ? { ...prev, ipBanMinutes: clamped } : prev));
                            }}
                            className="bg-light-surface-container-lowest border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-mono text-mono-sm"
                          />
                        </div>
                      </div>
                    </div>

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
                          ساعت و تاریخ نوار بالا (خودکار به وقت ایران)
                        </label>
                        <input
                          id="set-date"
                          type="text"
                          readOnly
                          value={getIranClockSnapshot().jalaliLong}
                          className="bg-light-surface-container-low border border-light-outline-variant rounded px-gutter-md py-gutter-xs font-body text-body-md text-light-on-surface-variant cursor-default"
                        />
                      </div>

                      <div className="flex flex-col gap-gutter-xs">
                        <label htmlFor="set-updated" className="font-label text-label-sm font-medium">
                          تاریخ آخرین به‌روزرسانی (ثبت خودکار هنگام ویرایش)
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

                      <div className="md:col-span-2 bg-light-surface border border-light-outline-variant rounded p-gutter-md flex flex-col gap-gutter-sm">
                        <div className="flex flex-wrap items-center justify-between gap-gutter-xs border-b border-light-outline-variant pb-gutter-xs">
                          <span className="font-label text-label-sm font-semibold text-light-primary">
                            شناسه‌های رسمی پیام‌رسان‌های داخلی ایران
                          </span>
                          <span className="font-label text-label-sm text-light-on-surface-variant">
                            فعال: {toPersianDigits(getActiveDomesticMessengers(settingsDraft).length)} از{' '}
                            {toPersianDigits(DOMESTIC_MESSENGERS_CATALOG.length)} — موارد خالی در سایت نمایش داده نمی‌شوند
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-sm">
                          {DOMESTIC_MESSENGERS_CATALOG.map((messenger) => (
                            <div key={messenger.key} className="flex flex-col gap-1">
                              <label htmlFor={`set-${messenger.key}`} className="font-label text-label-sm font-medium">
                                شناسه رسمی {messenger.shortName}
                              </label>
                              <input
                                id={`set-${messenger.key}`}
                                type="text"
                                dir="ltr"
                                placeholder={messenger.placeholder}
                                value={String(settingsDraft[messenger.key] ?? '')}
                                onChange={(e) =>
                                  setSettingsDraft({
                                    ...settingsDraft,
                                    [messenger.key]: e.target.value,
                                  })
                                }
                                className="bg-light-surface-container-lowest border border-light-outline-variant rounded px-gutter-sm py-1.5 font-mono text-mono-sm"
                              />
                            </div>
                          ))}
                        </div>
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
