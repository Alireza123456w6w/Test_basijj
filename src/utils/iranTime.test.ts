import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LEGACY_PLACEHOLDER_DATE_JALALI,
  formatIranUpdateDisplay,
  getIranClockSnapshot,
  resolveEffectiveUpdateInfo,
  stampNowUpdateMetadata,
} from './iranTime';

test('computes accurate Iran weekday, Jalali, Hijri, Gregorian dates and Tehran clock', () => {
  // 2026-12-16T11:24:39Z = Tehran UTC+03:30 => 14:54:39 on Wednesday 25 Azar 1405
  const snap = getIranClockSnapshot('2026-12-16T11:24:39.000Z');
  assert.equal(snap.weekdayName, 'چهارشنبه');
  assert.equal(snap.jalaliYear, 1405);
  assert.equal(snap.jalaliMonth, 9);
  assert.equal(snap.jalaliDay, 25);
  assert.equal(snap.jalaliMonthName, 'آذر');
  assert.equal(snap.jalaliNumeric, '۱۴۰۵/۰۹/۲۵');
  assert.equal(snap.jalaliLong, 'چهارشنبه ۲۵ آذر ۱۴۰۵');
  assert.equal(snap.seasonName, 'پاییز');
  assert.equal(snap.hours24, 14);
  assert.equal(snap.minutes, 54);
  assert.equal(snap.seconds, 39);
  assert.equal(snap.timeString24, '۱۴:۵۴:۳۹');
  assert.equal(snap.timeShort24, '۱۴:۵۴');
  assert.equal(snap.periodLabel, 'عصر');
  assert.equal(snap.gregorianNumeric, '2026/12/16');
  assert.equal(snap.gregorianLong, '۱۶ دسامبر ۲۰۲۶');
  assert.equal(snap.hijriLong, '۷ رجب ۱۴۴۸ ه‍.ق');
  assert.equal(snap.secondHandDeg, 39 * 6);
  assert.ok(snap.minuteHandDeg > 54 * 6 && snap.minuteHandDeg < 55 * 6);
  assert.ok(snap.hourHandDeg > 60 && snap.hourHandDeg < 90);
});

test('rolls over weekday and Jalali date cleanly at Tehran midnight (+03:30)', () => {
  // 2026-12-16T20:31:00Z = Tehran 00:01:00 on Thursday 26 Azar 1405
  const snap = getIranClockSnapshot('2026-12-16T20:31:00.000Z');
  assert.equal(snap.weekdayName, 'پنج‌شنبه');
  assert.equal(snap.jalaliNumeric, '۱۴۰۵/۰۹/۲۶');
  assert.equal(snap.timeString24, '۰۰:۰۱:۰۰');
  assert.equal(snap.periodLabel, 'بامداد');
});

test('resolveEffectiveUpdateInfo replaces legacy placeholder and epoch-0 dates with real audit/boot timestamp', () => {
  const resolved = resolveEffectiveUpdateInfo({
    updatedAtIso: undefined,
    updatedDateJalali: LEGACY_PLACEHOLDER_DATE_JALALI,
    auditTimestampsIso: ['2026-12-16T11:24:39.000Z'],
    fallbackIso: '2026-12-16T08:00:00.000Z',
  });
  assert.equal(resolved.updatedAtIso, '2026-12-16T11:24:39.000Z');
  assert.equal(resolved.updatedDateJalali, '۱۴۰۵/۰۹/۲۵');

  const resolvedFromEpoch = resolveEffectiveUpdateInfo({
    updatedAtIso: '1970-01-01T00:00:00.000Z',
    updatedDateJalali: '۱۳۴۸/۱۰/۱۱',
    auditTimestampsIso: [],
    fallbackIso: '2026-12-16T11:24:39.000Z',
  });
  assert.equal(resolvedFromEpoch.updatedAtIso, '2026-12-16T11:24:39.000Z');
  assert.equal(resolvedFromEpoch.updatedDateJalali, '۱۴۰۵/۰۹/۲۵');
});

test('formatIranUpdateDisplay formats real Jalali date and Tehran hour', () => {
  const formatted = formatIranUpdateDisplay('2026-12-16T11:24:39.000Z', '۱۴۰۵/۰۹/۲۵');
  assert.equal(formatted.dateText, '۱۴۰۵/۰۹/۲۵');
  assert.equal(formatted.timeShort, '۱۴:۵۴');
  assert.equal(formatted.fullText, '۱۴۰۵/۰۹/۲۵ — ساعت ۱۴:۵۴');
});

test('stampNowUpdateMetadata stamps current real Iran metadata without legacy placeholders', () => {
  const stamped = stampNowUpdateMetadata(new Date('2026-12-16T11:24:39.000Z'));
  assert.equal(stamped.updatedDateJalali, '۱۴۰۵/۰۹/۲۵');
  assert.equal(stamped.currentDateJalali, 'چهارشنبه ۲۵ آذر ۱۴۰۵');
  assert.equal(stamped.updatedAtIso, '2026-12-16T11:24:39.000Z');
});
