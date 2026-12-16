// src/utils/iranTime.ts
var IRAN_TIMEZONE = "Asia/Tehran";
var LEGACY_PLACEHOLDER_DATE_JALALI = "\u06F1\u06F4\u06F0\u06F5/\u06F0\u06F9/\u06F2\u06F4";
var PERSIAN_DIGITS = ["\u06F0", "\u06F1", "\u06F2", "\u06F3", "\u06F4", "\u06F5", "\u06F6", "\u06F7", "\u06F8", "\u06F9"];
function toIranPersianDigits(input) {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}
var WEEKDAY_EN_TO_FA = {
  Sun: "\u06CC\u06A9\u0634\u0646\u0628\u0647",
  Mon: "\u062F\u0648\u0634\u0646\u0628\u0647",
  Tue: "\u0633\u0647\u200C\u0634\u0646\u0628\u0647",
  Wed: "\u0686\u0647\u0627\u0631\u0634\u0646\u0628\u0647",
  Thu: "\u067E\u0646\u062C\u200C\u0634\u0646\u0628\u0647",
  Fri: "\u062C\u0645\u0639\u0647",
  Sat: "\u0634\u0646\u0628\u0647"
};
var JALALI_MONTH_NAMES = [
  "\u0641\u0631\u0648\u0631\u062F\u06CC\u0646",
  "\u0627\u0631\u062F\u06CC\u0628\u0647\u0634\u062A",
  "\u062E\u0631\u062F\u0627\u062F",
  "\u062A\u06CC\u0631",
  "\u0645\u0631\u062F\u0627\u062F",
  "\u0634\u0647\u0631\u06CC\u0648\u0631",
  "\u0645\u0647\u0631",
  "\u0622\u0628\u0627\u0646",
  "\u0622\u0630\u0631",
  "\u062F\u06CC",
  "\u0628\u0647\u0645\u0646",
  "\u0627\u0633\u0641\u0646\u062F"
];
var HIJRI_MONTH_NAMES = [
  "\u0645\u062D\u0631\u0645",
  "\u0635\u0641\u0631",
  "\u0631\u0628\u06CC\u0639\u200C\u0627\u0644\u0627\u0648\u0644",
  "\u0631\u0628\u06CC\u0639\u200C\u0627\u0644\u062B\u0627\u0646\u06CC",
  "\u062C\u0645\u0627\u062F\u06CC\u200C\u0627\u0644\u0627\u0648\u0644",
  "\u062C\u0645\u0627\u062F\u06CC\u200C\u0627\u0644\u062B\u0627\u0646\u06CC",
  "\u0631\u062C\u0628",
  "\u0634\u0639\u0628\u0627\u0646",
  "\u0631\u0645\u0636\u0627\u0646",
  "\u0634\u0648\u0627\u0644",
  "\u0630\u06CC\u200C\u0642\u0639\u062F\u0647",
  "\u0630\u06CC\u200C\u062D\u062C\u0647"
];
var GREGORIAN_MONTH_NAMES_FA = [
  "\u0698\u0627\u0646\u0648\u06CC\u0647",
  "\u0641\u0648\u0631\u06CC\u0647",
  "\u0645\u0627\u0631\u0633",
  "\u0622\u0648\u0631\u06CC\u0644",
  "\u0645\u0647",
  "\u0698\u0648\u0626\u0646",
  "\u0698\u0648\u0626\u06CC\u0647",
  "\u0627\u0648\u062A",
  "\u0633\u067E\u062A\u0627\u0645\u0628\u0631",
  "\u0627\u06A9\u062A\u0628\u0631",
  "\u0646\u0648\u0627\u0645\u0628\u0631",
  "\u062F\u0633\u0627\u0645\u0628\u0631"
];
function pad2(n) {
  return String(Math.max(0, Math.floor(n))).padStart(2, "0");
}
function getPartMap(date, locale, options) {
  const formatter = new Intl.DateTimeFormat(locale, {
    timeZone: IRAN_TIMEZONE,
    ...options
  });
  const map = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== "literal") {
      map[part.type] = part.value;
    }
  }
  return map;
}
function normalizeHour(raw) {
  const num = Number(raw ?? "0");
  if (!Number.isFinite(num)) return 0;
  return num === 24 ? 0 : Math.max(0, Math.min(23, num));
}
function getSeasonName(jalaliMonth) {
  if (jalaliMonth >= 1 && jalaliMonth <= 3) return "\u0628\u0647\u0627\u0631";
  if (jalaliMonth >= 4 && jalaliMonth <= 6) return "\u062A\u0627\u0628\u0633\u062A\u0627\u0646";
  if (jalaliMonth >= 7 && jalaliMonth <= 9) return "\u067E\u0627\u06CC\u06CC\u0632";
  return "\u0632\u0645\u0633\u062A\u0627\u0646";
}
function getPeriodLabel(hours24) {
  if (hours24 < 5) return "\u0628\u0627\u0645\u062F\u0627\u062F";
  if (hours24 < 12) return "\u0635\u0628\u062D";
  if (hours24 < 14) return "\u0638\u0647\u0631";
  if (hours24 < 18) return "\u0639\u0635\u0631";
  if (hours24 < 20) return "\u063A\u0631\u0648\u0628";
  return "\u0634\u0628";
}
function getIranClockSnapshot(dateInput = /* @__PURE__ */ new Date()) {
  const parsedDate = dateInput instanceof Date ? dateInput : new Date(dateInput);
  const date = Number.isNaN(parsedDate.getTime()) ? /* @__PURE__ */ new Date() : parsedDate;
  const persianParts = getPartMap(date, "en-US-u-ca-persian", {
    weekday: "short",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  });
  const hijriParts = getPartMap(date, "en-US-u-ca-islamic-umalqura", {
    year: "numeric",
    month: "numeric",
    day: "numeric"
  });
  const gregParts = getPartMap(date, "en-US", {
    year: "numeric",
    month: "numeric",
    day: "numeric"
  });
  const weekdayName = WEEKDAY_EN_TO_FA[persianParts.weekday ?? ""] ?? "\u0686\u0647\u0627\u0631\u0634\u0646\u0628\u0647";
  const jalaliYear = Number(persianParts.year) || 1405;
  const jalaliMonth = Math.max(1, Math.min(12, Number(persianParts.month) || 1));
  const jalaliDay = Math.max(1, Math.min(31, Number(persianParts.day) || 1));
  const jalaliMonthName = JALALI_MONTH_NAMES[jalaliMonth - 1] ?? "\u0622\u0630\u0631";
  const hijriYear = Number(hijriParts.year) || 1448;
  const hijriMonth = Math.max(1, Math.min(12, Number(hijriParts.month) || 1));
  const hijriDay = Math.max(1, Math.min(30, Number(hijriParts.day) || 1));
  const hijriMonthName = HIJRI_MONTH_NAMES[hijriMonth - 1] ?? "\u0631\u062C\u0628";
  const gregorianYear = Number(gregParts.year) || date.getUTCFullYear();
  const gregorianMonth = Math.max(1, Math.min(12, Number(gregParts.month) || 1));
  const gregorianDay = Math.max(1, Math.min(31, Number(gregParts.day) || 1));
  const gregMonthName = GREGORIAN_MONTH_NAMES_FA[gregorianMonth - 1] ?? "";
  const hours24 = normalizeHour(persianParts.hour);
  const minutes = Math.max(0, Math.min(59, Number(persianParts.minute) || 0));
  const seconds = Math.max(0, Math.min(59, Number(persianParts.second) || 0));
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const jalaliNumeric = toIranPersianDigits(`${jalaliYear}/${pad2(jalaliMonth)}/${pad2(jalaliDay)}`);
  const jalaliLong = `${weekdayName} ${toIranPersianDigits(jalaliDay)} ${jalaliMonthName} ${toIranPersianDigits(jalaliYear)}`;
  const hijriLong = `${toIranPersianDigits(hijriDay)} ${hijriMonthName} ${toIranPersianDigits(hijriYear)} \u0647\u200D.\u0642`;
  const gregorianNumeric = `${gregorianYear}/${pad2(gregorianMonth)}/${pad2(gregorianDay)}`;
  const gregorianLong = `${toIranPersianDigits(gregorianDay)} ${gregMonthName} ${toIranPersianDigits(gregorianYear)}`;
  const timeString24 = toIranPersianDigits(`${pad2(hours24)}:${pad2(minutes)}:${pad2(seconds)}`);
  const timeShort24 = toIranPersianDigits(`${pad2(hours24)}:${pad2(minutes)}`);
  const secondHandDeg = seconds * 6;
  const minuteHandDeg = minutes * 6 + seconds * 0.1;
  const hourHandDeg = hours24 % 12 * 30 + minutes * 0.5 + seconds * (0.5 / 60);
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
    hourHandDeg
  };
}
var MIN_VALID_PORTAL_MS = Date.UTC(2020, 0, 1);
function isValidIsoTimestamp(value) {
  if (typeof value !== "string" || !value.trim()) return false;
  const ms = Date.parse(value);
  return Number.isFinite(ms) && ms >= MIN_VALID_PORTAL_MS;
}
function resolveEffectiveUpdateInfo(options) {
  const validAuditIso = (options.auditTimestampsIso ?? []).find((t) => isValidIsoTimestamp(t));
  const fallbackIso = isValidIsoTimestamp(options.fallbackIso) ? options.fallbackIso : (/* @__PURE__ */ new Date()).toISOString();
  const resolvedIso = isValidIsoTimestamp(options.updatedAtIso) ? options.updatedAtIso : validAuditIso ?? fallbackIso;
  const snap = getIranClockSnapshot(resolvedIso);
  const rawDate = typeof options.updatedDateJalali === "string" ? options.updatedDateJalali.trim() : "";
  const isLegacyOrEpochDate = !rawDate || rawDate === LEGACY_PLACEHOLDER_DATE_JALALI || rawDate.startsWith("\u06F1\u06F3\u06F4\u06F8/");
  const resolvedDate = !isLegacyOrEpochDate ? rawDate : snap.jalaliNumeric;
  return {
    updatedAtIso: resolvedIso,
    updatedDateJalali: resolvedDate
  };
}
function stampNowUpdateMetadata(now = /* @__PURE__ */ new Date()) {
  const snap = getIranClockSnapshot(now);
  return {
    updatedAtIso: snap.iso,
    updatedDateJalali: snap.jalaliNumeric,
    currentDateJalali: snap.jalaliLong
  };
}

