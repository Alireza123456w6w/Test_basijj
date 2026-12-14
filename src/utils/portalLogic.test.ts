import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_NEWS,
  buildHeroSlidesFromNews,
  filterNews,
  formatStatusLabel,
  generateTrackingCode,
  isSafeAssetOrHttpUrl,
  isValidIranianNationalId,
  nextSlideIndex,
  normalizeDigits,
  prevSlideIndex,
  sanitizeMediaFilename,
  toPersianDigits,
  validateNewsInput,
  validateNoticeInput,
  validatePortalSettings,
  validateServiceSubmission,
} from './portalLogic.ts';

describe('portalLogic pure helpers', () => {
  it('converts digits to and from Persian numerals accurately', () => {
    assert.equal(toPersianDigits('1405/09/24'), '۱۴۰۵/۰۹/۲۴');
    assert.equal(normalizeDigits('۰۹۱۸۱۲۳۴۵۶۷'), '09181234567');
    assert.equal(normalizeDigits('٠٩١٨'), '0918');
  });

  it('cycles hero slide indexes cleanly in both directions', () => {
    assert.equal(nextSlideIndex(0, 3), 1);
    assert.equal(nextSlideIndex(2, 3), 0);
    assert.equal(prevSlideIndex(0, 3), 2);
    assert.equal(prevSlideIndex(2, 3), 1);
    assert.equal(nextSlideIndex(0, 0), 0);
  });

  it('filters news by category and normalized Persian/Arabic search text', () => {
    const jehadi = filterNews(INITIAL_NEWS, { category: 'jehadi' });
    assert.ok(jehadi.length >= 2);
    assert.ok(jehadi.every((item) => item.category === 'jehadi'));

    // Arabic ي / ك normalization check
    const queryMatches = filterNews(INITIAL_NEWS, { query: 'معيشتي' });
    assert.ok(queryMatches.length >= 1);
    assert.ok(queryMatches.some((item) => item.id === 'news-1'));

    const empty = filterNews(INITIAL_NEWS, { query: 'عبارت_ناموجود_۹۹۹' });
    assert.equal(empty.length, 0);
  });

  it('validates Iranian national IDs properly', () => {
    assert.equal(isValidIranianNationalId('0013520849'), true);
    assert.equal(isValidIranianNationalId('۰۰۱۳۵۲۰۸۴۹'), true);
    assert.equal(isValidIranianNationalId('1111111111'), false);
    assert.equal(isValidIranianNationalId('12345'), false);
  });

  it('validates service submission rules per service type', () => {
    const invalidMembership = validateServiceSubmission({
      serviceType: 'membership',
      fullName: 'علی',
      phone: '09181234567',
      nationalId: '',
      details: '',
    });
    assert.equal(invalidMembership.valid, false);
    if (!invalidMembership.valid) {
      assert.ok(invalidMembership.errors.nationalId);
    }

    const validMembership = validateServiceSubmission({
      serviceType: 'membership',
      fullName: 'علیرضا محمدی',
      phone: '۰۹۱۸۱۲۳۴۵۶۷',
      nationalId: '۰۰۱۳۵۲۰۸۴۹',
      details: 'علاقه‌مند به همکاری فرهنگی',
    });
    assert.equal(validMembership.valid, true);
    if (validMembership.valid) {
      assert.equal(validMembership.sanitized.phone, '09181234567');
      assert.equal(validMembership.sanitized.nationalId, '0013520849');
    }

    const shortCounseling = validateServiceSubmission({
      serviceType: 'counseling',
      fullName: 'حسین رضایی',
      phone: '09187654321',
      details: 'کم',
    });
    assert.equal(shortCounseling.valid, false);
    if (!shortCounseling.valid) {
      assert.ok(shortCounseling.errors.details);
    }
  });

  it('generates formatted tracking codes and status labels', () => {
    assert.equal(generateTrackingCode(42), 'KNG-1405-0042');
    assert.equal(generateTrackingCode(1003, '۱۴۰۵'), 'KNG-1405-1003');
    assert.equal(formatStatusLabel('approved'), 'تأیید و اقدام شده');
  });

  it('blocks dangerous URL schemes and sanitizes uploaded media filenames', () => {
    assert.equal(isSafeAssetOrHttpUrl('javascript:alert(1)'), false);
    assert.equal(isSafeAssetOrHttpUrl('data:text/html,<script>'), false);
    assert.equal(isSafeAssetOrHttpUrl('/api/media/photo.jpg'), true);
    assert.equal(isSafeAssetOrHttpUrl('https://example.com/banner.jpg'), true);
    assert.equal(sanitizeMediaFilename('../../etc/passwd.jpg'), 'passwd.jpg');
  });

  it('validates news, notice, and portal settings payloads cleanly', () => {
    const badNews = validateNewsInput({ title: 'کم', category: 'jehadi', summary: 'کم', body: [] });
    assert.equal(badNews.valid, false);

    const goodNews = validateNewsInput({
      title: 'برگزاری اردوی جهادی زمستان ۱۴۰۵ در محله دستغیب',
      category: 'jehadi',
      summary: 'اردوی جهادی محرومیت‌زدایی با حضور داوطلبان محله برگزار می‌شود.',
      body: ['پاراگراف اول گزارش کامل برنامه جهادی پایگاه.'],
      img: '/api/media/sample.jpg',
    });
    assert.equal(goodNews.valid, true);

    const goodNotice = validateNoticeInput({
      badgeText: 'اطلاعیه جدید',
      variant: 'important',
      title: 'فراخوان عمومی نشست هم‌اندیشی بسیجیان',
      summary: 'از کلیه اعضای فعال پایگاه جهت حضور در جلسه عمومی دعوت می‌شود.',
    });
    assert.equal(goodNotice.valid, true);

    const goodSettings = validatePortalSettings({
      siteTitle: 'پایگاه مقاومت بسیج شهید دستغیب کنگاور',
      phone: '۰۸۳-۴۸۲۲۳۱۰۰',
    });
    assert.equal(goodSettings.valid, true);

    const slides = buildHeroSlidesFromNews(INITIAL_NEWS, ['news-2', 'news-0']);
    assert.equal(slides.length, 3);
    assert.equal(slides[0].newsId, 'news-2');
  });
});

