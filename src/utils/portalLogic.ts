export type NewsCategory =
  | 'all'
  | 'jehadi'
  | 'cultural'
  | 'martyrs';

export type NoticeBadgeVariant = 'important' | 'active' | 'campaign';

export type ServiceType =
  | 'membership'
  | 'jehadi_group'
  | 'counseling'
  | 'commander_contact';

export type RequestStatus = 'pending' | 'reviewing' | 'approved';

export interface HeroSlide {
  id: string;
  newsId: string;
  img: string;
  alt: string;
  tag: string;
  date: string;
  title: string;
  desc: string;
}

export interface NoticeItem {
  id: string;
  badgeText: string;
  variant: NoticeBadgeVariant;
  date: string;
  title: string;
  summary: string;
  location: string;
  schedule: string;
  actionServiceType?: ServiceType;
  actionLabel?: string;
}

export interface NewsArticle {
  id: string;
  date: string;
  category: Exclude<NewsCategory, 'all'>;
  categoryLabel: string;
  title: string;
  summary: string;
  body: string[];
  author: string;
  readingMinutes: number;
  img: string;
  alt: string;
  caption: string;
}

export interface PhotoGalleryItem {
  id: string;
  date: string;
  photoCount: number;
  title: string;
  photographer: string;
  coverImg: string;
  alt: string;
  frames: {
    img: string;
    caption: string;
  }[];
}

export interface VideoReportItem {
  id: string;
  kindLabel: string;
  duration: string;
  date: string;
  title: string;
  summary: string;
  thumbnail: string;
  alt: string;
  chapters: { time: string; label: string }[];
  transcript: string;
}

export interface AudioTrackItem {
  id: string;
  icon: 'headphones' | 'mic';
  title: string;
  duration: string;
  durationSeconds: number;
  date: string;
  speaker: string;
  description: string;
  baseFreqHz: number;
}

export interface PublicationItem {
  id: string;
  issueLabel: string;
  title: string;
  subtitle: string;
  pages: number;
  fileSizeKb: number;
  coverImg: string;
  alt: string;
  highlights: string[];
  pdfFileName: string;
}

export interface ServiceSubmissionInput {
  serviceType: ServiceType;
  fullName: string;
  phone: string;
  nationalId?: string;
  ageGroup?: string;
  address?: string;
  details: string;
}

export interface ServiceRequestRecord extends ServiceSubmissionInput {
  trackingCode: string;
  status: RequestStatus;
  submittedAtJalali: string;
  createdAtIso: string;
  unitNote: string;
}

export interface PortalSettings {
  bismillahText: string;
  currentDateJalali: string;
  districtName: string;
  siteTitle: string;
  siteSubtitle: string;
  footerDescription: string;
  address: string;
  phone: string;
  eitaaDisplay: string;
  eitaaHandle: string;
  baleHandle: string;
  virastyHandle: string;
  aparatHandle: string;
  updatedDateJalali: string;
  featuredNewsIds: string[];
}

export interface NewsArticleInput {
  id?: string;
  date: string;
  category: Exclude<NewsCategory, 'all'>;
  categoryLabel?: string;
  title: string;
  summary: string;
  body: string[];
  author: string;
  readingMinutes: number;
  img: string;
  alt: string;
  caption: string;
}

export interface NoticeInput {
  id?: string;
  badgeText: string;
  variant: NoticeBadgeVariant;
  date: string;
  title: string;
  summary: string;
  location: string;
  schedule: string;
  actionServiceType?: ServiceType;
  actionLabel?: string;
}

export interface AdminAuditEntry {
  id: string;
  action: string;
  detail: string;
  timestampIso: string;
  actor: string;
}

export interface MediaUploadRecord {
  key: string;
  url: string;
  contentType: string;
  sizeBytes: number;
  uploadedAtIso: string;
}

export const SERVICE_METADATA: Record<
  ServiceType,
  {
    title: string;
    shortDesc: string;
    unitNote: string;
    requiresNationalId: boolean;
    requiresDetails: boolean;
    detailLabel: string;
    detailPlaceholder: string;
  }
> = {
  membership: {
    title: 'ثبت‌نام عضویت بسیج',
    shortDesc: 'درخواست عضویت عادی و فعال و تکمیل مدارک پرونده در پایگاه مقاومت.',
    unitNote: 'پرونده پس از ثبت به واحد نیروی انسانی پایگاه شهید دستغیب ارجاع می‌شود.',
    requiresNationalId: true,
    requiresDetails: false,
    detailLabel: 'سوابق فرهنگی، مهارتی یا توضیحات تکمیلی',
    detailPlaceholder: 'در صورت داشتن سابقه فعالیت فرهنگی، ورزشی یا مهارتی یادداشت نمایید...',
  },
  jehadi_group: {
    title: 'نام‌نویسی گروه جهادی',
    shortDesc: 'اعلام آمادگی برای حضور در اردوهای عمرانی، فرهنگی و پزشکی محله.',
    unitNote: 'درخواست شما در کارگروه جهادی و محرومیت‌زدایی پایگاه بررسی می‌گردد.',
    requiresNationalId: false,
    requiresDetails: true,
    detailLabel: 'زمینه همکاری و تخصص (عمرانی، آموزشی، درمانی، توزیع ارزاق)',
    detailPlaceholder: 'تخصص، مهارت و روزهای آزاد خود برای شرکت در اردوهای جهادی را بنویسید...',
  },
  counseling: {
    title: 'مشاوره و مددکاری محله',
    shortDesc: 'ثبت درخواست بررسی نیازهای معیشتی و مشاوره خانوادگی اهالی منطقه.',
    unitNote: 'درخواست با حفظ محرمانگی کامل توسط هیئت امنای مسجد و واحد مددکاری پیگیری می‌شود.',
    requiresNationalId: false,
    requiresDetails: true,
    detailLabel: 'شرح درخواست مددکاری یا موضوع مشاوره',
    detailPlaceholder: 'نیاز معیشتی، جهیزیه، تحصیلی یا درخواست مشاوره خانواده را با دقت توضیح دهید...',
  },
  commander_contact: {
    title: 'ارتباط با فرماندهی پایگاه',
    shortDesc: 'ارسال پیشنهادات، انتقادات و درخواست ملاقات حضوری در پایگاه.',
    unitNote: 'پیام شما مستقیماً در کارتابل فرماندهی پایگاه مقاومت بسیج شهید دستغیب ثبت شد.',
    requiresNationalId: false,
    requiresDetails: true,
    detailLabel: 'متن پیام، پیشنهاد یا درخواست ملاقات',
    detailPlaceholder: 'پیشنهاد، انتقاد یا زمان پیشنهادی برای ملاقات حضوری را ثبت کنید...',
  },
};

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}