// src/utils/portalLogic.ts
var SERVICE_METADATA = {
  membership: {
    title: "\u062B\u0628\u062A\u200C\u0646\u0627\u0645 \u0639\u0636\u0648\u06CC\u062A \u0628\u0633\u06CC\u062C",
    shortDesc: "\u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0639\u0636\u0648\u06CC\u062A \u0639\u0627\u062F\u06CC \u0648 \u0641\u0639\u0627\u0644 \u0648 \u062A\u06A9\u0645\u06CC\u0644 \u0645\u062F\u0627\u0631\u06A9 \u067E\u0631\u0648\u0646\u062F\u0647 \u062F\u0631 \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0645\u0642\u0627\u0648\u0645\u062A.",
    unitNote: "\u067E\u0631\u0648\u0646\u062F\u0647 \u067E\u0633 \u0627\u0632 \u062B\u0628\u062A \u0628\u0647 \u0648\u0627\u062D\u062F \u0646\u06CC\u0631\u0648\u06CC \u0627\u0646\u0633\u0627\u0646\u06CC \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628 \u0627\u0631\u062C\u0627\u0639 \u0645\u06CC\u200C\u0634\u0648\u062F.",
    requiresNationalId: true,
    requiresDetails: false,
    detailLabel: "\u0633\u0648\u0627\u0628\u0642 \u0641\u0631\u0647\u0646\u06AF\u06CC\u060C \u0645\u0647\u0627\u0631\u062A\u06CC \u06CC\u0627 \u062A\u0648\u0636\u06CC\u062D\u0627\u062A \u062A\u06A9\u0645\u06CC\u0644\u06CC",
    detailPlaceholder: "\u062F\u0631 \u0635\u0648\u0631\u062A \u062F\u0627\u0634\u062A\u0646 \u0633\u0627\u0628\u0642\u0647 \u0641\u0639\u0627\u0644\u06CC\u062A \u0641\u0631\u0647\u0646\u06AF\u06CC\u060C \u0648\u0631\u0632\u0634\u06CC \u06CC\u0627 \u0645\u0647\u0627\u0631\u062A\u06CC \u06CC\u0627\u062F\u062F\u0627\u0634\u062A \u0646\u0645\u0627\u06CC\u06CC\u062F..."
  },
  jehadi_group: {
    title: "\u0646\u0627\u0645\u200C\u0646\u0648\u06CC\u0633\u06CC \u06AF\u0631\u0648\u0647 \u062C\u0647\u0627\u062F\u06CC",
    shortDesc: "\u0627\u0639\u0644\u0627\u0645 \u0622\u0645\u0627\u062F\u06AF\u06CC \u0628\u0631\u0627\u06CC \u062D\u0636\u0648\u0631 \u062F\u0631 \u0627\u0631\u062F\u0648\u0647\u0627\u06CC \u0639\u0645\u0631\u0627\u0646\u06CC\u060C \u0641\u0631\u0647\u0646\u06AF\u06CC \u0648 \u067E\u0632\u0634\u06A9\u06CC \u0645\u062D\u0644\u0647.",
    unitNote: "\u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0634\u0645\u0627 \u062F\u0631 \u06A9\u0627\u0631\u06AF\u0631\u0648\u0647 \u062C\u0647\u0627\u062F\u06CC \u0648 \u0645\u062D\u0631\u0648\u0645\u06CC\u062A\u200C\u0632\u062F\u0627\u06CC\u06CC \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0628\u0631\u0631\u0633\u06CC \u0645\u06CC\u200C\u06AF\u0631\u062F\u062F.",
    requiresNationalId: false,
    requiresDetails: true,
    detailLabel: "\u0632\u0645\u06CC\u0646\u0647 \u0647\u0645\u06A9\u0627\u0631\u06CC \u0648 \u062A\u062E\u0635\u0635 (\u0639\u0645\u0631\u0627\u0646\u06CC\u060C \u0622\u0645\u0648\u0632\u0634\u06CC\u060C \u062F\u0631\u0645\u0627\u0646\u06CC\u060C \u062A\u0648\u0632\u06CC\u0639 \u0627\u0631\u0632\u0627\u0642)",
    detailPlaceholder: "\u062A\u062E\u0635\u0635\u060C \u0645\u0647\u0627\u0631\u062A \u0648 \u0631\u0648\u0632\u0647\u0627\u06CC \u0622\u0632\u0627\u062F \u062E\u0648\u062F \u0628\u0631\u0627\u06CC \u0634\u0631\u06A9\u062A \u062F\u0631 \u0627\u0631\u062F\u0648\u0647\u0627\u06CC \u062C\u0647\u0627\u062F\u06CC \u0631\u0627 \u0628\u0646\u0648\u06CC\u0633\u06CC\u062F..."
  },
  counseling: {
    title: "\u0645\u0634\u0627\u0648\u0631\u0647 \u0648 \u0645\u062F\u062F\u06A9\u0627\u0631\u06CC \u0645\u062D\u0644\u0647",
    shortDesc: "\u062B\u0628\u062A \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0628\u0631\u0631\u0633\u06CC \u0646\u06CC\u0627\u0632\u0647\u0627\u06CC \u0645\u0639\u06CC\u0634\u062A\u06CC \u0648 \u0645\u0634\u0627\u0648\u0631\u0647 \u062E\u0627\u0646\u0648\u0627\u062F\u06AF\u06CC \u0627\u0647\u0627\u0644\u06CC \u0645\u0646\u0637\u0642\u0647.",
    unitNote: "\u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0628\u0627 \u062D\u0641\u0638 \u0645\u062D\u0631\u0645\u0627\u0646\u06AF\u06CC \u06A9\u0627\u0645\u0644 \u062A\u0648\u0633\u0637 \u0647\u06CC\u0626\u062A \u0627\u0645\u0646\u0627\u06CC \u0645\u0633\u062C\u062F \u0648 \u0648\u0627\u062D\u062F \u0645\u062F\u062F\u06A9\u0627\u0631\u06CC \u067E\u06CC\u06AF\u06CC\u0631\u06CC \u0645\u06CC\u200C\u0634\u0648\u062F.",
    requiresNationalId: false,
    requiresDetails: true,
    detailLabel: "\u0634\u0631\u062D \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0645\u062F\u062F\u06A9\u0627\u0631\u06CC \u06CC\u0627 \u0645\u0648\u0636\u0648\u0639 \u0645\u0634\u0627\u0648\u0631\u0647",
    detailPlaceholder: "\u0646\u06CC\u0627\u0632 \u0645\u0639\u06CC\u0634\u062A\u06CC\u060C \u062C\u0647\u06CC\u0632\u06CC\u0647\u060C \u062A\u062D\u0635\u06CC\u0644\u06CC \u06CC\u0627 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0645\u0634\u0627\u0648\u0631\u0647 \u062E\u0627\u0646\u0648\u0627\u062F\u0647 \u0631\u0627 \u0628\u0627 \u062F\u0642\u062A \u062A\u0648\u0636\u06CC\u062D \u062F\u0647\u06CC\u062F..."
  },
  commander_contact: {
    title: "\u0627\u0631\u062A\u0628\u0627\u0637 \u0628\u0627 \u0641\u0631\u0645\u0627\u0646\u062F\u0647\u06CC \u067E\u0627\u06CC\u06AF\u0627\u0647",
    shortDesc: "\u0627\u0631\u0633\u0627\u0644 \u067E\u06CC\u0634\u0646\u0647\u0627\u062F\u0627\u062A\u060C \u0627\u0646\u062A\u0642\u0627\u062F\u0627\u062A \u0648 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0645\u0644\u0627\u0642\u0627\u062A \u062D\u0636\u0648\u0631\u06CC \u062F\u0631 \u067E\u0627\u06CC\u06AF\u0627\u0647.",
    unitNote: "\u067E\u06CC\u0627\u0645 \u0634\u0645\u0627 \u0645\u0633\u062A\u0642\u06CC\u0645\u0627\u064B \u062F\u0631 \u06A9\u0627\u0631\u062A\u0627\u0628\u0644 \u0641\u0631\u0645\u0627\u0646\u062F\u0647\u06CC \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0645\u0642\u0627\u0648\u0645\u062A \u0628\u0633\u06CC\u062C \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628 \u062B\u0628\u062A \u0634\u062F.",
    requiresNationalId: false,
    requiresDetails: true,
    detailLabel: "\u0645\u062A\u0646 \u067E\u06CC\u0627\u0645\u060C \u067E\u06CC\u0634\u0646\u0647\u0627\u062F \u06CC\u0627 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0645\u0644\u0627\u0642\u0627\u062A",
    detailPlaceholder: "\u067E\u06CC\u0634\u0646\u0647\u0627\u062F\u060C \u0627\u0646\u062A\u0642\u0627\u062F \u06CC\u0627 \u0632\u0645\u0627\u0646 \u067E\u06CC\u0634\u0646\u0647\u0627\u062F\u06CC \u0628\u0631\u0627\u06CC \u0645\u0644\u0627\u0642\u0627\u062A \u062D\u0636\u0648\u0631\u06CC \u0631\u0627 \u062B\u0628\u062A \u06A9\u0646\u06CC\u062F..."
  }
};
function normalizeDigits(input) {
  const persianMap = {
    "\u06F0": "0",
    "\u06F1": "1",
    "\u06F2": "2",
    "\u06F3": "3",
    "\u06F4": "4",
    "\u06F5": "5",
    "\u06F6": "6",
    "\u06F7": "7",
    "\u06F8": "8",
    "\u06F9": "9",
    "\u0660": "0",
    "\u0661": "1",
    "\u0662": "2",
    "\u0663": "3",
    "\u0664": "4",
    "\u0665": "5",
    "\u0666": "6",
    "\u0667": "7",
    "\u0668": "8",
    "\u0669": "9"
  };
  return input.replace(/[۰-۹٠-٩]/g, (ch) => persianMap[ch] ?? ch);
}
function sanitizeNumericInput(raw) {
  if (raw === null || raw === void 0) return "";
  return normalizeDigits(String(raw)).replace(/[^\d]/g, "");
}
function clampIntegerInput(raw, min, max, fallback) {
  const digits = sanitizeNumericInput(raw);
  if (!digits) return fallback;
  const parsed = Number(digits);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.round(parsed)));
}
function normalizePersianText(input) {
  return normalizeDigits(input).replace(/ي/g, "\u06CC").replace(/ك/g, "\u06A9").replace(/\u200c/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
}
function filterNews(articles, options) {
  const normalizedQuery = normalizePersianText(options.query ?? "");
  const category = options.category ?? "all";
  return articles.filter((article) => {
    if (category !== "all" && article.category !== category) {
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
        ...article.body
      ].join(" ")
    );
    return haystack.includes(normalizedQuery);
  });
}
function isValidIranianNationalId(code) {
  const digits = normalizeDigits(code).replace(/\s+/g, "");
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
function validateServiceSubmission(input) {
  const errors = {};
  const meta = SERVICE_METADATA[input.serviceType];
  if (!meta) {
    errors.serviceType = "\u0646\u0648\u0639 \u062E\u062F\u0645\u062A \u0627\u0646\u062A\u062E\u0627\u0628\u200C\u0634\u062F\u0647 \u0645\u0639\u062A\u0628\u0631 \u0646\u06CC\u0633\u062A.";
  }
  const fullName = input.fullName.trim();
  if (fullName.length < 3) {
    errors.fullName = "\u0644\u0637\u0641\u0627\u064B \u0646\u0627\u0645 \u0648 \u0646\u0627\u0645 \u062E\u0627\u0646\u0648\u0627\u062F\u06AF\u06CC \u0631\u0627 \u06A9\u0627\u0645\u0644 \u0648\u0627\u0631\u062F \u0646\u0645\u0627\u06CC\u06CC\u062F (\u062D\u062F\u0627\u0642\u0644 \u06F3 \u062D\u0631\u0641).";
  }
  const normalizedPhone = normalizeDigits(input.phone).replace(/[\s-]/g, "");
  if (!/^(09\d{9}|0\d{2,3}\d{7,8})$/.test(normalizedPhone)) {
    errors.phone = "\u0634\u0645\u0627\u0631\u0647 \u062A\u0645\u0627\u0633 \u0645\u0639\u062A\u0628\u0631 \u0648\u0627\u0631\u062F \u0646\u0645\u0627\u06CC\u06CC\u062F (\u0645\u062B\u0627\u0644: \u06F0\u06F9\u06F1\u06F8\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7).";
  }
  const normalizedNationalId = normalizeDigits(input.nationalId ?? "").replace(/\s+/g, "");
  if (meta?.requiresNationalId) {
    if (!normalizedNationalId) {
      errors.nationalId = "\u0648\u0627\u0631\u062F \u06A9\u0631\u062F\u0646 \u06A9\u062F \u0645\u0644\u06CC \u06F1\u06F0 \u0631\u0642\u0645\u06CC \u0628\u0631\u0627\u06CC \u062B\u0628\u062A\u200C\u0646\u0627\u0645 \u0639\u0636\u0648\u06CC\u062A \u0627\u0644\u0632\u0627\u0645\u06CC \u0627\u0633\u062A.";
    } else if (!isValidIranianNationalId(normalizedNationalId)) {
      errors.nationalId = "\u06A9\u062F \u0645\u0644\u06CC \u0648\u0627\u0631\u062F \u0634\u062F\u0647 \u0645\u0639\u062A\u0628\u0631 \u0646\u06CC\u0633\u062A.";
    }
  } else if (normalizedNationalId && !isValidIranianNationalId(normalizedNationalId)) {
    errors.nationalId = "\u062F\u0631 \u0635\u0648\u0631\u062A \u0648\u0627\u0631\u062F \u06A9\u0631\u062F\u0646 \u06A9\u062F \u0645\u0644\u06CC\u060C \u0628\u0627\u06CC\u062F \u06F1\u06F0 \u0631\u0642\u0645 \u0645\u0639\u062A\u0628\u0631 \u0628\u0627\u0634\u062F.";
  }
  const details = input.details.trim();
  if (meta?.requiresDetails && details.length < 10) {
    errors.details = "\u0644\u0637\u0641\u0627\u064B \u0634\u0631\u062D \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0631\u0627 \u062D\u062F\u0627\u0642\u0644 \u062F\u0631 \u06F1\u06F0 \u062D\u0631\u0641 \u062A\u0648\u0636\u06CC\u062D \u062F\u0647\u06CC\u062F.";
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
      nationalId: normalizedNationalId || void 0,
      ageGroup: input.ageGroup?.trim() || void 0,
      address: input.address?.trim() || void 0,
      details
    }
  };
}
var TRACKING_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
function generateRandomTrackingCode(jalaliYear = "1405") {
  const cleanYear = normalizeDigits(jalaliYear).replace(/\D/g, "").slice(0, 4) || "1405";
  const bytes = new Uint8Array(10);
  globalThis.crypto.getRandomValues(bytes);
  let suffix = "";
  for (let i = 0; i < bytes.length; i++) {
    suffix += TRACKING_ALPHABET[bytes[i] % TRACKING_ALPHABET.length];
  }
  return `KNG-${cleanYear}-${suffix}`;
}
function redactPublicServiceRecord(record) {
  return {
    trackingCode: record.trackingCode,
    serviceType: record.serviceType,
    fullName: record.fullName,
    phone: "",
    details: "",
    status: record.status,
    submittedAtJalali: record.submittedAtJalali,
    createdAtIso: record.createdAtIso,
    unitNote: record.unitNote
  };
}
function isSafeAssetOrHttpUrl(rawUrl) {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return !/[\s<>"'`]/.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
function sanitizeMediaFilename(name) {
  const base = name.split(/[/\\]/).pop() ?? "media";
  const cleaned = base.toLowerCase().replace(/[^a-z0-9._-]/g, "-").replace(/-+/g, "-").replace(/^\.+/, "");
  return cleaned || "upload.jpg";
}
var CATEGORY_LABELS = {
  jehadi: "\u062E\u062F\u0645\u0627\u062A \u0627\u062C\u062A\u0645\u0627\u0639\u06CC \u0648 \u062C\u0647\u0627\u062F\u06CC",
  cultural: "\u0641\u0631\u0647\u0646\u06AF\u06CC \u0648 \u0622\u0645\u0648\u0632\u0634\u06CC",
  martyrs: "\u0627\u06CC\u062B\u0627\u0631 \u0648 \u0634\u0647\u0627\u062F\u062A"
};
function validateNewsInput(input) {
  const errors = {};
  const category = input.category;
  if (!category || !(category in CATEGORY_LABELS)) {
    errors.category = "\u062F\u0633\u062A\u0647\u200C\u0628\u0646\u062F\u06CC \u062E\u0628\u0631 \u0645\u0639\u062A\u0628\u0631 \u0646\u06CC\u0633\u062A.";
  }
  const title = (input.title ?? "").trim();
  if (title.length < 6 || title.length > 220) {
    errors.title = "\u0639\u0646\u0648\u0627\u0646 \u062E\u0628\u0631 \u0628\u0627\u06CC\u062F \u0628\u06CC\u0646 \u06F6 \u062A\u0627 \u06F2\u06F2\u06F0 \u06A9\u0627\u0631\u0627\u06A9\u062A\u0631 \u0628\u0627\u0634\u062F.";
  }
  const summary = (input.summary ?? "").trim();
  if (summary.length < 10 || summary.length > 500) {
    errors.summary = "\u062E\u0644\u0627\u0635\u0647 \u062E\u0628\u0631 \u0628\u0627\u06CC\u062F \u0628\u06CC\u0646 \u06F1\u06F0 \u062A\u0627 \u06F5\u06F0\u06F0 \u06A9\u0627\u0631\u0627\u06A9\u062A\u0631 \u0628\u0627\u0634\u062F.";
  }
  const rawBody = Array.isArray(input.body) ? input.body.map((p) => String(p).trim()).filter(Boolean) : [];
  if (rawBody.length === 0) {
    errors.body = "\u0645\u062A\u0646 \u06A9\u0627\u0645\u0644 \u062E\u0628\u0631 \u0628\u0627\u06CC\u062F \u062D\u062F\u0627\u0642\u0644 \u06CC\u06A9 \u067E\u0627\u0631\u0627\u06AF\u0631\u0627\u0641 \u062F\u0627\u0634\u062A\u0647 \u0628\u0627\u0634\u062F.";
  }
  const author = (input.author ?? "").trim() || "\u0631\u0648\u0627\u0628\u0637 \u0639\u0645\u0648\u0645\u06CC \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628";
  const date = (input.date ?? "").trim() || getIranClockSnapshot().jalaliNumeric;
  const img = (input.img ?? "").trim() || PORTAL_IMAGES.heroCommemoration;
  if (!isSafeAssetOrHttpUrl(img)) {
    errors.img = "\u0646\u0634\u0627\u0646\u06CC \u062A\u0635\u0648\u06CC\u0631 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A (\u062A\u0646\u0647\u0627 \u0645\u0633\u06CC\u0631\u0647\u0627\u06CC \u062F\u0627\u062E\u0644\u06CC \u06CC\u0627 http/https \u0645\u062C\u0627\u0632 \u0627\u0633\u062A).";
  }
  const readingMinutes = clampIntegerInput(input.readingMinutes, 1, 30, 3);
  const alt = (input.alt ?? "").trim() || title;
  const caption = (input.caption ?? "").trim() || title;
  const customLabel = (input.categoryLabel ?? "").trim();
  const categoryLabel = customLabel || (category && category in CATEGORY_LABELS ? CATEGORY_LABELS[category] : "\u0627\u062E\u0628\u0627\u0631 \u067E\u0627\u06CC\u06AF\u0627\u0647");
  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }
  return {
    valid: true,
    sanitized: {
      id: input.id?.trim() || void 0,
      date,
      category,
      categoryLabel,
      title,
      summary,
      body: rawBody,
      author,
      readingMinutes,
      img,
      alt,
      caption,
      hidden: Boolean(input.hidden),
      pinned: Boolean(input.pinned)
    }
  };
}
function validateNoticeInput(input) {
  const errors = {};
  const badgeText = (input.badgeText ?? "").trim();
  if (badgeText.length < 2 || badgeText.length > 40) {
    errors.badgeText = "\u0628\u0631\u0686\u0633\u0628 \u0627\u0637\u0644\u0627\u0639\u06CC\u0647 \u0628\u0627\u06CC\u062F \u0628\u06CC\u0646 \u06F2 \u062A\u0627 \u06F4\u06F0 \u06A9\u0627\u0631\u0627\u06A9\u062A\u0631 \u0628\u0627\u0634\u062F.";
  }
  const variant = input.variant;
  if (variant !== "important" && variant !== "active" && variant !== "campaign") {
    errors.variant = "\u0646\u0648\u0639 \u0627\u0637\u0644\u0627\u0639\u06CC\u0647 \u0645\u0639\u062A\u0628\u0631 \u0646\u06CC\u0633\u062A.";
  }
  const title = (input.title ?? "").trim();
  if (title.length < 6 || title.length > 200) {
    errors.title = "\u0639\u0646\u0648\u0627\u0646 \u0627\u0637\u0644\u0627\u0639\u06CC\u0647 \u0628\u0627\u06CC\u062F \u0628\u06CC\u0646 \u06F6 \u062A\u0627 \u06F2\u06F0\u06F0 \u06A9\u0627\u0631\u0627\u06A9\u062A\u0631 \u0628\u0627\u0634\u062F.";
  }
  const summary = (input.summary ?? "").trim();
  if (summary.length < 10 || summary.length > 1e3) {
    errors.summary = "\u0634\u0631\u062D \u0627\u0637\u0644\u0627\u0639\u06CC\u0647 \u0628\u0627\u06CC\u062F \u0628\u06CC\u0646 \u06F1\u06F0 \u062A\u0627 \u06F1\u06F0\u06F0\u06F0 \u06A9\u0627\u0631\u0627\u06A9\u062A\u0631 \u0628\u0627\u0634\u062F.";
  }
  const location = (input.location ?? "").trim() || "\u067E\u0627\u06CC\u06AF\u0627\u0647 \u0645\u0642\u0627\u0648\u0645\u062A \u0628\u0633\u06CC\u062C \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628 \u06A9\u0646\u06AF\u0627\u0648\u0631";
  const schedule = (input.schedule ?? "").trim() || "\u0637\u0628\u0642 \u0628\u0631\u0646\u0627\u0645\u0647 \u0647\u0641\u062A\u06AF\u06CC \u067E\u0627\u06CC\u06AF\u0627\u0647";
  const date = (input.date ?? "").trim() || getIranClockSnapshot().jalaliNumeric;
  let actionServiceType;
  if (input.actionServiceType && input.actionServiceType in SERVICE_METADATA) {
    actionServiceType = input.actionServiceType;
  }
  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }
  return {
    valid: true,
    sanitized: {
      id: input.id?.trim() || void 0,
      badgeText,
      variant,
      date,
      title,
      summary,
      location,
      schedule,
      actionServiceType,
      actionLabel: actionServiceType ? (input.actionLabel ?? "").trim() || "\u062B\u0628\u062A \u062F\u0631 \u0645\u06CC\u0632 \u062E\u062F\u0645\u0627\u062A" : void 0,
      hidden: Boolean(input.hidden)
    }
  };
}
function validatePortalSettings(input, fallback = INITIAL_PORTAL_SETTINGS) {
  const errors = {};
  const siteTitle = (input.siteTitle ?? fallback.siteTitle).trim();
  if (siteTitle.length < 4 || siteTitle.length > 120) {
    errors.siteTitle = "\u0639\u0646\u0648\u0627\u0646 \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0628\u0627\u06CC\u062F \u0628\u06CC\u0646 \u06F4 \u062A\u0627 \u06F1\u06F2\u06F0 \u06A9\u0627\u0631\u0627\u06A9\u062A\u0631 \u0628\u0627\u0634\u062F.";
  }
  const siteSubtitle = (input.siteSubtitle ?? fallback.siteSubtitle).trim();
  if (siteSubtitle.length < 4 || siteSubtitle.length > 240) {
    errors.siteSubtitle = "\u062A\u0648\u0636\u06CC\u062D \u06A9\u0648\u062A\u0627\u0647 \u0647\u062F\u0631 \u0628\u0627\u06CC\u062F \u0628\u06CC\u0646 \u06F4 \u062A\u0627 \u06F2\u06F4\u06F0 \u06A9\u0627\u0631\u0627\u06A9\u062A\u0631 \u0628\u0627\u0634\u062F.";
  }
  const phone = (input.phone ?? fallback.phone).trim();
  if (phone.length < 5 || phone.length > 40) {
    errors.phone = "\u0634\u0645\u0627\u0631\u0647 \u062A\u0645\u0627\u0633 \u0645\u0639\u062A\u0628\u0631 \u0648\u0627\u0631\u062F \u0646\u0645\u0627\u06CC\u06CC\u062F.";
  }
  const address = (input.address ?? fallback.address).trim();
  if (address.length < 5 || address.length > 240) {
    errors.address = "\u0646\u0634\u0627\u0646\u06CC \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0645\u0639\u062A\u0628\u0631 \u0648\u0627\u0631\u062F \u0646\u0645\u0627\u06CC\u06CC\u062F.";
  }
  const maintenanceTitle = (input.maintenanceTitle ?? fallback.maintenanceTitle).trim() || fallback.maintenanceTitle;
  const maintenanceMessage = (input.maintenanceMessage ?? fallback.maintenanceMessage).trim() || fallback.maintenanceMessage;
  if (maintenanceTitle.length > 140) {
    errors.maintenanceTitle = "\u062A\u06CC\u062A\u0631 \u062D\u0627\u0644\u062A \u0628\u0631\u0648\u0632\u0631\u0633\u0627\u0646\u06CC \u0646\u0628\u0627\u06CC\u062F \u0628\u06CC\u0634 \u0627\u0632 \u06F1\u06F4\u06F0 \u06A9\u0627\u0631\u0627\u06A9\u062A\u0631 \u0628\u0627\u0634\u062F.";
  }
  if (maintenanceMessage.length > 600) {
    errors.maintenanceMessage = "\u0645\u062A\u0646 \u067E\u06CC\u0627\u0645 \u0628\u0631\u0648\u0632\u0631\u0633\u0627\u0646\u06CC \u0646\u0628\u0627\u06CC\u062F \u0628\u06CC\u0634 \u0627\u0632 \u06F6\u06F0\u06F0 \u06A9\u0627\u0631\u0627\u06A9\u062A\u0631 \u0628\u0627\u0634\u062F.";
  }
  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }
  const featuredNewsIds = Array.isArray(input.featuredNewsIds) ? input.featuredNewsIds.map((id) => String(id).trim()).filter(Boolean).slice(0, 5) : fallback.featuredNewsIds;
  const maxFailedAttempts = clampIntegerInput(input.maxFailedAttempts, 2, 10, fallback.maxFailedAttempts);
  const ipBanMinutes = clampIntegerInput(input.ipBanMinutes, 5, 1440, fallback.ipBanMinutes);
  const trimHandle = (incoming, prev) => incoming !== void 0 ? String(incoming).trim().slice(0, 120) : prev;
  const nextEitaaHandle = trimHandle(input.eitaaHandle, fallback.eitaaHandle);
  const nextEitaaDisplay = input.eitaaDisplay !== void 0 ? String(input.eitaaDisplay).trim().slice(0, 120) : nextEitaaHandle === fallback.eitaaHandle ? fallback.eitaaDisplay : nextEitaaHandle;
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
      eitaaDisplay: nextEitaaDisplay,
      eitaaHandle: nextEitaaHandle,
      baleHandle: trimHandle(input.baleHandle, fallback.baleHandle),
      rubikaHandle: trimHandle(input.rubikaHandle, fallback.rubikaHandle),
      soroushHandle: trimHandle(input.soroushHandle, fallback.soroushHandle),
      igapHandle: trimHandle(input.igapHandle, fallback.igapHandle),
      gapHandle: trimHandle(input.gapHandle, fallback.gapHandle),
      shadHandle: trimHandle(input.shadHandle, fallback.shadHandle),
      virastyHandle: trimHandle(input.virastyHandle, fallback.virastyHandle),
      aparatHandle: trimHandle(input.aparatHandle, fallback.aparatHandle),
      updatedDateJalali: (input.updatedDateJalali ?? fallback.updatedDateJalali).trim() || fallback.updatedDateJalali,
      updatedAtIso: isValidIsoTimestamp(input.updatedAtIso) ? input.updatedAtIso : fallback.updatedAtIso,
      featuredNewsIds,
      maintenanceMode: Boolean(input.maintenanceMode),
      maintenanceTitle,
      maintenanceMessage,
      maintenanceEta: (input.maintenanceEta ?? fallback.maintenanceEta).trim() || fallback.maintenanceEta,
      showHero: input.showHero !== void 0 ? Boolean(input.showHero) : fallback.showHero,
      showNotices: input.showNotices !== void 0 ? Boolean(input.showNotices) : fallback.showNotices,
      showNews: input.showNews !== void 0 ? Boolean(input.showNews) : fallback.showNews,
      showMultimedia: input.showMultimedia !== void 0 ? Boolean(input.showMultimedia) : fallback.showMultimedia,
      showServices: input.showServices !== void 0 ? Boolean(input.showServices) : fallback.showServices,
      maxFailedAttempts,
      ipBanMinutes
    }
  };
}
function validatePhotoGalleryInput(input) {
  const title = (input.title ?? "").trim();
  if (title.length < 4 || title.length > 180) {
    return { valid: false, error: "\u0639\u0646\u0648\u0627\u0646 \u06AF\u0632\u0627\u0631\u0634 \u062A\u0635\u0648\u06CC\u0631\u06CC \u0628\u0627\u06CC\u062F \u0628\u06CC\u0646 \u06F4 \u062A\u0627 \u06F1\u06F8\u06F0 \u06A9\u0627\u0631\u0627\u06A9\u062A\u0631 \u0628\u0627\u0634\u062F." };
  }
  const coverImg = (input.coverImg ?? "").trim() || PORTAL_IMAGES.jehadiAid;
  if (!isSafeAssetOrHttpUrl(coverImg)) {
    return { valid: false, error: "\u0646\u0634\u0627\u0646\u06CC \u062A\u0635\u0648\u06CC\u0631 \u062C\u0644\u062F \u0645\u0639\u062A\u0628\u0631 \u0646\u06CC\u0633\u062A." };
  }
  const framesRaw = Array.isArray(input.frames) && input.frames.length > 0 ? input.frames : [{ img: coverImg, caption: title }];
  const frames = framesRaw.map((f) => ({ img: String(f.img || coverImg).trim(), caption: String(f.caption || title).trim() })).filter((f) => isSafeAssetOrHttpUrl(f.img));
  if (frames.length === 0) {
    return { valid: false, error: "\u062D\u062F\u0627\u0642\u0644 \u06CC\u06A9 \u062A\u0635\u0648\u06CC\u0631 \u0645\u0639\u062A\u0628\u0631 \u0628\u0631\u0627\u06CC \u06AF\u0627\u0644\u0631\u06CC \u0644\u0627\u0632\u0645 \u0627\u0633\u062A." };
  }
  return {
    valid: true,
    sanitized: {
      id: (input.id ?? "").trim() || `photo-${Date.now()}`,
      date: (input.date ?? "").trim() || getIranClockSnapshot().jalaliNumeric,
      photoCount: Math.max(frames.length, clampIntegerInput(input.photoCount, 1, 500, frames.length)),
      title,
      photographer: (input.photographer ?? "").trim() || "\u0648\u0627\u062D\u062F \u0631\u0633\u0627\u0646\u0647 \u067E\u0627\u06CC\u06AF\u0627\u0647 \u06A9\u0646\u06AF\u0627\u0648\u0631",
      coverImg,
      alt: (input.alt ?? "").trim() || title,
      frames
    }
  };
}
function parseVideoSource(rawInput) {
  let candidate = String(rawInput ?? "").trim();
  if (!candidate) return null;
  const iframeSrcMatch = candidate.match(/src=["']([^"']+)["']/i);
  if (iframeSrcMatch?.[1]) {
    candidate = iframeSrcMatch[1].trim();
  }
  if (/^(javascript|data|vbscript):/i.test(candidate)) {
    return null;
  }
  if (/^(?:www\.)?aparat\.com\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }
  if (candidate.startsWith("/") && !candidate.startsWith("//")) {
    return isSafeAssetOrHttpUrl(candidate) ? { kind: "direct_video", src: candidate } : null;
  }
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    const host = parsed.hostname.toLowerCase();
    if (host === "aparat.com" || host.endsWith(".aparat.com")) {
      const patterns = [
        /^\/v\/([a-zA-Z0-9_-]{3,32})(?:\/.*)?$/,
        /^\/embed\/([a-zA-Z0-9_-]{3,32})(?:\/.*)?$/,
        /^\/video\/video\/embed\/videohash\/([a-zA-Z0-9_-]{3,32})(?:\/.*)?$/i
      ];
      for (const rx of patterns) {
        const match = parsed.pathname.match(rx);
        if (match?.[1]) {
          const videoId = match[1];
          return {
            kind: "aparat",
            videoId,
            embedUrl: `https://www.aparat.com/video/video/embed/videohash/${videoId}/vt/frame`,
            watchUrl: `https://www.aparat.com/v/${videoId}`
          };
        }
      }
      return null;
    }
    return { kind: "direct_video", src: parsed.toString() };
  } catch {
    return null;
  }
}
function validateVideoReportInput(input) {
  const title = (input.title ?? "").trim();
  if (title.length < 4 || title.length > 180) {
    return { valid: false, error: "\u0639\u0646\u0648\u0627\u0646 \u06AF\u0632\u0627\u0631\u0634 \u0648\u06CC\u062F\u06CC\u0648\u06CC\u06CC \u0628\u0627\u06CC\u062F \u0628\u06CC\u0646 \u06F4 \u062A\u0627 \u06F1\u06F8\u06F0 \u06A9\u0627\u0631\u0627\u06A9\u062A\u0631 \u0628\u0627\u0634\u062F." };
  }
  const thumbnail = (input.thumbnail ?? "").trim() || PORTAL_IMAGES.heroCommemoration;
  if (!isSafeAssetOrHttpUrl(thumbnail)) {
    return { valid: false, error: "\u0646\u0634\u0627\u0646\u06CC \u062A\u0635\u0648\u06CC\u0631 \u0628\u0646\u062F\u0627\u0646\u06AF\u0634\u062A\u06CC \u0645\u0639\u062A\u0628\u0631 \u0646\u06CC\u0633\u062A." };
  }
  const rawVideoUrl = (input.aparatUrl ?? "").trim();
  let normalizedVideoUrl;
  if (rawVideoUrl) {
    const parsed = parseVideoSource(rawVideoUrl);
    if (!parsed) {
      return { valid: false, error: "\u0644\u06CC\u0646\u06A9 \u0648\u06CC\u062F\u06CC\u0648\u06CC \u0622\u067E\u0627\u0631\u0627\u062A \u06CC\u0627 \u0646\u0634\u0627\u0646\u06CC \u0645\u0633\u062A\u0642\u06CC\u0645 \u0648\u06CC\u062F\u06CC\u0648 \u0645\u0639\u062A\u0628\u0631 \u0646\u06CC\u0633\u062A." };
    }
    normalizedVideoUrl = parsed.kind === "aparat" ? parsed.watchUrl : parsed.src;
  }
  const summary = (input.summary ?? "").trim() || title;
  return {
    valid: true,
    sanitized: {
      id: (input.id ?? "").trim() || `video-${Date.now()}`,
      kindLabel: (input.kindLabel ?? "").trim() || "\u06AF\u0632\u0627\u0631\u0634 \u062E\u0628\u0631\u06CC",
      duration: (input.duration ?? "").trim() || "\u06F0\u06F5:\u06F0\u06F0",
      date: (input.date ?? "").trim() || getIranClockSnapshot().jalaliNumeric,
      title,
      summary,
      thumbnail,
      alt: (input.alt ?? "").trim() || title,
      aparatUrl: normalizedVideoUrl,
      chapters: Array.isArray(input.chapters) && input.chapters.length > 0 ? input.chapters.map((c) => ({ time: String(c.time || "\u06F0\u06F0:\u06F0\u06F0"), label: String(c.label || title) })) : [{ time: "\u06F0\u06F0:\u06F0\u06F0", label: title }],
      transcript: (input.transcript ?? "").trim() || summary
    }
  };
}
function validateAudioTrackInput(input) {
  const title = (input.title ?? "").trim();
  if (title.length < 4 || title.length > 180) {
    return { valid: false, error: "\u0639\u0646\u0648\u0627\u0646 \u0641\u0627\u06CC\u0644 \u0635\u0648\u062A\u06CC \u0628\u0627\u06CC\u062F \u0628\u06CC\u0646 \u06F4 \u062A\u0627 \u06F1\u06F8\u06F0 \u06A9\u0627\u0631\u0627\u06A9\u062A\u0631 \u0628\u0627\u0634\u062F." };
  }
  return {
    valid: true,
    sanitized: {
      id: (input.id ?? "").trim() || `audio-${Date.now()}`,
      icon: input.icon === "mic" ? "mic" : "headphones",
      title,
      duration: (input.duration ?? "").trim() || "\u06F0\u06F5:\u06F0\u06F0",
      durationSeconds: clampIntegerInput(input.durationSeconds, 30, 7200, 300),
      date: (input.date ?? "").trim() || getIranClockSnapshot().jalaliNumeric,
      speaker: (input.speaker ?? "").trim() || "\u0648\u0627\u062D\u062F \u0641\u0631\u0647\u0646\u06AF\u06CC \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628",
      description: (input.description ?? "").trim() || title,
      baseFreqHz: clampIntegerInput(input.baseFreqHz, 80, 1200, 260)
    }
  };
}
function validatePublicationInput(input) {
  const title = (input.title ?? "").trim();
  if (title.length < 3 || title.length > 150) {
    return { valid: false, error: "\u0639\u0646\u0648\u0627\u0646 \u0646\u0634\u0631\u06CC\u0647 \u0628\u0627\u06CC\u062F \u0628\u06CC\u0646 \u06F3 \u062A\u0627 \u06F1\u06F5\u06F0 \u06A9\u0627\u0631\u0627\u06A9\u062A\u0631 \u0628\u0627\u0634\u062F." };
  }
  const coverImg = (input.coverImg ?? "").trim() || PORTAL_IMAGES.pubCover;
  if (!isSafeAssetOrHttpUrl(coverImg)) {
    return { valid: false, error: "\u0646\u0634\u0627\u0646\u06CC \u062A\u0635\u0648\u06CC\u0631 \u062C\u0644\u062F \u0646\u0634\u0631\u06CC\u0647 \u0645\u0639\u062A\u0628\u0631 \u0646\u06CC\u0633\u062A." };
  }
  const id = (input.id ?? "").trim() || `pub-${Date.now()}`;
  const rawHighlights = Array.isArray(input.highlights) ? input.highlights.map((h) => String(h).trim()).filter(Boolean) : [];
  return {
    valid: true,
    sanitized: {
      id,
      issueLabel: (input.issueLabel ?? "").trim() || "\u0634\u0645\u0627\u0631\u0647 \u0648\u06CC\u0698\u0647 \u06F1\u06F4\u06F0\u06F5",
      title,
      subtitle: (input.subtitle ?? "").trim() || "\u0648\u06CC\u0698\u0647\u200C\u0646\u0627\u0645\u0647 \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0645\u0642\u0627\u0648\u0645\u062A \u0628\u0633\u06CC\u062C \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628",
      pages: clampIntegerInput(input.pages, 1, 500, 12),
      fileSizeKb: clampIntegerInput(input.fileSizeKb, 10, 5e4, 350),
      coverImg,
      alt: (input.alt ?? "").trim() || title,
      highlights: rawHighlights.length > 0 ? rawHighlights : [title],
      pdfFileName: sanitizeMediaFilename((input.pdfFileName ?? "").trim() || `${id}.pdf`) || `${id}.pdf`
    }
  };
}
function buildHeroSlidesFromNews(news, featuredNewsIds = []) {
  const visibleNews = news.filter((n) => !n.hidden);
  const chosen = [];
  for (const id of featuredNewsIds) {
    const match = visibleNews.find((n) => n.id === id);
    if (match && !chosen.some((c) => c.id === match.id)) {
      chosen.push(match);
    }
  }
  for (const article of visibleNews) {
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
    desc: article.summary
  }));
}
var PORTAL_IMAGES = {
  emblem: "/assets/aistudio/screen_46800f37.jpeg",
  heroCommemoration: "/src/assets/images/hero_commemoration_1797250544363.jpg",
  jehadiAid: "/src/assets/images/news_jehadi_aid_1797250545314.jpg",
  culturalLibrary: "/src/assets/images/news_cultural_library_1797250545443.jpg",
  martyrsMemorial: "/src/assets/images/news_martyrs_memorial_1797250545861.jpg",
  pubCover: "/src/assets/images/pub_cover_magazine_1797250545554.jpg"
};
var INITIAL_HERO_SLIDES = [
  {
    id: "slide-1",
    newsId: "news-0",
    img: PORTAL_IMAGES.heroCommemoration,
    alt: "\u0622\u06CC\u06CC\u0646 \u0628\u0632\u0631\u06AF\u062F\u0627\u0634\u062A \u0634\u0647\u062F\u0627\u06CC \u0645\u062D\u0644\u0647 \u0648 \u0646\u0634\u0633\u062A \u0647\u0645\u200C\u0627\u0646\u062F\u06CC\u0634\u06CC \u0628\u0633\u06CC\u062C\u06CC\u0627\u0646 \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628 \u06A9\u0646\u06AF\u0627\u0648\u0631",
    tag: "\u06AF\u0632\u0627\u0631\u0634 \u0648\u06CC\u0698\u0647",
    date: "\u06F1\u06F4\u06F0\u06F5/\u06F0\u06F9/\u06F2\u06F4",
    title: "\u0622\u06CC\u06CC\u0646 \u0628\u0632\u0631\u06AF\u062F\u0627\u0634\u062A \u0634\u0647\u062F\u0627\u06CC \u0645\u062D\u0644\u0647 \u0648 \u0646\u0634\u0633\u062A \u0647\u0645\u200C\u0627\u0646\u062F\u06CC\u0634\u06CC \u0628\u0633\u06CC\u062C\u06CC\u0627\u0646 \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628 \u06A9\u0646\u06AF\u0627\u0648\u0631 \u0628\u0631\u06AF\u0632\u0627\u0631 \u0634\u062F",
    desc: "\u0627\u06CC\u0646 \u0645\u0631\u0627\u0633\u0645 \u0628\u0627 \u062D\u0636\u0648\u0631 \u062E\u0627\u0646\u0648\u0627\u062F\u0647\u200C\u0647\u0627\u06CC \u0645\u0639\u0638\u0645 \u0634\u0647\u062F\u0627\u060C \u0631\u0648\u062D\u0627\u0646\u06CC\u0648\u0646 \u0648 \u062C\u0645\u0639 \u06A9\u062B\u06CC\u0631\u06CC \u0627\u0632 \u0628\u0633\u06CC\u062C\u06CC\u0627\u0646 \u0648 \u0627\u0647\u0627\u0644\u06CC \u0645\u062D\u0644\u0647 \u062F\u0631 \u0645\u0633\u062C\u062F \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0628\u0631\u06AF\u0632\u0627\u0631 \u06AF\u0631\u062F\u06CC\u062F."
  },
  {
    id: "slide-2",
    newsId: "news-1",
    img: PORTAL_IMAGES.jehadiAid,
    alt: "\u0645\u0631\u062D\u0644\u0647 \u067E\u0627\u06CC\u06CC\u0632\u0647 \u06A9\u0645\u06A9\u200C\u0647\u0627\u06CC \u0645\u0648\u0645\u0646\u0627\u0646\u0647 \u0628\u0627 \u0645\u0634\u0627\u0631\u06A9\u062A \u062E\u06CC\u0631\u06CC\u0646 \u0648 \u06AF\u0631\u0648\u0647\u200C\u0647\u0627\u06CC \u062C\u0647\u0627\u062F\u06CC \u06A9\u0646\u06AF\u0627\u0648\u0631",
    tag: "\u0631\u0632\u0645\u0627\u06CC\u0634 \u0645\u0648\u0627\u0633\u0627\u062A",
    date: "\u06F1\u06F4\u06F0\u06F5/\u06F0\u06F9/\u06F2\u06F2",
    title: "\u0645\u0631\u062D\u0644\u0647 \u067E\u0627\u06CC\u06CC\u0632\u0647 \u06A9\u0645\u06A9\u200C\u0647\u0627\u06CC \u0645\u0648\u0645\u0646\u0627\u0646\u0647 \u0628\u0627 \u0645\u0634\u0627\u0631\u06A9\u062A \u062E\u06CC\u0631\u06CC\u0646 \u0648 \u06AF\u0631\u0648\u0647\u200C\u0647\u0627\u06CC \u062C\u0647\u0627\u062F\u06CC \u06A9\u0646\u06AF\u0627\u0648\u0631 \u0622\u063A\u0627\u0632 \u0634\u062F",
    desc: "\u0628\u0633\u062A\u0647\u200C\u0647\u0627\u06CC \u0627\u0631\u0632\u0627\u0642 \u0648 \u0644\u0648\u0627\u0632\u0645\u200C\u0627\u0644\u062A\u062D\u0631\u06CC\u0631 \u062F\u0627\u0646\u0634\u200C\u0622\u0645\u0648\u0632\u06CC \u062A\u0648\u0633\u0637 \u0628\u0633\u06CC\u062C\u06CC\u0627\u0646 \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628 \u0628\u0633\u062A\u0647\u200C\u0628\u0646\u062F\u06CC \u0648 \u062A\u0648\u0632\u06CC\u0639 \u06AF\u0631\u062F\u06CC\u062F."
  },
  {
    id: "slide-3",
    newsId: "news-2",
    img: PORTAL_IMAGES.culturalLibrary,
    alt: "\u0628\u0631\u06AF\u0632\u0627\u0631\u06CC \u062D\u0644\u0642\u0647\u200C\u0647\u0627\u06CC \u062A\u0631\u0628\u06CC\u062A\u06CC \u0635\u0627\u0644\u062D\u06CC\u0646 \u0648 \u06A9\u0627\u0631\u06AF\u0627\u0647\u200C\u0647\u0627\u06CC \u0645\u0647\u0627\u0631\u062A\u200C\u0622\u0645\u0648\u0632\u06CC \u0648\u06CC\u0698\u0647 \u062C\u0648\u0627\u0646\u0627\u0646 \u0645\u062D\u0644\u0647",
    tag: "\u0641\u0639\u0627\u0644\u06CC\u062A \u0641\u0631\u0647\u0646\u06AF\u06CC",
    date: "\u06F1\u06F4\u06F0\u06F5/\u06F0\u06F9/\u06F2\u06F0",
    title: "\u0628\u0631\u06AF\u0632\u0627\u0631\u06CC \u062D\u0644\u0642\u0647\u200C\u0647\u0627\u06CC \u062A\u0631\u0628\u06CC\u062A\u06CC \u0635\u0627\u0644\u062D\u06CC\u0646 \u0648 \u06A9\u0627\u0631\u06AF\u0627\u0647\u200C\u0647\u0627\u06CC \u0645\u0647\u0627\u0631\u062A\u200C\u0622\u0645\u0648\u0632\u06CC \u0648\u06CC\u0698\u0647 \u062C\u0648\u0627\u0646\u0627\u0646 \u0645\u062D\u0644\u0647",
    desc: "\u06A9\u0644\u0627\u0633\u200C\u0647\u0627\u06CC \u0647\u0641\u062A\u06AF\u06CC \u0645\u0639\u0631\u0641\u062A\u06CC\u060C \u06A9\u062A\u0627\u0628\u062E\u0648\u0627\u0646\u06CC \u0648 \u0622\u0645\u0648\u0632\u0634\u200C\u0647\u0627\u06CC \u0645\u0647\u0627\u0631\u062A\u06CC \u062F\u0631 \u06A9\u0627\u0646\u0648\u0646 \u0641\u0631\u0647\u0646\u06AF\u06CC \u067E\u0627\u06CC\u06AF\u0627\u0647 \u062F\u0631 \u062D\u0627\u0644 \u0628\u0631\u06AF\u0632\u0627\u0631\u06CC \u0627\u0633\u062A."
  }
];
var INITIAL_NOTICES = [
  {
    id: "notice-1",
    badgeText: "\u0627\u0637\u0644\u0627\u0639\u06CC\u0647 \u0645\u0647\u0645",
    variant: "important",
    date: "\u06F1\u06F4\u06F0\u06F5/\u06F0\u06F9/\u06F2\u06F3",
    title: "\u0632\u0645\u0627\u0646\u200C\u0628\u0646\u062F\u06CC \u0631\u0632\u0645\u0627\u06CC\u0634 \u06A9\u0645\u06A9\u200C\u0647\u0627\u06CC \u0645\u0648\u0645\u0646\u0627\u0646\u0647 \u0648 \u062A\u0648\u0632\u06CC\u0639 \u0628\u0633\u062A\u0647\u200C\u0647\u0627\u06CC \u0645\u0639\u06CC\u0634\u062A\u06CC \u0645\u062D\u0644\u0647",
    summary: "\u0627\u0632 \u062A\u0645\u0627\u0645\u06CC \u062C\u0647\u0627\u062F\u06AF\u0631\u0627\u0646 \u0648 \u062E\u06CC\u0631\u06CC\u0646 \u0645\u062D\u062A\u0631\u0645 \u0645\u062D\u0644\u0647 \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628 \u062F\u0639\u0648\u062A \u0645\u06CC\u200C\u0634\u0648\u062F \u062C\u0647\u062A \u0628\u0633\u062A\u0647\u200C\u0628\u0646\u062F\u06CC \u0648 \u062A\u0648\u0632\u06CC\u0639 \u0645\u0631\u062D\u0644\u0647 \u067E\u0627\u06CC\u06CC\u0632\u0647 \u0628\u0633\u062A\u0647\u200C\u0647\u0627\u06CC \u0627\u0631\u0632\u0627\u0642 \u062F\u0631 \u0634\u0628\u0633\u062A\u0627\u0646 \u0645\u0633\u062C\u062F \u062D\u0636\u0648\u0631 \u0628\u0647 \u0647\u0645 \u0631\u0633\u0627\u0646\u0646\u062F. \u062E\u0627\u0646\u0648\u0627\u062F\u0647\u200C\u0647\u0627\u06CC \u0645\u0634\u0645\u0648\u0644 \u0646\u06CC\u0632 \u0637\u0628\u0642 \u067E\u06CC\u0627\u0645\u06A9 \u0632\u0645\u0627\u0646\u200C\u0628\u0646\u062F\u06CC \u0645\u0631\u0627\u062C\u0639\u0647 \u0646\u0645\u0627\u06CC\u0646\u062F.",
    location: "\u0645\u062D\u0644\u0647 \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628 \u06A9\u0646\u06AF\u0627\u0648\u0631 \u2014 \u0634\u0628\u0633\u062A\u0627\u0646 \u0645\u0633\u062C\u062F \u067E\u0627\u06CC\u06AF\u0627\u0647",
    schedule: "\u067E\u0646\u062C\u200C\u0634\u0646\u0628\u0647 \u06F2\u06F5 \u0622\u0630\u0631 \u06F1\u06F4\u06F0\u06F5 \xB7 \u0633\u0627\u0639\u062A \u06F1\u06F4:\u06F3\u06F0 \u0627\u0644\u06CC \u06F1\u06F7:\u06F3\u06F0",
    actionServiceType: "jehadi_group",
    actionLabel: "\u0627\u0639\u0644\u0627\u0645 \u0622\u0645\u0627\u062F\u06AF\u06CC \u062D\u0636\u0648\u0631 \u062C\u0647\u0627\u062F\u06CC"
  },
  {
    id: "notice-2",
    badgeText: "\u062B\u0628\u062A\u200C\u0646\u0627\u0645 \u0641\u0639\u0627\u0644",
    variant: "active",
    date: "\u06F1\u06F4\u06F0\u06F5/\u06F0\u06F9/\u06F2\u06F1",
    title: "\u0641\u0631\u0627\u062E\u0648\u0627\u0646 \u062B\u0628\u062A\u200C\u0646\u0627\u0645 \u062F\u0631 \u062D\u0644\u0642\u0647\u200C\u0647\u0627\u06CC \u0635\u0627\u0644\u062D\u06CC\u0646 \u0648 \u06A9\u0644\u0627\u0633\u200C\u0647\u0627\u06CC \u062A\u0642\u0648\u06CC\u062A\u06CC \u0646\u0648\u062C\u0648\u0627\u0646\u0627\u0646",
    summary: "\u062F\u0648\u0631\u0647\u200C\u0647\u0627\u06CC \u062C\u062F\u06CC\u062F \u0645\u0639\u0631\u0641\u062A\u06CC\u060C \u062D\u0641\u0638 \u0648 \u0642\u0631\u0627\u0626\u062A \u0642\u0631\u0622\u0646 \u06A9\u0631\u06CC\u0645 \u0648 \u06A9\u0644\u0627\u0633\u200C\u0647\u0627\u06CC \u062A\u0642\u0648\u06CC\u062A\u06CC \u062F\u0631\u0648\u0633 \u0631\u06CC\u0627\u0636\u06CC\u060C \u0641\u06CC\u0632\u06CC\u06A9 \u0648 \u0639\u0631\u0628\u06CC \u0648\u06CC\u0698\u0647 \u062F\u0627\u0646\u0634\u200C\u0622\u0645\u0648\u0632\u0627\u0646 \u062F\u0648\u0631\u0647 \u0627\u0648\u0644 \u0648 \u062F\u0648\u0645 \u0645\u062A\u0648\u0633\u0637\u0647 \u0645\u062D\u0644\u0647 \u0622\u063A\u0627\u0632 \u0634\u062F. \u0638\u0631\u0641\u06CC\u062A \u0647\u0631 \u062D\u0644\u0642\u0647 \u06F2\u06F5 \u0646\u0641\u0631 \u0627\u0633\u062A.",
    location: "\u06A9\u0627\u0646\u0648\u0646 \u0641\u0631\u0647\u0646\u06AF\u06CC \u0648 \u06A9\u062A\u0627\u0628\u062E\u0627\u0646\u0647 \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628",
    schedule: "\u0631\u0648\u0632\u0647\u0627\u06CC \u0632\u0648\u062C \xB7 \u0633\u0627\u0639\u062A \u06F1\u06F6:\u06F0\u06F0 \u0627\u0644\u06CC \u06F1\u06F8:\u06F3\u06F0",
    actionServiceType: "membership",
    actionLabel: "\u062B\u0628\u062A\u200C\u0646\u0627\u0645 \u0639\u0636\u0648\u06CC\u062A \u0648 \u062D\u0644\u0642\u0647\u200C\u0647\u0627"
  },
  {
    id: "notice-3",
    badgeText: "\u067E\u0648\u06CC\u0634 \u0641\u0631\u0647\u0646\u06AF\u06CC",
    variant: "campaign",
    date: "\u06F1\u06F4\u06F0\u06F5/\u06F0\u06F9/\u06F1\u06F8",
    title: "\u067E\u0648\u06CC\u0634 \u0645\u062D\u0644\u0647\u200C\u0627\u06CC \u06A9\u062A\u0627\u0628\u062E\u0648\u0627\u0646\u06CC \xAB\u0633\u06CC\u0631\u0647 \u0639\u0645\u0644\u06CC \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628\xBB \u0648\u06CC\u0698\u0647 \u062E\u0627\u0646\u0648\u0627\u062F\u0647 \u0628\u0633\u06CC\u062C\u06CC\u0627\u0646",
    summary: "\u0645\u0633\u0627\u0628\u0642\u0647 \u06A9\u062A\u0627\u0628\u062E\u0648\u0627\u0646\u06CC \u0628\u0631\u06AF\u0631\u0641\u062A\u0647 \u0627\u0632 \u0632\u0646\u062F\u06AF\u06CC\u0646\u0627\u0645\u0647 \u0648 \u0633\u06CC\u0631\u0647 \u0627\u062E\u0644\u0627\u0642\u06CC \u0648 \u0645\u0631\u062F\u0645\u06CC \u0634\u0647\u06CC\u062F \u0622\u06CC\u062A\u200C\u0627\u0644\u0644\u0647 \u0633\u06CC\u062F \u0639\u0628\u062F\u0627\u0644\u062D\u0633\u06CC\u0646 \u062F\u0633\u062A\u063A\u06CC\u0628 \u0628\u0647 \u0647\u0645\u0631\u0627\u0647 \u0627\u0647\u062F\u0627\u06CC \u062C\u0648\u0627\u06CC\u0632 \u0641\u0631\u0647\u0646\u06AF\u06CC \u0628\u0647 \u0628\u0631\u06AF\u0632\u06CC\u062F\u06AF\u0627\u0646 \u062F\u0631 \u0622\u06CC\u06CC\u0646 \u0628\u0632\u0631\u06AF\u062F\u0627\u0634\u062A \u0628\u0639\u062F\u06CC.",
    location: "\u0648\u0627\u062D\u062F \u0641\u0631\u0647\u0646\u06AF\u06CC \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0648 \u06A9\u0627\u0646\u0627\u0644 \u0631\u0633\u0645\u06CC \u0627\u06CC\u062A\u0627",
    schedule: "\u0645\u0647\u0644\u062A \u0627\u0631\u0633\u0627\u0644 \u062E\u0644\u0627\u0635\u0647 \u0648 \u0634\u0631\u06A9\u062A \u062F\u0631 \u0622\u0632\u0645\u0648\u0646 \u062A\u0627 \u06F3\u06F0 \u062F\u06CC \u06F1\u06F4\u06F0\u06F5",
    actionServiceType: "commander_contact",
    actionLabel: "\u0627\u0631\u0633\u0627\u0644 \u06CC\u0627\u062F\u062F\u0627\u0634\u062A \u06CC\u0627 \u062B\u0628\u062A \u0645\u0634\u0627\u0631\u06A9\u062A"
  }
];
var INITIAL_NEWS = [
  {
    id: "news-0",
    date: "\u06F1\u06F4\u06F0\u06F5/\u06F0\u06F9/\u06F2\u06F4",
    category: "cultural",
    categoryLabel: "\u06AF\u0632\u0627\u0631\u0634 \u0648\u06CC\u0698\u0647",
    title: "\u0622\u06CC\u06CC\u0646 \u0628\u0632\u0631\u06AF\u062F\u0627\u0634\u062A \u0634\u0647\u062F\u0627\u06CC \u0645\u062D\u0644\u0647 \u0648 \u0646\u0634\u0633\u062A \u0647\u0645\u200C\u0627\u0646\u062F\u06CC\u0634\u06CC \u0628\u0633\u06CC\u062C\u06CC\u0627\u0646 \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628 \u06A9\u0646\u06AF\u0627\u0648\u0631 \u0628\u0631\u06AF\u0632\u0627\u0631 \u0634\u062F",
    summary: "\u0627\u06CC\u0646 \u0645\u0631\u0627\u0633\u0645 \u0628\u0627 \u062D\u0636\u0648\u0631 \u062E\u0627\u0646\u0648\u0627\u062F\u0647\u200C\u0647\u0627\u06CC \u0645\u0639\u0638\u0645 \u0634\u0647\u062F\u0627\u060C \u0631\u0648\u062D\u0627\u0646\u06CC\u0648\u0646 \u0648 \u062C\u0645\u0639 \u06A9\u062B\u06CC\u0631\u06CC \u0627\u0632 \u0628\u0633\u06CC\u062C\u06CC\u0627\u0646 \u0648 \u0627\u0647\u0627\u0644\u06CC \u0645\u062D\u0644\u0647 \u062F\u0631 \u0645\u0633\u062C\u062F \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0628\u0631\u06AF\u0632\u0627\u0631 \u06AF\u0631\u062F\u06CC\u062F.",
    body: [
      "\u0622\u06CC\u06CC\u0646 \u0628\u0627\u0634\u06A9\u0648\u0647 \u0628\u0632\u0631\u06AF\u062F\u0627\u0634\u062A \u0634\u0647\u062F\u0627\u06CC \u0648\u0627\u0644\u0627\u0645\u0642\u0627\u0645 \u0645\u062D\u0644\u0647 \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628 \u0634\u0647\u0631\u0633\u062A\u0627\u0646 \u06A9\u0646\u06AF\u0627\u0648\u0631 \u0648 \u0646\u0634\u0633\u062A \u0647\u0645\u200C\u0627\u0646\u062F\u06CC\u0634\u06CC \u0641\u0635\u0644\u06CC \u0628\u0633\u06CC\u062C\u06CC\u0627\u0646 \u067E\u0627\u06CC\u06AF\u0627\u0647\u060C \u0639\u0635\u0631 \u0631\u0648\u0632 \u062F\u0648\u0634\u0646\u0628\u0647 \u0628\u0627 \u062D\u0636\u0648\u0631 \u067E\u0631\u0634\u0648\u0631 \u062E\u0627\u0646\u0648\u0627\u062F\u0647\u200C\u0647\u0627\u06CC \u0645\u0639\u0638\u0645 \u0634\u0647\u062F\u0627\u060C \u067E\u06CC\u0634\u06A9\u0633\u0648\u062A\u0627\u0646 \u062F\u0641\u0627\u0639 \u0645\u0642\u062F\u0633\u060C \u0631\u0648\u062D\u0627\u0646\u06CC\u0648\u0646 \u0648 \u0627\u0642\u0634\u0627\u0631 \u0645\u062E\u062A\u0644\u0641 \u0645\u0631\u062F\u0645 \u062F\u0631 \u0634\u0628\u0633\u062A\u0627\u0646 \u0645\u0633\u062C\u062F \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0628\u0631\u06AF\u0632\u0627\u0631 \u0634\u062F.",
      "\u062F\u0631 \u0627\u06CC\u0646 \u0645\u0631\u0627\u0633\u0645 \u0641\u0631\u0645\u0627\u0646\u062F\u0647 \u0646\u0627\u062D\u06CC\u0647 \u0645\u0642\u0627\u0648\u0645\u062A \u0628\u0633\u06CC\u062C \u0634\u0647\u0631\u0633\u062A\u0627\u0646 \u06A9\u0646\u06AF\u0627\u0648\u0631 \u0628\u0627 \u0627\u0634\u0627\u0631\u0647 \u0628\u0647 \u0646\u0642\u0634 \u0645\u062D\u0648\u0631\u06CC \u0645\u0633\u0627\u062C\u062F \u0648 \u067E\u0627\u06CC\u06AF\u0627\u0647\u200C\u0647\u0627\u06CC \u0645\u0642\u0627\u0648\u0645\u062A \u062F\u0631 \u062D\u0644 \u0645\u0633\u0627\u0626\u0644 \u0645\u062D\u0644\u0647\u060C \u0628\u0631 \u0636\u0631\u0648\u0631\u062A \u062A\u0642\u0648\u06CC\u062A \u0634\u0628\u06A9\u0647\u200C\u0647\u0627\u06CC \u0627\u062C\u062A\u0645\u0627\u0639\u06CC \u0645\u0648\u0645\u0646\u0627\u0646\u0647\u060C \u06A9\u0627\u0631\u0622\u0641\u0631\u06CC\u0646\u06CC \u062E\u0631\u062F \u0648 \u0647\u0645\u0631\u0627\u0647\u06CC \u0628\u0627 \u0646\u0633\u0644 \u062C\u0648\u0627\u0646 \u062A\u0623\u06A9\u06CC\u062F \u06A9\u0631\u062F.",
      "\u062F\u0631 \u067E\u0627\u06CC\u0627\u0646 \u0646\u0634\u0633\u062A\u060C \u0627\u0632 \u062A\u0639\u062F\u0627\u062F\u06CC \u0627\u0632 \u062C\u0647\u0627\u062F\u06AF\u0631\u0627\u0646 \u0641\u0639\u0627\u0644 \u0637\u0631\u062D \u0645\u0648\u0627\u0633\u0627\u062A \u0648 \u0645\u0631\u0628\u06CC\u0627\u0646 \u0628\u0631\u062A\u0631 \u062D\u0644\u0642\u0647\u200C\u0647\u0627\u06CC \u0635\u0627\u0644\u062D\u06CC\u0646 \u0628\u0627 \u0627\u0647\u062F\u0627\u06CC \u0644\u0648\u062D \u06CC\u0627\u062F\u0628\u0648\u062F \u062A\u062C\u0644\u06CC\u0644 \u0628\u0647 \u0639\u0645\u0644 \u0622\u0645\u062F \u0648 \u0628\u0631\u0646\u0627\u0645\u0647\u200C\u0647\u0627\u06CC \u0641\u0631\u0647\u0646\u06AF\u06CC \u0632\u0645\u0633\u062A\u0627\u0646 \u06F1\u06F4\u06F0\u06F5 \u0628\u0647 \u062A\u0635\u0648\u06CC\u0628 \u0634\u0648\u0631\u0627\u06CC \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0631\u0633\u06CC\u062F."
    ],
    author: "\u0631\u0648\u0627\u0628\u0637 \u0639\u0645\u0648\u0645\u06CC \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628",
    readingMinutes: 3,
    img: PORTAL_IMAGES.heroCommemoration,
    alt: "\u0622\u06CC\u06CC\u0646 \u0628\u0632\u0631\u06AF\u062F\u0627\u0634\u062A \u0634\u0647\u062F\u0627\u06CC \u0645\u062D\u0644\u0647 \u062F\u0631 \u0645\u0633\u062C\u062F \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628 \u06A9\u0646\u06AF\u0627\u0648\u0631",
    caption: "\u0646\u0645\u0627\u06CC\u06CC \u0627\u0632 \u062D\u0636\u0648\u0631 \u0627\u0647\u0627\u0644\u06CC \u0645\u062D\u0644\u0647 \u0648 \u062E\u0627\u0646\u0648\u0627\u062F\u0647\u200C\u0647\u0627\u06CC \u0645\u0639\u0638\u0645 \u0634\u0647\u062F\u0627 \u062F\u0631 \u0634\u0628\u0633\u062A\u0627\u0646 \u0645\u0633\u062C\u062F \u067E\u0627\u06CC\u06AF\u0627\u0647 \u06A9\u0646\u06AF\u0627\u0648\u0631"
  },
  {
    id: "news-1",
    date: "\u06F1\u06F4\u06F0\u06F5/\u06F0\u06F9/\u06F2\u06F2",
    category: "jehadi",
    categoryLabel: "\u062E\u062F\u0645\u0627\u062A \u0627\u062C\u062A\u0645\u0627\u0639\u06CC \u0648 \u062C\u0647\u0627\u062F\u06CC",
    title: "\u062A\u0648\u0632\u06CC\u0639 \u06F1\u06F2\u06F0 \u0628\u0633\u062A\u0647 \u0645\u0639\u06CC\u0634\u062A\u06CC \u062F\u0631 \u0642\u0627\u0644\u0628 \u0637\u0631\u062D \u0645\u0648\u0627\u0633\u0627\u062A \u062F\u0631 \u0645\u062D\u0644\u0647 \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628 \u06A9\u0646\u06AF\u0627\u0648\u0631",
    summary: "\u0628\u0627 \u0647\u0645\u062A \u062E\u06CC\u0631\u06CC\u0646 \u0645\u062D\u0644\u0647 \u0648 \u062A\u0644\u0627\u0634 \u062C\u0647\u0627\u062F\u06AF\u0631\u0627\u0646 \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0645\u0642\u0627\u0648\u0645\u062A \u0628\u0633\u06CC\u062C\u060C \u0645\u0631\u062D\u0644\u0647 \u062C\u062F\u06CC\u062F \u0628\u0633\u062A\u0647\u200C\u0647\u0627\u06CC \u0645\u0639\u06CC\u0634\u062A\u06CC \u0645\u06CC\u0627\u0646 \u062E\u0627\u0646\u0648\u0627\u062F\u0647\u200C\u0647\u0627\u06CC \u0646\u06CC\u0627\u0632\u0645\u0646\u062F \u062A\u0648\u0632\u06CC\u0639 \u0634\u062F.",
    body: [
      "\u062F\u0631 \u0627\u062F\u0627\u0645\u0647 \u0646\u0647\u0636\u062A \u06A9\u0645\u06A9\u200C\u0647\u0627\u06CC \u0645\u0648\u0645\u0646\u0627\u0646\u0647 \u0648 \u0631\u0632\u0645\u0627\u06CC\u0634 \u0647\u0645\u062F\u0644\u06CC \u0645\u062D\u0644\u0647\u200C\u0645\u062D\u0648\u0631\u060C \u06AF\u0631\u0648\u0647 \u062C\u0647\u0627\u062F\u06CC \u0634\u0647\u062F\u0627\u06CC \u0645\u062D\u0644\u0647 \u0648\u0627\u0628\u0633\u062A\u0647 \u0628\u0647 \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0645\u0642\u0627\u0648\u0645\u062A \u0628\u0633\u06CC\u062C \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628 \u06A9\u0646\u06AF\u0627\u0648\u0631 \u0645\u0648\u0641\u0642 \u0634\u062F \u06F1\u06F2\u06F0 \u0628\u0633\u062A\u0647 \u0645\u0639\u06CC\u0634\u062A\u06CC \u0648 \u0644\u0648\u0627\u0632\u0645\u200C\u0627\u0644\u062A\u062D\u0631\u06CC\u0631 \u062F\u0627\u0646\u0634\u200C\u0622\u0645\u0648\u0632\u06CC \u0631\u0627 \u062A\u0647\u06CC\u0647 \u0648 \u0628\u0627 \u062D\u0641\u0638 \u06A9\u0631\u0627\u0645\u062A \u062E\u0627\u0646\u0648\u0627\u062F\u0647\u200C\u0647\u0627 \u062A\u0648\u0632\u06CC\u0639 \u0646\u0645\u0627\u06CC\u062F.",
      "\u0627\u06CC\u0646 \u0628\u0633\u062A\u0647\u200C\u0647\u0627 \u0634\u0627\u0645\u0644 \u0627\u0642\u0644\u0627\u0645 \u0627\u0633\u0627\u0633\u06CC \u062E\u0648\u0631\u0627\u06A9\u06CC \u0627\u0632 \u062C\u0645\u0644\u0647 \u0628\u0631\u0646\u062C\u060C \u0631\u0648\u063A\u0646\u060C \u062D\u0628\u0648\u0628\u0627\u062A\u060C \u0645\u0627\u06A9\u0627\u0631\u0648\u0646\u06CC \u0648 \u0647\u0645\u0686\u0646\u06CC\u0646 \u0628\u0633\u062A\u0647\u200C\u0647\u0627\u06CC \u0646\u0648\u0634\u062A\u200C\u0627\u0641\u0632\u0627\u0631 \u0627\u06CC\u0631\u0627\u0646\u06CC-\u0627\u0633\u0644\u0627\u0645\u06CC \u0628\u0631\u0627\u06CC \u062F\u0627\u0646\u0634\u200C\u0622\u0645\u0648\u0632\u0627\u0646 \u06A9\u0645\u200C\u0628\u0631\u062E\u0648\u0631\u062F\u0627\u0631 \u0645\u0646\u0637\u0642\u0647 \u0628\u0648\u062F\u0647 \u06A9\u0647 \u0628\u0627 \u0645\u0634\u0627\u0631\u06A9\u062A \u062E\u06CC\u0631\u06CC\u0646\u060C \u0628\u0627\u0632\u0627\u0631\u06CC\u0627\u0646 \u0645\u0639\u062A\u0645\u062F \u0648 \u0647\u06CC\u0626\u062A \u0627\u0645\u0646\u0627\u06CC \u0645\u0633\u062C\u062F \u062A\u0623\u0645\u06CC\u0646 \u0634\u062F\u0647 \u0627\u0633\u062A.",
      "\u0645\u0633\u0626\u0648\u0644 \u0648\u0627\u062D\u062F \u0645\u062D\u0631\u0648\u0645\u06CC\u062A\u200C\u0632\u062F\u0627\u06CC\u06CC \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0627\u0639\u0644\u0627\u0645 \u06A9\u0631\u062F \u06A9\u0647 \u0631\u0648\u0646\u062F \u0634\u0646\u0627\u0633\u0627\u06CC\u06CC \u0645\u062D\u062A\u0631\u0645\u0627\u0646\u0647 \u062E\u0627\u0646\u0648\u0627\u062F\u0647\u200C\u0647\u0627\u06CC \u06A9\u0645\u200C\u062F\u0631\u0622\u0645\u062F \u0628\u0647 \u0635\u0648\u0631\u062A \u0645\u0633\u062A\u0645\u0631 \u0627\u062F\u0627\u0645\u0647 \u062F\u0627\u0631\u062F \u0648 \u0634\u0647\u0631\u0648\u0646\u062F\u0627\u0646 \u0645\u06CC\u200C\u062A\u0648\u0627\u0646\u0646\u062F \u0627\u0632 \u0637\u0631\u06CC\u0642 \u0645\u06CC\u0632 \u062E\u062F\u0645\u0627\u062A \u0627\u0644\u06A9\u062A\u0631\u0648\u0646\u06CC\u06A9 \u062F\u0631 \u06A9\u0645\u06A9 \u0628\u0647 \u0645\u0631\u062D\u0644\u0647 \u0632\u0645\u0633\u062A\u0627\u0646\u06CC \u0645\u0634\u0627\u0631\u06A9\u062A \u06A9\u0646\u0646\u062F."
    ],
    author: "\u06A9\u0627\u0631\u06AF\u0631\u0648\u0647 \u062C\u0647\u0627\u062F\u06CC \u0648 \u0645\u062D\u0631\u0648\u0645\u06CC\u062A\u200C\u0632\u062F\u0627\u06CC\u06CC",
    readingMinutes: 3,
    img: PORTAL_IMAGES.jehadiAid,
    alt: "\u062A\u0648\u0632\u06CC\u0639 \u0628\u0633\u062A\u0647\u200C\u0647\u0627\u06CC \u0645\u0639\u06CC\u0634\u062A\u06CC \u062A\u0648\u0633\u0637 \u06AF\u0631\u0648\u0647 \u062C\u0647\u0627\u062F\u06CC \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628 \u06A9\u0646\u06AF\u0627\u0648\u0631",
    caption: "\u0628\u0633\u062A\u0647\u200C\u0628\u0646\u062F\u06CC \u0627\u0642\u0644\u0627\u0645 \u0645\u0639\u06CC\u0634\u062A\u06CC \u0648 \u0646\u0648\u0634\u062A\u200C\u0627\u0641\u0632\u0627\u0631 \u062A\u0648\u0633\u0637 \u0646\u06CC\u0631\u0648\u0647\u0627\u06CC \u062F\u0627\u0648\u0637\u0644\u0628 \u0648 \u062C\u0647\u0627\u062F\u06CC \u067E\u0627\u06CC\u06AF\u0627\u0647"
  },
  {
    id: "news-2",
    date: "\u06F1\u06F4\u06F0\u06F5/\u06F0\u06F9/\u06F2\u06F0",
    category: "cultural",
    categoryLabel: "\u0641\u0631\u0647\u0646\u06AF\u06CC \u0648 \u0622\u0645\u0648\u0632\u0634\u06CC",
    title: "\u0627\u0641\u062A\u062A\u0627\u062D \u0628\u062E\u0634 \u062A\u0627\u0632\u0647\u200C\u0647\u0627\u06CC \u06A9\u062A\u0627\u0628 \u0648 \u0633\u0627\u0644\u0646 \u0645\u0637\u0627\u0644\u0639\u0647 \u062C\u0648\u0627\u0646\u0627\u0646 \u062F\u0631 \u06A9\u0627\u0646\u0648\u0646 \u0641\u0631\u0647\u0646\u06AF\u06CC \u067E\u0627\u06CC\u06AF\u0627\u0647",
    summary: "\u0628\u06CC\u0634 \u0627\u0632 \u06F3\u06F0\u06F0 \u0639\u0646\u0648\u0627\u0646 \u06A9\u062A\u0627\u0628 \u062F\u0631 \u0645\u0648\u0636\u0648\u0639\u0627\u062A \u062F\u0641\u0627\u0639 \u0645\u0642\u062F\u0633\u060C \u062A\u0627\u0631\u06CC\u062E \u0645\u0639\u0627\u0635\u0631 \u0648 \u0645\u0647\u0627\u0631\u062A\u200C\u0647\u0627\u06CC \u0632\u0646\u062F\u06AF\u06CC \u0628\u0647 \u06A9\u062A\u0627\u0628\u062E\u0627\u0646\u0647 \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0627\u0641\u0632\u0648\u062F\u0647 \u0634\u062F.",
    body: [
      "\u0628\u0627 \u0647\u062F\u0641 \u06AF\u0633\u062A\u0631\u0634 \u0641\u0631\u0647\u0646\u06AF \u06A9\u062A\u0627\u0628\u062E\u0648\u0627\u0646\u06CC \u0648 \u0641\u0631\u0627\u0647\u0645 \u0622\u0648\u0631\u062F\u0646 \u0645\u062D\u06CC\u0637\u06CC \u0622\u0631\u0627\u0645 \u0648 \u0645\u062C\u0647\u0632 \u0628\u0631\u0627\u06CC \u0645\u0637\u0627\u0644\u0639\u0647 \u062F\u0627\u0646\u0634\u200C\u0622\u0645\u0648\u0632\u0627\u0646 \u0648 \u062F\u0627\u0646\u0634\u062C\u0648\u06CC\u0627\u0646 \u0645\u062D\u0644\u0647\u060C \u0628\u062E\u0634 \u062A\u0627\u0632\u0647\u200C\u0647\u0627\u06CC \u06A9\u062A\u0627\u0628 \u0648 \u0633\u0627\u0644\u0646 \u0645\u0637\u0627\u0644\u0639\u0647 \u06A9\u0627\u0646\u0648\u0646 \u0641\u0631\u0647\u0646\u06AF\u06CC \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0645\u0642\u0627\u0648\u0645\u062A \u0628\u0633\u06CC\u062C \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628 \u06A9\u0646\u06AF\u0627\u0648\u0631 \u0628\u0627\u0632\u06AF\u0634\u0627\u06CC\u06CC \u0634\u062F.",
      "\u062F\u0631 \u0627\u06CC\u0646 \u0645\u0631\u062D\u0644\u0647 \u0628\u06CC\u0634 \u0627\u0632 \u06F3\u06F0\u06F0 \u062C\u0644\u062F \u06A9\u062A\u0627\u0628 \u062A\u0627\u0632\u0647 \u062F\u0631 \u062D\u0648\u0632\u0647\u200C\u0647\u0627\u06CC \u0627\u062F\u0628\u06CC\u0627\u062A \u067E\u0627\u06CC\u062F\u0627\u0631\u06CC\u060C \u062A\u0627\u0631\u06CC\u062E \u0645\u0639\u0627\u0635\u0631 \u0627\u06CC\u0631\u0627\u0646\u060C \u0633\u06CC\u0631\u0647 \u0634\u0647\u062F\u0627\u060C \u0639\u0644\u0648\u0645 \u0642\u0631\u0622\u0646\u06CC \u0648 \u0645\u0647\u0627\u0631\u062A\u200C\u0647\u0627\u06CC \u0641\u0631\u062F\u06CC \u0648 \u0634\u063A\u0644\u06CC \u062F\u0631 \u0642\u0641\u0633\u0647\u200C\u0647\u0627\u06CC \u06A9\u062A\u0627\u0628\u062E\u0627\u0646\u0647 \u0686\u06CC\u062F\u0645\u0627\u0646 \u0648 \u06A9\u062F\u06AF\u0630\u0627\u0631\u06CC \u06AF\u0631\u062F\u06CC\u062F\u0647 \u0627\u0633\u062A.",
      "\u0633\u0627\u0644\u0646 \u0645\u0637\u0627\u0644\u0639\u0647 \u06A9\u0627\u0646\u0648\u0646 \u0641\u0631\u0647\u0646\u06AF\u06CC \u0647\u0645\u0647\u200C\u0631\u0648\u0632\u0647 \u0627\u0632 \u0633\u0627\u0639\u062A \u06F1\u06F4 \u0627\u0644\u06CC \u06F2\u06F0 \u067E\u0630\u06CC\u0631\u0627\u06CC \u0646\u0648\u062C\u0648\u0627\u0646\u0627\u0646 \u0648 \u062C\u0648\u0627\u0646\u0627\u0646 \u0645\u062D\u0644\u0647 \u0628\u0648\u062F\u0647 \u0648 \u0639\u0636\u0648\u06CC\u062A \u062F\u0631 \u06A9\u062A\u0627\u0628\u062E\u0627\u0646\u0647 \u0628\u0631\u0627\u06CC \u06A9\u0644\u06CC\u0647 \u0627\u0647\u0627\u0644\u06CC \u0645\u062D\u0644\u0647 \u0631\u0627\u06CC\u06AF\u0627\u0646 \u0627\u0633\u062A."
    ],
    author: "\u0648\u0627\u062D\u062F \u0641\u0631\u0647\u0646\u06AF\u06CC \u0648 \u062A\u0639\u0644\u06CC\u0645 \u0648 \u062A\u0631\u0628\u06CC\u062A",
    readingMinutes: 2,
    img: PORTAL_IMAGES.culturalLibrary,
    alt: "\u0646\u0634\u0633\u062A \u06A9\u062A\u0627\u0628\u062E\u0648\u0627\u0646\u06CC \u0648 \u062D\u0644\u0642\u0647 \u0635\u0627\u0644\u062D\u06CC\u0646 \u0646\u0648\u062C\u0648\u0627\u0646\u0627\u0646 \u062F\u0631 \u06A9\u062A\u0627\u0628\u062E\u0627\u0646\u0647 \u0645\u0633\u062C\u062F",
    caption: "\u0641\u0636\u0627\u06CC \u0645\u0637\u0627\u0644\u0639\u0647 \u0648 \u0642\u0641\u0633\u0647\u200C\u0647\u0627\u06CC \u062A\u0627\u0632\u0647\u200C\u0647\u0627\u06CC \u06A9\u062A\u0627\u0628 \u062F\u0631 \u06A9\u0627\u0646\u0648\u0646 \u0641\u0631\u0647\u0646\u06AF\u06CC \u067E\u0627\u06CC\u06AF\u0627\u0647 \u06A9\u0646\u06AF\u0627\u0648\u0631"
  },
  {
    id: "news-3",
    date: "\u06F1\u06F4\u06F0\u06F5/\u06F0\u06F9/\u06F1\u06F7",
    category: "martyrs",
    categoryLabel: "\u0627\u06CC\u062B\u0627\u0631 \u0648 \u0634\u0647\u0627\u062F\u062A",
    title: "\u0628\u0631\u06AF\u0632\u0627\u0631\u06CC \u0645\u0631\u0627\u0633\u0645 \u063A\u0628\u0627\u0631\u0631\u0648\u0628\u06CC \u0645\u0632\u0627\u0631 \u0634\u0647\u062F\u0627\u06CC \u06AF\u0645\u0646\u0627\u0645 \u0648 \u0634\u0647\u062F\u0627\u06CC \u0645\u062D\u0644\u0647 \u06A9\u0646\u06AF\u0627\u0648\u0631",
    summary: "\u0628\u0633\u06CC\u062C\u06CC\u0627\u0646 \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628 \u0647\u0645\u0632\u0645\u0627\u0646 \u0628\u0627 \u0647\u0641\u062A\u0647 \u0628\u0633\u06CC\u062C \u0628\u0627 \u062D\u0636\u0648\u0631 \u0628\u0631 \u0633\u0631 \u0645\u0632\u0627\u0631 \u0634\u0647\u062F\u0627\u060C \u0628\u0627 \u0622\u0631\u0645\u0627\u0646\u200C\u0647\u0627\u06CC \u0627\u0646\u0642\u0644\u0627\u0628 \u062A\u062C\u062F\u06CC\u062F \u0628\u06CC\u0639\u062A \u06A9\u0631\u062F\u0646\u062F.",
    body: [
      "\u062F\u0631 \u0641\u0636\u0627\u06CC\u06CC \u0633\u0631\u0634\u0627\u0631 \u0627\u0632 \u0645\u0639\u0646\u0648\u06CC\u062A \u0648 \u0627\u062D\u062A\u0631\u0627\u0645\u060C \u062C\u0645\u0639\u06CC \u0627\u0632 \u0628\u0633\u06CC\u062C\u06CC\u0627\u0646\u060C \u0646\u0648\u062C\u0648\u0627\u0646\u0627\u0646 \u062D\u0644\u0642\u0647\u200C\u0647\u0627\u06CC \u0635\u0627\u0644\u062D\u06CC\u0646 \u0648 \u067E\u06CC\u0634\u06A9\u0633\u0648\u062A\u0627\u0646 \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0645\u0642\u0627\u0648\u0645\u062A \u0628\u0633\u06CC\u062C \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628 \u0634\u0647\u0631\u0633\u062A\u0627\u0646 \u06A9\u0646\u06AF\u0627\u0648\u0631 \u0628\u0627 \u062D\u0636\u0648\u0631 \u062F\u0631 \u06AF\u0644\u0632\u0627\u0631 \u0634\u0647\u062F\u0627\u06CC \u0634\u0647\u0631\u060C \u0622\u06CC\u06CC\u0646 \u0639\u0637\u0631\u0627\u0641\u0634\u0627\u0646\u06CC \u0648 \u063A\u0628\u0627\u0631\u0631\u0648\u0628\u06CC \u0645\u0632\u0627\u0631 \u0634\u0647\u062F\u0627\u06CC \u06AF\u0645\u0646\u0627\u0645 \u0648 \u0634\u0647\u062F\u0627\u06CC \u0645\u062D\u0644\u0647 \u0631\u0627 \u0628\u0631\u06AF\u0632\u0627\u0631 \u0646\u0645\u0648\u062F\u0646\u062F.",
      "\u0634\u0631\u06A9\u062A\u200C\u06A9\u0646\u0646\u062F\u06AF\u0627\u0646 \u062F\u0631 \u0627\u06CC\u0646 \u0645\u0631\u0627\u0633\u0645 \u067E\u0633 \u0627\u0632 \u0642\u0631\u0627\u0626\u062A \u0641\u0627\u062A\u062D\u0647 \u0648 \u0632\u06CC\u0627\u0631\u062A \u0639\u0627\u0634\u0648\u0631\u0627\u060C \u0628\u0631 \u0627\u062F\u0627\u0645\u0647 \u0631\u0627\u0647 \u0627\u06CC\u062B\u0627\u0631\u06AF\u0631\u0627\u0646 \u0648 \u062E\u062F\u0645\u062A \u0628\u06CC\u200C\u0645\u0646\u062A \u0628\u0647 \u0645\u0631\u062F\u0645 \u0634\u0631\u06CC\u0641 \u0634\u0647\u0631\u0633\u062A\u0627\u0646 \u06A9\u0646\u06AF\u0627\u0648\u0631 \u062A\u0623\u06A9\u06CC\u062F \u06A9\u0631\u062F\u0646\u062F.",
      "\u0647\u0645\u0686\u0646\u06CC\u0646 \u0642\u0631\u0627\u0631 \u0627\u0633\u062A \u067E\u0631\u0648\u0646\u062F\u0647 \u062E\u0627\u0637\u0631\u0647\u200C\u0646\u06AF\u0627\u0631\u06CC \u0648 \u06AF\u0631\u062F\u0622\u0648\u0631\u06CC \u0627\u0633\u0646\u0627\u062F \u0645\u0631\u0628\u0648\u0637 \u0628\u0647 \u0634\u0647\u062F\u0627\u06CC \u0645\u062D\u0644\u0647 \u062C\u0647\u062A \u0686\u0627\u067E \u062F\u0631 \u062C\u0644\u062F \u062F\u0648\u0645 \u06CC\u0627\u062F\u0646\u0627\u0645\u0647 \u0634\u0647\u062F\u0627\u06CC \u062F\u0633\u062A\u063A\u06CC\u0628 \u062A\u06A9\u0645\u06CC\u0644 \u0634\u0648\u062F."
    ],
    author: "\u0648\u0627\u062D\u062F \u0627\u06CC\u062B\u0627\u0631\u06AF\u0631\u0627\u0646 \u0648 \u062D\u0641\u0638 \u0622\u062B\u0627\u0631",
    readingMinutes: 2,
    img: PORTAL_IMAGES.martyrsMemorial,
    alt: "\u0645\u0631\u0627\u0633\u0645 \u06CC\u0627\u062F\u0628\u0648\u062F \u0634\u0647\u062F\u0627\u06CC \u0634\u0647\u0631\u0633\u062A\u0627\u0646 \u06A9\u0646\u06AF\u0627\u0648\u0631",
    caption: "\u0645\u0632\u0627\u0631 \u0645\u0637\u0647\u0631 \u0634\u0647\u062F\u0627 \u067E\u0633 \u0627\u0632 \u0622\u06CC\u06CC\u0646 \u06AF\u0644\u200C\u0628\u0627\u0631\u0627\u0646 \u0648 \u063A\u0628\u0627\u0631\u0631\u0648\u0628\u06CC \u0628\u0633\u06CC\u062C\u06CC\u0627\u0646 \u0645\u062D\u0644\u0647"
  },
  {
    id: "news-4",
    date: "\u06F1\u06F4\u06F0\u06F5/\u06F0\u06F9/\u06F1\u06F2",
    category: "jehadi",
    categoryLabel: "\u062E\u062F\u0645\u0627\u062A \u0627\u062C\u062A\u0645\u0627\u0639\u06CC \u0648 \u062C\u0647\u0627\u062F\u06CC",
    title: "\u062A\u06A9\u0645\u06CC\u0644 \u067E\u0631\u0648\u0698\u0647 \u0645\u0631\u0645\u062A \u0648 \u0631\u0646\u06AF\u200C\u0622\u0645\u06CC\u0632\u06CC \u06A9\u0644\u0627\u0633\u200C\u0647\u0627\u06CC \u0645\u062F\u0631\u0633\u0647 \u0634\u0647\u06CC\u062F \u0641\u0647\u0645\u06CC\u062F\u0647 \u062A\u0648\u0633\u0637 \u06AF\u0631\u0648\u0647 \u062C\u0647\u0627\u062F\u06CC",
    summary: "\u062C\u0647\u0627\u062F\u06AF\u0631\u0627\u0646 \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0637\u06CC \u062F\u0648 \u0631\u0648\u0632 \u062A\u0639\u0637\u06CC\u0644\u0627\u062A \u067E\u0627\u06CC\u0627\u0646 \u0647\u0641\u062A\u0647 \u0634\u0634 \u06A9\u0644\u0627\u0633 \u062F\u0631\u0633\u060C \u062D\u06CC\u0627\u0637 \u0648 \u0646\u0645\u0627\u0632\u062E\u0627\u0646\u0647 \u0645\u062F\u0631\u0633\u0647 \u0645\u062D\u0644\u0647 \u0631\u0627 \u0628\u0627\u0632\u0633\u0627\u0632\u06CC \u0648 \u0628\u0647\u0633\u0627\u0632\u06CC \u06A9\u0631\u062F\u0646\u062F.",
    body: [
      "\u06AF\u0631\u0648\u0647 \u062C\u0647\u0627\u062F\u06CC \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628 \u06A9\u0646\u06AF\u0627\u0648\u0631 \u0628\u0627 \u0647\u0645\u0631\u0627\u0647\u06CC \u0686\u0646\u062F \u062A\u0646 \u0627\u0632 \u0627\u0633\u062A\u0627\u062F\u06A9\u0627\u0631\u0627\u0646 \u062F\u0627\u0648\u0637\u0644\u0628 \u0645\u062D\u0644\u0647\u060C \u0639\u0645\u0644\u06CC\u0627\u062A \u062A\u0639\u0645\u06CC\u0631\u0627\u062A \u062C\u0632\u0626\u06CC\u060C \u0631\u0646\u06AF\u200C\u0622\u0645\u06CC\u0632\u06CC \u062F\u06CC\u0648\u0627\u0631\u0647\u0627\u06CC \u06A9\u0644\u0627\u0633\u200C\u0647\u0627 \u0648 \u0628\u0647\u0633\u0627\u0632\u06CC \u0633\u06CC\u0633\u062A\u0645 \u0631\u0648\u0634\u0646\u0627\u06CC\u06CC \u0645\u062F\u0631\u0633\u0647 \u0634\u0647\u06CC\u062F \u0641\u0647\u0645\u06CC\u062F\u0647 \u0631\u0627 \u0628\u0647 \u067E\u0627\u06CC\u0627\u0646 \u0631\u0633\u0627\u0646\u062F.",
      "\u0627\u06CC\u0646 \u0627\u0642\u062F\u0627\u0645 \u062F\u0631 \u0631\u0627\u0633\u062A\u0627\u06CC \u0622\u0645\u0627\u062F\u0647 \u0633\u0627\u0632\u06CC \u0645\u062D\u06CC\u0637\u06CC \u0634\u0627\u062F\u0627\u0628 \u0648 \u0627\u06CC\u0645\u0646 \u0628\u0631\u0627\u06CC \u062F\u0627\u0646\u0634\u200C\u0622\u0645\u0648\u0632\u0627\u0646 \u0645\u062D\u0644\u0647 \u0648 \u0628\u0627 \u0645\u0634\u0627\u0631\u06A9\u062A \u0645\u0627\u0644\u06CC \u0627\u0648\u0644\u06CC\u0627 \u0648 \u062E\u06CC\u0631\u06CC\u0646 \u0645\u062F\u0631\u0633\u0647 \u0633\u0627\u0632 \u0634\u0647\u0631\u0633\u062A\u0627\u0646 \u0627\u0646\u062C\u0627\u0645 \u0634\u062F."
    ],
    author: "\u06A9\u0627\u0631\u06AF\u0631\u0648\u0647 \u062C\u0647\u0627\u062F\u06CC \u0648 \u0645\u062D\u0631\u0648\u0645\u06CC\u062A\u200C\u0632\u062F\u0627\u06CC\u06CC",
    readingMinutes: 2,
    img: PORTAL_IMAGES.jehadiAid,
    alt: "\u0641\u0639\u0627\u0644\u06CC\u062A\u200C\u0647\u0627\u06CC \u062C\u0647\u0627\u062F\u06CC \u0648 \u0645\u062D\u0644\u0647\u200C\u0645\u062D\u0648\u0631 \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628 \u06A9\u0646\u06AF\u0627\u0648\u0631",
    caption: "\u062A\u0644\u0627\u0634 \u062F\u0627\u0648\u0637\u0644\u0628\u0627\u0646\u0647 \u0627\u0639\u0636\u0627\u06CC \u06AF\u0631\u0648\u0647 \u062C\u0647\u0627\u062F\u06CC \u067E\u0627\u06CC\u06AF\u0627\u0647 \u062F\u0631 \u067E\u0634\u062A\u06CC\u0628\u0627\u0646\u06CC \u0627\u0632 \u0645\u062F\u0627\u0631\u0633 \u0645\u062D\u0644\u0647"
  },
  {
    id: "news-5",
    date: "\u06F1\u06F4\u06F0\u06F5/\u06F0\u06F9/\u06F0\u06F8",
    category: "martyrs",
    categoryLabel: "\u0627\u06CC\u062B\u0627\u0631 \u0648 \u0634\u0647\u0627\u062F\u062A",
    title: "\u062F\u06CC\u062F\u0627\u0631 \u0648 \u0633\u0631\u06A9\u0634\u06CC \u0627\u0639\u0636\u0627\u06CC \u0634\u0648\u0631\u0627\u06CC \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0628\u0627 \u062E\u0627\u0646\u0648\u0627\u062F\u0647\u200C\u0647\u0627\u06CC \u0645\u0639\u0638\u0645 \u0634\u0647\u062F\u0627\u06CC \u0645\u062D\u0644\u0647",
    summary: "\u062F\u0631 \u0642\u0627\u0644\u0628 \u0637\u0631\u062D \u062A\u06A9\u0631\u06CC\u0645\u060C \u0645\u0633\u0626\u0648\u0644\u0627\u0646 \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0628\u0647 \u062F\u06CC\u062F\u0627\u0631 \u0645\u0627\u062F\u0631\u0627\u0646 \u0648 \u067E\u062F\u0631\u0627\u0646 \u06AF\u0631\u0627\u0645\u06CC \u0633\u0647 \u0634\u0647\u06CC\u062F \u0648\u0627\u0644\u0627\u0645\u0642\u0627\u0645 \u0645\u062D\u0644\u0647 \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628 \u0631\u0641\u062A\u0646\u062F.",
    body: [
      "\u0627\u0639\u0636\u0627\u06CC \u0634\u0648\u0631\u0627\u06CC \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0645\u0642\u0627\u0648\u0645\u062A \u0628\u0633\u06CC\u062C \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628 \u06A9\u0646\u06AF\u0627\u0648\u0631 \u0628\u0647 \u0647\u0645\u0631\u0627\u0647 \u062C\u0645\u0639\u06CC \u0627\u0632 \u0646\u0648\u062C\u0648\u0627\u0646\u0627\u0646 \u0639\u0636\u0648 \u062D\u0644\u0642\u0647\u200C\u0647\u0627\u06CC \u0635\u0627\u0644\u062D\u06CC\u0646 \u0628\u0627 \u062D\u0636\u0648\u0631 \u062F\u0631 \u0645\u0646\u0627\u0632\u0644 \u062E\u0627\u0646\u0648\u0627\u062F\u0647\u200C\u0647\u0627\u06CC \u0645\u0639\u0638\u0645 \u0634\u0647\u062F\u0627\u060C \u067E\u0627\u06CC \u0635\u062D\u0628\u062A\u200C\u0647\u0627 \u0648 \u062E\u0627\u0637\u0631\u0627\u062A \u067E\u062F\u0631\u0627\u0646 \u0648 \u0645\u0627\u062F\u0631\u0627\u0646 \u0635\u0628\u0648\u0631 \u0634\u0647\u062F\u0627 \u0646\u0634\u0633\u062A\u0646\u062F.",
      "\u062F\u0631 \u0627\u06CC\u0646 \u062F\u06CC\u062F\u0627\u0631\u0647\u0627\u060C \u0639\u0644\u0627\u0648\u0647 \u0628\u0631 \u0634\u0646\u06CC\u062F\u0646 \u062F\u063A\u062F\u063A\u0647\u200C\u0647\u0627\u06CC \u0645\u0639\u06CC\u0634\u062A\u06CC \u0648 \u062F\u0631\u0645\u0627\u0646\u06CC \u062E\u0627\u0646\u0648\u0627\u062F\u0647\u200C\u0647\u0627\u06CC \u0645\u0639\u0632\u0632\u060C \u0644\u0648\u062D \u0633\u067E\u0627\u0633 \u0648 \u0647\u062F\u06CC\u0647 \u0641\u0631\u0647\u0646\u06AF\u06CC \u0628\u0647 \u0631\u0633\u0645 \u0627\u062F\u0628 \u062A\u0642\u062F\u06CC\u0645 \u06AF\u0631\u062F\u06CC\u062F."
    ],
    author: "\u0648\u0627\u062D\u062F \u0627\u06CC\u062B\u0627\u0631\u06AF\u0631\u0627\u0646 \u0648 \u062D\u0641\u0638 \u0622\u062B\u0627\u0631",
    readingMinutes: 2,
    img: PORTAL_IMAGES.heroCommemoration,
    alt: "\u062A\u06A9\u0631\u06CC\u0645 \u062E\u0627\u0646\u0648\u0627\u062F\u0647\u200C\u0647\u0627\u06CC \u0645\u0639\u0638\u0645 \u0634\u0647\u062F\u0627 \u062F\u0631 \u0645\u062D\u0644\u0647 \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628 \u06A9\u0646\u06AF\u0627\u0648\u0631",
    caption: "\u0628\u0631\u06AF\u0632\u0627\u0631\u06CC \u0646\u0634\u0633\u062A \u0635\u0645\u06CC\u0645\u06CC \u062A\u06A9\u0631\u06CC\u0645 \u062E\u0627\u0646\u0648\u0627\u062F\u0647\u200C\u0647\u0627\u06CC \u0645\u0639\u0632\u0632 \u0634\u0647\u062F\u0627 \u0648 \u0627\u06CC\u062B\u0627\u0631\u06AF\u0631\u0627\u0646"
  }
];
var INITIAL_PHOTO_REPORTS = [
  {
    id: "photo-1",
    date: "\u06F1\u06F4\u06F0\u06F5/\u06F0\u06F9/\u06F1\u06F9",
    photoCount: 24,
    title: "\u06AF\u0632\u0627\u0631\u0634 \u062A\u0635\u0648\u06CC\u0631\u06CC \u0627\u0631\u062F\u0648\u06CC \u062C\u0647\u0627\u062F\u06CC \u0648 \u0622\u0645\u0627\u062F\u0647\u200C\u0633\u0627\u0632\u06CC \u0628\u0633\u062A\u0647\u200C\u0647\u0627\u06CC \u0645\u0639\u06CC\u0634\u062A\u06CC \u062F\u0631 \u0645\u0633\u062C\u062F \u067E\u0627\u06CC\u06AF\u0627\u0647",
    photographer: "\u0648\u0627\u062D\u062F \u0631\u0633\u0627\u0646\u0647 \u067E\u0627\u06CC\u06AF\u0627\u0647 \u06A9\u0646\u06AF\u0627\u0648\u0631",
    coverImg: PORTAL_IMAGES.jehadiAid,
    alt: "\u0627\u0631\u062F\u0648\u06CC \u062C\u0647\u0627\u062F\u06CC \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628 \u06A9\u0646\u06AF\u0627\u0648\u0631",
    frames: [
      { img: PORTAL_IMAGES.jehadiAid, caption: "\u062F\u0633\u062A\u0647\u200C\u0628\u0646\u062F\u06CC \u0648 \u0628\u0633\u062A\u0647\u200C\u0628\u0646\u062F\u06CC \u0628\u0633\u062A\u0647\u200C\u0647\u0627\u06CC \u0645\u0639\u06CC\u0634\u062A\u06CC \u0648 \u0646\u0648\u0634\u062A\u200C\u0627\u0641\u0632\u0627\u0631 \u062F\u0631 \u0633\u0627\u0644\u0646 \u067E\u0627\u06CC\u06AF\u0627\u0647" },
      { img: PORTAL_IMAGES.heroCommemoration, caption: "\u0646\u0634\u0633\u062A \u0647\u0645\u0627\u0647\u0646\u06AF\u06CC \u0648 \u062A\u0648\u062C\u06CC\u0647\u06CC \u062C\u0647\u0627\u062F\u06AF\u0631\u0627\u0646 \u067E\u06CC\u0634 \u0627\u0632 \u0622\u063A\u0627\u0632 \u062A\u0648\u0632\u06CC\u0639" },
      { img: PORTAL_IMAGES.culturalLibrary, caption: "\u0622\u0645\u0627\u062F\u0647\u200C\u0633\u0627\u0632\u06CC \u0628\u0633\u062A\u0647 \u06A9\u062A\u0627\u0628 \u0648 \u0627\u0642\u0644\u0627\u0645 \u0641\u0631\u0647\u0646\u06AF\u06CC \u0647\u0645\u0631\u0627\u0647 \u0633\u0628\u062F\u0647\u0627\u06CC \u062D\u0645\u0627\u06CC\u062A\u06CC" }
    ]
  },
  {
    id: "photo-2",
    date: "\u06F1\u06F4\u06F0\u06F5/\u06F0\u06F9/\u06F1\u06F4",
    photoCount: 38,
    title: "\u0642\u0627\u0628\u200C\u0647\u0627\u06CC\u06CC \u0627\u0632 \u0622\u06CC\u06CC\u0646 \u0646\u06A9\u0648\u062F\u0627\u0634\u062A \u0634\u0647\u062F\u0627\u06CC \u0648\u0627\u0644\u0627\u0645\u0642\u0627\u0645 \u0645\u062D\u0644\u0647 \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628",
    photographer: "\u062D\u0633\u06CC\u0646 \u0631\u0636\u0627\u06CC\u06CC \u2014 \u0639\u06A9\u0627\u0633 \u0627\u0641\u062A\u062E\u0627\u0631\u06CC \u067E\u0627\u06CC\u06AF\u0627\u0647",
    coverImg: PORTAL_IMAGES.martyrsMemorial,
    alt: "\u06CC\u0627\u062F\u0648\u0627\u0631\u0647 \u0634\u0647\u062F\u0627\u06CC \u0645\u062D\u0644\u0647 \u06A9\u0646\u06AF\u0627\u0648\u0631",
    frames: [
      { img: PORTAL_IMAGES.martyrsMemorial, caption: "\u063A\u0628\u0627\u0631\u0631\u0648\u0628\u06CC \u0648 \u06AF\u0644\u200C\u0628\u0627\u0631\u0627\u0646 \u0645\u0632\u0627\u0631 \u0645\u0637\u0647\u0631 \u0634\u0647\u062F\u0627\u06CC \u0645\u062D\u0644\u0647 \u062F\u0631 \u06A9\u0646\u06AF\u0627\u0648\u0631" },
      { img: PORTAL_IMAGES.heroCommemoration, caption: "\u0645\u0631\u0627\u0633\u0645 \u0633\u062E\u0646\u0631\u0627\u0646\u06CC \u0648 \u0642\u0631\u0627\u0626\u062A \u0648\u0635\u06CC\u062A\u200C\u0646\u0627\u0645\u0647 \u0634\u0647\u062F\u0627 \u0628\u0627 \u062D\u0636\u0648\u0631 \u0627\u0647\u0627\u0644\u06CC" }
    ]
  },
  {
    id: "photo-3",
    date: "\u06F1\u06F4\u06F0\u06F5/\u06F0\u06F9/\u06F1\u06F0",
    photoCount: 19,
    title: "\u0627\u0641\u062A\u062A\u0627\u062D \u0633\u0627\u0644\u0646 \u0645\u0637\u0627\u0644\u0639\u0647 \u062C\u0648\u0627\u0646\u0627\u0646 \u0648 \u062D\u0644\u0642\u0647\u200C\u0647\u0627\u06CC \u06A9\u062A\u0627\u0628\u062E\u0648\u0627\u0646\u06CC \u06A9\u0627\u0646\u0648\u0646 \u0641\u0631\u0647\u0646\u06AF\u06CC",
    photographer: "\u0648\u0627\u062D\u062F \u0641\u0631\u0647\u0646\u06AF\u06CC \u067E\u0627\u06CC\u06AF\u0627\u0647",
    coverImg: PORTAL_IMAGES.culturalLibrary,
    alt: "\u06A9\u062A\u0627\u0628\u062E\u0627\u0646\u0647 \u0648 \u0633\u0627\u0644\u0646 \u0645\u0637\u0627\u0644\u0639\u0647 \u06A9\u0627\u0646\u0648\u0646 \u0641\u0631\u0647\u0646\u06AF\u06CC \u067E\u0627\u06CC\u06AF\u0627\u0647",
    frames: [
      { img: PORTAL_IMAGES.culturalLibrary, caption: "\u0645\u0637\u0627\u0644\u0639\u0647 \u0648 \u0645\u0628\u0627\u062D\u062B\u0647 \u0639\u0644\u0645\u06CC \u062C\u0648\u0627\u0646\u0627\u0646 \u0645\u062D\u0644\u0647 \u062F\u0631 \u06A9\u062A\u0627\u0628\u062E\u0627\u0646\u0647 \u0628\u0627\u0632\u0633\u0627\u0632\u06CC\u200C\u0634\u062F\u0647" },
      { img: PORTAL_IMAGES.heroCommemoration, caption: "\u0645\u0631\u0627\u0633\u0645 \u0642\u062F\u0631\u062F\u0627\u0646\u06CC \u0627\u0632 \u0645\u0631\u0628\u06CC\u0627\u0646 \u062D\u0644\u0642\u0647\u200C\u0647\u0627\u06CC \u062A\u0631\u0628\u06CC\u062A\u06CC \u0635\u0627\u0644\u062D\u06CC\u0646" }
    ]
  }
];
var INITIAL_VIDEO_REPORTS = [
  {
    id: "video-1",
    kindLabel: "\u0645\u0633\u062A\u0646\u062F \u06A9\u0648\u062A\u0627\u0647",
    duration: "\u06F0\u06F8:\u06F4\u06F5",
    date: "\u06F1\u06F4\u06F0\u06F5/\u06F0\u06F9/\u06F2\u06F2",
    title: "\u0631\u0648\u0627\u06CC\u062A \u0641\u0639\u0627\u0644\u06CC\u062A\u200C\u0647\u0627\u06CC \u062C\u0647\u0627\u062F\u06CC \u0648 \u0645\u062D\u0644\u0647\u200C\u0645\u062D\u0648\u0631 \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628",
    summary: "\u0645\u0633\u062A\u0646\u062F \u06A9\u0648\u062A\u0627\u0647 \u0631\u0648\u0627\u06CC\u062A\u06AF\u0631 \u062A\u0644\u0627\u0634 \u0634\u0628\u0627\u0646\u0647\u200C\u0631\u0648\u0632\u06CC \u062C\u0648\u0627\u0646\u0627\u0646 \u0645\u062D\u0644\u0647 \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628 \u06A9\u0646\u06AF\u0627\u0648\u0631 \u062F\u0631 \u0627\u0645\u062F\u0627\u062F\u0631\u0633\u0627\u0646\u06CC\u060C \u0622\u0645\u0648\u0632\u0634 \u0648 \u0622\u0628\u0627\u062F\u0627\u0646\u06CC \u0645\u062D\u0644\u0647.",
    thumbnail: PORTAL_IMAGES.heroCommemoration,
    alt: "\u0645\u0633\u062A\u0646\u062F \u0631\u0648\u0627\u06CC\u062A \u0641\u0639\u0627\u0644\u06CC\u062A\u200C\u0647\u0627\u06CC \u062C\u0647\u0627\u062F\u06CC \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628",
    chapters: [
      { time: "\u06F0\u06F0:\u06F0\u06F0", label: "\u0645\u0642\u062F\u0645\u0647 \u0648 \u0645\u0639\u0631\u0641\u06CC \u0645\u062D\u0644\u0647 \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628 \u06A9\u0646\u06AF\u0627\u0648\u0631" },
      { time: "\u06F0\u06F2:\u06F3\u06F0", label: "\u062A\u0634\u06A9\u06CC\u0644 \u0642\u0631\u0627\u0631\u06AF\u0627\u0647 \u0645\u062D\u0644\u0647\u200C\u0627\u06CC \u0648 \u0634\u0646\u0627\u0633\u0627\u06CC\u06CC \u0646\u06CC\u0627\u0632\u0645\u0646\u062F\u06CC\u200C\u0647\u0627" },
      { time: "\u06F0\u06F5:\u06F1\u06F5", label: "\u0645\u0635\u0627\u062D\u0628\u0647 \u0628\u0627 \u062E\u06CC\u0631\u06CC\u0646 \u0648 \u0627\u0639\u0636\u0627\u06CC \u06AF\u0631\u0648\u0647 \u062C\u0647\u0627\u062F\u06CC" }
    ],
    transcript: "\u062F\u0631 \u0642\u0644\u0628 \u0645\u062D\u0644\u0647 \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628 \u0634\u0647\u0631\u0633\u062A\u0627\u0646 \u06A9\u0646\u06AF\u0627\u0648\u0631\u060C \u0645\u0633\u062C\u062F \u0648 \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0645\u0642\u0627\u0648\u0645\u062A \u0628\u0633\u06CC\u062C \u062A\u0646\u0647\u0627 \u06CC\u06A9 \u0646\u0647\u0627\u062F \u0627\u062F\u0627\u0631\u06CC \u0646\u06CC\u0633\u062A\u061B \u0628\u0644\u06A9\u0647 \u067E\u0646\u0627\u0647\u06AF\u0627\u0647 \u0647\u0645\u06CC\u0627\u0631\u06CC\u060C \u0622\u0645\u0648\u0632\u0634 \u0648 \u0627\u0645\u06CC\u062F \u0628\u0631\u0627\u06CC \u062A\u0645\u0627\u0645\u06CC \u062E\u0627\u0646\u0648\u0627\u062F\u0647\u200C\u0647\u0627\u06CC \u0645\u062D\u0644\u0647 \u0627\u0633\u062A."
  },
  {
    id: "video-2",
    kindLabel: "\u06AF\u0632\u0627\u0631\u0634 \u062E\u0628\u0631\u06CC",
    duration: "\u06F0\u06F4:\u06F1\u06F2",
    date: "\u06F1\u06F4\u06F0\u06F5/\u06F0\u06F9/\u06F2\u06F0",
    title: "\u06AF\u0632\u0627\u0631\u0634 \u0627\u0632 \u0622\u0645\u0627\u062F\u0647\u200C\u0633\u0627\u0632\u06CC \u0648 \u062A\u0648\u0632\u06CC\u0639 \u0628\u0633\u062A\u0647\u200C\u0647\u0627\u06CC \u0645\u0639\u06CC\u0634\u062A\u06CC \u067E\u0627\u06CC\u06CC\u0632 \u06F1\u06F4\u06F0\u06F5",
    summary: "\u062A\u0635\u0627\u0648\u06CC\u0631 \u0627\u062E\u062A\u0635\u0627\u0635\u06CC \u0627\u0632 \u0645\u0631\u0627\u062D\u0644 \u062A\u0623\u0645\u06CC\u0646\u060C \u0628\u0633\u062A\u0647\u200C\u0628\u0646\u062F\u06CC \u0648 \u062A\u062D\u0648\u06CC\u0644 \u06F1\u06F2\u06F0 \u0628\u0633\u062A\u0647 \u0645\u0639\u06CC\u0634\u062A\u06CC \u0628\u0647 \u062E\u0627\u0646\u0648\u0627\u062F\u0647\u200C\u0647\u0627\u06CC \u0645\u0639\u0632\u0632 \u0645\u062D\u0644\u0647.",
    thumbnail: PORTAL_IMAGES.jehadiAid,
    alt: "\u06AF\u0632\u0627\u0631\u0634 \u0648\u06CC\u062F\u06CC\u0648\u06CC\u06CC \u0645\u0648\u0627\u0633\u0627\u062A",
    chapters: [
      { time: "\u06F0\u06F0:\u06F0\u06F0", label: "\u062A\u0623\u0645\u06CC\u0646 \u0627\u0642\u0644\u0627\u0645 \u0627\u0632 \u0628\u0627\u0632\u0627\u0631 \u0645\u062D\u0644\u06CC \u06A9\u0646\u06AF\u0627\u0648\u0631" },
      { time: "\u06F0\u06F1:\u06F4\u06F5", label: "\u0628\u0633\u062A\u0647\u200C\u0628\u0646\u062F\u06CC \u0628\u0627 \u0645\u0634\u0627\u0631\u06A9\u062A \u062E\u0648\u0627\u0647\u0631\u0627\u0646 \u0648 \u0628\u0631\u0627\u062F\u0631\u0627\u0646 \u0628\u0633\u06CC\u062C\u06CC" },
      { time: "\u06F0\u06F3:\u06F1\u06F0", label: "\u062A\u0648\u0632\u06CC\u0639 \u0645\u062D\u062A\u0631\u0645\u0627\u0646\u0647 \u062F\u0631 \u0633\u0637\u062D \u0645\u062D\u0644\u0647" }
    ],
    transcript: "\u0628\u0627 \u0645\u0634\u0627\u0631\u06A9\u062A \u062E\u06CC\u0631\u06CC\u0646 \u0646\u06CC\u06A9\u200C\u0627\u0646\u062F\u06CC\u0634 \u06A9\u0646\u06AF\u0627\u0648\u0631 \u0648 \u0628\u0631\u0646\u0627\u0645\u0647\u200C\u0631\u06CC\u0632\u06CC \u0648\u0627\u062D\u062F \u0645\u062F\u062F\u06A9\u0627\u0631\u06CC \u067E\u0627\u06CC\u06AF\u0627\u0647\u060C \u0645\u0631\u062D\u0644\u0647 \u067E\u0627\u06CC\u06CC\u0632\u0647 \u0631\u0632\u0645\u0627\u06CC\u0634 \u06A9\u0645\u06A9\u200C\u0647\u0627\u06CC \u0645\u0648\u0645\u0646\u0627\u0646\u0647 \u0628\u0647 \u0634\u06A9\u0644 \u0645\u0646\u0633\u062C\u0645 \u0648 \u0628\u0627 \u062D\u0641\u0638 \u06A9\u0631\u0627\u0645\u062A \u062E\u0627\u0646\u0648\u0627\u062F\u0647\u200C\u0647\u0627 \u0627\u062C\u0631\u0627 \u06AF\u0631\u062F\u06CC\u062F."
  },
  {
    id: "video-3",
    kindLabel: "\u0633\u062E\u0646\u0631\u0627\u0646\u06CC",
    duration: "\u06F1\u06F6:\u06F2\u06F0",
    date: "\u06F1\u06F4\u06F0\u06F5/\u06F0\u06F9/\u06F1\u06F7",
    title: "\u0628\u06CC\u0627\u0646\u0627\u062A \u0641\u0631\u0645\u0627\u0646\u062F\u0647 \u0646\u0627\u062D\u06CC\u0647 \u0645\u0642\u0627\u0648\u0645\u062A \u0628\u0633\u06CC\u062C \u06A9\u0646\u06AF\u0627\u0648\u0631 \u062F\u0631 \u06CC\u0627\u062F\u0648\u0627\u0631\u0647 \u0634\u0647\u062F\u0627\u06CC \u0645\u062D\u0644\u0647",
    summary: "\u0633\u062E\u0646\u0631\u0627\u0646\u06CC \u06A9\u0627\u0645\u0644 \u067E\u06CC\u0631\u0627\u0645\u0648\u0646 \u0646\u0642\u0634 \u062C\u0648\u0627\u0646\u0627\u0646 \u062F\u0631 \u06AF\u0627\u0645 \u062F\u0648\u0645 \u0627\u0646\u0642\u0644\u0627\u0628 \u0627\u0633\u0644\u0627\u0645\u06CC \u0648 \u0627\u0644\u06AF\u0648\u0628\u0631\u062F\u0627\u0631\u06CC \u0627\u0632 \u0633\u06CC\u0631\u0647 \u0634\u0647\u06CC\u062F \u0622\u06CC\u062A\u200C\u0627\u0644\u0644\u0647 \u062F\u0633\u062A\u063A\u06CC\u0628.",
    thumbnail: PORTAL_IMAGES.martyrsMemorial,
    alt: "\u0633\u062E\u0646\u0631\u0627\u0646\u06CC \u06CC\u0627\u062F\u0648\u0627\u0631\u0647 \u0634\u0647\u062F\u0627",
    chapters: [
      { time: "\u06F0\u06F0:\u06F0\u06F0", label: "\u062A\u0644\u0627\u0648\u062A \u0642\u0631\u0622\u0646 \u0648 \u06AF\u0631\u0627\u0645\u06CC\u062F\u0627\u0634\u062A \u06CC\u0627\u062F \u0634\u0647\u062F\u0627\u06CC \u06A9\u0646\u06AF\u0627\u0648\u0631" },
      { time: "\u06F0\u06F4:\u06F0\u06F0", label: "\u062A\u0628\u06CC\u06CC\u0646 \u0645\u0633\u062C\u062F \u0645\u062D\u0644\u0647\u200C\u0645\u062D\u0648\u0631 \u0648 \u0627\u0646\u0633\u062C\u0627\u0645 \u0627\u062C\u062A\u0645\u0627\u0639\u06CC" },
      { time: "\u06F1\u06F1:\u06F3\u06F0", label: "\u067E\u0627\u0633\u062E \u0628\u0647 \u0633\u0648\u0627\u0644\u0627\u062A \u062C\u0648\u0627\u0646\u0627\u0646 \u0648 \u062C\u0645\u0639\u200C\u0628\u0646\u062F\u06CC" }
    ],
    transcript: "\u062A\u06A9\u0631\u06CC\u0645 \u0634\u0647\u062F\u0627 \u062A\u0646\u0647\u0627 \u062F\u0631 \u0628\u0631\u06AF\u0632\u0627\u0631\u06CC \u0622\u06CC\u06CC\u0646\u200C\u0647\u0627\u06CC \u06CC\u0627\u062F\u0628\u0648\u062F \u062E\u0644\u0627\u0635\u0647 \u0646\u0645\u06CC\u200C\u0634\u0648\u062F\u061B \u0628\u0644\u06A9\u0647 \u062F\u0631 \u06AF\u0631\u0647\u200C\u06AF\u0634\u0627\u06CC\u06CC \u0627\u0632 \u06A9\u0627\u0631 \u0645\u0631\u062F\u0645\u060C \u0627\u062E\u0644\u0627\u0642\u200C\u0645\u062F\u0627\u0631\u06CC \u0648 \u062A\u0644\u0627\u0634 \u0639\u0644\u0645\u06CC \u0648 \u062C\u0647\u0627\u062F\u06CC \u062C\u0648\u0627\u0646\u0627\u0646 \u0645\u062D\u0644\u0647 \u0645\u0639\u0646\u0627 \u067E\u06CC\u062F\u0627 \u0645\u06CC\u200C\u06A9\u0646\u062F."
  }
];
var INITIAL_AUDIO_TRACKS = [
  {
    id: "audio-1",
    icon: "headphones",
    title: "\u0633\u0631\u0648\u062F \u0648 \u0646\u0648\u0627\u06CC \u062D\u0645\u0627\u0633\u06CC \xAB\u0633\u0646\u06AF\u0631 \u0627\u0645\u06CC\u062F\xBB \u2014 \u0627\u062C\u0631\u0627 \u062F\u0631 \u0645\u0633\u062C\u062F \u062C\u0627\u0645\u0639 \u06A9\u0646\u06AF\u0627\u0648\u0631",
    duration: "\u06F0\u06F5:\u06F1\u06F8",
    durationSeconds: 318,
    date: "\u06F1\u06F4\u06F0\u06F5/\u06F0\u06F9/\u06F1\u06F5",
    speaker: "\u06AF\u0631\u0648\u0647 \u0633\u0631\u0648\u062F \u0646\u0648\u062C\u0648\u0627\u0646\u0627\u0646 \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628",
    description: "\u0627\u062C\u0631\u0627\u06CC \u0632\u0646\u062F\u0647 \u0633\u0631\u0648\u062F \u062C\u0645\u0639\u06CC \u0646\u0648\u062C\u0648\u0627\u0646\u0627\u0646 \u062D\u0644\u0642\u0647\u200C\u0647\u0627\u06CC \u0635\u0627\u0644\u062D\u06CC\u0646 \u06A9\u0646\u06AF\u0627\u0648\u0631 \u0628\u0647 \u0645\u0646\u0627\u0633\u0628\u062A \u0622\u06CC\u06CC\u0646 \u0628\u0632\u0631\u06AF\u062F\u0627\u0634\u062A \u0634\u0647\u062F\u0627\u06CC \u0645\u062D\u0644\u0647.",
    baseFreqHz: 293.66
  },
  {
    id: "audio-2",
    icon: "mic",
    title: "\u067E\u0627\u062F\u06A9\u0633\u062A \u0628\u0635\u06CC\u0631\u062A\u06CC \xAB\u0645\u0633\u062C\u062F \u0648 \u0645\u062D\u0644\u0647\u200C\u0645\u062D\u0648\u0631\u06CC \u062F\u0631 \u06AF\u0627\u0645 \u062F\u0648\u0645 \u0627\u0646\u0642\u0644\u0627\u0628\xBB",
    duration: "\u06F1\u06F8:\u06F4\u06F0",
    durationSeconds: 1120,
    date: "\u06F1\u06F4\u06F0\u06F5/\u06F0\u06F9/\u06F1\u06F0",
    speaker: "\u062D\u062C\u062A\u200C\u0627\u0644\u0627\u0633\u0644\u0627\u0645 \u0648\u0627\u0644\u0645\u0633\u0644\u0645\u06CC\u0646 \u06A9\u0631\u06CC\u0645\u06CC \u2014 \u0627\u0645\u0627\u0645 \u062C\u0645\u0627\u0639\u062A \u0645\u0633\u062C\u062F \u067E\u0627\u06CC\u06AF\u0627\u0647",
    description: "\u06AF\u0641\u062A\u200C\u0648\u06AF\u0648 \u0648 \u062A\u0628\u06CC\u06CC\u0646 \u0631\u0627\u0647\u06A9\u0627\u0631\u0647\u0627\u06CC \u0639\u0645\u0644\u06CC \u0628\u0631\u0627\u06CC \u0645\u0634\u0627\u0631\u06A9\u062A \u062C\u0648\u0627\u0646\u0627\u0646 \u062F\u0631 \u062D\u0644 \u0645\u0633\u0627\u0626\u0644 \u0641\u0631\u0647\u0646\u06AF\u06CC \u0648 \u0627\u062C\u062A\u0645\u0627\u0639\u06CC \u0645\u062D\u0644\u0647.",
    baseFreqHz: 220
  }
];
var INITIAL_PUBLICATIONS = [
  {
    id: "pub-1",
    issueLabel: "\u0622\u0630\u0631 \u06F1\u06F4\u06F0\u06F5 \u2014 \u0634\u0645\u0627\u0631\u0647 \u06F1\u06F4",
    title: "\u0645\u0627\u0647\u0646\u0627\u0645\u0647 \u0641\u0631\u0647\u0646\u06AF\u06CC \u0633\u0646\u06AF\u0631 \u0645\u062D\u0644\u0647",
    subtitle: "\u0648\u06CC\u0698\u0647\u200C\u0646\u0627\u0645\u0647 \u0641\u0639\u0627\u0644\u06CC\u062A\u200C\u0647\u0627\u06CC \u062C\u0647\u0627\u062F\u06CC \u0648 \u0641\u0631\u0647\u0646\u06AF\u06CC \u06A9\u0646\u06AF\u0627\u0648\u0631",
    pages: 16,
    fileSizeKb: 420,
    coverImg: PORTAL_IMAGES.pubCover,
    alt: "\u062C\u0644\u062F \u0646\u0634\u0631\u06CC\u0647 \u0633\u0646\u06AF\u0631 \u0645\u062D\u0644\u0647",
    highlights: [
      "\u06AF\u0632\u0627\u0631\u0634 \u062C\u0627\u0645\u0639 \u0631\u0632\u0645\u0627\u06CC\u0634 \u06A9\u0645\u06A9\u200C\u0647\u0627\u06CC \u0645\u0648\u0645\u0646\u0627\u0646\u0647 \u067E\u0627\u06CC\u06CC\u0632 \u06F1\u06F4\u06F0\u06F5",
      "\u0645\u0639\u0631\u0641\u06CC \u06A9\u062A\u0627\u0628\u200C\u0647\u0627\u06CC \u0628\u0631\u06AF\u0632\u06CC\u062F\u0647 \u06A9\u0627\u0646\u0648\u0646 \u0641\u0631\u0647\u0646\u06AF\u06CC \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628",
      "\u0628\u0631\u0646\u0627\u0645\u0647 \u0632\u0645\u0633\u062A\u0627\u0646\u06CC \u062D\u0644\u0642\u0647\u200C\u0647\u0627\u06CC \u0635\u0627\u0644\u062D\u06CC\u0646 \u0648 \u06A9\u0627\u0631\u06AF\u0627\u0647\u200C\u0647\u0627\u06CC \u0645\u0647\u0627\u0631\u062A\u06CC"
    ],
    pdfFileName: "sangar-mahalleh-issue-14.pdf"
  },
  {
    id: "pub-2",
    issueLabel: "\u0622\u0628\u0627\u0646 \u06F1\u06F4\u06F0\u06F5 \u2014 \u0634\u0645\u0627\u0631\u0647 \u06F6",
    title: "\u06CC\u0627\u062F\u0646\u0627\u0645\u0647 \u0634\u0647\u062F\u0627\u06CC \u0645\u062D\u0644\u0647 \u062F\u0633\u062A\u063A\u06CC\u0628",
    subtitle: "\u0632\u0646\u062F\u06AF\u06CC\u0646\u0627\u0645\u0647 \u0648 \u0648\u0635\u06CC\u062A\u200C\u0646\u0627\u0645\u0647 \u0634\u0647\u062F\u0627\u06CC \u0648\u0627\u0644\u0627\u0645\u0642\u0627\u0645 \u0645\u0646\u0637\u0642\u0647",
    pages: 28,
    fileSizeKb: 680,
    coverImg: PORTAL_IMAGES.pubCover,
    alt: "\u062C\u0644\u062F \u06A9\u062A\u0627\u0628\u0686\u0647 \u0631\u0627\u0647\u06CC\u0627\u0646 \u0646\u0648\u0631",
    highlights: [
      "\u0632\u0646\u062F\u06AF\u06CC\u0646\u0627\u0645\u0647 \u0645\u0633\u062A\u0646\u062F \u0648 \u062E\u0627\u0637\u0631\u0627\u062A \u0634\u0641\u0627\u0647\u06CC \u0647\u0645\u0631\u0632\u0645\u0627\u0646 \u0634\u0647\u062F\u0627\u06CC \u0645\u062D\u0644\u0647",
      "\u06AF\u0632\u06CC\u062F\u0647 \u0648\u0635\u06CC\u062A\u200C\u0646\u0627\u0645\u0647\u200C\u0647\u0627\u06CC \u0645\u0639\u0646\u0648\u06CC \u0648 \u062A\u0648\u0635\u06CC\u0647\u200C\u0647\u0627\u06CC \u0627\u062E\u0644\u0627\u0642\u06CC \u0628\u0647 \u062C\u0648\u0627\u0646\u0627\u0646",
      "\u0646\u0642\u0634\u0647 \u06CC\u0627\u062F\u0645\u0627\u0646\u200C\u0647\u0627 \u0648 \u0645\u0632\u0627\u0631 \u0634\u0647\u062F\u0627\u06CC \u0634\u0647\u0631\u0633\u062A\u0627\u0646 \u06A9\u0646\u06AF\u0627\u0648\u0631"
    ],
    pdfFileName: "yadnameh-shohada-dastgheib-06.pdf"
  },
  {
    id: "pub-3",
    issueLabel: "\u0645\u0647\u0631 \u06F1\u06F4\u06F0\u06F5 \u2014 \u0648\u06CC\u0698\u0647 \u0645\u0631\u0628\u06CC\u0627\u0646",
    title: "\u0631\u0627\u0647\u0646\u0645\u0627\u06CC \u062A\u0631\u0628\u06CC\u062A\u06CC \u062D\u0644\u0642\u0647\u200C\u0647\u0627\u06CC \u0635\u0627\u0644\u062D\u06CC\u0646",
    subtitle: "\u0633\u0631\u0641\u0635\u0644\u200C\u0647\u0627\u06CC \u0622\u0645\u0648\u0632\u0634\u06CC \u067E\u0627\u06CC\u06CC\u0632 \u0648 \u0632\u0645\u0633\u062A\u0627\u0646",
    pages: 20,
    fileSizeKb: 510,
    coverImg: PORTAL_IMAGES.pubCover,
    alt: "\u062C\u0644\u062F \u0631\u0627\u0647\u0646\u0645\u0627\u06CC \u062D\u0644\u0642\u0647\u200C\u0647\u0627\u06CC \u0635\u0627\u0644\u062D\u06CC\u0646",
    highlights: [
      "\u0633\u0631\u0641\u0635\u0644 \u0645\u0628\u0627\u062D\u062B \u0645\u0639\u0631\u0641\u062A\u06CC \u0648 \u0627\u062E\u0644\u0627\u0642\u06CC \u0645\u062A\u0646\u0627\u0633\u0628 \u0628\u0627 \u0631\u062F\u0647 \u0633\u0646\u06CC \u0646\u0648\u062C\u0648\u0627\u0646\u0627\u0646",
      "\u0627\u0644\u06AF\u0648\u06CC \u0628\u0631\u06AF\u0632\u0627\u0631\u06CC \u0627\u0631\u062F\u0648\u0647\u0627\u06CC \u06CC\u06A9\u200C\u0631\u0648\u0632\u0647 \u0648 \u0646\u0634\u0633\u062A\u200C\u0647\u0627\u06CC \u06A9\u062A\u0627\u0628\u062E\u0648\u0627\u0646\u06CC",
      "\u0641\u0631\u0645\u200C\u0647\u0627\u06CC \u0627\u0631\u0632\u06CC\u0627\u0628\u06CC \u067E\u06CC\u0634\u0631\u0641\u062A \u0648 \u0645\u0634\u0627\u0648\u0631\u0647 \u0622\u0645\u0648\u0632\u0634\u06CC \u0645\u0631\u0628\u06CC\u0627\u0646"
    ],
    pdfFileName: "rahnamaye-salehin-1405.pdf"
  }
];
var SEED_SERVICE_REQUESTS = [
  {
    trackingCode: "KNG-1405-1001",
    serviceType: "jehadi_group",
    fullName: "\u0627\u0645\u06CC\u0631\u062D\u0633\u06CC\u0646 \u0645\u0631\u0627\u062F\u06CC",
    phone: "09180001001",
    ageGroup: "\u062C\u0648\u0627\u0646\u0627\u0646 (\u06F1\u06F8 \u062A\u0627 \u06F3\u06F0 \u0633\u0627\u0644)",
    address: "\u06A9\u0646\u06AF\u0627\u0648\u0631\u060C \u062E\u06CC\u0627\u0628\u0627\u0646 \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628",
    details: "\u0622\u0645\u0627\u062F\u06AF\u06CC \u0628\u0631\u0627\u06CC \u0647\u0645\u06A9\u0627\u0631\u06CC \u062F\u0631 \u0628\u062E\u0634 \u0639\u0645\u0631\u0627\u0646\u06CC \u0648 \u0631\u0646\u06AF\u200C\u0622\u0645\u06CC\u0632\u06CC \u0645\u062F\u0627\u0631\u0633 \u0645\u062D\u0644\u0647 \u062F\u0631 \u0631\u0648\u0632\u0647\u0627\u06CC \u067E\u0646\u062C\u200C\u0634\u0646\u0628\u0647 \u0648 \u062C\u0645\u0639\u0647.",
    status: "approved",
    submittedAtJalali: "\u06F1\u06F4\u06F0\u06F5/\u06F0\u06F9/\u06F1\u06F8",
    createdAtIso: "2026-12-09T09:30:00.000Z",
    unitNote: "\u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0634\u0645\u0627 \u062F\u0631 \u06A9\u0627\u0631\u06AF\u0631\u0648\u0647 \u062C\u0647\u0627\u062F\u06CC \u062A\u0623\u06CC\u06CC\u062F \u0648 \u0628\u0647 \u06AF\u0631\u0648\u0647 \u0639\u0645\u0644\u06CC\u0627\u062A\u06CC \u0622\u0630\u0631\u0645\u0627\u0647 \u0627\u0636\u0627\u0641\u0647 \u0634\u062F."
  },
  {
    trackingCode: "KNG-1405-1002",
    serviceType: "membership",
    fullName: "\u0645\u062D\u0645\u062F\u0631\u0636\u0627 \u0637\u0627\u0647\u0631\u06CC",
    phone: "09180001002",
    nationalId: "3300000000",
    ageGroup: "\u0646\u0648\u062C\u0648\u0627\u0646\u0627\u0646 (\u06F1\u06F2 \u062A\u0627 \u06F1\u06F7 \u0633\u0627\u0644)",
    address: "\u06A9\u0646\u06AF\u0627\u0648\u0631\u060C \u0645\u062D\u0644\u0647 \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628\u060C \u06A9\u0648\u0686\u0647 \u06CC\u0627\u0633",
    details: "\u0645\u062A\u0642\u0627\u0636\u06CC \u062B\u0628\u062A\u200C\u0646\u0627\u0645 \u062F\u0631 \u062D\u0644\u0642\u0647 \u0635\u0627\u0644\u062D\u06CC\u0646 \u0648 \u06A9\u0644\u0627\u0633\u200C\u0647\u0627\u06CC \u062A\u0642\u0648\u06CC\u062A\u06CC \u067E\u0627\u06CC\u0647 \u062F\u0647\u0645.",
    status: "reviewing",
    submittedAtJalali: "\u06F1\u06F4\u06F0\u06F5/\u06F0\u06F9/\u06F2\u06F2",
    createdAtIso: "2026-12-13T11:15:00.000Z",
    unitNote: "\u067E\u0631\u0648\u0646\u062F\u0647 \u062F\u0631 \u062D\u0627\u0644 \u062A\u0637\u0628\u06CC\u0642 \u0645\u062F\u0627\u0631\u06A9 \u062A\u0648\u0633\u0637 \u0648\u0627\u062D\u062F \u0646\u06CC\u0631\u0648\u06CC \u0627\u0646\u0633\u0627\u0646\u06CC \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0627\u0633\u062A."
  }
];
var HAS_REAL_MODULE_CLOCK = Date.now() >= Date.UTC(2020, 0, 1);
var INITIAL_PORTAL_SETTINGS = {
  bismillahText: "\u0628\u0633\u0645 \u0627\u0644\u0644\u0647 \u0627\u0644\u0631\u062D\u0645\u0646 \u0627\u0644\u0631\u062D\u06CC\u0645",
  currentDateJalali: HAS_REAL_MODULE_CLOCK ? getIranClockSnapshot().jalaliLong : "",
  districtName: "\u0646\u0627\u062D\u06CC\u0647 \u0645\u0642\u0627\u0648\u0645\u062A \u0628\u0633\u06CC\u062C \u0634\u0647\u0631\u0633\u062A\u0627\u0646 \u06A9\u0646\u06AF\u0627\u0648\u0631",
  siteTitle: "\u067E\u0627\u06CC\u06AF\u0627\u0647 \u0645\u0642\u0627\u0648\u0645\u062A \u0628\u0633\u06CC\u062C \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628 \u06A9\u0646\u06AF\u0627\u0648\u0631",
  siteSubtitle: "\u062F\u0631\u06AF\u0627\u0647 \u0631\u0633\u0645\u06CC \u0627\u0637\u0644\u0627\u0639\u200C\u0631\u0633\u0627\u0646\u06CC\u060C \u0641\u0639\u0627\u0644\u06CC\u062A\u200C\u0647\u0627\u06CC \u0641\u0631\u0647\u0646\u06AF\u06CC\u060C \u062C\u0647\u0627\u062F\u06CC \u0648 \u0645\u06CC\u0632 \u062E\u062F\u0645\u0627\u062A \u0627\u0644\u06A9\u062A\u0631\u0648\u0646\u06CC\u06A9 \u0645\u062D\u0644\u0647",
  footerDescription: "\u067E\u0627\u06CC\u06AF\u0627\u0647 \u0645\u0642\u0627\u0648\u0645\u062A \u0628\u0633\u06CC\u062C \u0634\u0647\u06CC\u062F \u0622\u06CC\u062A\u200C\u0627\u0644\u0644\u0647 \u062F\u0633\u062A\u063A\u06CC\u0628 \u0634\u0647\u0631\u0633\u062A\u0627\u0646 \u06A9\u0646\u06AF\u0627\u0648\u0631\u061B \u0645\u062C\u0631\u06CC \u0628\u0631\u0646\u0627\u0645\u0647\u200C\u0647\u0627\u06CC \u0641\u0631\u0647\u0646\u06AF\u06CC\u060C \u0628\u0635\u06CC\u0631\u062A\u06CC\u060C \u0645\u062D\u0631\u0648\u0645\u06CC\u062A\u200C\u0632\u062F\u0627\u06CC\u06CC \u0648 \u062E\u062F\u0645\u062A\u200C\u0631\u0633\u0627\u0646\u06CC \u0645\u062D\u0644\u0647\u200C\u0645\u062D\u0648\u0631.",
  address: "\u0627\u0633\u062A\u0627\u0646 \u06A9\u0631\u0645\u0627\u0646\u0634\u0627\u0647\u060C \u0634\u0647\u0631\u0633\u062A\u0627\u0646 \u06A9\u0646\u06AF\u0627\u0648\u0631\u060C \u0645\u062D\u0644\u0647 \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628\u060C \u062C\u0646\u0628 \u0645\u0633\u062C\u062F \u067E\u0627\u06CC\u06AF\u0627\u0647",
  phone: "\u06F0\u06F8\u06F3-\u06F4\u06F8\u06F2\u06F2\u06F3\u06F1\u06F0\u06F0",
  eitaaDisplay: "basij_dastgheib_kangavar@eitaa",
  eitaaHandle: "@basij_dastgheib_kangavar",
  baleHandle: "@dastgheib_kangavar_bot",
  rubikaHandle: "",
  soroushHandle: "",
  igapHandle: "",
  gapHandle: "",
  shadHandle: "",
  virastyHandle: "@basij_kangavar",
  aparatHandle: "aparat.com/dastgheib_kangavar",
  updatedDateJalali: HAS_REAL_MODULE_CLOCK ? getIranClockSnapshot().jalaliNumeric : "",
  featuredNewsIds: ["news-0", "news-1", "news-2"],
  maintenanceMode: false,
  maintenanceTitle: "\u062F\u0631\u06AF\u0627\u0647 \u067E\u0627\u06CC\u06AF\u0627\u0647 \u062F\u0631 \u062D\u0627\u0644 \u0628\u0631\u0648\u0632\u0631\u0633\u0627\u0646\u06CC \u0648 \u0627\u0631\u062A\u0642\u0627\u06CC \u0641\u0646\u06CC \u0627\u0633\u062A",
  maintenanceMessage: "\u0636\u0645\u0646 \u067E\u0648\u0632\u0634 \u0627\u0632 \u0627\u0647\u0627\u0644\u06CC \u0645\u062D\u062A\u0631\u0645 \u0645\u062D\u0644\u0647\u060C \u0628\u062E\u0634\u200C\u0647\u0627\u06CC \u0641\u0646\u06CC \u0648 \u062E\u062F\u0645\u0627\u062A\u06CC \u062F\u0631\u06AF\u0627\u0647 \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0645\u0642\u0627\u0648\u0645\u062A \u0628\u0633\u06CC\u062C \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628 \u06A9\u0646\u06AF\u0627\u0648\u0631 \u062F\u0631 \u062D\u0627\u0644 \u0628\u0631\u0648\u0632\u0631\u0633\u0627\u0646\u06CC \u0627\u0633\u062A \u0648 \u0628\u0647\u200C\u0632\u0648\u062F\u06CC \u0628\u0627 \u0627\u0645\u06A9\u0627\u0646\u0627\u062A \u062C\u062F\u06CC\u062F \u062F\u0631 \u062F\u0633\u062A\u0631\u0633 \u062E\u0648\u0627\u0647\u062F \u0628\u0648\u062F.",
  maintenanceEta: "\u0632\u0645\u0627\u0646 \u062A\u0642\u0631\u06CC\u0628\u06CC \u0628\u0627\u0632\u06AF\u0634\u062A: \u062A\u0627 \u0633\u0627\u0639\u0627\u062A\u06CC \u062F\u06CC\u06AF\u0631",
  showHero: true,
  showNotices: true,
  showNews: true,
  showMultimedia: true,
  showServices: true,
  maxFailedAttempts: 3,
  ipBanMinutes: 30
};

