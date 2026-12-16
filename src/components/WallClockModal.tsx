import { useEffect, useState } from 'react';
import { Calendar, Clock, RefreshCw } from 'lucide-react';
import {
  formatIranUpdateDisplay,
  getIranClockSnapshot,
  toIranPersianDigits,
} from '../utils/iranTime';
import type { PortalSettings } from '../utils/portalLogic';
import { ModalShell } from './PortalModals';

interface WallClockModalProps {
  settings: PortalSettings;
  onClose: () => void;
}

const CLOCK_NUMERALS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

export function WallClockModal({ settings, onClose }: WallClockModalProps) {
  const [snap, setSnap] = useState(() => getIranClockSnapshot());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSnap(getIranClockSnapshot());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const updateInfo = formatIranUpdateDisplay(
    settings.updatedAtIso,
    settings.updatedDateJalali
  );

  return (
    <ModalShell title="ساعت دیواری و تقویم رسمی ایران" onClose={onClose}>
      <div className="flex flex-col gap-gutter-lg">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-center">
          {/* Analog Wall Clock */}
          <div className="flex flex-col items-center justify-center bg-light-surface border border-light-outline-variant rounded-md p-gutter-md">
            <svg
              data-testid="wall-clock-svg"
              viewBox="0 0 240 240"
              className="w-56 h-56 sm:w-60 sm:h-60 select-none"
              role="img"
              aria-label={`ساعت دیواری رسمی ایران: ${snap.timeString24}`}
            >
              {/* Outer Institutional Navy & Gold Wall Bezel */}
              <circle cx="120" cy="120" r="114" fill="#003441" stroke="#EAC16D" strokeWidth="4" />
              <circle cx="120" cy="120" r="106" fill="#FBF9F4" stroke="#005062" strokeWidth="1.5" />
              <circle
                cx="120"
                cy="120"
                r="101"
                fill="none"
                stroke="#EAC16D"
                strokeWidth="0.75"
                strokeOpacity="0.65"
              />

              {/* 60 Minute & 12 Hour Ticks */}
              {Array.from({ length: 60 }, (_, idx) => {
                const angle = idx * 6;
                const isMajor = idx % 5 === 0;
                return (
                  <line
                    key={idx}
                    x1="120"
                    y1={isMajor ? 22 : 24}
                    x2="120"
                    y2={isMajor ? 32 : 28}
                    stroke={isMajor ? '#003441' : '#6F797A'}
                    strokeWidth={isMajor ? 2.4 : 1}
                    strokeLinecap="round"
                    transform={`rotate(${angle} 120 120)`}
                  />
                );
              })}

              {/* Persian Hour Numerals */}
              {CLOCK_NUMERALS.map((num, idx) => {
                const angleRad = ((idx * 30 - 90) * Math.PI) / 180;
                const r = 76;
                const x = 120 + r * Math.cos(angleRad);
                const y = 120 + r * Math.sin(angleRad);
                return (
                  <text
                    key={num}
                    x={x}
                    y={y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#003441"
                    fontSize="14"
                    fontWeight="700"
                    fontFamily="Vazirmatn, sans-serif"
                  >
                    {toIranPersianDigits(num)}
                  </text>
                );
              })}

              {/* Dial Inscription */}
              <text
                x="120"
                y="78"
                textAnchor="middle"
                fill="#005062"
                fontSize="9"
                fontWeight="600"
                fontFamily="Vazirmatn, sans-serif"
              >
                وقت رسمی ایران
              </text>
              <text
                x="120"
                y="164"
                textAnchor="middle"
                fill="#5A4512"
                fontSize="8.5"
                fontWeight="500"
                fontFamily="Vazirmatn, sans-serif"
              >
                تهران · کنگاور
              </text>

              {/* Hour Hand */}
              <g data-testid="clock-hour-hand" transform={`rotate(${snap.hourHandDeg} 120 120)`}>
                <line
                  x1="120"
                  y1="130"
                  x2="120"
                  y2="68"
                  stroke="#003441"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                />
              </g>

              {/* Minute Hand */}
              <g data-testid="clock-minute-hand" transform={`rotate(${snap.minuteHandDeg} 120 120)`}>
                <line
                  x1="120"
                  y1="134"
                  x2="120"
                  y2="46"
                  stroke="#005062"
                  strokeWidth="3.6"
                  strokeLinecap="round"
                />
              </g>

              {/* Second Hand */}
              <g data-testid="clock-second-hand" transform={`rotate(${snap.secondHandDeg} 120 120)`}>
                <line
                  x1="120"
                  y1="140"
                  x2="120"
                  y2="36"
                  stroke="#B68621"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <circle cx="120" cy="140" r="2.5" fill="#B68621" />
              </g>

              {/* Center Cap */}
              <circle cx="120" cy="120" r="5.5" fill="#003441" stroke="#EAC16D" strokeWidth="2" />
            </svg>

            <div className="mt-gutter-sm flex items-center gap-gutter-xs font-label text-label-sm text-light-on-surface-variant">
              <Clock className="w-3.5 h-3.5 text-light-primary" aria-hidden="true" />
              <span>ساعت رسمی کشور (UTC+۰۳:۳۰)</span>
            </div>
          </div>

          {/* Digital Time & Exact Three-Calendar Dates */}
          <div className="flex flex-col gap-gutter-sm">
            <div className="bg-light-primary text-light-on-primary rounded-md p-gutter-md border-b-2 border-gold-accent flex flex-col gap-1 items-center text-center">
              <span className="font-label text-label-sm text-gold-accent">
                زمان دقیق به وقت تهران ({snap.periodLabel})
              </span>
              <div
                data-testid="wall-clock-digital"
                dir="ltr"
                className="font-headline text-headline-lg sm:text-3xl font-bold tracking-wider tabular-nums"
              >
                {snap.timeString24}
              </div>
              <span className="font-body text-body-md text-light-on-primary/90">
                {snap.jalaliLong}
              </span>
            </div>

            <div className="flex flex-col divide-y divide-light-outline-variant border border-light-outline-variant rounded-md bg-light-surface-container-low">
              <div className="px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm">
                <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-on-surface-variant whitespace-nowrap shrink-0">
                  <Calendar className="w-3.5 h-3.5 text-light-primary" aria-hidden="true" />
                  <span>تاریخ شمسی</span>
                </span>
                <span className="font-body text-body-md font-semibold text-light-primary tabular-nums whitespace-nowrap text-left">
                  {snap.jalaliNumeric} · {snap.seasonName}
                </span>
              </div>

              <div className="px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-sm text-light-on-surface-variant whitespace-nowrap shrink-0">
                  تاریخ قمری
                </span>
                <span className="font-body text-body-md font-medium text-light-on-surface tabular-nums whitespace-nowrap text-left">
                  {snap.hijriLong}
                </span>
              </div>

              <div className="px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-sm text-light-on-surface-variant whitespace-nowrap shrink-0">
                  تاریخ میلادی
                </span>
                <span className="font-body text-body-md font-medium text-light-on-surface tabular-nums text-left">
                  {snap.gregorianLong} ({snap.gregorianNumeric})
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Real Portal Last-Updated Card */}
        <div className="bg-light-surface-container-low border border-light-outline-variant rounded-md px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-xs font-label text-label-sm text-light-primary font-semibold">
            <RefreshCw className="w-4 h-4 text-light-secondary" aria-hidden="true" />
            <span>آخرین به‌روزرسانی رسمی محتوای درگاه:</span>
          </div>
          <span
            data-testid="wall-clock-last-updated"
            className="font-body text-body-md font-semibold text-light-primary tabular-nums"
          >
            {updateInfo.fullText}
          </span>
        </div>
      </div>
    </ModalShell>
  );
}