export function normalizeDigits(input: string): string {
  const persianMap: Record<string, string> = {
    '۰': '0',
    '۱': '1',
    '۲': '2',
    '۳': '3',
    '۴': '4',
    '۵': '5',
    '۶': '6',
    '۷': '7',
    '۸': '8',
    '۹': '9',
    '٠': '0',
    '١': '1',
    '٢': '2',
    '٣': '3',
    '٤': '4',
    '٥': '5',
    '٦': '6',
    '٧': '7',
    '٨': '8',
    '٩': '9',
  };
  return input.replace(/[۰-۹٠-٩]/g, (ch) => persianMap[ch] ?? ch);
}

export function normalizePersianText(input: string): string {
  return normalizeDigits(input)
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\u200c/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function nextSlideIndex(current: number, total: number): number {
  if (total <= 0) return 0;
  return (current + 1) % total;
}

export function prevSlideIndex(current: number, total: number): number {
  if (total <= 0) return 0;
  return (current - 1 + total) % total;
}

export function filterNews(
  articles: NewsArticle[],
  options: { query?: string; category?: NewsCategory }
): NewsArticle[] {
  const normalizedQuery = normalizePersianText(options.query ?? '');
  const category = options.category ?? 'all';

  return articles.filter((article) => {
    if (category !== 'all' && article.category !== category) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }
    const haystack = normalizePersianText(
      [
        article.title,
        article.summary,
        article.categoryLabel,
        article.date,
        article.author,
        ...article.body,
      ].join(' ')
    );
    return haystack.includes(normalizedQuery);
  });
}

export function isValidIranianNationalId(code: string): boolean {
  const digits = normalizeDigits(code).replace(/\s+/g, '');
  if (!/^\d{10}$/.test(digits)) return false;
  if (/^(\d)\1{9}$/.test(digits)) return false;

  const check = Number(digits[9]);
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += Number(digits[i]) * (10 - i);
  }
  const remainder = sum % 11;
  return remainder < 2 ? check === remainder : check === 11 - remainder;
}

export function validateServiceSubmission(
  input: ServiceSubmissionInput
): { valid: true; sanitized: ServiceSubmissionInput } | { valid: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const meta = SERVICE_METADATA[input.serviceType];

  if (!meta) {
    errors.serviceType = 'نوع خدمت انتخاب‌شده معتبر نیست.';
  }

  const fullName = input.fullName.trim();
  if (fullName.length < 3) {
    errors.fullName = 'لطفاً نام و نام خانوادگی را کامل وارد نمایید (حداقل ۳ حرف).';
  }

  const normalizedPhone = normalizeDigits(input.phone).replace(/[\s-]/g, '');
  if (!/^(09\d{9}|0\d{2,3}\d{7,8})$/.test(normalizedPhone)) {
    errors.phone = 'شماره تماس معتبر وارد نمایید (مثال: ۰۹۱۸۱۲۳۴۵۶۷).';
  }

  const normalizedNationalId = normalizeDigits(input.nationalId ?? '').replace(/\s+/g, '');
  if (meta?.requiresNationalId) {
    if (!normalizedNationalId) {
      errors.nationalId = 'وارد کردن کد ملی ۱۰ رقمی برای ثبت‌نام عضویت الزامی است.';
    } else if (!isValidIranianNationalId(normalizedNationalId)) {
      errors.nationalId = 'کد ملی وارد شده معتبر نیست.';
    }
  } else if (normalizedNationalId && !isValidIranianNationalId(normalizedNationalId)) {
    errors.nationalId = 'در صورت وارد کردن کد ملی، باید ۱۰ رقم معتبر باشد.';
  }

  const details = input.details.trim();
  if (meta?.requiresDetails && details.length < 10) {
    errors.details = 'لطفاً شرح درخواست را حداقل در ۱۰ حرف توضیح دهید.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    sanitized: {
      serviceType: input.serviceType,
      fullName,
      phone: normalizedPhone,
      nationalId: normalizedNationalId || undefined,
      ageGroup: input.ageGroup?.trim() || undefined,
      address: input.address?.trim() || undefined,
      details,
    },
  };
}

export function generateTrackingCode(sequenceNumber: number, jalaliYear = '1405'): string {
  const cleanYear = normalizeDigits(jalaliYear).replace(/\D/g, '').slice(0, 4) || '1405';
  const padded = String(Math.max(1, Math.floor(sequenceNumber))).padStart(4, '0');
  return `KNG-${cleanYear}-${padded}`;
}

export function formatStatusLabel(status: RequestStatus): string {
  switch (status) {
    case 'pending':
      return 'ثبت شده — در صف بررسی';
    case 'reviewing':
      return 'در حال بررسی توسط واحد مربوطه';
    case 'approved':
      return 'تأیید و اقدام شده';
  }
}

export function isSafeAssetOrHttpUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return !/[\s<>"'`]/.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeMediaFilename(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? 'media';
  const cleaned = base
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^\.+/, '');
  return cleaned || 'upload.jpg';
}

const CATEGORY_LABELS: Record<Exclude<NewsCategory, 'all'>, string> = {
  jehadi: 'خدمات اجتماعی و جهادی',
  cultural: 'فرهنگی و آموزشی',
  martyrs: 'ایثار و شهادت',
};