// src/utils/portalSecurity.ts
var textEncoder = new TextEncoder();
var textDecoder = new TextDecoder();
function toBase64Url(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function fromBase64Url(input) {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((input.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}
function toHex(bytes) {
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}
function fromHex(hex) {
  if (!/^[0-9a-fA-F]+$/.test(hex) || hex.length % 2 !== 0) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}
function constantTimeEqualBytes(a, b) {
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i++) {
    const ba = i < a.length ? a[i] : 0;
    const bb = i < b.length ? b[i] : 0;
    diff |= ba ^ bb;
  }
  return diff === 0;
}
function constantTimeEqualText(a, b) {
  return constantTimeEqualBytes(textEncoder.encode(a), textEncoder.encode(b));
}
function validateAdminPasswordStrength(password) {
  if (typeof password !== "string" || password.length < 10) {
    return { valid: false, error: "\u0631\u0645\u0632 \u0639\u0628\u0648\u0631 \u0628\u0627\u06CC\u062F \u062D\u062F\u0627\u0642\u0644 \u06F1\u06F0 \u06A9\u0627\u0631\u0627\u06A9\u062A\u0631 \u0628\u0627\u0634\u062F." };
  }
  if (password.length > 128) {
    return { valid: false, error: "\u0631\u0645\u0632 \u0639\u0628\u0648\u0631 \u0646\u0628\u0627\u06CC\u062F \u0628\u06CC\u0634\u062A\u0631 \u0627\u0632 \u06F1\u06F2\u06F8 \u06A9\u0627\u0631\u0627\u06A9\u062A\u0631 \u0628\u0627\u0634\u062F." };
  }
  const hasLetter = /[A-Za-z]/.test(password);
  const hasDigit = /\d/.test(password);
  if (!hasLetter || !hasDigit) {
    return { valid: false, error: "\u0631\u0645\u0632 \u0639\u0628\u0648\u0631 \u0628\u0627\u06CC\u062F \u062A\u0631\u06A9\u06CC\u0628\u06CC \u0627\u0632 \u062D\u0631\u0648\u0641 \u0627\u0646\u06AF\u0644\u06CC\u0633\u06CC \u0648 \u0627\u0639\u062F\u0627\u062F \u0628\u0627\u0634\u062F." };
  }
  return { valid: true };
}
async function hashPassword(password, iterations = 1e5) {
  const salt = new Uint8Array(16);
  globalThis.crypto.getRandomValues(salt);
  const keyMaterial = await globalThis.crypto.subtle.importKey(
    "raw",
    textEncoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const derivedBits = await globalThis.crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt,
      iterations,
      hash: "SHA-256"
    },
    keyMaterial,
    256
  );
  const derivedHex = toHex(new Uint8Array(derivedBits));
  return `pbkdf2_sha256$${iterations}$${toHex(salt)}$${derivedHex}`;
}
async function verifyPassword(password, storedHash) {
  const parts = storedHash.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2_sha256") {
    return false;
  }
  const iterations = Number(parts[1]);
  const salt = fromHex(parts[2]);
  const expected = fromHex(parts[3]);
  if (!Number.isFinite(iterations) || iterations < 1e4 || !salt || !expected) {
    return false;
  }
  const keyMaterial = await globalThis.crypto.subtle.importKey(
    "raw",
    textEncoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const derivedBits = await globalThis.crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: salt.buffer,
      iterations,
      hash: "SHA-256"
    },
    keyMaterial,
    expected.length * 8
  );
  return constantTimeEqualBytes(new Uint8Array(derivedBits), expected);
}
async function importHmacKey(secret) {
  return globalThis.crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}
