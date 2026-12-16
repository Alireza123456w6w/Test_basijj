export const IRAN_TIMEZONE = 'Asia/Tehran';
export const LEGACY_PLACEHOLDER_DATE_JALALI = '۱۴۰۵/۰۹/۲۴';
export const LEGACY_PLACEHOLDER_HEADER_DATE = 'دوشنبه ۲۴ آذر ۱۴۰۵';

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toIranPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}

const WEEKDAY_EN_TO_FA: Record<string, string> = {
  Sun: 'یکشنبه',
  Mon: 'دوشنبه',
  Tue: 'سه‌شنبه',
  Wed: 'چهارشنبه',
  Thu: 'پنج‌شنبه',
  Fri: 'جمعه',
  Sat: 'شنبه',
};

const JALALI_MONTH_NAMES = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];

const HIJRI_MONTH_NAMES = [
  'محرم',
  'صفر',
  'ربیع‌الاول',
  'ربیع‌الثانی',
  'جمادی‌الاول',
  'جمادی‌الثانی',
  'رجب',
  'شعبان',
  'رمضان',
  'شوال',
  'ذی‌قعده',
  'ذی‌حجه',
];

const GREGORIAN_MONTH_NAMES_FA = [
  'ژانویه',
  'فوریه',
  'مارس',
  'آوریل',
  'مه',
  'ژوئن',
  'ژوئیه',
  'اوت',
  'سپتامبر',
  'اکتبر',
  'نوامبر',
  'دسامبر',
];

export interface IranClockSnapshot {
  iso: string;
  weekdayName: string;
  jalaliYear: number;
  jalaliMonth: number;
  jalaliDay: number;
  jalaliMonthName: string;
  jalaliNumeric: string;
  jalaliLong: string;
  seasonName: string;
  hijriYear: number;
  hijriMonth: number;
  hijriDay: number;
  hijriMonthName: string;
  hijriLong: string;
  gregorianYear: number;
  gregorianMonth: number;
  gregorianDay: number;
  gregorianNumeric: string;
  gregorianLong: string;
  hours24: number;
  minutes: number;
  seconds: number;
  hours12: number;
  timeString24: string;
  timeShort24: string;
  periodLabel: string;
  secondHandDeg: number;
  minuteHandDeg: number;
  hourHandDeg: number;
}

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

function getPartMap(
  date: Date,
  locale: string,
  options: Intl.DateTimeFormatOptions
): Record<string, string> {
  const formatter = new Intl.DateTimeFormat(locale, {
    timeZone: IRAN_TIMEZONE,
    ...options,
  });
  const map: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') {
      map[part.type] = part.value;
    }
  }
  return map;
}

function normalizeHour(raw: string | undefined): number {
  const num = Number(raw ?? '0');
  if (!Number.isFinite(num)) return 0;
  return num === 24 ? 0 : Math.max(0, Math.min(23, num));
}

function getSeasonName(jalaliMonth: number): string {
  if (jalaliMonth >= 1 && jalaliMonth <= 3) return 'بهار';
  if (jalaliMonth >= 4 && jalaliMonth <= 6) return 'تابستان';
  if (jalaliMonth >= 7 && jalaliMonth <= 9) return 'پاییز';
  return 'زمستان';
}

function getPeriodLabel(hours24: number): string {
  if (hours24 < 5) return 'بامداد';
  if (hours24 < 12) return 'صبح';
  if (hours24 < 14) return 'ظهر';
  if (hours24 < 18) return 'عصر';
  if (hours24 < 20) return 'غروب';
  return 'شب';
}

