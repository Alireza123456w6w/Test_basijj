import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_NEWS,
  buildHeroSlidesFromNews,
  clampIntegerInput,
  filterNews,
  formatStatusLabel,
  generateRandomTrackingCode,
  generateTrackingCode,
  getActiveDomesticMessengers,
  getFooterMessengerInfo,
  isSafeAssetOrHttpUrl,
  isValidIranianNationalId,
  nextSlideIndex,
  normalizeDigits,
  parseVideoSource,
  prevSlideIndex,
  redactPublicServiceRecord,
  sanitizeMediaFilename,
  sanitizeNumericInput,
  toPersianDigits,
  validateAudioTrackInput,
  validateNewsInput,
  validateNoticeInput,
  validatePhotoGalleryInput,
  validatePortalSettings,
  validatePublicationInput,
  validateServiceSubmission,
  validateVideoReportInput,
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

  it('generates formatted tracking codes, unguessable random codes, redacted public records, and status labels', () => {
    assert.equal(generateTrackingCode(42), 'KNG-1405-0042');
    assert.equal(generateTrackingCode(1003, '۱۴۰۵'), 'KNG-1405-1003');
    const codeA = generateRandomTrackingCode('۱۴۰۵');
    const codeB = generateRandomTrackingCode('1405');
    assert.match(codeA, /^KNG-1405-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{10}$/);
    assert.match(codeB, /^KNG-1405-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{10}$/);
    assert.notEqual(codeA, codeB);

    const redacted = redactPublicServiceRecord({
      trackingCode: codeA,
      serviceType: 'membership',
      fullName: 'علی رضایی',
      phone: '09181234567',
      nationalId: '3300000000',
      address: 'کنگاور',
      details: 'متن محرمانه',
      status: 'pending',
      submittedAtJalali: '۱۴۰۵/۰۹/۲۴',
      createdAtIso: '2026-12-15T00:00:00.000Z',
      unitNote: 'در صف بررسی',
    });
    assert.equal(redacted.phone, '');
    assert.equal(redacted.details, '');
    assert.equal(redacted.nationalId, undefined);
    assert.equal(redacted.address, undefined);
    assert.equal(redacted.trackingCode, codeA);
    assert.equal(formatStatusLabel('approved'), 'تأیید و اقدام شده');
  });

  it('blocks dangerous URL schemes and sanitizes uploaded media filenames', () => {
    assert.equal(isSafeAssetOrHttpUrl('javascript:alert(1)'), false);
    assert.equal(isSafeAssetOrHttpUrl('data:text/html,<script>'), false);
    assert.equal(isSafeAssetOrHttpUrl('/api/media/photo.jpg'), true);
    assert.equal(isSafeAssetOrHttpUrl('https://example.com/banner.jpg'), true);
    assert.equal(sanitizeMediaFilename('../../etc/passwd.jpg'), 'passwd.jpg');
  });

  it('validates news, notice, maintenance/visibility settings, and hidden hero slides cleanly', () => {
    const badNews = validateNewsInput({ title: 'کم', category: 'jehadi', summary: 'کم', body: [] });
    assert.equal(badNews.valid, false);

    const goodNews = validateNewsInput({
      title: 'برگزاری اردوی جهادی زمستان ۱۴۰۵ در محله دستغیب',
      category: 'jehadi',
      summary: 'اردوی جهادی محرومیت‌زدایی با حضور داوطلبان محله برگزار می‌شود.',
      body: ['پاراگراف اول گزارش کامل برنامه جهادی پایگاه.'],
      img: '/api/media/sample.jpg',
      hidden: true,
      pinned: true,
    });
    assert.equal(goodNews.valid, true);
    if (goodNews.valid) {
      assert.equal(goodNews.sanitized.hidden, true);
      assert.equal(goodNews.sanitized.pinned, true);
    }

    const goodNotice = validateNoticeInput({
      badgeText: 'اطلاعیه جدید',
      variant: 'important',
      title: 'فراخوان عمومی نشست هم‌اندیشی بسیجیان',
      summary: 'از کلیه اعضای فعال پایگاه جهت حضور در جلسه عمومی دعوت می‌شود.',
      hidden: true,
    });
    assert.equal(goodNotice.valid, true);
    if (goodNotice.valid) {
      assert.equal(goodNotice.sanitized.hidden, true);
    }

    const goodSettings = validatePortalSettings({
      siteTitle: 'پایگاه مقاومت بسیج شهید دستغیب کنگاور',
      phone: '۰۸۳-۴۸۲۲۳۱۰۰',
      maintenanceMode: true,
      maintenanceTitle: 'درگاه در حال ارتقا است',
      showNews: false,
      maxFailedAttempts: 4,
      ipBanMinutes: 45,
    });
    assert.equal(goodSettings.valid, true);
    if (goodSettings.valid) {
      assert.equal(goodSettings.sanitized.maintenanceMode, true);
      assert.equal(goodSettings.sanitized.showNews, false);
      assert.equal(goodSettings.sanitized.maxFailedAttempts, 4);
      assert.equal(goodSettings.sanitized.ipBanMinutes, 45);
    }

    const withHidden = INITIAL_NEWS.map((item) =>
      item.id === 'news-2' ? { ...item, hidden: true } : item
    );
    const slides = buildHeroSlidesFromNews(withHidden, ['news-2', 'news-0']);
    assert.equal(slides.length, 3);
    assert.equal(slides[0].newsId, 'news-0');
    assert.ok(slides.every((s) => s.newsId !== 'news-2'));
  });

  it('validates multimedia photo, video, audio, and publication inputs safely', () => {
    assert.equal(validatePhotoGalleryInput({ title: 'کوتاه', coverImg: 'javascript:alert(1)' }).valid, false);
    const photoOk = validatePhotoGalleryInput({
      title: 'گزارش تصویری رزمایش مواسات',
      coverImg: '/api/media/pic.jpg',
    });
    assert.equal(photoOk.valid, true);

    const videoOk = validateVideoReportInput({
      title: 'گزارش ویدیویی اردوی جهادی کنگاور',
      thumbnail: 'https://cdn.example.com/thumb.jpg',
      aparatUrl: 'https://www.aparat.com/v/xYz12Ab',
    });
    assert.equal(videoOk.valid, true);
    if (videoOk.valid) {
      assert.equal(videoOk.sanitized.aparatUrl, 'https://www.aparat.com/v/xYz12Ab');
    }

    const parsedAparat = parseVideoSource('www.aparat.com/embed/qWe78Rt');
    assert.deepEqual(parsedAparat, {
      kind: 'aparat',
      videoId: 'qWe78Rt',
      embedUrl: 'https://www.aparat.com/video/video/embed/videohash/qWe78Rt/vt/frame',
      watchUrl: 'https://www.aparat.com/v/qWe78Rt',
    });

    const parsedIframe = parseVideoSource(
      '<iframe src="https://www.aparat.com/video/video/embed/videohash/LmN45Kp/vt/frame"></iframe>'
    );
    assert.equal(parsedIframe?.kind, 'aparat');
    if (parsedIframe?.kind === 'aparat') {
      assert.equal(parsedIframe.videoId, 'LmN45Kp');
    }

    const parsedDirectVideo = parseVideoSource('https://cdn.example.com/report.mp4');
    assert.deepEqual(parsedDirectVideo, {
      kind: 'direct_video',
      src: 'https://cdn.example.com/report.mp4',
    });

    assert.equal(parseVideoSource('javascript:alert(1)'), null);
    assert.equal(
      validateVideoReportInput({ title: 'تست ویدیو', aparatUrl: 'javascript:alert(1)' }).valid,
      false
    );

    const galleryDirectLinks = validatePhotoGalleryInput({
      title: 'گزارش تصویری لینک مستقیم',
      coverImg: 'https://example.com/cover.jpg',
      frames: [
        { img: 'https://example.com/1.jpg', caption: 'تصویر اول' },
        { img: 'https://example.com/2.jpg', caption: 'تصویر دوم' },
      ],
    });
    assert.equal(galleryDirectLinks.valid, true);
    if (galleryDirectLinks.valid) {
      assert.equal(galleryDirectLinks.sanitized.frames.length, 2);
      assert.equal(galleryDirectLinks.sanitized.photoCount, 2);
    }

    const audioOk = validateAudioTrackInput({
      title: 'سرود حماسی جوانان پایگاه شهید دستغیب',
      speaker: 'گروه سرود محله',
    });
    assert.equal(audioOk.valid, true);

    const pubOk = validatePublicationInput({
      title: 'ویژه‌نامه فجر ۱۴۰۵',
      highlights: ['مقاله اول', 'مصاحبه فرماندهی'],
    });
    assert.equal(pubOk.valid, true);
  });

  it('expands Iranian domestic messengers and hides empty ones on public site', () => {
    const saved = validatePortalSettings({
      eitaaHandle: '',
      baleHandle: '@dastgheib_bale',
      rubikaHandle: '@dastgheib_rubika',
      soroushHandle: '   ',
      igapHandle: '@dastgheib_igap',
      gapHandle: '',
      shadHandle: '@dastgheib_shad',
      virastyHandle: '',
      aparatHandle: '',
    });
    assert.equal(saved.valid, true);
    if (saved.valid) {
      assert.equal(saved.sanitized.eitaaHandle, '');
      assert.equal(saved.sanitized.rubikaHandle, '@dastgheib_rubika');
      const active = getActiveDomesticMessengers(saved.sanitized);
      assert.deepEqual(
        active.map((c) => c.shortName),
        ['بله', 'روبیکا', 'آی‌گپ', 'شاد']
      );
      const footerInfo = getFooterMessengerInfo(saved.sanitized);
      assert.ok(footerInfo);
      assert.equal(footerInfo.displayHandle, '@dastgheib_bale (بله)');
    }

    const allEmpty = validatePortalSettings({
      eitaaHandle: '',
      baleHandle: '',
      rubikaHandle: '',
      soroushHandle: '',
      igapHandle: '',
      gapHandle: '',
      shadHandle: '',
      virastyHandle: '',
      aparatHandle: '',
    });
    assert.equal(allEmpty.valid, true);
    if (allEmpty.valid) {
      assert.equal(getActiveDomesticMessengers(allEmpty.sanitized).length, 0);
      assert.equal(getFooterMessengerInfo(allEmpty.sanitized), null);
    }
  });

  it('sanitizes and clamps Persian and Latin numeric inputs safely including empty state', () => {
    assert.equal(sanitizeNumericInput('۱۲a۳b۴'), '1234');
    assert.equal(sanitizeNumericInput(''), '');
    assert.equal(sanitizeNumericInput(undefined), '');
    assert.equal(clampIntegerInput('', 1, 30, 3), 3);
    assert.equal(clampIntegerInput('۹', 1, 30, 3), 9);
    assert.equal(clampIntegerInput('۴۵', 5, 1440, 30), 45);
    assert.equal(clampIntegerInput('999', 1, 30, 3), 30);

    const newsWithPersianMinutes = validateNewsInput({
      title: 'خبر آزمایشی مدت مطالعه فارسی',
      category: 'cultural',
      summary: 'خلاصه خبر آزمایشی برای بررسی خواندن اعداد فارسی در مدت زمان مطالعه.',
      body: ['پاراگراف اول خبر آزمایشی جهت تست واحد.'],
      readingMinutes: '۹' as unknown as number,
    });
    assert.equal(newsWithPersianMinutes.valid, true);
    if (newsWithPersianMinutes.valid) {
      assert.equal(newsWithPersianMinutes.sanitized.readingMinutes, 9);
    }
  });
});