async function signAdminToken(secret, ttlSeconds = 3600, subject = "base-admin") {
  const nowSec = Math.floor(Date.now() / 1e3);
  const rand = new Uint8Array(12);
  globalThis.crypto.getRandomValues(rand);
  const payload = {
    sub: subject,
    role: "admin",
    iat: nowSec,
    exp: nowSec + ttlSeconds,
    jti: toHex(rand)
  };
  const headerB64 = toBase64Url(textEncoder.encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const payloadB64 = toBase64Url(textEncoder.encode(JSON.stringify(payload)));
  const signingInput = `${headerB64}.${payloadB64}`;
  const key = await importHmacKey(secret);
  const sig = await globalThis.crypto.subtle.sign("HMAC", key, textEncoder.encode(signingInput));
  const sigB64 = toBase64Url(new Uint8Array(sig));
  return { token: `${signingInput}.${sigB64}`, payload };
}
async function verifyAdminToken(token, secret, nowSec = Math.floor(Date.now() / 1e3)) {
  if (!token || !secret) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  try {
    const sigBytes = fromBase64Url(sigB64);
    const key = await importHmacKey(secret);
    const expectedSig = new Uint8Array(
      await globalThis.crypto.subtle.sign("HMAC", key, textEncoder.encode(`${headerB64}.${payloadB64}`))
    );
    if (!constantTimeEqualBytes(sigBytes, expectedSig)) {
      return null;
    }
    const parsed = JSON.parse(textDecoder.decode(fromBase64Url(payloadB64)));
    if (parsed.role !== "admin" || typeof parsed.sub !== "string" || typeof parsed.exp !== "number" || typeof parsed.iat !== "number" || typeof parsed.jti !== "string") {
      return null;
    }
    if (parsed.exp <= nowSec) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
function generateRandomSecretHex(byteLength = 32) {
  const bytes = new Uint8Array(byteLength);
  globalThis.crypto.getRandomValues(bytes);
  return toHex(bytes);
}
function nextFailedRateLimitState(prev, nowMs = Date.now(), maxAttempts = 5, lockDurationMs = 15 * 60 * 1e3) {
  const activeCount = prev && prev.lockedUntilMs <= nowMs && prev.failedCount >= maxAttempts ? 0 : prev?.failedCount ?? 0;
  const nextCount = activeCount + 1;
  return {
    failedCount: nextCount,
    lockedUntilMs: nextCount >= maxAttempts ? nowMs + lockDurationMs : 0
  };
}
var PERSIAN_DIGITS_MAP = {
  "\u06F0": "0",
  "\u06F1": "1",
  "\u06F2": "2",
  "\u06F3": "3",
  "\u06F4": "4",
  "\u06F5": "5",
  "\u06F6": "6",
  "\u06F7": "7",
  "\u06F8": "8",
  "\u06F9": "9",
  "\u0660": "0",
  "\u0661": "1",
  "\u0662": "2",
  "\u0663": "3",
  "\u0664": "4",
  "\u0665": "5",
  "\u0666": "6",
  "\u0667": "7",
  "\u0668": "8",
  "\u0669": "9"
};
var EN_TO_FA_DIGITS = ["\u06F0", "\u06F1", "\u06F2", "\u06F3", "\u06F4", "\u06F5", "\u06F6", "\u06F7", "\u06F8", "\u06F9"];
function normalizeChallengeDigits(input) {
  return (input || "").trim().split("").map((ch) => PERSIAN_DIGITS_MAP[ch] ?? ch).join("").replace(/\s+/g, "");
}
function toPersianChallengeDigits(num) {
  return String(num).split("").map((ch) => ch >= "0" && ch <= "9" ? EN_TO_FA_DIGITS[Number(ch)] : ch).join("");
}
async function sha256Hex(value) {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", textEncoder.encode(value));
  return toHex(new Uint8Array(digest));
}
function buildCaptchaSvgMarkup(expressionFa, seedBytes) {
  const x1 = 10 + seedBytes[0] % 35;
  const y1 = 12 + seedBytes[1] % 28;
  const x2 = 120 + seedBytes[2] % 55;
  const y2 = 14 + seedBytes[3] % 28;
  const rot = seedBytes[4] % 9 - 4;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 54" width="210" height="54" role="img" aria-label="\u06A9\u062F \u0627\u0645\u0646\u06CC\u062A\u06CC \u0639\u062F\u062F\u06CC">
  <rect width="210" height="54" rx="6" fill="#F2F4F1" stroke="#C5CDC4" />
  <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#9AA89B" stroke-width="1.3" stroke-dasharray="4 3" />
  <line x1="16" y1="42" x2="192" y2="14" stroke="#B68D3E" stroke-width="1" opacity="0.55" />
  <circle cx="${30 + seedBytes[5] % 140}" cy="${14 + seedBytes[6] % 26}" r="2" fill="#0B3D2E" opacity="0.25" />
  <circle cx="${40 + seedBytes[7] % 140}" cy="${14 + seedBytes[8] % 26}" r="2" fill="#B68D3E" opacity="0.35" />
  <text x="105" y="34" text-anchor="middle" font-family="Vazirmatn, Tahoma, sans-serif" font-size="21" font-weight="700" fill="#0B3D2E" transform="rotate(${rot} 105 27)">${expressionFa}</text>
</svg>`;
}
async function createBotChallenge(secret, clientIp, ttlSeconds = 300, nowMs = Date.now()) {
  const rand = new Uint8Array(12);
  globalThis.crypto.getRandomValues(rand);
  const opPick = rand[0] % 3;
  let a = 3 + rand[1] % 14;
  let b = 2 + rand[2] % 9;
  let answer = 0;
  let expr = "";
  if (opPick === 0) {
    answer = a + b;
    expr = `${toPersianChallengeDigits(a)} + ${toPersianChallengeDigits(b)} = \u061F`;
  } else if (opPick === 1) {
    if (a < b) {
      const tmp = a;
      a = b + 2;
      b = tmp;
    }
    answer = a - b;
    expr = `${toPersianChallengeDigits(a)} \u2212 ${toPersianChallengeDigits(b)} = \u061F`;
  } else {
    a = 2 + rand[1] % 7;
    b = 2 + rand[2] % 7;
    answer = a * b;
    expr = `${toPersianChallengeDigits(a)} \xD7 ${toPersianChallengeDigits(b)} = \u061F`;
  }
  const nonce = toHex(rand.slice(3, 12));
  const answerHash = await sha256Hex(`${nonce}:${String(answer)}`);
  const ipHash = await sha256Hex(`ip:${clientIp || "unknown"}:${secret.slice(0, 8)}`);
  const payload = {
    nonce,
    iatMs: nowMs,
    expMs: nowMs + ttlSeconds * 1e3,
    answerHash,
    ipHash
  };
  const payloadB64 = toBase64Url(textEncoder.encode(JSON.stringify(payload)));
  const key = await importHmacKey(secret);
  const sig = new Uint8Array(await globalThis.crypto.subtle.sign("HMAC", key, textEncoder.encode(payloadB64)));
  const sigB64 = toBase64Url(sig);
  return {
    challengeToken: `${payloadB64}.${sigB64}`,
    promptText: `\u062D\u0627\u0635\u0644 \u0639\u0628\u0627\u0631\u062A ${expr}`,
    svgMarkup: buildCaptchaSvgMarkup(expr, rand),
    expiresInSeconds: ttlSeconds
  };
}
async function verifyBotChallenge(input) {
  const nowMs = input.nowMs ?? Date.now();
  const minElapsedMs = input.minElapsedMs ?? 1200;
  if (typeof input.honeypot === "string" && input.honeypot.trim().length > 0) {
    return {
      ok: false,
      botSuspected: true,
      reason: "honeypot_trap",
      error: "\u0631\u0641\u062A\u0627\u0631 \u062E\u0648\u062F\u06A9\u0627\u0631 \u0631\u0628\u0627\u062A \u0634\u0646\u0627\u0633\u0627\u06CC\u06CC \u0634\u062F \u0648 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0645\u0633\u062F\u0648\u062F \u06AF\u0631\u062F\u06CC\u062F."
    };
  }
  if (!input.challengeToken || !input.secret) {
    return {
      ok: false,
      botSuspected: true,
      reason: "missing_challenge",
      error: "\u062A\u0648\u06A9\u0646 \u06A9\u067E\u0686\u0627\u06CC \u0627\u0645\u0646\u06CC\u062A\u06CC \u0627\u0631\u0633\u0627\u0644 \u0646\u0634\u062F\u0647 \u0627\u0633\u062A."
    };
  }
  const parts = input.challengeToken.split(".");
  if (parts.length !== 2) {
    return {
      ok: false,
      botSuspected: true,
      reason: "malformed_challenge",
      error: "\u06A9\u062F \u0686\u0627\u0644\u0634 \u0627\u0645\u0646\u06CC\u062A\u06CC \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A."
    };
  }
  const [payloadB64, sigB64] = parts;
  try {
    const key = await importHmacKey(input.secret);
    const sigBytes = fromBase64Url(sigB64);
    const expectedSig = new Uint8Array(
      await globalThis.crypto.subtle.sign("HMAC", key, textEncoder.encode(payloadB64))
    );
    if (!constantTimeEqualBytes(sigBytes, expectedSig)) {
      return {
        ok: false,
        botSuspected: true,
        reason: "invalid_challenge_signature",
        error: "\u0627\u0645\u0636\u0627\u06CC \u06A9\u062F \u0627\u0645\u0646\u06CC\u062A\u06CC \u0645\u0639\u062A\u0628\u0631 \u0646\u06CC\u0633\u062A."
      };
    }
    const payload = JSON.parse(textDecoder.decode(fromBase64Url(payloadB64)));
    if (typeof payload.nonce !== "string" || typeof payload.iatMs !== "number" || typeof payload.expMs !== "number" || typeof payload.answerHash !== "string" || typeof payload.ipHash !== "string") {
      return {
        ok: false,
        botSuspected: true,
        reason: "corrupted_challenge",
        error: "\u0633\u0627\u062E\u062A\u0627\u0631 \u0686\u0627\u0644\u0634 \u0627\u0645\u0646\u06CC\u062A\u06CC \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A."
      };
    }
    if (payload.expMs <= nowMs) {
      return {
        ok: false,
        botSuspected: false,
        reason: "expired_challenge",
        error: "\u06A9\u062F \u0627\u0645\u0646\u06CC\u062A\u06CC \u0645\u0646\u0642\u0636\u06CC \u0634\u062F\u0647 \u0627\u0633\u062A. \u0644\u0637\u0641\u0627\u064B \u06A9\u062F \u062C\u062F\u06CC\u062F \u062F\u0631\u06CC\u0627\u0641\u062A \u06A9\u0646\u06CC\u062F."
      };
    }
    const expectedIpHash = await sha256Hex(`ip:${input.clientIp || "unknown"}:${input.secret.slice(0, 8)}`);
    if (!constantTimeEqualText(payload.ipHash, expectedIpHash)) {
      return {
        ok: false,
        botSuspected: true,
        reason: "ip_mismatch_challenge",
        error: "\u062A\u0637\u0627\u0628\u0642 IP \u062F\u0631 \u0628\u0631\u0631\u0633\u06CC \u0636\u062F\u0631\u0628\u0627\u062A \u0631\u062F \u0634\u062F. \u0644\u0637\u0641\u0627\u064B \u06A9\u062F \u0627\u0645\u0646\u06CC\u062A\u06CC \u062C\u062F\u06CC\u062F \u062F\u0631\u06CC\u0627\u0641\u062A \u06A9\u0646\u06CC\u062F."
      };
    }
    if (Array.isArray(input.usedNonces) && input.usedNonces.includes(payload.nonce)) {
      return {
        ok: false,
        botSuspected: true,
        reason: "replayed_challenge",
        error: "\u0627\u0632 \u0627\u06CC\u0646 \u06A9\u062F \u0627\u0645\u0646\u06CC\u062A\u06CC \u0642\u0628\u0644\u0627\u064B \u0627\u0633\u062A\u0641\u0627\u062F\u0647 \u0634\u062F\u0647 \u0627\u0633\u062A. \u0644\u0637\u0641\u0627\u064B \u06A9\u062F \u062C\u062F\u06CC\u062F \u0628\u06AF\u06CC\u0631\u06CC\u062F."
      };
    }
    if (nowMs - payload.iatMs < minElapsedMs) {
      return {
        ok: false,
        botSuspected: true,
        reason: "fast_bot_submission",
        error: "\u0627\u0631\u0633\u0627\u0644 \u0628\u06CC\u0634 \u0627\u0632 \u062D\u062F \u0633\u0631\u06CC\u0639 \u0641\u0631\u0645 \u0628\u0647 \u0639\u0646\u0648\u0627\u0646 \u0631\u0641\u062A\u0627\u0631 \u0631\u0628\u0627\u062A \u062A\u0634\u062E\u06CC\u0635 \u062F\u0627\u062F\u0647 \u0634\u062F."
      };
    }
    const normalizedAnswer = normalizeChallengeDigits(input.captchaAnswer);
    if (!normalizedAnswer) {
      return {
        ok: false,
        botSuspected: false,
        reason: "empty_captcha",
        error: "\u067E\u0627\u0633\u062E \u067E\u0631\u0633\u0634 \u0627\u0645\u0646\u06CC\u062A\u06CC \u0636\u062F\u0631\u0628\u0627\u062A \u0631\u0627 \u0648\u0627\u0631\u062F \u0646\u0645\u0627\u06CC\u06CC\u062F."
      };
    }
    const candidateHash = await sha256Hex(`${payload.nonce}:${normalizedAnswer}`);
    if (!constantTimeEqualText(candidateHash, payload.answerHash)) {
      return {
        ok: false,
        botSuspected: false,
        reason: "wrong_captcha",
        error: "\u067E\u0627\u0633\u062E \u067E\u0631\u0633\u0634 \u0627\u0645\u0646\u06CC\u062A\u06CC \u0646\u0627\u062F\u0631\u0633\u062A \u0627\u0633\u062A."
      };
    }
    return { ok: true, nonce: payload.nonce };
  } catch {
    return {
      ok: false,
      botSuspected: true,
      reason: "challenge_parse_error",
      error: "\u0628\u0631\u0631\u0633\u06CC \u0627\u0645\u0646\u06CC\u062A\u06CC \u0636\u062F\u0631\u0628\u0627\u062A \u0628\u0627 \u062E\u0637\u0627 \u0645\u0648\u0627\u062C\u0647 \u0634\u062F."
    };
  }
}
function isIpLocked(ipBlocks, ip, nowMs = Date.now()) {
  if (!ipBlocks || !ip) return { locked: false };
  const rec = ipBlocks[ip];
  if (!rec) return { locked: false };
  if (rec.lockedUntilMs > nowMs) {
    return {
      locked: true,
      record: rec,
      retryAfterSeconds: Math.max(1, Math.ceil((rec.lockedUntilMs - nowMs) / 1e3))
    };
  }
  return { locked: false };
}
function listActiveIpLocks(ipBlocks, nowMs = Date.now()) {
  if (!ipBlocks) return [];
  return Object.values(ipBlocks).filter((rec) => rec.lockedUntilMs > nowMs).sort((a, b) => b.lockedUntilMs - a.lockedUntilMs);
}
function recordUnauthorizedSecurityEvent(params) {
  const nowMs = params.nowMs ?? Date.now();
  const maxAttempts = Math.max(1, Math.min(20, params.maxFailedAttempts ?? 3));
  const banDurationMs = Math.max(1, Math.min(1440, params.ipBanMinutes ?? 30)) * 60 * 1e3;
  const prev = params.rateLimits[params.ip];
  const nextState = params.immediateLock ? { failedCount: (prev?.failedCount ?? 0) + 1, lockedUntilMs: nowMs + banDurationMs } : nextFailedRateLimitState(prev, nowMs, maxAttempts, banDurationMs);
  params.rateLimits[params.ip] = nextState;
  const lockedNow = nextState.lockedUntilMs > nowMs;
  const nowIso = new Date(nowMs).toISOString();
  if (lockedNow) {
    params.ipBlocks[params.ip] = {
      ip: params.ip,
      reason: params.detail,
      blockedAtIso: nowIso,
      lockedUntilMs: nextState.lockedUntilMs,
      attemptCount: nextState.failedCount,
      source: "auto"
    };
  }
  const rand = new Uint8Array(3);
  globalThis.crypto.getRandomValues(rand);
  const incident = {
    id: `inc-${nowMs}-${toHex(rand)}`,
    severity: params.immediateLock || lockedNow ? "critical" : params.type === "bot_detected" ? "high" : "medium",
    type: lockedNow && params.type !== "bot_detected" ? "ip_locked" : params.type,
    ip: params.ip,
    userAgent: (params.userAgent || "\u0646\u0627\u0645\u0634\u062E\u0635").slice(0, 140),
    detail: lockedNow ? `${params.detail} (IP \u0628\u0647 \u0645\u062F\u062A ${Math.round(banDurationMs / 6e4)} \u062F\u0642\u06CC\u0642\u0647 \u0642\u0641\u0644 \u0634\u062F)` : params.detail,
    timestampIso: nowIso,
    lockedUntilIso: lockedNow ? new Date(nextState.lockedUntilMs).toISOString() : void 0,
    attemptCount: nextState.failedCount,
    status: "unread"
  };
  params.incidents.unshift(incident);
  if (params.incidents.length > 80) {
    params.incidents.length = 80;
  }
  return {
    lockedNow,
    lockedUntilMs: nextState.lockedUntilMs,
    attemptCount: nextState.failedCount,
    incident
  };
}
var BOT_REASON_FA = {
  honeypot_trap: "\u062A\u0644\u0647 \u062E\u0648\u062F\u06A9\u0627\u0631 \u0631\u0628\u0627\u062A (\u067E\u0631 \u0634\u062F\u0646 \u0641\u06CC\u0644\u062F \u067E\u0646\u0647\u0627\u0646)",
  fast_bot_submission: "\u0627\u0631\u0633\u0627\u0644 \u063A\u06CC\u0631\u0639\u0627\u062F\u06CC \u0648 \u0628\u06CC\u0634 \u0627\u0632 \u062D\u062F \u0633\u0631\u06CC\u0639 \u0631\u0628\u0627\u062A",
  ip_mismatch_challenge: "\u0639\u062F\u0645 \u062A\u0637\u0627\u0628\u0642 \u0646\u0634\u0627\u0646\u06CC IP \u0628\u0627 \u0686\u0627\u0644\u0634 \u0627\u0645\u0646\u06CC\u062A\u06CC",
  replayed_challenge: "\u062A\u0644\u0627\u0634 \u0628\u0631\u0627\u06CC \u0627\u0633\u062A\u0641\u0627\u062F\u0647 \u0645\u062C\u062F\u062F \u0627\u0632 \u06A9\u062F \u0627\u0645\u0646\u06CC\u062A\u06CC \u0642\u0628\u0644\u06CC",
  invalid_challenge_signature: "\u0627\u0645\u0636\u0627\u06CC \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u062F\u0631 \u062A\u0648\u06A9\u0646 \u0636\u062F\u0631\u0628\u0627\u062A",
  malformed_challenge: "\u0633\u0627\u062E\u062A\u0627\u0631 \u062F\u0633\u062A\u06A9\u0627\u0631\u06CC\u200C\u0634\u062F\u0647 \u0686\u0627\u0644\u0634 \u0627\u0645\u0646\u06CC\u062A\u06CC",
  corrupted_challenge: "\u0627\u0637\u0644\u0627\u0639\u0627\u062A \u0646\u0627\u0642\u0635 \u062F\u0631 \u062A\u0648\u06A9\u0646 \u0686\u0627\u0644\u0634",
  missing_challenge: "\u0646\u0628\u0648\u062F \u062A\u0648\u06A9\u0646 \u0686\u0627\u0644\u0634 \u0627\u0645\u0646\u06CC\u062A\u06CC",
  expired_challenge: "\u0627\u0646\u0642\u0636\u0627\u06CC \u0632\u0645\u0627\u0646 \u06A9\u062F \u0627\u0645\u0646\u06CC\u062A\u06CC",
  empty_captcha: "\u062E\u0627\u0644\u06CC \u0628\u0648\u062F\u0646 \u067E\u0627\u0633\u062E \u067E\u0631\u0633\u0634 \u0627\u0645\u0646\u06CC\u062A\u06CC",
  wrong_captcha: "\u067E\u0627\u0633\u062E \u0646\u0627\u062F\u0631\u0633\u062A \u0628\u0647 \u067E\u0631\u0633\u0634 \u0636\u062F\u0631\u0628\u0627\u062A",
  challenge_parse_error: "\u062E\u0637\u0627 \u062F\u0631 \u067E\u0631\u062F\u0627\u0632\u0634 \u0686\u0627\u0644\u0634 \u0627\u0645\u0646\u06CC\u062A\u06CC"
};
function formatBotReasonFa(reason) {
  return BOT_REASON_FA[reason] ?? "\u0631\u0641\u062A\u0627\u0631 \u0645\u0634\u06A9\u0648\u06A9 \u062F\u0631 \u0627\u062D\u0631\u0627\u0632 \u0647\u0648\u06CC\u062A";
}

// src/utils/pdfBuilder.ts
function escapePdfText(input) {
  return input.replace(/[^\x20-\x7E]/g, " ").replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)").replace(/\s+/g, " ").trim();
}
var PUBLICATION_ASCII_TITLES = {
  "pub-1": {
    title: "Sangar-e Mahalleh Monthly \u2014 Issue 14 (Azar 1405)",
    subtitle: "Shahid Dastgheib Basij Resistance Base \u2014 Kangavar",
    summary: [
      "Special Issue: Community Jehadi & Cultural Activities",
      "1. Autumn 1405 Momenaneh Aid Distribution Report (120 Households)",
      "2. Shahid Dastgheib Cultural Library New Collection (300+ Books)",
      "3. Winter Salehin Educational Circles Schedule & Skill Workshops",
      "Contact: Kangavar, Shahid Dastgheib Neighborhood | Tel: 083-48223100"
    ]
  },
  "pub-2": {
    title: "Yadnameh Shohada-ye Mahalleh Dastgheib \u2014 Vol. 6",
    subtitle: "Shahid Dastgheib Basij Resistance Base \u2014 Kangavar",
    summary: [
      "Biographies and Spiritual Testaments of Neighborhood Martyrs",
      "1. Historical Archive & Oral Memoirs of Kangavar Veterans",
      "2. Selected Ethical Guidance and Testaments for Youth",
      "3. Map and Guide to Martyrs Memorial Sites in Kangavar",
      "Contact: Kangavar, Shahid Dastgheib Neighborhood | Tel: 083-48223100"
    ]
  },
  "pub-3": {
    title: "Salehin Circles Educational Guide \u2014 Autumn/Winter 1405",
    subtitle: "Shahid Dastgheib Basij Resistance Base \u2014 Kangavar",
    summary: [
      "Curriculum & Mentorship Handbook for Cultural Instructors",
      "1. Weekly Ethical and Insightful Discussion Topics for Teens",
      "2. Framework for Neighborhood Reading Circles and One-Day Camps",
      "3. Progress Assessment and Family Counseling Guidelines",
      "Contact: Kangavar, Shahid Dastgheib Neighborhood | Tel: 083-48223100"
    ]
  }
};
function buildPublicationPdfBytes(publication) {
  const asciiMeta = PUBLICATION_ASCII_TITLES[publication.id] ?? {
    title: escapePdfText(publication.pdfFileName.replace(".pdf", "")),
    subtitle: "Shahid Dastgheib Basij Resistance Base \u2014 Kangavar",
    summary: [
      `Pages: ${publication.pages}`,
      "Official Institutional Digital Archive Release"
    ]
  };
  const lines = [
    "BT",
    "/F1 16 Tf",
    "54 740 Td",
    `(${escapePdfText(asciiMeta.title)}) Tj`,
    "/F1 11 Tf",
    "0 -24 Td",
    `(${escapePdfText(asciiMeta.subtitle)}) Tj`,
    "0 -18 Td",
    "(----------------------------------------------------------------------) Tj"
  ];
  for (const line of asciiMeta.summary) {
    lines.push("0 -22 Td");
    lines.push(`(${escapePdfText(line)}) Tj`);
  }
  lines.push("0 -32 Td");
  lines.push(`(Archive ID: ${escapePdfText(publication.id)} | Pages: ${publication.pages} | Kangavar Base Portal) Tj`);
  lines.push("ET");
  const streamContent = lines.join("\n");
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj
<< /Length ${streamContent.length} >>
stream
${streamContent}
endstream
endobj
`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n"
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefOffset = pdf.length;
  pdf += `xref
0 ${objects.length + 1}
`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n 
`;
  }
  pdf += `trailer
<< /Size ${objects.length + 1} /Root 1 0 R >>
startxref
${xrefOffset}
%%EOF
`;
  return new TextEncoder().encode(pdf);
}

// src/utils/corsLogic.ts
var DEFAULT_ALLOWED_ORIGINS = [
  "https://alireza123456w6w.github.io",
  "https://*.vercel.app",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://localhost:5173",
  "http://127.0.0.1:5173"
];
function normalizeOrigin(value) {
  return value.trim().replace(/\/+$/, "").toLowerCase();
}
function parseAllowedOriginPatterns(configured = "") {
  const fromEnv = configured.split(",").map((item) => normalizeOrigin(item)).filter((item) => Boolean(item) && item !== "*");
  return Array.from(/* @__PURE__ */ new Set([...fromEnv, ...DEFAULT_ALLOWED_ORIGINS.map(normalizeOrigin)]));
}
function matchesOriginPattern(origin, pattern) {
  const cleanOrigin = normalizeOrigin(origin);
  const cleanPattern = normalizeOrigin(pattern);
  if (!cleanOrigin || !cleanPattern) return false;
  if (cleanPattern === cleanOrigin) return true;
  const wildcardMatch = cleanPattern.match(/^(https?):\/\/\*\.([a-z0-9.-]+)$/);
  if (!wildcardMatch) return false;
  const [, scheme, suffix] = wildcardMatch;
  let parsed;
  try {
    parsed = new URL(cleanOrigin);
  } catch {
    return false;
  }
  if (parsed.protocol !== `${scheme}:` || parsed.port) {
    return false;
  }
  const host = parsed.hostname.toLowerCase();
  return host.length > suffix.length + 1 && host.endsWith(`.${suffix}`);
}
function isAllowedPortalOrigin(origin, configured = "", requestOrigin = "") {
  const cleanOrigin = normalizeOrigin(origin);
  if (!cleanOrigin) return true;
  if (requestOrigin && cleanOrigin === normalizeOrigin(requestOrigin)) {
    return true;
  }
  const patterns = parseAllowedOriginPatterns(configured);
  return patterns.some((pattern) => matchesOriginPattern(cleanOrigin, pattern));
}

// worker/index.ts
var memoryRequests = new Map(
  SEED_SERVICE_REQUESTS.map((item) => [item.trackingCode.toUpperCase(), item])
);
var memoryNews = [...INITIAL_NEWS];
var memoryNotices = [...INITIAL_NOTICES];
var memoryMultimedia = {
  photos: [...INITIAL_PHOTO_REPORTS],
  videos: [...INITIAL_VIDEO_REPORTS],
  audio: [...INITIAL_AUDIO_TRACKS],
  publications: [...INITIAL_PUBLICATIONS]
};
var memoryVisibility = {
  hiddenNewsIds: [],
  pinnedNewsIds: [],
  hiddenNoticeIds: []
};
var memorySettings = { ...INITIAL_PORTAL_SETTINGS };
var memoryAuditLogs = [];
var memoryMedia = /* @__PURE__ */ new Map();
var memoryAuth = {
  rateLimits: {},
  ipBlocks: {},
  incidents: [],
  usedChallengeNonces: [],
  revokedJtis: []
};
var ephemeralSigningSecret = "";
function publicCorsHeaders(request, env) {
  const rawOrigin = request.headers.get("Origin")?.trim() ?? "";
  const cleanOrigin = normalizeOrigin(rawOrigin);
  const configured = (env.ALLOWED_ORIGIN || "").split(",").map((o) => o.trim()).filter(Boolean);
  let allowOrigin = "*";
  if (configured.length > 0 && !configured.includes("*")) {
    const reqOrigin = new URL(request.url).origin;
    if (cleanOrigin && isAllowedPortalOrigin(cleanOrigin, env.ALLOWED_ORIGIN || "", reqOrigin)) {
      allowOrigin = rawOrigin.replace(/\/+$/, "");
    } else {
      allowOrigin = "https://alireza123456w6w.github.io";
    }
  }
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin"
  };
}
function adminCorsHeaders(request, env) {
  const rawOrigin = request.headers.get("Origin")?.trim() ?? "";
  const reqOrigin = new URL(request.url).origin;
  const headers = {
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    Vary: "Origin"
  };
  if (rawOrigin && isAllowedPortalOrigin(rawOrigin, env.ALLOWED_ORIGIN || "", reqOrigin)) {
    headers["Access-Control-Allow-Origin"] = rawOrigin.replace(/\/+$/, "");
  }
  return headers;
}
function isOriginAllowedForAdmin(request, env) {
  const origin = request.headers.get("Origin")?.trim() ?? "";
  if (!origin) return true;
  const reqOrigin = new URL(request.url).origin;
  return isAllowedPortalOrigin(origin, env.ALLOWED_ORIGIN || "", reqOrigin);
}
function jsonResponse(data, status = 200, headersMap = {}, cacheSeconds = 0) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
    ...headersMap
  };
  if (cacheSeconds > 0) {
    headers["Cache-Control"] = `public, max-age=${cacheSeconds}`;
  } else {
    headers["Cache-Control"] = "no-store";
  }
  return new Response(JSON.stringify(data), { status, headers });
}
async function checkD1Connected(env) {
  if (!env.DB) return false;
  try {
    const row = await env.DB.prepare("SELECT 1 AS ok").first();
    return Number(row?.ok) === 1;
  } catch {
    return false;
  }
}
async function getKvValue(env, key) {
  if (env.DB) {
    try {
      const row = await env.DB.prepare("SELECT value_json FROM portal_kv_store WHERE key = ? LIMIT 1").bind(key).first();
      if (row?.value_json) {
        return JSON.parse(row.value_json);
      }
    } catch {
    }
  }
  if (env.PORTAL_KV) {
    const raw = await env.PORTAL_KV.get(key);
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch {
        return null;
      }
    }
  }
  return null;
}
async function setKvValue(env, key, value) {
  const json = JSON.stringify(value);
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  if (env.DB) {
    await env.DB.prepare(
      `INSERT INTO portal_kv_store (key, value_json, updated_at_iso)
       VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at_iso = excluded.updated_at_iso`
    ).bind(key, json, nowIso).run();
  }
  if (env.PORTAL_KV) {
    await env.PORTAL_KV.put(key, json);
  }
}
async function getSigningSecret(env) {
  const envSecret = env.ADMIN_TOKEN_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) return envSecret;
  const stored = await getKvValue(env, "internal_jwt_secret");
  if (stored?.secret) return stored.secret;
  if (!ephemeralSigningSecret) {
    ephemeralSigningSecret = generateRandomSecretHex(32);
    if (env.DB || env.PORTAL_KV) {
      try {
        await setKvValue(env, "internal_jwt_secret", { secret: ephemeralSigningSecret });
      } catch {
      }
    }
  }
  return ephemeralSigningSecret;
}
async function loadAuthState(env) {
  const stored = await getKvValue(env, "admin_auth");
  if (stored) {
    return {
      passwordHash: stored.passwordHash,
      rateLimits: stored.rateLimits ?? {},
      ipBlocks: stored.ipBlocks ?? {},
      incidents: Array.isArray(stored.incidents) ? stored.incidents.slice(0, 80) : [],
      usedChallengeNonces: Array.isArray(stored.usedChallengeNonces) ? stored.usedChallengeNonces.slice(-100) : [],
      revokedJtis: Array.isArray(stored.revokedJtis) ? stored.revokedJtis.slice(-50) : []
    };
  }
  return memoryAuth;
}
async function saveAuthState(env, state) {
  memoryAuth = state;
  if (env.DB || env.PORTAL_KV) {
    try {
      await setKvValue(env, "admin_auth", state);
    } catch {
    }
  }
}
async function getVisibilityFlags(env) {
  const stored = await getKvValue(env, "portal_visibility");
  if (stored) {
    return {
      hiddenNewsIds: Array.isArray(stored.hiddenNewsIds) ? stored.hiddenNewsIds : [],
      pinnedNewsIds: Array.isArray(stored.pinnedNewsIds) ? stored.pinnedNewsIds : [],
      hiddenNoticeIds: Array.isArray(stored.hiddenNoticeIds) ? stored.hiddenNoticeIds : []
    };
  }
  return memoryVisibility;
}
async function saveVisibilityFlags(env, flags) {
  memoryVisibility = flags;
  if (env.DB || env.PORTAL_KV) {
    try {
      await setKvValue(env, "portal_visibility", flags);
    } catch {
    }
  }
}
async function getMultimedia(env) {
  const stored = await getKvValue(env, "portal_multimedia");
  if (stored) {
    return {
      photos: Array.isArray(stored.photos) ? stored.photos : [...INITIAL_PHOTO_REPORTS],
      videos: Array.isArray(stored.videos) ? stored.videos : [...INITIAL_VIDEO_REPORTS],
      audio: Array.isArray(stored.audio) ? stored.audio : [...INITIAL_AUDIO_TRACKS],
      publications: Array.isArray(stored.publications) ? stored.publications : [...INITIAL_PUBLICATIONS]
    };
  }
  return memoryMultimedia;
}
async function saveMultimedia(env, dataset) {
  memoryMultimedia = dataset;
  if (env.DB || env.PORTAL_KV) {
    await setKvValue(env, "portal_multimedia", dataset);
  }
}
async function appendAuditLog(env, action, detail, actor = "\u0645\u062F\u06CC\u0631 \u067E\u0627\u06CC\u06AF\u0627\u0647") {
  const entry = {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    action,
    detail,
    actor,
    timestampIso: (/* @__PURE__ */ new Date()).toISOString()
  };
  memoryAuditLogs = [entry, ...memoryAuditLogs].slice(0, 40);
  if (env.DB) {
    try {
      await env.DB.prepare(
        `INSERT INTO admin_audit_logs (id, action, detail, actor, timestamp_iso) VALUES (?, ?, ?, ?, ?)`
      ).bind(entry.id, entry.action, entry.detail, entry.actor, entry.timestampIso).run();
    } catch {
    }
  }
}
async function listAuditLogs(env) {
  if (env.DB) {
    try {
      const res = await env.DB.prepare(
        `SELECT id, action, detail, actor, timestamp_iso FROM admin_audit_logs ORDER BY timestamp_iso DESC LIMIT 30`
      ).all();
      if (res.results.length) {
        return res.results.map((r) => ({
          id: String(r.id),
          action: String(r.action),
          detail: String(r.detail),
          actor: String(r.actor),
          timestampIso: String(r.timestamp_iso)
        }));
      }
    } catch {
    }
  }
  return memoryAuditLogs;
}
async function getSettings(env) {
  const stored = await getKvValue(env, "portal_settings");
  return stored ? { ...INITIAL_PORTAL_SETTINGS, ...stored } : memorySettings;
}
async function saveSettings(env, settings) {
  memorySettings = settings;
  await setKvValue(env, "portal_settings", settings);
}
async function touchPortalContentTimestamp(env) {
  const current = await getSettings(env);
  const stamped = stampNowUpdateMetadata();
  const next = {
    ...current,
    currentDateJalali: stamped.currentDateJalali,
    updatedDateJalali: stamped.updatedDateJalali,
    updatedAtIso: stamped.updatedAtIso
  };
  await saveSettings(env, next);
  return next;
}
async function buildPublicSettingsForWorker(env, settings, auditLogs) {
  const baseSettings = settings ?? await getSettings(env);
  const logs = auditLogs ?? await listAuditLogs(env);
  const eff = resolveEffectiveUpdateInfo({
    updatedAtIso: baseSettings.updatedAtIso,
    updatedDateJalali: baseSettings.updatedDateJalali,
    auditTimestampsIso: logs.map((a) => a.timestampIso),
    fallbackIso: (/* @__PURE__ */ new Date()).toISOString()
  });
  return {
    ...baseSettings,
    currentDateJalali: getIranClockSnapshot().jalaliLong,
    updatedAtIso: eff.updatedAtIso,
    updatedDateJalali: eff.updatedDateJalali
  };
}
async function getNewsList(env) {
  const flags = await getVisibilityFlags(env);
  let items = memoryNews;
  if (env.DB) {
    try {
      const res = await env.DB.prepare(
        `SELECT id, date_jalali, category, category_label, title, summary, body_json, author, reading_minutes, img, alt, caption
         FROM news_articles ORDER BY sort_order ASC, updated_at_iso DESC`
      ).all();
      if (res.results.length > 0) {
        items = res.results.map((r) => ({
          id: String(r.id),
          date: String(r.date_jalali),
          category: String(r.category),
          categoryLabel: String(r.category_label),
          title: String(r.title),
          summary: String(r.summary),
          body: JSON.parse(String(r.body_json)),
          author: String(r.author),
          readingMinutes: Number(r.reading_minutes) || 3,
          img: String(r.img),
          alt: String(r.alt),
          caption: String(r.caption)
        }));
      }
    } catch {
    }
  }
  return items.map((item) => ({
    ...item,
    hidden: flags.hiddenNewsIds.includes(item.id) || Boolean(item.hidden),
    pinned: flags.pinnedNewsIds.includes(item.id) || Boolean(item.pinned)
  }));
}
async function ensureNewsSeededInDb(env) {
  if (!env.DB) return;
  const countRow = await env.DB.prepare("SELECT COUNT(*) AS cnt FROM news_articles").first();
  if ((countRow?.cnt ?? 0) === 0) {
    for (let i = 0; i < INITIAL_NEWS.length; i++) {
      const n = INITIAL_NEWS[i];
      await env.DB.prepare(
        `INSERT OR IGNORE INTO news_articles
         (id, date_jalali, category, category_label, title, summary, body_json, author, reading_minutes, img, alt, caption, sort_order, updated_at_iso)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        n.id,
        n.date,
        n.category,
        n.categoryLabel,
        n.title,
        n.summary,
        JSON.stringify(n.body),
        n.author,
        n.readingMinutes,
        n.img,
        n.alt,
        n.caption,
        i,
        (/* @__PURE__ */ new Date()).toISOString()
      ).run();
    }
  }
}
async function getNoticesList(env) {
  const flags = await getVisibilityFlags(env);
  let items = memoryNotices;
  if (env.DB) {
    try {
      const res = await env.DB.prepare(
        `SELECT id, badge_text, variant, date_jalali, title, summary, location, schedule, action_service_type, action_label
         FROM notices ORDER BY sort_order ASC, updated_at_iso DESC`
      ).all();
      if (res.results.length > 0) {
        items = res.results.map((r) => ({
          id: String(r.id),
          badgeText: String(r.badge_text),
          variant: String(r.variant),
          date: String(r.date_jalali),
          title: String(r.title),
          summary: String(r.summary),
          location: String(r.location),
          schedule: String(r.schedule),
          actionServiceType: r.action_service_type ? String(r.action_service_type) : void 0,
          actionLabel: r.action_label ? String(r.action_label) : void 0
        }));
      }
    } catch {
    }
  }
  return items.map((item) => ({
    ...item,
    hidden: flags.hiddenNoticeIds.includes(item.id) || Boolean(item.hidden)
  }));
}
async function ensureNoticesSeededInDb(env) {
  if (!env.DB) return;
  const countRow = await env.DB.prepare("SELECT COUNT(*) AS cnt FROM notices").first();
  if ((countRow?.cnt ?? 0) === 0) {
    for (let i = 0; i < INITIAL_NOTICES.length; i++) {
      const n = INITIAL_NOTICES[i];
      await env.DB.prepare(
        `INSERT OR IGNORE INTO notices
         (id, badge_text, variant, date_jalali, title, summary, location, schedule, action_service_type, action_label, sort_order, updated_at_iso)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        n.id,
        n.badgeText,
        n.variant,
        n.date,
        n.title,
        n.summary,
        n.location,
        n.schedule,
        n.actionServiceType ?? null,
        n.actionLabel ?? null,
        i,
        (/* @__PURE__ */ new Date()).toISOString()
      ).run();
    }
  }
}
async function saveServiceRequest(env, input) {
  const snap = getIranClockSnapshot();
  let trackingCode = generateRandomTrackingCode(String(snap.jalaliYear));
  for (let i = 0; i < 5; i++) {
    const existing = await findServiceRequest(env, trackingCode);
    if (!existing) break;
    trackingCode = generateRandomTrackingCode(String(snap.jalaliYear));
  }
  const meta = SERVICE_METADATA[input.serviceType];
  const record = {
    ...input,
    trackingCode,
    status: "pending",
    submittedAtJalali: snap.jalaliNumeric,
    createdAtIso: snap.iso,
    unitNote: meta.unitNote
  };
  memoryRequests.set(record.trackingCode.toUpperCase(), record);
  if (env.DB) {
    await env.DB.prepare(
      `INSERT INTO service_requests
       (tracking_code, service_type, full_name, phone, national_id, age_group, address, details, status, submitted_at_jalali, created_at_iso, unit_note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      record.trackingCode,
      record.serviceType,
      record.fullName,
      record.phone,
      record.nationalId ?? null,
      record.ageGroup ?? null,
      record.address ?? null,
      record.details,
      record.status,
      record.submittedAtJalali,
      record.createdAtIso,
      record.unitNote
    ).run();
  }
  if (env.PORTAL_KV) {
    await env.PORTAL_KV.put(`req:${record.trackingCode.toUpperCase()}`, JSON.stringify(record));
  }
  return record;
}
async function listServiceRequests(env) {
  if (env.DB) {
    try {
      const res = await env.DB.prepare(
        `SELECT tracking_code, service_type, full_name, phone, national_id, age_group, address, details, status, submitted_at_jalali, created_at_iso, unit_note
         FROM service_requests ORDER BY created_at_iso DESC LIMIT 100`
      ).all();
      return res.results.map((row) => ({
        trackingCode: String(row.tracking_code),
        serviceType: String(row.service_type),
        fullName: String(row.full_name),
        phone: String(row.phone),
        nationalId: row.national_id ? String(row.national_id) : void 0,
        ageGroup: row.age_group ? String(row.age_group) : void 0,
        address: row.address ? String(row.address) : void 0,
        details: String(row.details ?? ""),
        status: String(row.status),
        submittedAtJalali: String(row.submitted_at_jalali),
        createdAtIso: String(row.created_at_iso),
        unitNote: String(row.unit_note)
      }));
    } catch {
    }
  }
  return Array.from(memoryRequests.values()).sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
}
async function findServiceRequest(env, trackingCode) {
  const key = trackingCode.trim().toUpperCase();
  if (!key) return null;
  if (env.DB) {
    const row = await env.DB.prepare(
      `SELECT tracking_code, service_type, full_name, phone, national_id, age_group, address, details, status, submitted_at_jalali, created_at_iso, unit_note
       FROM service_requests WHERE UPPER(tracking_code) = ? LIMIT 1`
    ).bind(key).first();
    if (row) {
      return {
        trackingCode: String(row.tracking_code),
        serviceType: String(row.service_type),
        fullName: String(row.full_name),
        phone: String(row.phone),
        nationalId: row.national_id ? String(row.national_id) : void 0,
        ageGroup: row.age_group ? String(row.age_group) : void 0,
        address: row.address ? String(row.address) : void 0,
        details: String(row.details ?? ""),
        status: String(row.status),
        submittedAtJalali: String(row.submitted_at_jalali),
        createdAtIso: String(row.created_at_iso),
        unitNote: String(row.unit_note)
      };
    }
    return null;
  }
  if (env.PORTAL_KV) {
    const raw = await env.PORTAL_KV.get(`req:${key}`);
    if (raw) {
      return JSON.parse(raw);
    }
  }
  return memoryRequests.get(key) ?? null;
}
async function listMediaAssets(env) {
  if (env.DB) {
    try {
      const res = await env.DB.prepare(
        `SELECT key, url, content_type, size_bytes, uploaded_at_iso FROM media_assets ORDER BY uploaded_at_iso DESC LIMIT 50`
      ).all();
      return res.results.map((r) => ({
        key: String(r.key),
        url: String(r.url),
        contentType: String(r.content_type),
        sizeBytes: Number(r.size_bytes),
        uploadedAtIso: String(r.uploaded_at_iso)
      }));
    } catch {
      return [];
    }
  }
  return Array.from(memoryMedia.values()).map((item) => item.record);
}
function getClientKey(request) {
  return request.headers.get("CF-Connecting-IP")?.trim() || request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() || "global";
}
async function requireAdmin(request, env) {
  const headers = adminCorsHeaders(request, env);
  if (!isOriginAllowedForAdmin(request, env)) {
    return { ok: false, response: jsonResponse({ error: "\u0645\u0628\u062F\u0623 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0645\u062C\u0627\u0632 \u0646\u06CC\u0633\u062A." }, 403, headers) };
  }
  const clientIp = getClientKey(request);
  const authState = await loadAuthState(env);
  const lockCheck = isIpLocked(authState.ipBlocks, clientIp);
  if (lockCheck.locked) {
    return {
      ok: false,
      response: jsonResponse(
        {
          error: `\u0646\u0634\u0627\u0646\u06CC IP \u0634\u0645\u0627 \u0628\u0647 \u062F\u0644\u06CC\u0644 \u062A\u0644\u0627\u0634 \u063A\u06CC\u0631\u0645\u062C\u0627\u0632 \u062A\u0627 ${lockCheck.retryAfterSeconds} \u062B\u0627\u0646\u06CC\u0647 \u0645\u0633\u062F\u0648\u062F \u0627\u0633\u062A.`,
          retryAfterSeconds: lockCheck.retryAfterSeconds,
          lockedIp: true
        },
        423,
        headers
      )
    };
  }
  const authHeader = request.headers.get("Authorization") || "";
  if (!authHeader.startsWith("Bearer ")) {
    return {
      ok: false,
      response: jsonResponse({ error: "\u0627\u062D\u0631\u0627\u0632 \u0647\u0648\u06CC\u062A \u0645\u062F\u06CC\u0631\u06CC\u062A \u0627\u0646\u062C\u0627\u0645 \u0646\u0634\u062F\u0647 \u0627\u0633\u062A." }, 401, headers)
    };
  }
  const token = authHeader.slice(7).trim();
  const secret = await getSigningSecret(env);
  const payload = await verifyAdminToken(token, secret);
  if (!payload) {
    const settings = await getSettings(env);
    const evt = recordUnauthorizedSecurityEvent({
      ip: clientIp,
      userAgent: request.headers.get("User-Agent") || "",
      type: "token_tampering",
      detail: `\u0627\u0631\u0633\u0627\u0644 \u062A\u0648\u06A9\u0646 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u06CC\u0627 \u0645\u0646\u0642\u0636\u06CC \u0628\u0647 \u0645\u0633\u06CC\u0631 ${new URL(request.url).pathname}`,
      immediateLock: false,
      maxFailedAttempts: settings.maxFailedAttempts,
      ipBanMinutes: settings.ipBanMinutes,
      rateLimits: authState.rateLimits,
      ipBlocks: authState.ipBlocks,
      incidents: authState.incidents
    });
    await saveAuthState(env, authState);
    await appendAuditLog(env, "\u0647\u0634\u062F\u0627\u0631 \u0627\u0645\u0646\u06CC\u062A\u06CC \u062A\u0648\u06A9\u0646", evt.incident.detail, clientIp);
    return {
      ok: false,
      response: jsonResponse({ error: "\u0646\u0634\u0633\u062A \u0645\u062F\u06CC\u0631\u06CC\u062A \u0645\u0646\u0642\u0636\u06CC \u0634\u062F\u0647 \u06CC\u0627 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A." }, 401, headers)
    };
  }
  if (authState.revokedJtis.includes(payload.jti)) {
    return {
      ok: false,
      response: jsonResponse({ error: "\u0627\u06CC\u0646 \u0646\u0634\u0633\u062A \u0645\u062F\u06CC\u0631\u06CC\u062A \u0642\u0628\u0644\u0627\u064B \u0628\u0633\u062A\u0647 \u0634\u062F\u0647 \u0627\u0633\u062A." }, 401, headers)
    };
  }
  return { ok: true, jti: payload.jti };
}
function decodeBase64Bytes(base64) {
  const clean = base64.replace(/^data:[^;]+;base64,/, "");
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}
function encodeBase64Bytes(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}
var index_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const isAdminRoute = path.startsWith("/api/admin");
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: isAdminRoute ? adminCorsHeaders(request, env) : publicCorsHeaders(request, env)
      });
    }
    const pubHeaders = publicCorsHeaders(request, env);
    const admHeaders = adminCorsHeaders(request, env);
    if (request.method === "GET" && (path === "/" || path === "/api/health")) {
      return jsonResponse(
        {
          ok: true,
          service: "dast-gheyb-basij",
          title: "\u067E\u0627\u06CC\u06AF\u0627\u0647 \u0645\u0642\u0627\u0648\u0645\u062A \u0628\u0633\u06CC\u062C \u0634\u0647\u06CC\u062F \u062F\u0633\u062A\u063A\u06CC\u0628 \u06A9\u0646\u06AF\u0627\u0648\u0631",
          runtime: "cloudflare-workers",
          d1Bound: Boolean(env.DB),
          r2Bound: Boolean(env.MEDIA_BUCKET),
          endpoints: ["/api/health", "/api/portal", "/api/news", "/api/services", "/api/admin/status"]
        },
        200,
        pubHeaders
      );
    }
    if (request.method === "GET" && path.startsWith("/api/media/")) {
      const rawKey = decodeURIComponent(path.replace("/api/media/", "")).trim();
      const safeKey = sanitizeMediaFilename(rawKey);
      if (!safeKey || safeKey !== rawKey) {
        return jsonResponse({ error: "\u0646\u0627\u0645 \u0641\u0627\u06CC\u0644 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A." }, 400, pubHeaders);
      }
      if (env.MEDIA_BUCKET) {
        const obj = await env.MEDIA_BUCKET.get(safeKey);
        if (obj) {
          const buf = await obj.arrayBuffer();
          return new Response(buf, {
            status: 200,
            headers: {
              "Content-Type": obj.httpMetadata?.contentType || "image/jpeg",
              "Cache-Control": "public, max-age=86400",
              "X-Content-Type-Options": "nosniff",
              ...pubHeaders
            }
          });
        }
      }
      if (env.DB) {
        const row = await env.DB.prepare(
          `SELECT content_type, fallback_base64 FROM media_assets WHERE key = ? LIMIT 1`
        ).bind(safeKey).first();
        if (row?.fallback_base64) {
          const bytes = decodeBase64Bytes(row.fallback_base64);
          return new Response(bytes.slice().buffer, {
            status: 200,
            headers: {
              "Content-Type": row.content_type || "image/jpeg",
              "Cache-Control": "public, max-age=86400",
              "X-Content-Type-Options": "nosniff",
              ...pubHeaders
            }
          });
        }
      }
      const mem = memoryMedia.get(safeKey);
      if (mem) {
        return new Response(mem.bytes.slice().buffer, {
          status: 200,
          headers: {
            "Content-Type": mem.record.contentType,
            "X-Content-Type-Options": "nosniff",
            ...pubHeaders
          }
        });
      }
      return jsonResponse({ error: "\u0641\u0627\u06CC\u0644 \u062F\u0631\u062E\u0648\u0627\u0633\u062A\u06CC \u06CC\u0627\u0641\u062A \u0646\u0634\u062F." }, 404, pubHeaders);
    }
    if (request.method === "GET" && path === "/api/portal") {
      const dbConnected = await checkD1Connected(env);
      if (!dbConnected) {
        return jsonResponse(
          {
            dbConnected: false,
            slides: [],
            notices: [],
            news: [],
            settings: INITIAL_PORTAL_SETTINGS,
            multimedia: { photos: [], videos: [], audio: [], publications: [] }
          },
          200,
          pubHeaders,
          0
        );
      }
      const [news, notices, settings, multimedia, auditLogs] = await Promise.all([
        getNewsList(env),
        getNoticesList(env),
        getSettings(env),
        getMultimedia(env),
        listAuditLogs(env)
      ]);
      const publicSettings = await buildPublicSettingsForWorker(env, settings, auditLogs);
      const visibleNews = news.filter((n) => !n.hidden).sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
      const visibleNotices = notices.filter((n) => !n.hidden);
      const slides = buildHeroSlidesFromNews(visibleNews, publicSettings.featuredNewsIds);
      return jsonResponse(
        {
          dbConnected: true,
          slides,
          notices: visibleNotices,
          news: visibleNews,
          settings: publicSettings,
          multimedia
        },
        200,
        pubHeaders,
        15
      );
    }
    if (request.method === "GET" && path === "/api/news") {
      if (!await checkD1Connected(env)) {
        return jsonResponse({ dbConnected: false, items: [] }, 200, pubHeaders, 0);
      }
      const q = url.searchParams.get("q") ?? "";
      const category = url.searchParams.get("category") ?? "all";
      const news = (await getNewsList(env)).filter((n) => !n.hidden);
      return jsonResponse({ items: filterNews(news, { query: q, category }) }, 200, pubHeaders, 15);
    }
    if (request.method === "GET" && path.startsWith("/api/news/")) {
      if (!await checkD1Connected(env)) {
        return jsonResponse({ error: "\u067E\u0627\u06CC\u06AF\u0627\u0647 \u062F\u0627\u062F\u0647 \u0645\u062A\u0635\u0644 \u0646\u06CC\u0633\u062A." }, 503, pubHeaders);
      }
      const id = path.replace("/api/news/", "").trim();
      const news = await getNewsList(env);
      const article = news.find((item) => item.id === id && !item.hidden);
      if (!article) {
        return jsonResponse({ error: "\u062E\u0628\u0631 \u0645\u0648\u0631\u062F \u0646\u0638\u0631 \u06CC\u0627\u0641\u062A \u0646\u0634\u062F." }, 404, pubHeaders);
      }
      return jsonResponse({ item: article }, 200, pubHeaders, 15);
    }
    if (request.method === "GET" && path === "/api/notices") {
      if (!await checkD1Connected(env)) {
        return jsonResponse({ dbConnected: false, items: [] }, 200, pubHeaders, 0);
      }
      const notices = (await getNoticesList(env)).filter((n) => !n.hidden);
      return jsonResponse({ items: notices }, 200, pubHeaders, 15);
    }
    if (request.method === "GET" && path === "/api/multimedia") {
      if (!await checkD1Connected(env)) {
        return jsonResponse(
          { dbConnected: false, photos: [], videos: [], audio: [], publications: [] },
          200,
          pubHeaders,
          0
        );
      }
      return jsonResponse(await getMultimedia(env), 200, pubHeaders, 30);
    }
    if (request.method === "GET" && path.startsWith("/api/publications/") && path.endsWith("/pdf")) {
      const pubId = path.replace("/api/publications/", "").replace("/pdf", "").trim();
      const mm = await getMultimedia(env);
      const pub = mm.publications.find((item) => item.id === pubId);
      if (!pub) {
        return jsonResponse({ error: "\u0646\u0634\u0631\u06CC\u0647 \u062F\u0631\u062E\u0648\u0627\u0633\u062A\u06CC \u06CC\u0627\u0641\u062A \u0646\u0634\u062F." }, 404, pubHeaders);
      }
      const bytes = buildPublicationPdfBytes(pub);
      return new Response(bytes.slice().buffer, {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${pub.pdfFileName}"`,
          "Cache-Control": "public, max-age=3600",
          ...pubHeaders
        }
      });
    }
    if (request.method === "POST" && path === "/api/services") {
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: "\u0642\u0627\u0644\u0628 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A." }, 400, pubHeaders);
      }
      const validation = validateServiceSubmission(body);
      if (!validation.valid) {
        return jsonResponse(
          { error: "\u0627\u0637\u0644\u0627\u0639\u0627\u062A \u0641\u0631\u0645 \u0646\u0627\u0642\u0635 \u06CC\u0627 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.", errors: validation.errors },
          400,
          pubHeaders
        );
      }
      const created = await saveServiceRequest(env, validation.sanitized);
      return jsonResponse({ item: redactPublicServiceRecord(created) }, 201, pubHeaders);
    }
    if (request.method === "GET" && path.startsWith("/api/services/")) {
      const code = decodeURIComponent(path.replace("/api/services/", "")).trim();
      const found = await findServiceRequest(env, code);
      if (!found) {
        return jsonResponse({ error: "\u062F\u0631\u062E\u0648\u0627\u0633\u062A\u06CC \u0628\u0627 \u0627\u06CC\u0646 \u06A9\u062F \u0631\u0647\u06AF\u06CC\u0631\u06CC \u06CC\u0627\u0641\u062A \u0646\u0634\u062F." }, 404, pubHeaders);
      }
      return jsonResponse({ item: redactPublicServiceRecord(found) }, 200, pubHeaders);
    }
    if (request.method === "GET" && path === "/api/admin/status") {
      if (!isOriginAllowedForAdmin(request, env)) {
        return jsonResponse({ error: "\u0645\u0628\u062F\u0623 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0645\u062C\u0627\u0632 \u0646\u06CC\u0633\u062A." }, 403, admHeaders);
      }
      const envPass = env.ADMIN_PASSCODE?.trim();
      const authState = await loadAuthState(env);
      const clientIp = getClientKey(request);
      const lock = isIpLocked(authState.ipBlocks, clientIp);
      return jsonResponse(
        {
          initialized: Boolean(envPass || authState.passwordHash),
          envLocked: Boolean(envPass),
          rateLimitedSeconds: lock.locked ? lock.retryAfterSeconds : 0,
          lockedReason: lock.locked ? lock.record.reason : void 0,
          d1Bound: Boolean(env.DB),
          r2Bound: Boolean(env.MEDIA_BUCKET)
        },
        200,
        admHeaders
      );
    }
    if (request.method === "GET" && path === "/api/admin/challenge") {
      if (!isOriginAllowedForAdmin(request, env)) {
        return jsonResponse({ error: "\u0645\u0628\u062F\u0623 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0645\u062C\u0627\u0632 \u0646\u06CC\u0633\u062A." }, 403, admHeaders);
      }
      const clientIp = getClientKey(request);
      const authState = await loadAuthState(env);
      const lock = isIpLocked(authState.ipBlocks, clientIp);
      if (lock.locked) {
        return jsonResponse(
          {
            error: `\u0627\u06CC\u0646 IP \u0628\u0647 \u062F\u0644\u06CC\u0644 \u062A\u0644\u0627\u0634\u200C\u0647\u0627\u06CC \u0645\u0634\u06A9\u0648\u06A9 \u062A\u0627 ${lock.retryAfterSeconds} \u062B\u0627\u0646\u06CC\u0647 \u0645\u0633\u062F\u0648\u062F \u0627\u0633\u062A.`,
            retryAfterSeconds: lock.retryAfterSeconds
          },
          423,
          admHeaders
        );
      }
      const secret = await getSigningSecret(env);
      const challenge = await createBotChallenge(secret, clientIp);
      return jsonResponse(challenge, 200, admHeaders);
    }
    if (request.method === "POST" && path === "/api/admin/setup") {
      if (!isOriginAllowedForAdmin(request, env)) {
        return jsonResponse({ error: "\u0645\u0628\u062F\u0623 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0645\u062C\u0627\u0632 \u0646\u06CC\u0633\u062A." }, 403, admHeaders);
      }
      const envPass = env.ADMIN_PASSCODE?.trim();
      const authState = await loadAuthState(env);
      const clientIp = getClientKey(request);
      const userAgent = request.headers.get("User-Agent") || "";
      const lock = isIpLocked(authState.ipBlocks, clientIp);
      if (lock.locked) {
        return jsonResponse(
          {
            error: `\u0646\u0634\u0627\u0646\u06CC IP \u0634\u0645\u0627 \u062A\u0627 ${lock.retryAfterSeconds} \u062B\u0627\u0646\u06CC\u0647 \u0645\u0633\u062F\u0648\u062F \u0627\u0633\u062A.`,
            retryAfterSeconds: lock.retryAfterSeconds
          },
          423,
          admHeaders
        );
      }
      if (envPass || authState.passwordHash) {
        return jsonResponse(
          { error: "\u0631\u0645\u0632 \u0639\u0628\u0648\u0631 \u0645\u062F\u06CC\u0631\u06CC\u062A \u0642\u0628\u0644\u0627\u064B \u062A\u0646\u0638\u06CC\u0645 \u0634\u062F\u0647 \u0627\u0633\u062A \u0648 \u0627\u0645\u06A9\u0627\u0646 \u0628\u0627\u0632\u0646\u0634\u0627\u0646\u06CC \u0627\u0632 \u0627\u06CC\u0646 \u0645\u0633\u06CC\u0631 \u0648\u062C\u0648\u062F \u0646\u062F\u0627\u0631\u062F." },
          409,
          admHeaders
        );
      }
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: "\u0642\u0627\u0644\u0628 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A." }, 400, admHeaders);
      }
      const secret = await getSigningSecret(env);
      const settings = await getSettings(env);
      const botCheck = await verifyBotChallenge({
        challengeToken: String(body.challengeToken || ""),
        captchaAnswer: String(body.captchaAnswer || ""),
        honeypot: typeof body.honeypot === "string" ? body.honeypot : "",
        secret,
        clientIp,
        usedNonces: authState.usedChallengeNonces
      });
      if (!botCheck.ok) {
        const evt = recordUnauthorizedSecurityEvent({
          ip: clientIp,
          userAgent,
          type: "bot_detected",
          detail: `\u062A\u0644\u0627\u0634 \u0631\u0628\u0627\u062A/\u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u062F\u0631 \u0635\u0641\u062D\u0647 \u0631\u0627\u0647\u200C\u0627\u0646\u062F\u0627\u0632\u06CC: ${formatBotReasonFa(botCheck.reason)}`,
          immediateLock: botCheck.reason === "honeypot_trap",
          maxFailedAttempts: settings.maxFailedAttempts,
          ipBanMinutes: settings.ipBanMinutes,
          rateLimits: authState.rateLimits,
          ipBlocks: authState.ipBlocks,
          incidents: authState.incidents
        });
        await saveAuthState(env, authState);
        await appendAuditLog(env, "\u062A\u0634\u062E\u06CC\u0635 \u0631\u0628\u0627\u062A \u062F\u0631 \u0648\u0631\u0648\u062F", evt.incident.detail, clientIp);
        return jsonResponse(
          {
            error: botCheck.error,
            retryAfterSeconds: evt.lockedNow ? Math.max(1, Math.ceil((evt.lockedUntilMs - Date.now()) / 1e3)) : 0
          },
          evt.lockedNow ? 423 : 400,
          admHeaders
        );
      }
      const check = validateAdminPasswordStrength(body.password ?? "");
      if (!check.valid) {
        return jsonResponse({ error: check.error }, 400, admHeaders);
      }
      const passwordHash = await hashPassword(body.password);
      await saveAuthState(env, {
        ...authState,
        passwordHash,
        usedChallengeNonces: [...authState.usedChallengeNonces, botCheck.nonce].slice(-100)
      });
      await appendAuditLog(env, "\u0631\u0627\u0647\u200C\u0627\u0646\u062F\u0627\u0632\u06CC \u0627\u0645\u0646\u06CC\u062A \u0645\u062F\u06CC\u0631\u06CC\u062A", `\u0631\u0645\u0632 \u0639\u0628\u0648\u0631 \u0627\u0635\u0644\u06CC \u062B\u0628\u062A \u0648 \u0642\u0641\u0644 \u0634\u062F (${clientIp})`);
      const { token, payload } = await signAdminToken(secret, 3600);
      return jsonResponse({ token, expiresAt: payload.exp }, 201, admHeaders);
    }
    if (request.method === "POST" && path === "/api/admin/login") {
      if (!isOriginAllowedForAdmin(request, env)) {
        return jsonResponse({ error: "\u0645\u0628\u062F\u0623 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0645\u062C\u0627\u0632 \u0646\u06CC\u0633\u062A." }, 403, admHeaders);
      }
      const authState = await loadAuthState(env);
      const settings = await getSettings(env);
      const clientIp = getClientKey(request);
      const userAgent = request.headers.get("User-Agent") || "";
      const lock = isIpLocked(authState.ipBlocks, clientIp);
      if (lock.locked) {
        return jsonResponse(
          {
            error: `\u0627\u06CC\u0646 IP \u0628\u0647 \u062F\u0644\u06CC\u0644 \u062A\u0644\u0627\u0634 \u063A\u06CC\u0631\u0645\u062C\u0627\u0632 \u062A\u0627 ${lock.retryAfterSeconds} \u062B\u0627\u0646\u06CC\u0647 \u0642\u0641\u0644 \u0634\u062F\u0647 \u0627\u0633\u062A.`,
            retryAfterSeconds: lock.retryAfterSeconds
          },
          423,
          admHeaders
        );
      }
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: "\u0642\u0627\u0644\u0628 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A." }, 400, admHeaders);
      }
      const secret = await getSigningSecret(env);
      const botCheck = await verifyBotChallenge({
        challengeToken: String(body.challengeToken || ""),
        captchaAnswer: String(body.captchaAnswer || ""),
        honeypot: typeof body.honeypot === "string" ? body.honeypot : "",
        secret,
        clientIp,
        usedNonces: authState.usedChallengeNonces
      });
      if (!botCheck.ok) {
        const evt = recordUnauthorizedSecurityEvent({
          ip: clientIp,
          userAgent,
          type: "bot_detected",
          detail: `\u0631\u062F \u0634\u062F\u0646 \u062F\u0631 \u0628\u0631\u0631\u0633\u06CC \u0636\u062F\u0631\u0628\u0627\u062A: ${formatBotReasonFa(botCheck.reason)}`,
          immediateLock: botCheck.reason === "honeypot_trap",
          maxFailedAttempts: settings.maxFailedAttempts,
          ipBanMinutes: settings.ipBanMinutes,
          rateLimits: authState.rateLimits,
          ipBlocks: authState.ipBlocks,
          incidents: authState.incidents
        });
        await saveAuthState(env, authState);
        await appendAuditLog(env, "\u0647\u0634\u062F\u0627\u0631 \u0633\u06CC\u0633\u062A\u0645 \u0636\u062F\u0631\u0628\u0627\u062A", evt.incident.detail, clientIp);
        return jsonResponse(
          {
            error: botCheck.error,
            retryAfterSeconds: evt.lockedNow ? Math.max(1, Math.ceil((evt.lockedUntilMs - Date.now()) / 1e3)) : 0
          },
          evt.lockedNow ? 423 : 400,
          admHeaders
        );
      }
      authState.usedChallengeNonces = [...authState.usedChallengeNonces, botCheck.nonce].slice(-100);
      const candidate = body.password ?? "";
      const envPass = env.ADMIN_PASSCODE?.trim();
      if (!envPass && !authState.passwordHash) {
        return jsonResponse(
          { error: "\u0647\u0646\u0648\u0632 \u0631\u0645\u0632 \u0639\u0628\u0648\u0631 \u0645\u062F\u06CC\u0631\u06CC\u062A \u062A\u0639\u0631\u06CC\u0641 \u0646\u0634\u062F\u0647 \u0627\u0633\u062A. \u0627\u0628\u062A\u062F\u0627 \u0631\u0645\u0632 \u0627\u0648\u0644\u06CC\u0647 \u0631\u0627 \u062A\u0646\u0638\u06CC\u0645 \u06A9\u0646\u06CC\u062F." },
          409,
          admHeaders
        );
      }
      const valid = envPass ? constantTimeEqualText(candidate, envPass) : Boolean(authState.passwordHash && await verifyPassword(candidate, authState.passwordHash));
      if (!valid) {
        const evt = recordUnauthorizedSecurityEvent({
          ip: clientIp,
          userAgent,
          type: "unauthorized_login",
          detail: `\u0648\u0631\u0648\u062F \u063A\u06CC\u0631\u0645\u062C\u0627\u0632 \u0628\u0627 \u0631\u0645\u0632 \u0627\u0634\u062A\u0628\u0627\u0647 (\u062A\u0644\u0627\u0634 \u0634\u0645\u0627\u0631\u0647 ${(authState.rateLimits[clientIp]?.failedCount ?? 0) + 1})`,
          immediateLock: false,
          maxFailedAttempts: settings.maxFailedAttempts,
          ipBanMinutes: settings.ipBanMinutes,
          rateLimits: authState.rateLimits,
          ipBlocks: authState.ipBlocks,
          incidents: authState.incidents
        });
        await saveAuthState(env, authState);
        await appendAuditLog(env, evt.lockedNow ? "\u0642\u0641\u0644 \u0634\u062F\u0646 IP \u0645\u0647\u0627\u062C\u0645" : "\u0648\u0631\u0648\u062F \u0646\u0627\u0645\u0648\u0641\u0642", evt.incident.detail, clientIp);
        if (evt.lockedNow) {
          const retrySec = Math.max(1, Math.ceil((evt.lockedUntilMs - Date.now()) / 1e3));
          return jsonResponse(
            {
              error: `\u062A\u0644\u0627\u0634 \u063A\u06CC\u0631\u0645\u062C\u0627\u0632 \u0634\u0646\u0627\u0633\u0627\u06CC\u06CC \u0634\u062F! IP \u0634\u0645\u0627 \u0628\u0647 \u0645\u062F\u062A ${settings.ipBanMinutes} \u062F\u0642\u06CC\u0642\u0647 \u0642\u0641\u0644 \u0648 \u06AF\u0632\u0627\u0631\u0634 \u0628\u0647 \u0631\u06CC\u06CC\u0633/\u0641\u0631\u0645\u0627\u0646\u062F\u0647 \u067E\u0627\u06CC\u06AF\u0627\u0647 \u0627\u0631\u0633\u0627\u0644 \u0634\u062F.`,
              retryAfterSeconds: retrySec
            },
            423,
            admHeaders
          );
        }
        return jsonResponse(
          { error: `\u0631\u0645\u0632 \u0639\u0628\u0648\u0631 \u0648\u0627\u0631\u062F \u0634\u062F\u0647 \u0635\u062D\u06CC\u062D \u0646\u06CC\u0633\u062A (${evt.attemptCount} \u0627\u0632 ${settings.maxFailedAttempts} \u062E\u0637\u0627).` },
          401,
          admHeaders
        );
      }
      delete authState.rateLimits[clientIp];
      await saveAuthState(env, authState);
      const { token, payload } = await signAdminToken(secret, 3600);
      await appendAuditLog(env, "\u0648\u0631\u0648\u062F \u0645\u0648\u0641\u0642 \u0645\u062F\u06CC\u0631", `\u0646\u0634\u0633\u062A \u0627\u0645\u0646 \u0635\u0627\u062F\u0631 \u0634\u062F (${clientIp})`);
      return jsonResponse({ token, expiresAt: payload.exp }, 200, admHeaders);
    }
    if (request.method === "POST" && path === "/api/admin/logout") {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;
      const state = await loadAuthState(env);
      await saveAuthState(env, {
        ...state,
        revokedJtis: [...state.revokedJtis, auth.jti].slice(-50)
      });
      await appendAuditLog(env, "\u062E\u0631\u0648\u062C \u0627\u0645\u0646", "\u0646\u0634\u0633\u062A \u0641\u0639\u0627\u0644 \u0645\u062F\u06CC\u0631\u06CC\u062A \u0628\u0627\u0637\u0644 \u0634\u062F.");
      return jsonResponse({ ok: true }, 200, admHeaders);
    }
    if (request.method === "POST" && path === "/api/admin/password") {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;
      if (env.ADMIN_PASSCODE?.trim()) {
        return jsonResponse(
          { error: "\u0631\u0645\u0632 \u0639\u0628\u0648\u0631 \u062F\u0631 \u0645\u062A\u063A\u06CC\u0631 \u0627\u0645\u0646\u06CC\u062A\u06CC \u0645\u062D\u06CC\u0637\u06CC (Secret) \u0642\u0641\u0644 \u0634\u062F\u0647 \u0627\u0633\u062A \u0648 \u0627\u0632 \u0637\u0631\u06CC\u0642 \u0633\u0631\u0648\u0631 \u062A\u063A\u06CC\u06CC\u0631 \u0645\u06CC\u200C\u06A9\u0646\u062F." },
          400,
          admHeaders
        );
      }
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: "\u0642\u0627\u0644\u0628 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A." }, 400, admHeaders);
      }
      const state = await loadAuthState(env);
      const currentValid = Boolean(
        state.passwordHash && await verifyPassword(body.currentPassword ?? "", state.passwordHash)
      );
      if (!currentValid) {
        return jsonResponse({ error: "\u0631\u0645\u0632 \u0639\u0628\u0648\u0631 \u0641\u0639\u0644\u06CC \u0635\u062D\u06CC\u062D \u0646\u06CC\u0633\u062A." }, 401, admHeaders);
      }
      const strength = validateAdminPasswordStrength(body.newPassword ?? "");
      if (!strength.valid) {
        return jsonResponse({ error: strength.error }, 400, admHeaders);
      }
      const nextHash = await hashPassword(body.newPassword);
      await saveAuthState(env, { ...state, passwordHash: nextHash });
      await appendAuditLog(env, "\u062A\u063A\u06CC\u06CC\u0631 \u0631\u0645\u0632 \u0639\u0628\u0648\u0631", "\u0631\u0645\u0632 \u0639\u0628\u0648\u0631 \u0645\u062F\u06CC\u0631\u06CC\u062A \u0628\u0627 \u0645\u0648\u0641\u0642\u06CC\u062A \u0628\u0647\u200C\u0631\u0648\u0632\u0631\u0633\u0627\u0646\u06CC \u0634\u062F.");
      return jsonResponse({ ok: true }, 200, admHeaders);
    }
    if (request.method === "GET" && path === "/api/admin/overview") {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;
      const [news, notices, multimedia, settings, requests, media, auditLogs, authState] = await Promise.all([
        getNewsList(env),
        getNoticesList(env),
        getMultimedia(env),
        getSettings(env),
        listServiceRequests(env),
        listMediaAssets(env),
        listAuditLogs(env),
        loadAuthState(env)
      ]);
      const publicSettings = await buildPublicSettingsForWorker(env, settings, auditLogs);
      return jsonResponse(
        {
          news,
          notices,
          multimedia,
          settings: publicSettings,
          requests,
          media,
          auditLogs,
          ipBlocks: listActiveIpLocks(authState.ipBlocks),
          incidents: authState.incidents,
          capabilities: { d1Bound: Boolean(env.DB), r2Bound: Boolean(env.MEDIA_BUCKET) }
        },
        200,
        admHeaders
      );
    }
    if (request.method === "POST" && path === "/api/admin/security/unblock") {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: "\u0642\u0627\u0644\u0628 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A." }, 400, admHeaders);
      }
      const ip = String(body.ip || "").trim();
      if (!ip) {
        return jsonResponse({ error: "\u0646\u0634\u0627\u0646\u06CC IP \u0645\u0634\u062E\u0635 \u0646\u0634\u062F\u0647 \u0627\u0633\u062A." }, 400, admHeaders);
      }
      const state = await loadAuthState(env);
      delete state.ipBlocks[ip];
      delete state.rateLimits[ip];
      await saveAuthState(env, state);
      await appendAuditLog(env, "\u0631\u0641\u0639 \u0645\u0633\u062F\u0648\u062F\u06CC\u062A IP", `\u0642\u0641\u0644 \u0646\u0634\u0627\u0646\u06CC ${ip} \u062A\u0648\u0633\u0637 \u0645\u062F\u06CC\u0631 \u0628\u0627\u0632 \u0634\u062F.`);
      return jsonResponse({ ok: true, ipBlocks: listActiveIpLocks(state.ipBlocks) }, 200, admHeaders);
    }
    if (request.method === "POST" && path === "/api/admin/security/block") {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: "\u0642\u0627\u0644\u0628 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A." }, 400, admHeaders);
      }
      const ip = String(body.ip || "").trim();
      const minutes = Math.max(5, Math.min(10080, Math.round(Number(body.minutes) || 60)));
      const reason = String(body.reason || "").trim() || "\u0645\u0633\u062F\u0648\u062F\u0633\u0627\u0632\u06CC \u062F\u0633\u062A\u06CC \u062A\u0648\u0633\u0637 \u0641\u0631\u0645\u0627\u0646\u062F\u0647\u06CC/\u0645\u062F\u06CC\u0631\u06CC\u062A \u067E\u0627\u06CC\u06AF\u0627\u0647";
      if (!ip || ip.length < 3 || ip.length > 64) {
        return jsonResponse({ error: "\u0646\u0634\u0627\u0646\u06CC IP \u0645\u0639\u062A\u0628\u0631 \u0648\u0627\u0631\u062F \u06A9\u0646\u06CC\u062F." }, 400, admHeaders);
      }
      const state = await loadAuthState(env);
      state.ipBlocks[ip] = {
        ip,
        reason,
        blockedAtIso: (/* @__PURE__ */ new Date()).toISOString(),
        lockedUntilMs: Date.now() + minutes * 60 * 1e3,
        attemptCount: 1,
        source: "manual"
      };
      await saveAuthState(env, state);
      await appendAuditLog(env, "\u0645\u0633\u062F\u0648\u062F\u0633\u0627\u0632\u06CC \u062F\u0633\u062A\u06CC IP", `${ip} \u0628\u0647 \u0645\u062F\u062A ${minutes} \u062F\u0642\u06CC\u0642\u0647 (${reason})`);
      return jsonResponse({ ok: true, ipBlocks: listActiveIpLocks(state.ipBlocks) }, 200, admHeaders);
    }
    if (request.method === "POST" && path === "/api/admin/security/incidents/read") {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;
      let body = {};
      try {
        body = await request.json();
      } catch {
      }
      const id = String(body.id || "").trim();
      const state = await loadAuthState(env);
      state.incidents = state.incidents.map(
        (inc) => !id || inc.id === id ? { ...inc, status: "reviewed" } : inc
      );
      await saveAuthState(env, state);
      return jsonResponse({ incidents: state.incidents }, 200, admHeaders);
    }
    if (request.method === "POST" && path === "/api/admin/maintenance") {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: "\u0642\u0627\u0644\u0628 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A." }, 400, admHeaders);
      }
      const current = await getSettings(env);
      const check = validatePortalSettings(
        {
          ...current,
          maintenanceMode: Boolean(body.maintenanceMode),
          maintenanceTitle: typeof body.maintenanceTitle === "string" ? body.maintenanceTitle : current.maintenanceTitle,
          maintenanceMessage: typeof body.maintenanceMessage === "string" ? body.maintenanceMessage : current.maintenanceMessage,
          maintenanceEta: typeof body.maintenanceEta === "string" ? body.maintenanceEta : current.maintenanceEta
        },
        current
      );
      if (!check.valid) {
        return jsonResponse({ error: "\u0645\u0642\u0627\u062F\u06CC\u0631 \u062D\u0627\u0644\u062A \u0628\u0631\u0648\u0632\u0631\u0633\u0627\u0646\u06CC \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.", errors: check.errors }, 400, admHeaders);
      }
      const stamped = stampNowUpdateMetadata();
      const updatedSettings = {
        ...check.sanitized,
        currentDateJalali: stamped.currentDateJalali,
        updatedDateJalali: stamped.updatedDateJalali,
        updatedAtIso: stamped.updatedAtIso
      };
      await saveSettings(env, updatedSettings);
      await appendAuditLog(
        env,
        updatedSettings.maintenanceMode ? "\u0641\u0639\u0627\u0644\u200C\u0633\u0627\u0632\u06CC \u062D\u0627\u0644\u062A \u0628\u0631\u0648\u0632\u0631\u0633\u0627\u0646\u06CC" : "\u067E\u0627\u06CC\u0627\u0646 \u062D\u0627\u0644\u062A \u0628\u0631\u0648\u0632\u0631\u0633\u0627\u0646\u06CC",
        updatedSettings.maintenanceTitle
      );
      return jsonResponse({ settings: updatedSettings }, 200, admHeaders);
    }
    if (request.method === "POST" && path.startsWith("/api/admin/multimedia/")) {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;
      const kind = path.replace("/api/admin/multimedia/", "").trim();
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: "\u0642\u0627\u0644\u0628 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A." }, 400, admHeaders);
      }
      const mm = await getMultimedia(env);
      if (kind === "photos") {
        const check = validatePhotoGalleryInput(body);
        if (!check.valid) return jsonResponse({ error: check.error }, 400, admHeaders);
        const idx = mm.photos.findIndex((p) => p.id === check.sanitized.id);
        if (idx >= 0) mm.photos[idx] = check.sanitized;
        else mm.photos.unshift(check.sanitized);
        await saveMultimedia(env, mm);
        await touchPortalContentTimestamp(env);
        await appendAuditLog(env, "\u0645\u062F\u06CC\u0631\u06CC\u062A \u06AF\u0627\u0644\u0631\u06CC \u062A\u0635\u0627\u0648\u06CC\u0631", check.sanitized.title);
        return jsonResponse({ item: check.sanitized, multimedia: mm }, 200, admHeaders);
      }
      if (kind === "videos") {
        const check = validateVideoReportInput(body);
        if (!check.valid) return jsonResponse({ error: check.error }, 400, admHeaders);
        const idx = mm.videos.findIndex((v) => v.id === check.sanitized.id);
        if (idx >= 0) mm.videos[idx] = check.sanitized;
        else mm.videos.unshift(check.sanitized);
        await saveMultimedia(env, mm);
        await touchPortalContentTimestamp(env);
        await appendAuditLog(env, "\u0645\u062F\u06CC\u0631\u06CC\u062A \u06AF\u0632\u0627\u0631\u0634 \u0648\u06CC\u062F\u06CC\u0648\u06CC\u06CC", check.sanitized.title);
        return jsonResponse({ item: check.sanitized, multimedia: mm }, 200, admHeaders);
      }
      if (kind === "audio") {
        const check = validateAudioTrackInput(body);
        if (!check.valid) return jsonResponse({ error: check.error }, 400, admHeaders);
        const idx = mm.audio.findIndex((a) => a.id === check.sanitized.id);
        if (idx >= 0) mm.audio[idx] = check.sanitized;
        else mm.audio.unshift(check.sanitized);
        await saveMultimedia(env, mm);
        await touchPortalContentTimestamp(env);
        await appendAuditLog(env, "\u0645\u062F\u06CC\u0631\u06CC\u062A \u0635\u0648\u062A \u0648 \u067E\u0627\u062F\u06A9\u0633\u062A", check.sanitized.title);
        return jsonResponse({ item: check.sanitized, multimedia: mm }, 200, admHeaders);
      }
      if (kind === "publications") {
        const check = validatePublicationInput(body);
        if (!check.valid) return jsonResponse({ error: check.error }, 400, admHeaders);
        const idx = mm.publications.findIndex((p) => p.id === check.sanitized.id);
        if (idx >= 0) mm.publications[idx] = check.sanitized;
        else mm.publications.unshift(check.sanitized);
        await saveMultimedia(env, mm);
        await touchPortalContentTimestamp(env);
        await appendAuditLog(env, "\u0645\u062F\u06CC\u0631\u06CC\u062A \u0646\u0634\u0631\u06CC\u0647 \u067E\u0627\u06CC\u06AF\u0627\u0647", check.sanitized.title);
        return jsonResponse({ item: check.sanitized, multimedia: mm }, 200, admHeaders);
      }
      return jsonResponse({ error: "\u0628\u062E\u0634 \u0686\u0646\u062F\u0631\u0633\u0627\u0646\u0647\u200C\u0627\u06CC \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A." }, 404, admHeaders);
    }
    if (request.method === "DELETE" && path.startsWith("/api/admin/multimedia/")) {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;
      const rest = path.replace("/api/admin/multimedia/", "").split("/");
      const [kind, id] = [rest[0], decodeURIComponent(rest[1] || "").trim()];
      const mm = await getMultimedia(env);
      if (kind === "photos") mm.photos = mm.photos.filter((x) => x.id !== id);
      else if (kind === "videos") mm.videos = mm.videos.filter((x) => x.id !== id);
      else if (kind === "audio") mm.audio = mm.audio.filter((x) => x.id !== id);
      else if (kind === "publications") mm.publications = mm.publications.filter((x) => x.id !== id);
      else return jsonResponse({ error: "\u0628\u062E\u0634 \u0686\u0646\u062F\u0631\u0633\u0627\u0646\u0647\u200C\u0627\u06CC \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A." }, 404, admHeaders);
      await saveMultimedia(env, mm);
      await touchPortalContentTimestamp(env);
      await appendAuditLog(env, "\u062D\u0630\u0641 \u0645\u0648\u0631\u062F \u0686\u0646\u062F\u0631\u0633\u0627\u0646\u0647\u200C\u0627\u06CC", `${kind}: ${id}`);
      return jsonResponse({ ok: true, multimedia: mm }, 200, admHeaders);
    }
    if (request.method === "POST" && path === "/api/admin/news") {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: "\u0642\u0627\u0644\u0628 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A." }, 400, admHeaders);
      }
      const check = validateNewsInput(body);
      if (!check.valid) {
        return jsonResponse({ error: "\u0627\u0637\u0644\u0627\u0639\u0627\u062A \u062E\u0628\u0631 \u0646\u0627\u0642\u0635 \u06CC\u0627 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.", errors: check.errors }, 400, admHeaders);
      }
      await ensureNewsSeededInDb(env);
      const id = `news-${Date.now()}`;
      const created = { ...check.sanitized, id, categoryLabel: check.sanitized.categoryLabel };
      const flags = await getVisibilityFlags(env);
      if (created.hidden) flags.hiddenNewsIds = Array.from(/* @__PURE__ */ new Set([...flags.hiddenNewsIds, id]));
      if (created.pinned) flags.pinnedNewsIds = Array.from(/* @__PURE__ */ new Set([...flags.pinnedNewsIds, id]));
      await saveVisibilityFlags(env, flags);
      if (env.DB) {
        await env.DB.prepare(
          `INSERT INTO news_articles
           (id, date_jalali, category, category_label, title, summary, body_json, author, reading_minutes, img, alt, caption, sort_order, updated_at_iso)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(
          created.id,
          created.date,
          created.category,
          created.categoryLabel,
          created.title,
          created.summary,
          JSON.stringify(created.body),
          created.author,
          created.readingMinutes,
          created.img,
          created.alt,
          created.caption,
          -Math.floor(Date.now() / 1e3),
          (/* @__PURE__ */ new Date()).toISOString()
        ).run();
      } else {
        memoryNews = [created, ...memoryNews];
      }
      await touchPortalContentTimestamp(env);
      await appendAuditLog(env, "\u0627\u0646\u062A\u0634\u0627\u0631 \u062E\u0628\u0631 \u062C\u062F\u06CC\u062F", created.title);
      return jsonResponse({ item: created }, 201, admHeaders);
    }
    if (request.method === "PUT" && path.startsWith("/api/admin/news/")) {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;
      const id = decodeURIComponent(path.replace("/api/admin/news/", "")).trim();
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: "\u0642\u0627\u0644\u0628 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A." }, 400, admHeaders);
      }
      const check = validateNewsInput({ ...body, id });
      if (!check.valid) {
        return jsonResponse({ error: "\u0627\u0637\u0644\u0627\u0639\u0627\u062A \u0648\u06CC\u0631\u0627\u06CC\u0634 \u062E\u0628\u0631 \u0645\u0639\u062A\u0628\u0631 \u0646\u06CC\u0633\u062A.", errors: check.errors }, 400, admHeaders);
      }
      await ensureNewsSeededInDb(env);
      const updated = { ...check.sanitized, id, categoryLabel: check.sanitized.categoryLabel };
      const flags = await getVisibilityFlags(env);
      flags.hiddenNewsIds = updated.hidden ? Array.from(/* @__PURE__ */ new Set([...flags.hiddenNewsIds, id])) : flags.hiddenNewsIds.filter((x) => x !== id);
      flags.pinnedNewsIds = updated.pinned ? Array.from(/* @__PURE__ */ new Set([...flags.pinnedNewsIds, id])) : flags.pinnedNewsIds.filter((x) => x !== id);
      await saveVisibilityFlags(env, flags);
      if (env.DB) {
        await env.DB.prepare(
          `UPDATE news_articles
           SET date_jalali = ?, category = ?, category_label = ?, title = ?, summary = ?, body_json = ?, author = ?, reading_minutes = ?, img = ?, alt = ?, caption = ?, updated_at_iso = ?
           WHERE id = ?`
        ).bind(
          updated.date,
          updated.category,
          updated.categoryLabel,
          updated.title,
          updated.summary,
          JSON.stringify(updated.body),
          updated.author,
          updated.readingMinutes,
          updated.img,
          updated.alt,
          updated.caption,
          (/* @__PURE__ */ new Date()).toISOString(),
          id
        ).run();
      } else {
        memoryNews = memoryNews.map((item) => item.id === id ? updated : item);
      }
      await touchPortalContentTimestamp(env);
      await appendAuditLog(env, "\u0648\u06CC\u0631\u0627\u06CC\u0634 \u062E\u0628\u0631", updated.title);
      return jsonResponse({ item: updated }, 200, admHeaders);
    }
    if (request.method === "DELETE" && path.startsWith("/api/admin/news/")) {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;
      const id = decodeURIComponent(path.replace("/api/admin/news/", "")).trim();
      await ensureNewsSeededInDb(env);
      if (env.DB) {
        await env.DB.prepare("DELETE FROM news_articles WHERE id = ?").bind(id).run();
      } else {
        memoryNews = memoryNews.filter((item) => item.id !== id);
      }
      const flags = await getVisibilityFlags(env);
      flags.hiddenNewsIds = flags.hiddenNewsIds.filter((x) => x !== id);
      flags.pinnedNewsIds = flags.pinnedNewsIds.filter((x) => x !== id);
      await saveVisibilityFlags(env, flags);
      await touchPortalContentTimestamp(env);
      await appendAuditLog(env, "\u062D\u0630\u0641 \u062E\u0628\u0631", `\u0634\u0646\u0627\u0633\u0647: ${id}`);
      return jsonResponse({ ok: true }, 200, admHeaders);
    }
    if (request.method === "POST" && path === "/api/admin/notices") {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: "\u0642\u0627\u0644\u0628 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A." }, 400, admHeaders);
      }
      const check = validateNoticeInput(body);
      if (!check.valid) {
        return jsonResponse({ error: "\u0627\u0637\u0644\u0627\u0639\u0627\u062A \u0627\u0637\u0644\u0627\u0639\u06CC\u0647 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.", errors: check.errors }, 400, admHeaders);
      }
      await ensureNoticesSeededInDb(env);
      const id = `notice-${Date.now()}`;
      const created = { ...check.sanitized, id };
      const flags = await getVisibilityFlags(env);
      if (created.hidden) {
        flags.hiddenNoticeIds = Array.from(/* @__PURE__ */ new Set([...flags.hiddenNoticeIds, id]));
        await saveVisibilityFlags(env, flags);
      }
      if (env.DB) {
        await env.DB.prepare(
          `INSERT INTO notices
           (id, badge_text, variant, date_jalali, title, summary, location, schedule, action_service_type, action_label, sort_order, updated_at_iso)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(
          created.id,
          created.badgeText,
          created.variant,
          created.date,
          created.title,
          created.summary,
          created.location,
          created.schedule,
          created.actionServiceType ?? null,
          created.actionLabel ?? null,
          -Math.floor(Date.now() / 1e3),
          (/* @__PURE__ */ new Date()).toISOString()
        ).run();
      } else {
        memoryNotices = [created, ...memoryNotices];
      }
      await touchPortalContentTimestamp(env);
      await appendAuditLog(env, "\u062B\u0628\u062A \u0627\u0637\u0644\u0627\u0639\u06CC\u0647 \u0641\u0648\u0631\u06CC", created.title);
      return jsonResponse({ item: created }, 201, admHeaders);
    }
    if (request.method === "PUT" && path.startsWith("/api/admin/notices/")) {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;
      const id = decodeURIComponent(path.replace("/api/admin/notices/", "")).trim();
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: "\u0642\u0627\u0644\u0628 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A." }, 400, admHeaders);
      }
      const check = validateNoticeInput({ ...body, id });
      if (!check.valid) {
        return jsonResponse({ error: "\u0627\u0637\u0644\u0627\u0639\u0627\u062A \u0648\u06CC\u0631\u0627\u06CC\u0634 \u0627\u0637\u0644\u0627\u0639\u06CC\u0647 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.", errors: check.errors }, 400, admHeaders);
      }
      await ensureNoticesSeededInDb(env);
      const updated = { ...check.sanitized, id };
      const flags = await getVisibilityFlags(env);
      flags.hiddenNoticeIds = updated.hidden ? Array.from(/* @__PURE__ */ new Set([...flags.hiddenNoticeIds, id])) : flags.hiddenNoticeIds.filter((x) => x !== id);
      await saveVisibilityFlags(env, flags);
      if (env.DB) {
        await env.DB.prepare(
          `UPDATE notices
           SET badge_text = ?, variant = ?, date_jalali = ?, title = ?, summary = ?, location = ?, schedule = ?, action_service_type = ?, action_label = ?, updated_at_iso = ?
           WHERE id = ?`
        ).bind(
          updated.badgeText,
          updated.variant,
          updated.date,
          updated.title,
          updated.summary,
          updated.location,
          updated.schedule,
          updated.actionServiceType ?? null,
          updated.actionLabel ?? null,
          (/* @__PURE__ */ new Date()).toISOString(),
          id
        ).run();
      } else {
        memoryNotices = memoryNotices.map((item) => item.id === id ? updated : item);
      }
      await touchPortalContentTimestamp(env);
      await appendAuditLog(env, "\u0648\u06CC\u0631\u0627\u06CC\u0634 \u0627\u0637\u0644\u0627\u0639\u06CC\u0647", updated.title);
      return jsonResponse({ item: updated }, 200, admHeaders);
    }
    if (request.method === "DELETE" && path.startsWith("/api/admin/notices/")) {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;
      const id = decodeURIComponent(path.replace("/api/admin/notices/", "")).trim();
      await ensureNoticesSeededInDb(env);
      if (env.DB) {
        await env.DB.prepare("DELETE FROM notices WHERE id = ?").bind(id).run();
      } else {
        memoryNotices = memoryNotices.filter((item) => item.id !== id);
      }
      const flags = await getVisibilityFlags(env);
      flags.hiddenNoticeIds = flags.hiddenNoticeIds.filter((x) => x !== id);
      await saveVisibilityFlags(env, flags);
      await touchPortalContentTimestamp(env);
      await appendAuditLog(env, "\u062D\u0630\u0641 \u0627\u0637\u0644\u0627\u0639\u06CC\u0647", `\u0634\u0646\u0627\u0633\u0647: ${id}`);
      return jsonResponse({ ok: true }, 200, admHeaders);
    }
    if (request.method === "PATCH" && path.startsWith("/api/admin/services/")) {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;
      const code = decodeURIComponent(path.replace("/api/admin/services/", "")).trim().toUpperCase();
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: "\u0642\u0627\u0644\u0628 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A." }, 400, admHeaders);
      }
      if (body.status !== "pending" && body.status !== "reviewing" && body.status !== "approved") {
        return jsonResponse({ error: "\u0648\u0636\u0639\u06CC\u062A \u0627\u0646\u062A\u062E\u0627\u0628\u200C\u0634\u062F\u0647 \u0645\u0639\u062A\u0628\u0631 \u0646\u06CC\u0633\u062A." }, 400, admHeaders);
      }
      const existing = await findServiceRequest(env, code);
      if (!existing) {
        return jsonResponse({ error: "\u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0645\u0648\u0631\u062F \u0646\u0638\u0631 \u06CC\u0627\u0641\u062A \u0646\u0634\u062F." }, 404, admHeaders);
      }
      const updated = {
        ...existing,
        status: body.status,
        unitNote: (body.unitNote ?? "").trim() || existing.unitNote
      };
      if (env.DB) {
        await env.DB.prepare(
          `INSERT INTO service_requests
           (tracking_code, service_type, full_name, phone, national_id, age_group, address, details, status, submitted_at_jalali, created_at_iso, unit_note)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(tracking_code) DO UPDATE SET status = excluded.status, unit_note = excluded.unit_note`
        ).bind(
          updated.trackingCode,
          updated.serviceType,
          updated.fullName,
          updated.phone,
          updated.nationalId ?? null,
          updated.ageGroup ?? null,
          updated.address ?? null,
          updated.details,
          updated.status,
          updated.submittedAtJalali,
          updated.createdAtIso,
          updated.unitNote
        ).run();
      }
      memoryRequests.set(code, updated);
      await appendAuditLog(env, "\u0628\u0647\u200C\u0631\u0648\u0632\u0631\u0633\u0627\u0646\u06CC \u0648\u0636\u0639\u06CC\u062A \u067E\u0631\u0648\u0646\u062F\u0647", `${code} \u2192 ${updated.status}`);
      return jsonResponse({ item: updated }, 200, admHeaders);
    }
    if (request.method === "DELETE" && path.startsWith("/api/admin/services/")) {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;
      const code = decodeURIComponent(path.replace("/api/admin/services/", "")).trim().toUpperCase();
      if (!code) {
        return jsonResponse({ error: "\u06A9\u062F \u0631\u0647\u06AF\u06CC\u0631\u06CC \u0645\u0639\u062A\u0628\u0631 \u0646\u06CC\u0633\u062A." }, 400, admHeaders);
      }
      const existing = await findServiceRequest(env, code);
      if (!existing) {
        return jsonResponse({ error: "\u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0645\u0648\u0631\u062F \u0646\u0638\u0631 \u06CC\u0627\u0641\u062A \u0646\u0634\u062F." }, 404, admHeaders);
      }
      if (env.DB) {
        await env.DB.prepare("DELETE FROM service_requests WHERE UPPER(tracking_code) = ?").bind(code).run();
      }
      if (env.PORTAL_KV) {
        await env.PORTAL_KV.delete(`req:${code}`);
      }
      memoryRequests.delete(code);
      await appendAuditLog(env, "\u062D\u0630\u0641 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u067E\u06CC\u06AF\u06CC\u0631\u06CC", `\u06A9\u062F \u0631\u0647\u06AF\u06CC\u0631\u06CC: ${code}`);
      return jsonResponse({ ok: true }, 200, admHeaders);
    }
    if (request.method === "PUT" && path === "/api/admin/settings") {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: "\u0642\u0627\u0644\u0628 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A." }, 400, admHeaders);
      }
      const current = await getSettings(env);
      const check = validatePortalSettings(body, current);
      if (!check.valid) {
        return jsonResponse({ error: "\u062A\u0646\u0638\u06CC\u0645\u0627\u062A \u0648\u0627\u0631\u062F \u0634\u062F\u0647 \u0645\u0639\u062A\u0628\u0631 \u0646\u06CC\u0633\u062A.", errors: check.errors }, 400, admHeaders);
      }
      const stamped = stampNowUpdateMetadata();
      const incomingUpdated = typeof body.updatedDateJalali === "string" ? body.updatedDateJalali.trim() : "";
      const userExplicitlyChangedDate = Boolean(incomingUpdated) && incomingUpdated !== current.updatedDateJalali && incomingUpdated !== LEGACY_PLACEHOLDER_DATE_JALALI;
      const finalSettings = {
        ...check.sanitized,
        currentDateJalali: stamped.currentDateJalali,
        updatedDateJalali: userExplicitlyChangedDate ? incomingUpdated : stamped.updatedDateJalali,
        updatedAtIso: stamped.updatedAtIso
      };
      await saveSettings(env, finalSettings);
      await appendAuditLog(env, "\u0648\u06CC\u0631\u0627\u06CC\u0634 \u062A\u0646\u0638\u06CC\u0645\u0627\u062A \u062F\u0631\u06AF\u0627\u0647", `\u0639\u0646\u0648\u0627\u0646: ${finalSettings.siteTitle}`);
      return jsonResponse({ settings: finalSettings }, 200, admHeaders);
    }
    if (request.method === "POST" && path === "/api/admin/media") {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: "\u0642\u0627\u0644\u0628 \u0641\u0627\u06CC\u0644 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A." }, 400, admHeaders);
      }
      const allowedMime = ["image/jpeg", "image/png", "image/webp"];
      const contentType = String(body.contentType || "");
      if (!allowedMime.includes(contentType)) {
        return jsonResponse({ error: "\u062A\u0646\u0647\u0627 \u0641\u0631\u0645\u062A\u200C\u0647\u0627\u06CC \u062A\u0635\u0648\u06CC\u0631 JPG\u060C PNG \u0648 WebP \u0645\u062C\u0627\u0632 \u0647\u0633\u062A\u0646\u062F." }, 400, admHeaders);
      }
      let bytes;
      try {
        bytes = decodeBase64Bytes(String(body.dataBase64 || ""));
      } catch {
        return jsonResponse({ error: "\u062F\u0627\u062F\u0647\u200C\u0647\u0627\u06CC \u062A\u0635\u0648\u06CC\u0631 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A." }, 400, admHeaders);
      }
      if (bytes.byteLength === 0 || bytes.byteLength > 2 * 1024 * 1024) {
        return jsonResponse({ error: "\u062D\u062C\u0645 \u062A\u0635\u0648\u06CC\u0631 \u0628\u0627\u06CC\u062F \u06A9\u0645\u062A\u0631 \u0627\u0632 \u06F2 \u0645\u06AF\u0627\u0628\u0627\u06CC\u062A \u0628\u0627\u0634\u062F." }, 400, admHeaders);
      }
      const key = `${Date.now()}-${sanitizeMediaFilename(String(body.filename || "image.jpg"))}`;
      const record = {
        key,
        url: `/api/media/${key}`,
        contentType,
        sizeBytes: bytes.byteLength,
        uploadedAtIso: (/* @__PURE__ */ new Date()).toISOString()
      };
      if (env.MEDIA_BUCKET) {
        await env.MEDIA_BUCKET.put(key, bytes, { httpMetadata: { contentType } });
      }
      if (env.DB) {
        await env.DB.prepare(
          `INSERT INTO media_assets (key, url, content_type, size_bytes, uploaded_at_iso, fallback_base64)
           VALUES (?, ?, ?, ?, ?, ?)`
        ).bind(
          record.key,
          record.url,
          record.contentType,
          record.sizeBytes,
          record.uploadedAtIso,
          env.MEDIA_BUCKET ? null : encodeBase64Bytes(bytes)
        ).run();
      } else {
        memoryMedia.set(key, { record, bytes });
      }
      await appendAuditLog(env, "\u0628\u0627\u0631\u06AF\u0630\u0627\u0631\u06CC \u062A\u0635\u0648\u06CC\u0631 \u062C\u062F\u06CC\u062F", `${key} (${Math.round(bytes.byteLength / 1024)} KB)`);
      return jsonResponse({ item: record }, 201, admHeaders);
    }
    return jsonResponse({ error: "\u0645\u0633\u06CC\u0631 \u062F\u0631\u062E\u0648\u0627\u0633\u062A\u06CC \u062F\u0631 \u0633\u0631\u0648\u0631 \u06CC\u0627\u0641\u062A \u0646\u0634\u062F." }, 404, isAdminRoute ? admHeaders : pubHeaders);
  }
};
export {
  index_default as default
};