export function getIranClockSnapshot(dateInput: Date | number | string = new Date()): IranClockSnapshot {
  const parsedDate =
    dateInput instanceof Date ? dateInput : new Date(dateInput);
  const date = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;

  const persianParts = getPartMap(date, 'en-US-u-ca-persian', {
    weekday: 'short',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

  const hijriParts = getPartMap(date, 'en-US-u-ca-islamic-umalqura', {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  });

  const gregParts = getPartMap(date, 'en-US', {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  });

  const weekdayName = WEEKDAY_EN_TO_FA[persianParts.weekday ?? ''] ?? 'چهارشنبه';
  const jalaliYear = Number(persianParts.year) || 1405;
  const jalaliMonth = Math.max(1, Math.min(12, Number(persianParts.month) || 1));
  const jalaliDay = Math.max(1, Math.min(31, Number(persianParts.day) || 1));
  const jalaliMonthName = JALALI_MONTH_NAMES[jalaliMonth - 1] ?? 'آذر';

  const hijriYear = Number(hijriParts.year) || 1448;
  const hijriMonth = Math.max(1, Math.min(12, Number(hijriParts.month) || 1));
  const hijriDay = Math.max(1, Math.min(30, Number(hijriParts.day) || 1));
  const hijriMonthName = HIJRI_MONTH_NAMES[hijriMonth - 1] ?? 'رجب';

  const gregorianYear = Number(gregParts.year) || date.getUTCFullYear();
  const gregorianMonth = Math.max(1, Math.min(12, Number(gregParts.month) || 1));
  const gregorianDay = Math.max(1, Math.min(31, Number(gregParts.day) || 1));
  const gregMonthName = GREGORIAN_MONTH_NAMES_FA[gregorianMonth - 1] ?? '';

  const hours24 = normalizeHour(persianParts.hour);
  const minutes = Math.max(0, Math.min(59, Number(persianParts.minute) || 0));
  const seconds = Math.max(0, Math.min(59, Number(persianParts.second) || 0));
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;

  const jalaliNumeric = toIranPersianDigits(`${jalaliYear}/${pad2(jalaliMonth)}/${pad2(jalaliDay)}`);
  const jalaliLong = `${weekdayName} ${toIranPersianDigits(jalaliDay)} ${jalaliMonthName} ${toIranPersianDigits(jalaliYear)}`;
  const hijriLong = `${toIranPersianDigits(hijriDay)} ${hijriMonthName} ${toIranPersianDigits(hijriYear)} ه‍.ق`;
  const gregorianNumeric = `${gregorianYear}/${pad2(gregorianMonth)}/${pad2(gregorianDay)}`;
  const gregorianLong = `${toIranPersianDigits(gregorianDay)} ${gregMonthName} ${toIranPersianDigits(gregorianYear)}`;

  const timeString24 = toIranPersianDigits(`${pad2(hours24)}:${pad2(minutes)}:${pad2(seconds)}`);
  const timeShort24 = toIranPersianDigits(`${pad2(hours24)}:${pad2(minutes)}`);

  const secondHandDeg = seconds * 6;
  const minuteHandDeg = minutes * 6 + seconds * 0.1;
  const hourHandDeg = (hours24 % 12) * 30 + minutes * 0.5 + seconds * (0.5 / 60);

  return {
    iso: date.toISOString(),
    weekdayName,
    jalaliYear,
    jalaliMonth,
    jalaliDay,
    jalaliMonthName,
    jalaliNumeric,
    jalaliLong,
    seasonName: getSeasonName(jalaliMonth),
    hijriYear,
    hijriMonth,
    hijriDay,
    hijriMonthName,
    hijriLong,
    gregorianYear,
    gregorianMonth,
    gregorianDay,
    gregorianNumeric,
    gregorianLong,
    hours24,
    minutes,
    seconds,
    hours12,
    timeString24,
    timeShort24,
    periodLabel: getPeriodLabel(hours24),
    secondHandDeg,
    minuteHandDeg,
    hourHandDeg,
  };
}

const MIN_VALID_PORTAL_MS = Date.UTC(2020, 0, 1);

export function isValidIsoTimestamp(value: unknown): value is string {
  if (typeof value !== 'string' || !value.trim()) return false;
  const ms = Date.parse(value);
  return Number.isFinite(ms) && ms >= MIN_VALID_PORTAL_MS;
}

export function formatIranUpdateDisplay(
  updatedAtIso?: string | null,
  updatedDateJalali?: string | null
): { dateText: string; timeShort: string; fullText: string } {
  const hasIso = isValidIsoTimestamp(updatedAtIso);
  const snap = hasIso ? getIranClockSnapshot(updatedAtIso) : null;
  const cleanDate = typeof updatedDateJalali === 'string' ? updatedDateJalali.trim() : '';
  const isLegacyOrEpochDate =
    !cleanDate ||
    cleanDate === LEGACY_PLACEHOLDER_DATE_JALALI ||
    cleanDate.startsWith('۱۳۴۸/');
  const dateText = !isLegacyOrEpochDate
    ? cleanDate
    : snap?.jalaliNumeric ?? getIranClockSnapshot().jalaliNumeric;
  const timeShort = snap?.timeShort24 ?? '';
  const fullText = timeShort ? `${dateText} — ساعت ${timeShort}` : dateText;
  return { dateText, timeShort, fullText };
}

export function resolveEffectiveUpdateInfo(options: {
  updatedAtIso?: string | null;
  updatedDateJalali?: string | null;
  auditTimestampsIso?: Array<string | null | undefined>;
  fallbackIso?: string;
}): { updatedAtIso: string; updatedDateJalali: string } {
  const validAuditIso = (options.auditTimestampsIso ?? []).find((t) => isValidIsoTimestamp(t));
  const fallbackIso = isValidIsoTimestamp(options.fallbackIso)
    ? options.fallbackIso
    : new Date().toISOString();

  const resolvedIso = isValidIsoTimestamp(options.updatedAtIso)
    ? options.updatedAtIso
    : validAuditIso ?? fallbackIso;

  const snap = getIranClockSnapshot(resolvedIso);
  const rawDate = typeof options.updatedDateJalali === 'string' ? options.updatedDateJalali.trim() : '';
  const isLegacyOrEpochDate =
    !rawDate ||
    rawDate === LEGACY_PLACEHOLDER_DATE_JALALI ||
    rawDate.startsWith('۱۳۴۸/');
  const resolvedDate = !isLegacyOrEpochDate ? rawDate : snap.jalaliNumeric;

  return {
    updatedAtIso: resolvedIso,
    updatedDateJalali: resolvedDate,
  };
}

export function stampNowUpdateMetadata(now: Date = new Date()): {
  updatedAtIso: string;
  updatedDateJalali: string;
  currentDateJalali: string;
} {
  const snap = getIranClockSnapshot(now);
  return {
    updatedAtIso: snap.iso,
    updatedDateJalali: snap.jalaliNumeric,
    currentDateJalali: snap.jalaliLong,
  };
}