export function validateNewsInput(
  input: Partial<NewsArticleInput>
): { valid: true; sanitized: NewsArticleInput } | { valid: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const category = input.category;
  if (!category || !(category in CATEGORY_LABELS)) {
    errors.category = 'دسته‌بندی خبر معتبر نیست.';
  }

  const title = (input.title ?? '').trim();
  if (title.length < 6 || title.length > 220) {
    errors.title = 'عنوان خبر باید بین ۶ تا ۲۲۰ کاراکتر باشد.';
  }

  const summary = (input.summary ?? '').trim();
  if (summary.length < 10 || summary.length > 500) {
    errors.summary = 'خلاصه خبر باید بین ۱۰ تا ۵۰۰ کاراکتر باشد.';
  }

  const rawBody = Array.isArray(input.body)
    ? input.body.map((p) => String(p).trim()).filter(Boolean)
    : [];
  if (rawBody.length === 0) {
    errors.body = 'متن کامل خبر باید حداقل یک پاراگراف داشته باشد.';
  }

  const author = (input.author ?? '').trim() || 'روابط عمومی پایگاه شهید دستغیب';
  const date = (input.date ?? '').trim() || '۱۴۰۵/۰۹/۲۴';
  const img = (input.img ?? '').trim() || PORTAL_IMAGES.heroCommemoration;
  if (!isSafeAssetOrHttpUrl(img)) {
    errors.img = 'نشانی تصویر نامعتبر است (تنها مسیرهای داخلی یا http/https مجاز است).';
  }

  const readingMinutes = Math.min(30, Math.max(1, Math.round(Number(input.readingMinutes) || 3)));
  const alt = (input.alt ?? '').trim() || title;
  const caption = (input.caption ?? '').trim() || title;
  const customLabel = (input.categoryLabel ?? '').trim();
  const categoryLabel =
    customLabel || (category && category in CATEGORY_LABELS ? CATEGORY_LABELS[category] : 'اخبار پایگاه');

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    sanitized: {
      id: input.id?.trim() || undefined,
      date,
      category: category!,
      categoryLabel,
      title,
      summary,
      body: rawBody,
      author,
      readingMinutes,
      img,
      alt,
      caption,
    },
  };
}

export function validateNoticeInput(
  input: Partial<NoticeInput>
): { valid: true; sanitized: NoticeInput } | { valid: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const badgeText = (input.badgeText ?? '').trim();
  if (badgeText.length < 2 || badgeText.length > 40) {
    errors.badgeText = 'برچسب اطلاعیه باید بین ۲ تا ۴۰ کاراکتر باشد.';
  }

  const variant = input.variant;
  if (variant !== 'important' && variant !== 'active' && variant !== 'campaign') {
    errors.variant = 'نوع اطلاعیه معتبر نیست.';
  }

  const title = (input.title ?? '').trim();
  if (title.length < 6 || title.length > 200) {
    errors.title = 'عنوان اطلاعیه باید بین ۶ تا ۲۰۰ کاراکتر باشد.';
  }

  const summary = (input.summary ?? '').trim();
  if (summary.length < 10 || summary.length > 1000) {
    errors.summary = 'شرح اطلاعیه باید بین ۱۰ تا ۱۰۰۰ کاراکتر باشد.';
  }

  const location = (input.location ?? '').trim() || 'پایگاه مقاومت بسیج شهید دستغیب کنگاور';
  const schedule = (input.schedule ?? '').trim() || 'طبق برنامه هفتگی پایگاه';
  const date = (input.date ?? '').trim() || '۱۴۰۵/۰۹/۲۴';

  let actionServiceType: ServiceType | undefined;
  if (input.actionServiceType && input.actionServiceType in SERVICE_METADATA) {
    actionServiceType = input.actionServiceType;
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    sanitized: {
      id: input.id?.trim() || undefined,
      badgeText,
      variant: variant!,
      date,
      title,
      summary,
      location,
      schedule,
      actionServiceType,
      actionLabel: actionServiceType ? (input.actionLabel ?? '').trim() || 'ثبت در میز خدمات' : undefined,
    },
  };
}

