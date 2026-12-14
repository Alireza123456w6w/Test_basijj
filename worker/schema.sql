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
