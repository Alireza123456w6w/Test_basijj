import { useEffect, useState } from 'react';
import {
  Bot,
  Clock,
  Lock,
  RefreshCw,
  ShieldCheck,
  Unlock,
  Wrench,
  X,
} from 'lucide-react';
import type { AdminAuditEntry } from '../utils/portalLogic';
import type { SecuritySettings } from '../utils/portalSecurity';
import { resolveApiUrl } from '../utils/runtimeConfig';

interface LockedIpSummary {
  ip: string;
  failedCount: number;
  locked: boolean;
  lockedUntilMs: number;
}

interface AdminSecurityPanelProps {
  adminToken: string;
  /** پس از هر تغییر تنظیمات برای تازه‌سازی داده‌های درگاه فراخوانی می‌شود. */
  onChanged: () => void | Promise<void>;
}

const SECURITY_LOG_ACTIONS = ['تلاش ورود ربات', 'ورود ناموفق', 'ورود موفق مدیر', 'رفع قفل IP', 'ویرایش تنظیمات امنیتی'];

export function AdminSecurityPanel({ adminToken, onChanged }: AdminSecurityPanelProps) {
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState<SecuritySettings | null>(null);
  const [lockedIps, setLockedIps] = useState<LockedIpSummary[]>([]);
  const [securityLogs, setSecurityLogs] = useState<AdminAuditEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (open && adminToken) {
      void refresh();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, adminToken]);

  async function refresh() {
    setLoadError(null);
    setMessage(null);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/security'), {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.status === 401) {
        setLoadError('نشست مدیریت منقضی شده است؛ لطفاً دوباره وارد شوید.');
        return;
      }
      const data = (await res.json()) as {
        settings?: SecuritySettings;
        lockedIps?: LockedIpSummary[];
        securityLogs?: AdminAuditEntry[];
        error?: string;
      };
      if (!res.ok || !data.settings) {
        setLoadError(data.error ?? 'خطا در دریافت تنظیمات امنیتی.');
        return;
      }
      setSettings(data.settings);
      setLockedIps(data.lockedIps ?? []);
      setSecurityLogs(data.securityLogs ?? []);
    } catch {
      setLoadError('ارتباط با سرور برقرار نشد.');
    }
  }

  async function updateSetting(key: 'botProtectionEnabled' | 'maintenanceMode', value: boolean) {
    if (!settings || busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/security'), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ ...settings, [key]: value }),
      });
      const data = (await res.json()) as { settings?: SecuritySettings; error?: string; errors?: Record<string, string> };
      if (!res.ok || !data.settings) {
        const firstErr = data.errors ? Object.values(data.errors)[0] : undefined;
        setMessage({ ok: false, text: firstErr ?? data.error ?? 'ذخیره تنظیمات انجام نشد.' });
        return;
      }
      setSettings(data.settings);
      const label =
        key === 'botProtectionEnabled'
          ? `تشخیص ربات ${data.settings.botProtectionEnabled ? 'فعال' : 'غیرفعال'} شد.`
          : `حالت بروزرسانی سایت ${data.settings.maintenanceMode ? 'فعال' : 'غیرفعال'} شد.`;
      setMessage({ ok: true, text: label });
      await onChanged();
      await refresh();
    } catch {
      setMessage({ ok: false, text: 'خطا در ارتباط با سرور.' });
    } finally {
      setBusy(false);
    }
  }

  async function unlockIp(ip: string) {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/security/unlock'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ ip }),
      });
      const data = (await res.json()) as { ok?: boolean; lockedIps?: LockedIpSummary[]; error?: string };
      if (!res.ok) {
        setMessage({ ok: false, text: data.error ?? 'رفع قفل انجام نشد.' });
        return;
      }
      setLockedIps(data.lockedIps ?? []);
      setMessage({ ok: true, text: `قفل نشانی ${ip} با موفقیت برداشته شد.` });
      await refresh();
    } catch {
      setMessage({ ok: false, text: 'خطا در ارتباط با سرور.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        aria-label="مرکز کنترل امنیت درگاه"
        title="مرکز کنترل امنیت"
        onClick={() => setOpen((prev) => !prev)}
        className="fixed bottom-4 left-4 z-40 inline-flex items-center justify-center w-12 h-12 rounded-full bg-light-primary text-light-on-primary border-2 border-gold-accent shadow-lg hover:bg-light-primary-container transition-colors cursor-pointer"
      >
        <ShieldCheck className="w-6 h-6" aria-hidden="true" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-gutter-md" role="dialog" aria-modal="true" aria-label="مرکز کنترل امنیت درگاه">
          <button
            type="button"
            aria-label="بستن پنجره"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-black/50 cursor-default"
          />
          <div className="relative w-full max-w-2xl max-h-[88vh] overflow-y-auto bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-xl">
            <div className="sticky top-0 bg-light-primary text-light-on-primary px-gutter-lg py-gutter-md border-b-2 border-gold-accent flex items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                <ShieldCheck className="w-5 h-5 text-gold-accent shrink-0" aria-hidden="true" />
                <h2 className="font-title text-title-lg font-semibold">مرکز کنترل امنیت درگاه</h2>
              </div>
              <div className="flex items-center gap-gutter-xs">
                <button
                  type="button"
                  aria-label="تازه‌سازی"
                  onClick={() => void refresh()}
                  disabled={busy}
                  className="inline-flex items-center justify-center w-8 h-8 rounded border border-light-on-primary/30 hover:bg-light-primary-container cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="بستن"
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center justify-center w-8 h-8 rounded border border-light-on-primary/30 hover:bg-light-primary-container cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="p-gutter-lg flex flex-col gap-gutter-lg font-body text-body-md">
              {loadError && (
                <p className="p-gutter-sm bg-light-error-container text-light-on-error-container rounded border border-light-outline-variant">
                  {loadError}
                </p>
              )}
              {message && (
                <p
                  className={`p-gutter-sm rounded border border-light-outline-variant ${
                    message.ok ? 'bg-light-secondary-container/40 text-light-on-secondary-container' : 'bg-light-error-container text-light-on-error-container'
                  }`}
                >
                  {message.text}
                </p>
              )}

              {settings && (
                <section className="flex flex-col gap-gutter-md">
                  <h3 className="font-title text-title-md font-semibold text-light-primary flex items-center gap-gutter-xs">
                    <Lock className="w-4 h-4" aria-hidden="true" />
                    تنظیمات امنیتی
                  </h3>

                  <div className="flex flex-col gap-gutter-sm">
                    <div className="flex items-start justify-between gap-gutter-md p-gutter-md bg-light-surface-container-low rounded border border-light-outline-variant">
                      <div className="flex flex-col gap-gutter-xs">
                        <span className="font-label text-label-lg font-semibold flex items-center gap-gutter-xs">
                          <Bot className="w-4 h-4 text-light-secondary" aria-hidden="true" />
                          تشخیص ربات و مسدودسازی خودکار
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant leading-7">
                          درخواست‌های خودکار با امضای ابزارهای ربات در مسیر ورود مدیریت شناسایی، مسدود و در گزارش ثبت
                          می‌شوند. قفل خودکار IP پس از تلاش‌های ناموفق پیاپی (۵ بار، ۱۵ دقیقه) همیشه فعال است.
                        </span>
                      </div>
                      <ToggleSwitch
                        checked={settings.botProtectionEnabled}
                        disabled={busy}
                        onLabel="فعال"
                        offLabel="غیرفعال"
                        onToggleChange={() => void updateSetting('botProtectionEnabled', !settings.botProtectionEnabled)}
                      />
                    </div>

                    <div className="flex items-start justify-between gap-gutter-md p-gutter-md bg-light-surface-container-low rounded border border-light-outline-variant">
                      <div className="flex flex-col gap-gutter-xs">
                        <span className="font-label text-label-lg font-semibold flex items-center gap-gutter-xs">
                          <Wrench className="w-4 h-4 text-light-secondary" aria-hidden="true" />
                          حالت «سایت در حال بروزرسانی»
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant leading-7">
                          در حالت فعال، بازدیدکنندگان صفحه «سایت در حال بروزرسانی است» را می‌بینند و دسترسی‌های عمومی
                          موقتاً بسته می‌شود. پنل مدیریت و همین مرکز کنترل امنیت همچنان در دسترس می‌ماند.
                        </span>
                      </div>
                      <ToggleSwitch
                        checked={settings.maintenanceMode}
                        disabled={busy}
                        onLabel="فعال"
                        offLabel="غیرفعال"
                        onToggleChange={() => void updateSetting('maintenanceMode', !settings.maintenanceMode)}
                      />
                    </div>
                  </div>
                </section>
              )}

              <section className="flex flex-col gap-gutter-sm">
                <h3 className="font-title text-title-md font-semibold text-light-primary flex items-center gap-gutter-xs">
                  <Clock className="w-4 h-4" aria-hidden="true" />
                  نشانی‌های IP زیر پوشش امنیتی
                </h3>
                {lockedIps.length === 0 ? (
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    در حال حاضر نشانی مسدودی وجود ندارد؛ همه‌چیز آرام است.
                  </p>
                ) : (
                  <ul className="divide-y divide-light-outline-variant border border-light-outline-variant rounded overflow-hidden">
                    {lockedIps.map((item) => (
                      <li key={item.ip} className="flex items-center justify-between gap-gutter-sm p-gutter-sm bg-light-surface-container-low">
                        <div className="flex flex-col gap-0.5">
                          <span className="font-mono text-mono-sm text-light-on-surface" dir="ltr">
                            {item.ip}
                          </span>
                          <span className="font-label text-label-sm text-light-on-surface-variant">
                            {item.locked ? 'قفل فعال است' : 'تلاش‌های ناموفق ثبت‌شده'}
                          </span>
                        </div>
                        <div className="flex items-center gap-gutter-sm shrink-0">
                          <span
                            className={`font-label text-label-sm px-2 py-0.5 rounded ${
                              item.locked ? 'bg-light-error-container text-light-on-error-container' : 'bg-light-surface-variant text-light-on-surface-variant'
                            }`}
                          >
                            {item.locked ? 'مسدود' : `${item.failedCount} تلاش`}
                          </span>
                          {item.locked && (
                            <button
                              type="button"
                              onClick={() => void unlockIp(item.ip)}
                              disabled={busy}
                              className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded border border-light-outline-variant hover:bg-light-surface-container-high font-label text-label-sm cursor-pointer disabled:opacity-60"
                            >
                              <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                              رفع قفل
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="flex flex-col gap-gutter-sm">
                <h3 className="font-title text-title-md font-semibold text-light-primary flex items-center gap-gutter-xs">
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  گزارش رویدادهای امنیتی
                </h3>
                {securityLogs.length === 0 ? (
                  <p className="font-body text-body-md text-light-on-surface-variant">هنوز رویداد امنیتی ثبت نشده است.</p>
                ) : (
                  <ul className="divide-y divide-light-outline-variant border border-light-outline-variant rounded max-h-64 overflow-y-auto">
                    {securityLogs.map((log) => (
                      <li key={log.id} className="p-gutter-sm flex flex-col gap-0.5 bg-light-surface-container-low">
                        <div className="flex items-center justify-between gap-gutter-sm">
                          <span className="font-label text-label-sm font-semibold text-light-primary">{log.action}</span>
                          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" dir="ltr">
                            {log.timestampIso.slice(0, 19).replace('T', ' ')}
                          </span>
                        </div>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          {log.detail} — {log.actor}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <p className="font-label text-label-sm text-light-on-surface-variant/70 text-center">
                گزارش تلاش‌های ناموفق و ربات‌ها به‌صورت خودکار در همین مرکز ثبت می‌شود.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function ToggleSwitch({
  checked,
  disabled,
  onLabel,
  offLabel,
  onToggleChange,
}: {
  checked: boolean;
  disabled?: boolean;
  onLabel: string;
  offLabel: string;
  onToggleChange: () => void;
}) {
  return (
    <div className="flex items-center gap-gutter-xs shrink-0">
      <span className="font-label text-label-sm text-light-on-surface-variant">{checked ? onLabel : offLabel}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={onToggleChange}
        className={`relative w-12 h-7 rounded-full transition-colors cursor-pointer disabled:opacity-60 ${
          checked ? 'bg-light-tertiary-container' : 'bg-light-surface-variant'
        }`}
      >
        <span
          className={`absolute top-1 ${checked ? 'end-1' : 'start-1'} w-5 h-5 rounded-full bg-light-surface-bright border border-light-outline-variant shadow-sm transition-all`}
        />
      </button>
    </div>
  );
}
