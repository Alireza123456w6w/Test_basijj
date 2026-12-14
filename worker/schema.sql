CREATE TABLE IF NOT EXISTS service_requests (
  tracking_code TEXT PRIMARY KEY,
  service_type TEXT NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  national_id TEXT,
  age_group TEXT,
  address TEXT,
  details TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  submitted_at_jalali TEXT NOT NULL,
  created_at_iso TEXT NOT NULL,
  unit_note TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_service_requests_status ON service_requests(status);
CREATE INDEX IF NOT EXISTS idx_service_requests_created ON service_requests(created_at_iso);

INSERT OR IGNORE INTO service_requests (
  tracking_code, service_type, full_name, phone, national_id, age_group, address, details, status, submitted_at_jalali, created_at_iso, unit_note
) VALUES
  (
    'KNG-1405-1001',
    'jehadi_group',
    'امیرحسین مرادی',
    '09180001001',
    NULL,
    'جوانان (۱۸ تا ۳۰ سال)',
    'کنگاور، خیابان شهید دستغیب',
    'آمادگی برای همکاری در بخش عمرانی و رنگ‌آمیزی مدارس محله در روزهای پنج‌شنبه و جمعه.',
    'approved',
    '۱۴۰۵/۰۹/۱۸',
    '2026-12-09T09:30:00.000Z',
    'درخواست شما در کارگروه جهادی تأیید و به گروه عملیاتی آذرماه اضافه شد.'
  ),
  (
    'KNG-1405-1002',
    'membership',
    'محمدرضا طاهری',
    '09180001002',
    '3300000000',
    'نوجوانان (۱۲ تا ۱۷ سال)',
    'کنگاور، محله شهید دستغیب، کوچه یاس',
    'متقاضی ثبت‌نام در حلقه صالحین و کلاس‌های تقویتی پایه دهم.',
    'reviewing',
    '۱۴۰۵/۰۹/۲۲',
    '2026-12-13T11:15:00.000Z',
    'پرونده در حال تطبیق مدارک توسط واحد نیروی انسانی پایگاه است.'
  );