export function validatePortalSettings(
  input: Partial<PortalSettings>,
  fallback: PortalSettings = INITIAL_PORTAL_SETTINGS
): { valid: true; sanitized: PortalSettings } | { valid: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  const siteTitle = (input.siteTitle ?? fallback.siteTitle).trim();
  if (siteTitle.length < 4 || siteTitle.length > 120) {
    errors.siteTitle = 'عنوان پایگاه باید بین ۴ تا ۱۲۰ کاراکتر باشد.';
  }

  const siteSubtitle = (input.siteSubtitle ?? fallback.siteSubtitle).trim();
  if (siteSubtitle.length < 4 || siteSubtitle.length > 240) {
    errors.siteSubtitle = 'توضیح کوتاه هدر باید بین ۴ تا ۲۴۰ کاراکتر باشد.';
  }

  const phone = (input.phone ?? fallback.phone).trim();
  if (phone.length < 5 || phone.length > 40) {
    errors.phone = 'شماره تماس معتبر وارد نمایید.';
  }

  const address = (input.address ?? fallback.address).trim();
  if (address.length < 5 || address.length > 240) {
    errors.address = 'نشانی پایگاه معتبر وارد نمایید.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  const featuredNewsIds = Array.isArray(input.featuredNewsIds)
    ? input.featuredNewsIds.map((id) => String(id).trim()).filter(Boolean).slice(0, 5)
    : fallback.featuredNewsIds;

  return {
    valid: true,
    sanitized: {
      bismillahText: (input.bismillahText ?? fallback.bismillahText).trim() || fallback.bismillahText,
      currentDateJalali: (input.currentDateJalali ?? fallback.currentDateJalali).trim() || fallback.currentDateJalali,
      districtName: (input.districtName ?? fallback.districtName).trim() || fallback.districtName,
      siteTitle,
      siteSubtitle,
      footerDescription: (input.footerDescription ?? fallback.footerDescription).trim() || fallback.footerDescription,
      address,
      phone,
      eitaaDisplay: (input.eitaaDisplay ?? fallback.eitaaDisplay).trim() || fallback.eitaaDisplay,
      eitaaHandle: (input.eitaaHandle ?? fallback.eitaaHandle).trim() || fallback.eitaaHandle,
      baleHandle: (input.baleHandle ?? fallback.baleHandle).trim() || fallback.baleHandle,
      virastyHandle: (input.virastyHandle ?? fallback.virastyHandle).trim() || fallback.virastyHandle,
      aparatHandle: (input.aparatHandle ?? fallback.aparatHandle).trim() || fallback.aparatHandle,
      updatedDateJalali: (input.updatedDateJalali ?? fallback.updatedDateJalali).trim() || fallback.updatedDateJalali,
      featuredNewsIds,
    },
  };
}

export function buildHeroSlidesFromNews(news: NewsArticle[], featuredNewsIds: string[] = []): HeroSlide[] {
  const chosen: NewsArticle[] = [];
  for (const id of featuredNewsIds) {
    const match = news.find((n) => n.id === id);
    if (match && !chosen.some((c) => c.id === match.id)) {
      chosen.push(match);
    }
  }
  for (const article of news) {
    if (chosen.length >= 3) break;
    if (!chosen.some((c) => c.id === article.id)) {
      chosen.push(article);
    }
  }
  return chosen.slice(0, 3).map((article, idx) => ({
    id: `slide-${idx + 1}`,
    newsId: article.id,
    img: article.img,
    alt: article.alt,
    tag: article.categoryLabel,
    date: article.date,
    title: article.title,
    desc: article.summary,
  }));
}

export const PORTAL_IMAGES = {
  emblem: '/assets/aistudio/screen_46800f37.jpeg',
  heroCommemoration: '/src/assets/images/hero_commemoration_1797250544363.jpg',
  jehadiAid: '/src/assets/images/news_jehadi_aid_1797250545314.jpg',
  culturalLibrary: '/src/assets/images/news_cultural_library_1797250545443.jpg',
  martyrsMemorial: '/src/assets/images/news_martyrs_memorial_1797250545861.jpg',
  pubCover: '/src/assets/images/pub_cover_magazine_1797250545554.jpg',
};

export const INITIAL_HERO_SLIDES: HeroSlide[] = [
  {
    id: 'slide-1',
    newsId: 'news-0',
    img: PORTAL_IMAGES.heroCommemoration,
    alt: 'آیین بزرگداشت شهدای محله و نشست هم‌اندیشی بسیجیان پایگاه شهید دستغیب کنگاور',
    tag: 'گزارش ویژه',
    date: '۱۴۰۵/۰۹/۲۴',
    title: 'آیین بزرگداشت شهدای محله و نشست هم‌اندیشی بسیجیان پایگاه شهید دستغیب کنگاور برگزار شد',
    desc: 'این مراسم با حضور خانواده‌های معظم شهدا، روحانیون و جمع کثیری از بسیجیان و اهالی محله در مسجد پایگاه برگزار گردید.',
  },
  {
    id: 'slide-2',
    newsId: 'news-1',
    img: PORTAL_IMAGES.jehadiAid,
    alt: 'مرحله پاییزه کمک‌های مومنانه با مشارکت خیرین و گروه‌های جهادی کنگاور',
    tag: 'رزمایش مواسات',
    date: '۱۴۰۵/۰۹/۲۲',
    title: 'مرحله پاییزه کمک‌های مومنانه با مشارکت خیرین و گروه‌های جهادی کنگاور آغاز شد',
    desc: 'بسته‌های ارزاق و لوازم‌التحریر دانش‌آموزی توسط بسیجیان پایگاه شهید دستغیب بسته‌بندی و توزیع گردید.',
  },
  {
    id: 'slide-3',
    newsId: 'news-2',
    img: PORTAL_IMAGES.culturalLibrary,
    alt: 'برگزاری حلقه‌های تربیتی صالحین و کارگاه‌های مهارت‌آموزی ویژه جوانان محله',
    tag: 'فعالیت فرهنگی',
    date: '۱۴۰۵/۰۹/۲۰',
    title: 'برگزاری حلقه‌های تربیتی صالحین و کارگاه‌های مهارت‌آموزی ویژه جوانان محله',
    desc: 'کلاس‌های هفتگی معرفتی، کتابخوانی و آموزش‌های مهارتی در کانون فرهنگی پایگاه در حال برگزاری است.',
  },
];

export const INITIAL_NOTICES: NoticeItem[] = [
  {
    id: 'notice-1',
    badgeText: 'اطلاعیه مهم',
    variant: 'important',
    date: '۱۴۰۵/۰۹/۲۳',
    title: 'زمان‌بندی رزمایش کمک‌های مومنانه و توزیع بسته‌های معیشتی محله',
    summary:
      'از تمامی جهادگران و خیرین محترم محله شهید دستغیب دعوت می‌شود جهت بسته‌بندی و توزیع مرحله پاییزه بسته‌های ارزاق در شبستان مسجد حضور به هم رسانند. خانواده‌های مشمول نیز طبق پیامک زمان‌بندی مراجعه نمایند.',
    location: 'محله شهید دستغیب کنگاور — شبستان مسجد پایگاه',
    schedule: 'پنج‌شنبه ۲۵ آذر ۱۴۰۵ · ساعت ۱۴:۳۰ الی ۱۷:۳۰',
    actionServiceType: 'jehadi_group',
    actionLabel: 'اعلام آمادگی حضور جهادی',
  },
  {
    id: 'notice-2',
    badgeText: 'ثبت‌نام فعال',
    variant: 'active',
    date: '۱۴۰۵/۰۹/۲۱',
    title: 'فراخوان ثبت‌نام در حلقه‌های صالحین و کلاس‌های تقویتی نوجوانان',
    summary:
      'دوره‌های جدید معرفتی، حفظ و قرائت قرآن کریم و کلاس‌های تقویتی دروس ریاضی، فیزیک و عربی ویژه دانش‌آموزان دوره اول و دوم متوسطه محله آغاز شد. ظرفیت هر حلقه ۲۵ نفر است.',
    location: 'کانون فرهنگی و کتابخانه پایگاه شهید دستغیب',
    schedule: 'روزهای زوج · ساعت ۱۶:۰۰ الی ۱۸:۳۰',
    actionServiceType: 'membership',
    actionLabel: 'ثبت‌نام عضویت و حلقه‌ها',
  },
  {
    id: 'notice-3',
    badgeText: 'پویش فرهنگی',
    variant: 'campaign',
    date: '۱۴۰۵/۰۹/۱۸',
    title: 'پویش محله‌ای کتابخوانی «سیره عملی شهید دستغیب» ویژه خانواده بسیجیان',
    summary:
      'مسابقه کتابخوانی برگرفته از زندگینامه و سیره اخلاقی و مردمی شهید آیت‌الله سید عبدالحسین دستغیب به همراه اهدای جوایز فرهنگی به برگزیدگان در آیین بزرگداشت بعدی.',
    location: 'واحد فرهنگی پایگاه و کانال رسمی ایتا',
    schedule: 'مهلت ارسال خلاصه و شرکت در آزمون تا ۳۰ دی ۱۴۰۵',
    actionServiceType: 'commander_contact',
    actionLabel: 'ارسال یادداشت یا ثبت مشارکت',
  },
];

export const INITIAL_NEWS: NewsArticle[] = [
  {
    id: 'news-0',
    date: '۱۴۰۵/۰۹/۲۴',
    category: 'cultural',
    categoryLabel: 'گزارش ویژه',
    title: 'آیین بزرگداشت شهدای محله و نشست هم‌اندیشی بسیجیان پایگاه شهید دستغیب کنگاور برگزار شد',
    summary:
      'این مراسم با حضور خانواده‌های معظم شهدا، روحانیون و جمع کثیری از بسیجیان و اهالی محله در مسجد پایگاه برگزار گردید.',
    body: [
      'آیین باشکوه بزرگداشت شهدای والامقام محله شهید دستغیب شهرستان کنگاور و نشست هم‌اندیشی فصلی بسیجیان پایگاه، عصر روز دوشنبه با حضور پرشور خانواده‌های معظم شهدا، پیشکسوتان دفاع مقدس، روحانیون و اقشار مختلف مردم در شبستان مسجد پایگاه برگزار شد.',
      'در این مراسم فرمانده ناحیه مقاومت بسیج شهرستان کنگاور با اشاره به نقش محوری مساجد و پایگاه‌های مقاومت در حل مسائل محله، بر ضرورت تقویت شبکه‌های اجتماعی مومنانه، کارآفرینی خرد و همراهی با نسل جوان تأکید کرد.',
      'در پایان نشست، از تعدادی از جهادگران فعال طرح مواسات و مربیان برتر حلقه‌های صالحین با اهدای لوح یادبود تجلیل به عمل آمد و برنامه‌های فرهنگی زمستان ۱۴۰۵ به تصویب شورای پایگاه رسید.',
    ],
    author: 'روابط عمومی پایگاه شهید دستغیب',
    readingMinutes: 3,
    img: PORTAL_IMAGES.heroCommemoration,
    alt: 'آیین بزرگداشت شهدای محله در مسجد پایگاه شهید دستغیب کنگاور',
    caption: 'نمایی از حضور اهالی محله و خانواده‌های معظم شهدا در شبستان مسجد پایگاه کنگاور',
  },
  {
    id: 'news-1',
    date: '۱۴۰۵/۰۹/۲۲',
    category: 'jehadi',
    categoryLabel: 'خدمات اجتماعی و جهادی',
    title: 'توزیع ۱۲۰ بسته معیشتی در قالب طرح مواسات در محله شهید دستغیب کنگاور',
    summary:
      'با همت خیرین محله و تلاش جهادگران پایگاه مقاومت بسیج، مرحله جدید بسته‌های معیشتی میان خانواده‌های نیازمند توزیع شد.',
    body: [
      'در ادامه نهضت کمک‌های مومنانه و رزمایش همدلی محله‌محور، گروه جهادی شهدای محله وابسته به پایگاه مقاومت بسیج شهید دستغیب کنگاور موفق شد ۱۲۰ بسته معیشتی و لوازم‌التحریر دانش‌آموزی را تهیه و با حفظ کرامت خانواده‌ها توزیع نماید.',
      'این بسته‌ها شامل اقلام اساسی خوراکی از جمله برنج، روغن، حبوبات، ماکارونی و همچنین بسته‌های نوشت‌افزار ایرانی-اسلامی برای دانش‌آموزان کم‌برخوردار منطقه بوده که با مشارکت خیرین، بازاریان معتمد و هیئت امنای مسجد تأمین شده است.',
      'مسئول واحد محرومیت‌زدایی پایگاه اعلام کرد که روند شناسایی محترمانه خانواده‌های کم‌درآمد به صورت مستمر ادامه دارد و شهروندان می‌توانند از طریق میز خدمات الکترونیک در کمک به مرحله زمستانی مشارکت کنند.',
    ],
    author: 'کارگروه جهادی و محرومیت‌زدایی',
    readingMinutes: 3,
    img: PORTAL_IMAGES.jehadiAid,
    alt: 'توزیع بسته‌های معیشتی توسط گروه جهادی پایگاه شهید دستغیب کنگاور',
    caption: 'بسته‌بندی اقلام معیشتی و نوشت‌افزار توسط نیروهای داوطلب و جهادی پایگاه',
  },
  {
    id: 'news-2',
    date: '۱۴۰۵/۰۹/۲۰',
    category: 'cultural',
    categoryLabel: 'فرهنگی و آموزشی',
    title: 'افتتاح بخش تازه‌های کتاب و سالن مطالعه جوانان در کانون فرهنگی پایگاه',
    summary:
      'بیش از ۳۰۰ عنوان کتاب در موضوعات دفاع مقدس، تاریخ معاصر و مهارت‌های زندگی به کتابخانه پایگاه افزوده شد.',
    body: [
      'با هدف گسترش فرهنگ کتابخوانی و فراهم آوردن محیطی آرام و مجهز برای مطالعه دانش‌آموزان و دانشجویان محله، بخش تازه‌های کتاب و سالن مطالعه کانون فرهنگی پایگاه مقاومت بسیج شهید دستغیب کنگاور بازگشایی شد.',
      'در این مرحله بیش از ۳۰۰ جلد کتاب تازه در حوزه‌های ادبیات پایداری، تاریخ معاصر ایران، سیره شهدا، علوم قرآنی و مهارت‌های فردی و شغلی در قفسه‌های کتابخانه چیدمان و کدگذاری گردیده است.',
      'سالن مطالعه کانون فرهنگی همه‌روزه از ساعت ۱۴ الی ۲۰ پذیرای نوجوانان و جوانان محله بوده و عضویت در کتابخانه برای کلیه اهالی محله رایگان است.',
    ],
    author: 'واحد فرهنگی و تعلیم و تربیت',
    readingMinutes: 2,
    img: PORTAL_IMAGES.culturalLibrary,
    alt: 'نشست کتابخوانی و حلقه صالحین نوجوانان در کتابخانه مسجد',
    caption: 'فضای مطالعه و قفسه‌های تازه‌های کتاب در کانون فرهنگی پایگاه کنگاور',
  },
  {
    id: 'news-3',
    date: '۱۴۰۵/۰۹/۱۷',
    category: 'martyrs',
    categoryLabel: 'ایثار و شهادت',
    title: 'برگزاری مراسم غبارروبی مزار شهدای گمنام و شهدای محله کنگاور',
    summary:
      'بسیجیان پایگاه شهید دستغیب همزمان با هفته بسیج با حضور بر سر مزار شهدا، با آرمان‌های انقلاب تجدید بیعت کردند.',
    body: [
      'در فضایی سرشار از معنویت و احترام، جمعی از بسیجیان، نوجوانان حلقه‌های صالحین و پیشکسوتان پایگاه مقاومت بسیج شهید دستغیب شهرستان کنگاور با حضور در گلزار شهدای شهر، آیین عطرافشانی و غبارروبی مزار شهدای گمنام و شهدای محله را برگزار نمودند.',
      'شرکت‌کنندگان در این مراسم پس از قرائت فاتحه و زیارت عاشورا، بر ادامه راه ایثارگران و خدمت بی‌منت به مردم شریف شهرستان کنگاور تأکید کردند.',
      'همچنین قرار است پرونده خاطره‌نگاری و گردآوری اسناد مربوط به شهدای محله جهت چاپ در جلد دوم یادنامه شهدای دستغیب تکمیل شود.',
    ],
    author: 'واحد ایثارگران و حفظ آثار',
    readingMinutes: 2,
    img: PORTAL_IMAGES.martyrsMemorial,
    alt: 'مراسم یادبود شهدای شهرستان کنگاور',
    caption: 'مزار مطهر شهدا پس از آیین گل‌باران و غبارروبی بسیجیان محله',
  },
  {
    id: 'news-4',
    date: '۱۴۰۵/۰۹/۱۲',
    category: 'jehadi',
    categoryLabel: 'خدمات اجتماعی و جهادی',
    title: 'تکمیل پروژه مرمت و رنگ‌آمیزی کلاس‌های مدرسه شهید فهمیده توسط گروه جهادی',
    summary:
      'جهادگران پایگاه طی دو روز تعطیلات پایان هفته شش کلاس درس، حیاط و نمازخانه مدرسه محله را بازسازی و بهسازی کردند.',
    body: [
      'گروه جهادی پایگاه شهید دستغیب کنگاور با همراهی چند تن از استادکاران داوطلب محله، عملیات تعمیرات جزئی، رنگ‌آمیزی دیوارهای کلاس‌ها و بهسازی سیستم روشنایی مدرسه شهید فهمیده را به پایان رساند.',
      'این اقدام در راستای آماده سازی محیطی شاداب و ایمن برای دانش‌آموزان محله و با مشارکت مالی اولیا و خیرین مدرسه ساز شهرستان انجام شد.',
    ],
    author: 'کارگروه جهادی و محرومیت‌زدایی',
    readingMinutes: 2,
    img: PORTAL_IMAGES.jehadiAid,
    alt: 'فعالیت‌های جهادی و محله‌محور پایگاه شهید دستغیب کنگاور',
    caption: 'تلاش داوطلبانه اعضای گروه جهادی پایگاه در پشتیبانی از مدارس محله',
  },
  {
    id: 'news-5',
    date: '۱۴۰۵/۰۹/۰۸',
    category: 'martyrs',
    categoryLabel: 'ایثار و شهادت',
    title: 'دیدار و سرکشی اعضای شورای پایگاه با خانواده‌های معظم شهدای محله',
    summary:
      'در قالب طرح تکریم، مسئولان پایگاه به دیدار مادران و پدران گرامی سه شهید والامقام محله شهید دستغیب رفتند.',
    body: [
      'اعضای شورای پایگاه مقاومت بسیج شهید دستغیب کنگاور به همراه جمعی از نوجوانان عضو حلقه‌های صالحین با حضور در منازل خانواده‌های معظم شهدا، پای صحبت‌ها و خاطرات پدران و مادران صبور شهدا نشستند.',
      'در این دیدارها، علاوه بر شنیدن دغدغه‌های معیشتی و درمانی خانواده‌های معزز، لوح سپاس و هدیه فرهنگی به رسم ادب تقدیم گردید.',
    ],
    author: 'واحد ایثارگران و حفظ آثار',
    readingMinutes: 2,
    img: PORTAL_IMAGES.heroCommemoration,
    alt: 'تکریم خانواده‌های معظم شهدا در محله شهید دستغیب کنگاور',
    caption: 'برگزاری نشست صمیمی تکریم خانواده‌های معزز شهدا و ایثارگران',
  },
];

export const INITIAL_PHOTO_REPORTS: PhotoGalleryItem[] = [
  {
    id: 'photo-1',
    date: '۱۴۰۵/۰۹/۱۹',
    photoCount: 24,
    title: 'گزارش تصویری اردوی جهادی و آماده‌سازی بسته‌های معیشتی در مسجد پایگاه',
    photographer: 'واحد رسانه پایگاه کنگاور',
    coverImg: PORTAL_IMAGES.jehadiAid,
    alt: 'اردوی جهادی پایگاه شهید دستغیب کنگاور',
    frames: [
      { img: PORTAL_IMAGES.jehadiAid, caption: 'دسته‌بندی و بسته‌بندی بسته‌های معیشتی و نوشت‌افزار در سالن پایگاه' },
      { img: PORTAL_IMAGES.heroCommemoration, caption: 'نشست هماهنگی و توجیهی جهادگران پیش از آغاز توزیع' },
      { img: PORTAL_IMAGES.culturalLibrary, caption: 'آماده‌سازی بسته کتاب و اقلام فرهنگی همراه سبدهای حمایتی' },
    ],
  },
  {
    id: 'photo-2',
    date: '۱۴۰۵/۰۹/۱۴',
    photoCount: 38,
    title: 'قاب‌هایی از آیین نکوداشت شهدای والامقام محله شهید دستغیب',
    photographer: 'حسین رضایی — عکاس افتخاری پایگاه',
    coverImg: PORTAL_IMAGES.martyrsMemorial,
    alt: 'یادواره شهدای محله کنگاور',
    frames: [
      { img: PORTAL_IMAGES.martyrsMemorial, caption: 'غبارروبی و گل‌باران مزار مطهر شهدای محله در کنگاور' },
      { img: PORTAL_IMAGES.heroCommemoration, caption: 'مراسم سخنرانی و قرائت وصیت‌نامه شهدا با حضور اهالی' },
    ],
  },
  {
    id: 'photo-3',
    date: '۱۴۰۵/۰۹/۱۰',
    photoCount: 19,
    title: 'افتتاح سالن مطالعه جوانان و حلقه‌های کتابخوانی کانون فرهنگی',
    photographer: 'واحد فرهنگی پایگاه',
    coverImg: PORTAL_IMAGES.culturalLibrary,
    alt: 'کتابخانه و سالن مطالعه کانون فرهنگی پایگاه',
    frames: [
      { img: PORTAL_IMAGES.culturalLibrary, caption: 'مطالعه و مباحثه علمی جوانان محله در کتابخانه بازسازی‌شده' },
      { img: PORTAL_IMAGES.heroCommemoration, caption: 'مراسم قدردانی از مربیان حلقه‌های تربیتی صالحین' },
    ],
  },
];

export const INITIAL_VIDEO_REPORTS: VideoReportItem[] = [
  {
    id: 'video-1',
    kindLabel: 'مستند کوتاه',
    duration: '۰۸:۴۵',
    date: '۱۴۰۵/۰۹/۲۲',
    title: 'روایت فعالیت‌های جهادی و محله‌محور پایگاه شهید دستغیب',
    summary: 'مستند کوتاه روایتگر تلاش شبانه‌روزی جوانان محله شهید دستغیب کنگاور در امدادرسانی، آموزش و آبادانی محله.',
    thumbnail: PORTAL_IMAGES.heroCommemoration,
    alt: 'مستند روایت فعالیت‌های جهادی پایگاه شهید دستغیب',
    chapters: [
      { time: '۰۰:۰۰', label: 'مقدمه و معرفی محله شهید دستغیب کنگاور' },
      { time: '۰۲:۳۰', label: 'تشکیل قرارگاه محله‌ای و شناسایی نیازمندی‌ها' },
      { time: '۰۵:۱۵', label: 'مصاحبه با خیرین و اعضای گروه جهادی' },
    ],
    transcript:
      'در قلب محله شهید دستغیب شهرستان کنگاور، مسجد و پایگاه مقاومت بسیج تنها یک نهاد اداری نیست؛ بلکه پناهگاه همیاری، آموزش و امید برای تمامی خانواده‌های محله است.',
  },
  {
    id: 'video-2',
    kindLabel: 'گزارش خبری',
    duration: '۰۴:۱۲',
    date: '۱۴۰۵/۰۹/۲۰',
    title: 'گزارش از آماده‌سازی و توزیع بسته‌های معیشتی پاییز ۱۴۰۵',
    summary: 'تصاویر اختصاصی از مراحل تأمین، بسته‌بندی و تحویل ۱۲۰ بسته معیشتی به خانواده‌های معزز محله.',
    thumbnail: PORTAL_IMAGES.jehadiAid,
    alt: 'گزارش ویدیویی مواسات',
    chapters: [
      { time: '۰۰:۰۰', label: 'تأمین اقلام از بازار محلی کنگاور' },
      { time: '۰۱:۴۵', label: 'بسته‌بندی با مشارکت خواهران و برادران بسیجی' },
      { time: '۰۳:۱۰', label: 'توزیع محترمانه در سطح محله' },
    ],
    transcript:
      'با مشارکت خیرین نیک‌اندیش کنگاور و برنامه‌ریزی واحد مددکاری پایگاه، مرحله پاییزه رزمایش کمک‌های مومنانه به شکل منسجم و با حفظ کرامت خانواده‌ها اجرا گردید.',
  },
  {
    id: 'video-3',
    kindLabel: 'سخنرانی',
    duration: '۱۶:۲۰',
    date: '۱۴۰۵/۰۹/۱۷',
    title: 'بیانات فرمانده ناحیه مقاومت بسیج کنگاور در یادواره شهدای محله',
    summary: 'سخنرانی کامل پیرامون نقش جوانان در گام دوم انقلاب اسلامی و الگوبرداری از سیره شهید آیت‌الله دستغیب.',
    thumbnail: PORTAL_IMAGES.martyrsMemorial,
    alt: 'سخنرانی یادواره شهدا',
    chapters: [
      { time: '۰۰:۰۰', label: 'تلاوت قرآن و گرامیداشت یاد شهدای کنگاور' },
      { time: '۰۴:۰۰', label: 'تبیین مسجد محله‌محور و انسجام اجتماعی' },
      { time: '۱۱:۳۰', label: 'پاسخ به سوالات جوانان و جمع‌بندی' },
    ],
    transcript:
      'تکریم شهدا تنها در برگزاری آیین‌های یادبود خلاصه نمی‌شود؛ بلکه در گره‌گشایی از کار مردم، اخلاق‌مداری و تلاش علمی و جهادی جوانان محله معنا پیدا می‌کند.',
  },
];

export const INITIAL_AUDIO_TRACKS: AudioTrackItem[] = [
  {
    id: 'audio-1',
    icon: 'headphones',
    title: 'سرود و نوای حماسی «سنگر امید» — اجرا در مسجد جامع کنگاور',
    duration: '۰۵:۱۸',
    durationSeconds: 318,
    date: '۱۴۰۵/۰۹/۱۵',
    speaker: 'گروه سرود نوجوانان پایگاه شهید دستغیب',
    description: 'اجرای زنده سرود جمعی نوجوانان حلقه‌های صالحین کنگاور به مناسبت آیین بزرگداشت شهدای محله.',
    baseFreqHz: 293.66,
  },
  {
    id: 'audio-2',
    icon: 'mic',
    title: 'پادکست بصیرتی «مسجد و محله‌محوری در گام دوم انقلاب»',
    duration: '۱۸:۴۰',
    durationSeconds: 1120,
    date: '۱۴۰۵/۰۹/۱۰',
    speaker: 'حجت‌الاسلام والمسلمین کریمی — امام جماعت مسجد پایگاه',
    description: 'گفت‌وگو و تبیین راهکارهای عملی برای مشارکت جوانان در حل مسائل فرهنگی و اجتماعی محله.',
    baseFreqHz: 220.0,
  },
];

export const INITIAL_PUBLICATIONS: PublicationItem[] = [
  {
    id: 'pub-1',
    issueLabel: 'آذر ۱۴۰۵ — شماره ۱۴',
    title: 'ماهنامه فرهنگی سنگر محله',
    subtitle: 'ویژه‌نامه فعالیت‌های جهادی و فرهنگی کنگاور',
    pages: 16,
    fileSizeKb: 420,
    coverImg: PORTAL_IMAGES.pubCover,
    alt: 'جلد نشریه سنگر محله',
    highlights: [
      'گزارش جامع رزمایش کمک‌های مومنانه پاییز ۱۴۰۵',
      'معرفی کتاب‌های برگزیده کانون فرهنگی شهید دستغیب',
      'برنامه زمستانی حلقه‌های صالحین و کارگاه‌های مهارتی',
    ],
    pdfFileName: 'sangar-mahalleh-issue-14.pdf',
  },
  {
    id: 'pub-2',
    issueLabel: 'آبان ۱۴۰۵ — شماره ۶',
    title: 'یادنامه شهدای محله دستغیب',
    subtitle: 'زندگینامه و وصیت‌نامه شهدای والامقام منطقه',
    pages: 28,
    fileSizeKb: 680,
    coverImg: PORTAL_IMAGES.pubCover,
    alt: 'جلد کتابچه راهیان نور',
    highlights: [
      'زندگینامه مستند و خاطرات شفاهی همرزمان شهدای محله',
      'گزیده وصیت‌نامه‌های معنوی و توصیه‌های اخلاقی به جوانان',
      'نقشه یادمان‌ها و مزار شهدای شهرستان کنگاور',
    ],
    pdfFileName: 'yadnameh-shohada-dastgheib-06.pdf',
  },
  {
    id: 'pub-3',
    issueLabel: 'مهر ۱۴۰۵ — ویژه مربیان',
    title: 'راهنمای تربیتی حلقه‌های صالحین',
    subtitle: 'سرفصل‌های آموزشی پاییز و زمستان',
    pages: 20,
    fileSizeKb: 510,
    coverImg: PORTAL_IMAGES.pubCover,
    alt: 'جلد راهنمای حلقه‌های صالحین',
    highlights: [
      'سرفصل مباحث معرفتی و اخلاقی متناسب با رده سنی نوجوانان',
      'الگوی برگزاری اردوهای یک‌روزه و نشست‌های کتابخوانی',
      'فرم‌های ارزیابی پیشرفت و مشاوره آموزشی مربیان',
    ],
    pdfFileName: 'rahnamaye-salehin-1405.pdf',
  },
];

export const SEED_SERVICE_REQUESTS: ServiceRequestRecord[] = [
  {
    trackingCode: 'KNG-1405-1001',
    serviceType: 'jehadi_group',
    fullName: 'امیرحسین مرادی',
    phone: '09180001001',
    ageGroup: 'جوانان (۱۸ تا ۳۰ سال)',
    address: 'کنگاور، خیابان شهید دستغیب',
    details: 'آمادگی برای همکاری در بخش عمرانی و رنگ‌آمیزی مدارس محله در روزهای پنج‌شنبه و جمعه.',
    status: 'approved',
    submittedAtJalali: '۱۴۰۵/۰۹/۱۸',
    createdAtIso: '2026-12-09T09:30:00.000Z',
    unitNote: 'درخواست شما در کارگروه جهادی تأیید و به گروه عملیاتی آذرماه اضافه شد.',
  },
  {
    trackingCode: 'KNG-1405-1002',
    serviceType: 'membership',
    fullName: 'محمدرضا طاهری',
    phone: '09180001002',
    nationalId: '3300000000',
    ageGroup: 'نوجوانان (۱۲ تا ۱۷ سال)',
    address: 'کنگاور، محله شهید دستغیب، کوچه یاس',
    details: 'متقاضی ثبت‌نام در حلقه صالحین و کلاس‌های تقویتی پایه دهم.',
    status: 'reviewing',
    submittedAtJalali: '۱۴۰۵/۰۹/۲۲',
    createdAtIso: '2026-12-13T11:15:00.000Z',
    unitNote: 'پرونده در حال تطبیق مدارک توسط واحد نیروی انسانی پایگاه است.',
  },
];

export const INITIAL_PORTAL_SETTINGS: PortalSettings = {
  bismillahText: 'بسم الله الرحمن الرحیم',
  currentDateJalali: 'دوشنبه ۲۴ آذر ۱۴۰۵',
  districtName: 'ناحیه مقاومت بسیج شهرستان کنگاور',
  siteTitle: 'پایگاه مقاومت بسیج شهید دستغیب کنگاور',
  siteSubtitle: 'درگاه رسمی اطلاع‌رسانی، فعالیت‌های فرهنگی، جهادی و میز خدمات الکترونیک محله',
  footerDescription:
    'پایگاه مقاومت بسیج شهید آیت‌الله دستغیب شهرستان کنگاور؛ مجری برنامه‌های فرهنگی، بصیرتی، محرومیت‌زدایی و خدمت‌رسانی محله‌محور.',
  address: 'استان کرمانشاه، شهرستان کنگاور، محله شهید دستغیب، جنب مسجد پایگاه',
  phone: '۰۸۳-۴۸۲۲۳۱۰۰',
  eitaaDisplay: 'basij_dastgheib_kangavar@eitaa',
  eitaaHandle: '@basij_dastgheib_kangavar',
  baleHandle: '@dastgheib_kangavar_bot',
  virastyHandle: '@basij_kangavar',
  aparatHandle: 'aparat.com/dastgheib_kangavar',
  updatedDateJalali: '۱۴۰۵/۰۹/۲۴',
  featuredNewsIds: ['news-0', 'news-1', 'news-2'],
};

