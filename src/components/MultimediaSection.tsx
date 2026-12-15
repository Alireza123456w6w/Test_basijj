import { useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  BookOpen,
  Download,
  Film,
  Headphones,
  Images,
  Layers,
  Mic,
  Pause,
  Play,
  Square,
} from 'lucide-react';
import {
  toPersianDigits,
  type AudioTrackItem,
  type PhotoGalleryItem,
  type PublicationItem,
  type VideoReportItem,
} from '../utils/portalLogic';
import { resolveApiUrl, resolveAssetUrl } from '../utils/runtimeConfig';

export type MediaTabKey = 'photos' | 'videos' | 'audio' | 'pubs';

interface MultimediaSectionProps {
  activeTab: MediaTabKey;
  onTabChange: (tab: MediaTabKey) => void;
  photos: PhotoGalleryItem[];
  videos: VideoReportItem[];
  audioTracks: AudioTrackItem[];
  publications: PublicationItem[];
  onOpenPhoto: (item: PhotoGalleryItem) => void;
  onOpenVideo: (item: VideoReportItem) => void;
  onOpenPublication: (item: PublicationItem) => void;
}

function formatClock(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${toPersianDigits(String(mins).padStart(2, '0'))}:${toPersianDigits(String(secs).padStart(2, '0'))}`;
}

export function MultimediaSection({
  activeTab,
  onTabChange,
  photos,
  videos,
  audioTracks,
  publications,
  onOpenPhoto,
  onOpenVideo,
  onOpenPublication,
}: MultimediaSectionProps) {
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscRef = useRef<OscillatorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const timerRef = useRef<number | null>(null);

  function stopAudioEngine() {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    try {
      oscRef.current?.stop();
      oscRef.current?.disconnect();
      gainRef.current?.disconnect();
    } catch {
      // Ignore already stopped oscillators
    }
    oscRef.current = null;
    gainRef.current = null;
  }

  useEffect(() => {
    return () => {
      stopAudioEngine();
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  function startToneForTrack(track: AudioTrackItem) {
    stopAudioEngine();
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(track.baseFreqHz, ctx.currentTime);
        gain.gain.setValueAtTime(0.03, ctx.currentTime);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        oscRef.current = osc;
        gainRef.current = gain;
      }
    } catch {
      // Web Audio may be blocked or unavailable; progress timer still functions cleanly
    }

    timerRef.current = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        if (prev + 1 >= track.durationSeconds) {
          stopAudioEngine();
          setPlayingTrackId(null);
          setIsPaused(false);
          return 0;
        }
        return prev + 1;
      });
    }, 1000);
  }

  function handleToggleTrack(track: AudioTrackItem) {
    if (playingTrackId === track.id) {
      if (isPaused) {
        setIsPaused(false);
        startToneForTrack(track);
      } else {
        stopAudioEngine();
        setIsPaused(true);
      }
      return;
    }

    setPlayingTrackId(track.id);
    setIsPaused(false);
    setElapsedSeconds(0);
    startToneForTrack(track);
  }

  function handleStopTrack() {
    stopAudioEngine();
    setPlayingTrackId(null);
    setIsPaused(false);
    setElapsedSeconds(0);
  }

  const activeTrack = audioTracks.find((t) => t.id === playingTrackId) ?? null;

  const tabs: { key: MediaTabKey; label: string; icon: typeof Images }[] = [
    { key: 'photos', label: 'گزارش تصویری', icon: Images },
    { key: 'videos', label: 'فیلم و نماهنگ', icon: Film },
    { key: 'audio', label: 'میز صوت', icon: AudioLines },
    { key: 'pubs', label: 'نشریات و کتابخانه', icon: BookOpen },
  ];

  return (
    <section id="multimedia" aria-label="چندرسانه‌ای و نشریات" className="flex flex-col gap-gutter-lg scroll-mt-6">
      <div className="flex items-center justify-between gap-gutter-md border-b-2 border-light-primary pb-gutter-sm">
        <div className="flex items-center gap-gutter-sm">
          <Layers className="w-6 h-6 text-light-primary shrink-0" aria-hidden="true" />
          <h2 className="font-headline text-headline-lg font-bold text-light-primary">
            چندرسانه‌ای و نشریات
          </h2>
        </div>
      </div>

      <div className="w-full">
        <div
          role="tablist"
          aria-label="بخش‌های چندرسانه‌ای"
          className="flex flex-wrap items-center gap-gutter-xs border-b border-light-outline-variant"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                id={`tab-${tab.key}`}
                aria-selected={active}
                aria-controls={`panel-${tab.key}`}
                tabIndex={active ? 0 : -1}
                onClick={() => onTabChange(tab.key)}
                className={
                  active
                    ? 'inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm bg-light-primary text-light-on-primary rounded-t font-label text-label-lg font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary'
                    : 'inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm bg-light-surface-container-low text-light-on-surface-variant hover:text-light-primary rounded-t font-label text-label-lg font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary'
                }
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Panel 1: Photo Reports */}
        <div
          role="tabpanel"
          id="panel-photos"
          aria-labelledby="tab-photos"
          hidden={activeTab !== 'photos'}
          className="p-gutter-md sm:p-gutter-lg bg-light-surface-container-lowest border border-t-0 border-light-outline-variant rounded-b"
        >
          {photos.length === 0 ? (
            <p className="py-gutter-lg text-center font-body text-body-md text-light-on-surface-variant">
              در حال حاضر گزارش تصویری ثبت نشده است.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
              {photos.map((photo) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => onOpenPhoto(photo)}
                  className="text-right bg-light-surface border border-light-outline-variant hover:border-light-primary rounded-md overflow-hidden flex flex-col transition-colors duration-150 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
                >
                  <img
                    src={resolveAssetUrl(photo.coverImg)}
                    alt={photo.alt}
                    referrerPolicy="no-referrer"
                    className="aspect-[4/3] w-full object-cover border-b border-light-outline-variant"
                  />
                  <div className="p-gutter-md flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm font-medium text-light-secondary tabular-nums">
                      {photo.date} · {toPersianDigits(photo.photoCount)} تصویر
                    </span>
                    <h3 className="font-title text-title-md font-semibold text-light-on-surface leading-snug">
                      {photo.title}
                    </h3>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Panel 2: Video Reports */}
        <div
          role="tabpanel"
          id="panel-videos"
          aria-labelledby="tab-videos"
          hidden={activeTab !== 'videos'}
          className="p-gutter-md sm:p-gutter-lg bg-light-surface-container-lowest border border-t-0 border-light-outline-variant rounded-b"
        >
          {videos.length === 0 ? (
            <p className="py-gutter-lg text-center font-body text-body-md text-light-on-surface-variant">
              در حال حاضر گزارش ویدیویی ثبت نشده است.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
              {videos.map((video) => (
                <button
                  key={video.id}
                  type="button"
                  onClick={() => onOpenVideo(video)}
                  className="text-right bg-light-surface border border-light-outline-variant hover:border-light-primary rounded-md overflow-hidden flex flex-col transition-colors duration-150 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
                >
                  <div className="relative aspect-video w-full bg-light-primary overflow-hidden border-b border-light-outline-variant">
                    <img
                      src={resolveAssetUrl(video.thumbnail)}
                      alt={video.alt}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover opacity-85"
                    />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="w-12 h-12 rounded-full bg-light-primary text-light-on-primary border-2 border-gold-accent flex items-center justify-center">
                        <Play className="w-5 h-5 fill-current" aria-hidden="true" />
                      </span>
                    </div>
                  </div>
                  <div className="p-gutter-md flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm font-medium text-light-secondary tabular-nums">
                      {video.kindLabel} · {video.duration}
                      {video.aparatUrl ? ' · پخش مستقیم' : ''}
                    </span>
                    <h3 className="font-title text-title-md font-semibold text-light-on-surface leading-snug">
                      {video.title}
                    </h3>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Panel 3: Audio Desk */}
        <div
          role="tabpanel"
          id="panel-audio"
          aria-labelledby="tab-audio"
          hidden={activeTab !== 'audio'}
          className="p-gutter-md sm:p-gutter-lg bg-light-surface-container-lowest border border-t-0 border-light-outline-variant rounded-b flex flex-col gap-gutter-md"
        >
          <div className="flex flex-col divide-y divide-light-outline-variant border border-light-outline-variant rounded">
            {audioTracks.length === 0 ? (
              <p className="p-gutter-lg text-center font-body text-body-md text-light-on-surface-variant">
                در حال حاضر فایل صوتی ثبت نشده است.
              </p>
            ) : audioTracks.map((track) => {
              const isSelected = playingTrackId === track.id;
              const isTrackPlaying = isSelected && !isPaused;
              const TrackIcon = track.icon === 'headphones' ? Headphones : Mic;
              return (
                <div
                  key={track.id}
                  className="p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md bg-light-surface"
                >
                  <div className="flex items-center gap-gutter-md">
                    <span className="w-10 h-10 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
                      <TrackIcon className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <div className="flex flex-col gap-0.5">
                      <h3 className="font-title text-title-md font-semibold text-light-on-surface">
                        {track.title}
                      </h3>
                      <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
                        مدت زمان: {track.duration} · تاریخ انتشار: {track.date}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-gutter-xs">
                    <button
                      type="button"
                      onClick={() => handleToggleTrack(track)}
                      className="inline-flex items-center gap-gutter-xs bg-light-primary hover:bg-light-primary-container text-light-on-primary px-gutter-md py-gutter-xs rounded font-label text-label-sm font-medium cursor-pointer transition-colors duration-150 whitespace-nowrap shrink-0"
                    >
                      {isTrackPlaying ? (
                        <>
                          <Pause className="w-4 h-4" aria-hidden="true" />
                          <span>توقف موقت</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4" aria-hidden="true" />
                          <span>{isSelected && isPaused ? 'ادامه پخش' : 'پخش صوت'}</span>
                        </>
                      )}
                    </button>
                    {isSelected && (
                      <button
                        type="button"
                        onClick={handleStopTrack}
                        aria-label="توقف کامل پخش"
                        className="inline-flex items-center justify-center w-8 h-8 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-primary hover:border-light-primary cursor-pointer"
                      >
                        <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {activeTrack && (
            <div className="p-gutter-md bg-light-surface-container-low border border-light-outline-variant rounded flex flex-col gap-gutter-xs">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-sm font-medium text-light-primary">
                  در حال پخش: {activeTrack.title}
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                  {formatClock(elapsedSeconds)} / {activeTrack.duration}
                </span>
              </div>
              <div className="w-full h-2 bg-light-surface-variant rounded-sm overflow-hidden">
                <div
                  className="h-full bg-light-primary transition-all duration-300"
                  style={{
                    width: `${Math.min(100, (elapsedSeconds / activeTrack.durationSeconds) * 100)}%`,
                  }}
                />
              </div>
              <p className="font-body text-body-md text-light-on-surface-variant">
                {activeTrack.speaker} — {activeTrack.description}
              </p>
            </div>
          )}
        </div>

        {/* Panel 4: Publications */}
        <div
          role="tabpanel"
          id="panel-pubs"
          aria-labelledby="tab-pubs"
          hidden={activeTab !== 'pubs'}
          className="p-gutter-md sm:p-gutter-lg bg-light-surface-container-lowest border border-t-0 border-light-outline-variant rounded-b"
        >
          {publications.length === 0 ? (
            <p className="py-gutter-lg text-center font-body text-body-md text-light-on-surface-variant">
              در حال حاضر نشریه‌ای ثبت نشده است.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
              {publications.map((pub) => (
                <article
                  key={pub.id}
                  className="bg-light-surface border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-md"
                >
                  <div className="flex gap-gutter-md">
                    <img
                      src={resolveAssetUrl(pub.coverImg)}
                      alt={pub.alt}
                      referrerPolicy="no-referrer"
                      className="w-20 h-28 object-cover rounded-sm border border-light-outline-variant shrink-0"
                    />
                  <div className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm font-medium text-light-primary tabular-nums">
                      {pub.issueLabel}
                    </span>
                    <h3 className="font-title text-title-md font-semibold text-light-on-surface">
                      {pub.title}
                    </h3>
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      {pub.subtitle}
                    </p>
                  </div>
                </div>

                <footer className="pt-gutter-sm border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-xs">
                  <button
                    type="button"
                    onClick={() => onOpenPublication(pub)}
                    className="font-label text-label-sm font-medium text-light-primary hover:text-light-secondary cursor-pointer"
                  >
                    پیش‌نمایش و سرفصل‌ها
                  </button>
                  <a
                    href={resolveApiUrl(`/api/publications/${pub.id}/pdf`)}
                    download={pub.pdfFileName}
                    className="inline-flex items-center gap-gutter-xs bg-light-primary text-light-on-primary hover:bg-light-primary-container px-gutter-md py-gutter-xs rounded font-label text-label-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>دریافت فایل PDF</span>
                  </a>
                  </footer>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
