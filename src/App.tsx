/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Database, Lock, RefreshCw, Wrench } from 'lucide-react';
import { AdminPortalView } from './components/AdminPortalView';
import { EServicesSection } from './components/EServicesSection';
import { HeroSection } from './components/HeroSection';
import { MultimediaSection, type MediaTabKey } from './components/MultimediaSection';
import { NewsSection } from './components/NewsSection';
import { PortalFooter } from './components/PortalFooter';
import { PortalHeader } from './components/PortalHeader';
import {
  ArticleModal,
  ChannelsModal,
  NoticeModal,
  PhotoLightboxModal,
  PublicationModal,
  ServiceRequestModal,
  VideoPlayerModal,
} from './components/PortalModals';
import { WallClockModal } from './components/WallClockModal';
import {
  INITIAL_PORTAL_SETTINGS,
  PORTAL_IMAGES,
  filterNews,
  type AudioTrackItem,
  type HeroSlide,
  type NewsArticle,
  type NewsCategory,
  type NoticeItem,
  type PhotoGalleryItem,
  type PortalSettings,
  type PublicationItem,
  type ServiceRequestRecord,
  type ServiceType,
  type VideoReportItem,
} from './utils/portalLogic';
import { resolveApiUrl, resolveAssetUrl } from './utils/runtimeConfig';

interface PortalApiPayload {
  dbConnected?: boolean;
  slides: HeroSlide[];
  notices: NoticeItem[];
  news: NewsArticle[];
  settings?: PortalSettings;
  multimedia: {
    photos: PhotoGalleryItem[];
    videos: VideoReportItem[];
    audio: AudioTrackItem[];
    publications: PublicationItem[];
  };
}

type DatabaseConnectionState = 'loading' | 'connected' | 'disconnected';

export default function App() {
  const [slides, setSlides] = useState<HeroSlide[]>([]);
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [news, setNews] = useState<NewsArticle[]>([]);
  const [settings, setSettings] = useState<PortalSettings>(INITIAL_PORTAL_SETTINGS);
  const [photos, setPhotos] = useState<PhotoGalleryItem[]>([]);
  const [videos, setVideos] = useState<VideoReportItem[]>([]);
  const [audioTracks, setAudioTracks] = useState<AudioTrackItem[]>([]);
  const [publications, setPublications] = useState<PublicationItem[]>([]);
  const [dbState, setDbState] = useState<DatabaseConnectionState>('loading');

  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [adminToken, setAdminToken] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<NewsCategory>('all');
  const [showArchive, setShowArchive] = useState(false);
  const [activeMediaTab, setActiveMediaTab] = useState<MediaTabKey>('photos');

  const [selectedArticle, setSelectedArticle] = useState<NewsArticle | null>(null);
  const [selectedNotice, setSelectedNotice] = useState<NoticeItem | null>(null);
  const [selectedPhoto, setSelectedPhoto] = useState<PhotoGalleryItem | null>(null);
  const [selectedVideo, setSelectedVideo] = useState<VideoReportItem | null>(null);
  const [selectedPublication, setSelectedPublication] = useState<PublicationItem | null>(null);
  const [channelsOpen, setChannelsOpen] = useState(false);
  const [clockModalOpen, setClockModalOpen] = useState(false);
  const [activeServiceForm, setActiveServiceForm] = useState<ServiceType | null>(null);
  const [lastSubmitted, setLastSubmitted] = useState<ServiceRequestRecord | null>(null);

  const clearPortalContent = useCallback(() => {
    setSlides([]);
    setNotices([]);
    setNews([]);
    setPhotos([]);
    setVideos([]);
    setAudioTracks([]);
    setPublications([]);
  }, []);

  const loadPortalData = useCallback(async () => {
    try {
      const res = await fetch(resolveApiUrl('/api/portal'), { cache: 'no-store' });
      if (!res.ok) {
        clearPortalContent();
        setDbState('disconnected');
        return;
      }
      const data = (await res.json()) as PortalApiPayload | null;
      if (!data || data.dbConnected !== true) {
        clearPortalContent();
        setDbState('disconnected');
        return;
      }
      setSlides(Array.isArray(data.slides) ? data.slides : []);
      setNotices(Array.isArray(data.notices) ? data.notices : []);
      setNews(Array.isArray(data.news) ? data.news : []);
      if (data.settings) setSettings({ ...INITIAL_PORTAL_SETTINGS, ...data.settings });
      if (data.multimedia) {
        setPhotos(Array.isArray(data.multimedia.photos) ? data.multimedia.photos : []);
        setVideos(Array.isArray(data.multimedia.videos) ? data.multimedia.videos : []);
        setAudioTracks(Array.isArray(data.multimedia.audio) ? data.multimedia.audio : []);
        setPublications(Array.isArray(data.multimedia.publications) ? data.multimedia.publications : []);
      } else {
        setPhotos([]);
        setVideos([]);
        setAudioTracks([]);
        setPublications([]);
      }
      setDbState('connected');
    } catch {
      clearPortalContent();
      setDbState('disconnected');
    }
  }, [clearPortalContent]);

  useEffect(() => {
    void loadPortalData();
  }, [loadPortalData]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
    let canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.rel = 'canonical';
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.href = canonicalUrl;
    const ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (ogUrl) ogUrl.content = canonicalUrl;

    const params = new URLSearchParams(window.location.search);
    const qParam = params.get('q')?.trim();
    if (qParam) {
      setSearchQuery(qParam);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || news.length === 0) return;
    const newsId = new URLSearchParams(window.location.search).get('news')?.trim();
    if (newsId) {
      const matched = news.find((item) => item.id === newsId);
      if (matched) setSelectedArticle(matched);
    }
  }, [news]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const baseTitle = `${settings.siteTitle} | درگاه رسمی اطلاع‌رسانی`;
    document.title = selectedArticle ? `${selectedArticle.title} | ${settings.siteTitle}` : baseTitle;
  }, [selectedArticle, settings.siteTitle]);

  const filteredNews = useMemo(
    () => filterNews(news, { query: searchQuery, category: activeCategory }),
    [news, searchQuery, activeCategory]
  );

  function handleSearchSubmit(query: string) {
    setSearchQuery(query);
    document.getElementById('news')?.scrollIntoView({ behavior: 'smooth' });
  }

  function handleOpenArticleById(newsId: string) {
    const found = news.find((item) => item.id === newsId) ?? news[0];
    if (found) setSelectedArticle(found);
  }

  function handleViewAllNotices() {
    setActiveCategory('all');
    setSearchQuery('');
    setShowArchive(true);
    document.getElementById('news')?.scrollIntoView({ behavior: 'smooth' });
  }

  function handleJumpToTracking() {
    document.getElementById('tracking-panel')?.scrollIntoView({ behavior: 'smooth' });
  }

  if (isAdminOpen) {
    return (
      <AdminPortalView
        adminToken={adminToken}
        onTokenChange={setAdminToken}
        onExitAdmin={() => setIsAdminOpen(false)}
        onPortalMutated={loadPortalData}
      />
    );
  }

  if (dbState === 'loading') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-light-surface text-light-on-surface px-gutter-md">
        <div className="flex flex-col items-center gap-gutter-md text-center">
          <RefreshCw className="w-7 h-7 text-light-primary animate-spin" aria-hidden="true" />
          <p className="font-body text-body-md text-light-on-surface-variant">
            در حال بررسی اتصال پایگاه داده و بارگذاری محتوا...
          </p>
        </div>
      </div>
    );
  }

  if (dbState === 'disconnected') {
    return (
      <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
        <div className="bg-light-primary text-light-on-primary border-b-2 border-gold-accent px-gutter-md py-gutter-sm">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-sm font-medium">{settings.bismillahText}</span>
            <button
              type="button"
              onClick={() => setIsAdminOpen(true)}
              className="inline-flex items-center gap-1.5 text-light-on-primary/90 hover:text-gold-accent font-label text-label-sm cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ورود مدیران (پنل مدیریت)</span>
            </button>
          </div>
        </div>

        <main className="flex-1 flex items-center justify-center px-gutter-md py-gutter-xl">
          <div className="max-w-lg w-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl shadow-elevated flex flex-col items-center text-center gap-gutter-md">
            <div className="w-16 h-16 rounded-full bg-light-error-container text-light-on-error-container flex items-center justify-center border border-light-outline-variant">
              <Database className="w-8 h-8" aria-hidden="true" />
            </div>
            <h1 className="font-headline text-headline-md font-bold text-light-primary">
              ارتباط با پایگاه داده برقرار نیست
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant leading-relaxed">
              به دلیل عدم اتصال به پایگاه داده مرکزی (D1)، امکان نمایش اطلاعات و محتوای آزمایشی وجود ندارد. پس از برقراری اتصال پایگاه داده، اطلاعات رسمی درگاه بارگذاری خواهد شد.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-gutter-sm pt-gutter-xs">
              <button
                type="button"
                onClick={() => {
                  setDbState('loading');
                  void loadPortalData();
                }}
                className="inline-flex items-center gap-1.5 bg-light-primary hover:bg-light-primary-container text-light-on-primary px-gutter-lg py-gutter-xs rounded font-label text-label-sm font-medium cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                <span>بررسی مجدد اتصال</span>
              </button>
              <button
                type="button"
                onClick={() => setIsAdminOpen(true)}
                className="inline-flex items-center gap-1.5 border border-light-outline-variant hover:border-light-primary text-light-primary px-gutter-lg py-gutter-xs rounded font-label text-label-sm font-medium cursor-pointer"
              >
                <Lock className="w-4 h-4" aria-hidden="true" />
                <span>پنل مدیریت</span>
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (settings.maintenanceMode) {
    return (
      <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
        <div className="bg-light-primary text-light-on-primary border-b-2 border-gold-accent px-gutter-md py-gutter-sm">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-sm font-medium">{settings.bismillahText}</span>
            <button
              type="button"
              onClick={() => setIsAdminOpen(true)}
              className="inline-flex items-center gap-1.5 text-light-on-primary/90 hover:text-gold-accent font-label text-label-sm cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ورود مدیران (پنل مدیریت)</span>
            </button>
          </div>
        </div>

        <main className="flex-1 flex items-center justify-center px-gutter-md py-gutter-xl">
          <div className="max-w-xl w-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl shadow-elevated flex flex-col items-center text-center gap-gutter-md">
            <img
              src={resolveAssetUrl(PORTAL_IMAGES.emblem)}
              alt={settings.siteTitle}
              className="w-20 h-20 rounded-full object-cover border-2 border-gold-accent"
            />
            <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-1 rounded bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm font-semibold">
              <Wrench className="w-4 h-4" aria-hidden="true" />
              <span>بروزرسانی و ارتقای فنی</span>
            </span>
            <h1 className="font-headline text-headline-lg font-bold text-light-primary">
              {settings.maintenanceTitle}
            </h1>
            <p className="font-body text-body-lg text-light-on-surface-variant leading-relaxed">
              {settings.maintenanceMessage}
            </p>
            <div className="w-full pt-gutter-md border-t border-light-outline-variant flex flex-col sm:flex-row items-center justify-between gap-gutter-sm text-light-on-surface-variant font-label text-label-sm">
              <span>{settings.maintenanceEta}</span>
              <span>پاسخگویی تلفنی: <span dir="ltr" className="tabular-nums">{settings.phone}</span></span>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <PortalHeader
        settings={settings}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSearchSubmit={handleSearchSubmit}
        onSelectMediaTab={setActiveMediaTab}
        onOpenChannels={() => setChannelsOpen(true)}
        onOpenClock={() => setClockModalOpen(true)}
        onJumpToTracking={handleJumpToTracking}
        onOpenAdmin={() => setIsAdminOpen(true)}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg flex flex-col gap-section">
        {settings.showHero && (
          <HeroSection
            slides={slides}
            notices={settings.showNotices ? notices : []}
            onOpenArticleById={handleOpenArticleById}
            onOpenNotice={setSelectedNotice}
            onViewAllNotices={handleViewAllNotices}
          />
        )}

        {settings.showNews && (
          <NewsSection
            articles={filteredNews}
            activeCategory={activeCategory}
            onCategoryChange={setActiveCategory}
            searchQuery={searchQuery}
            onClearSearch={() => setSearchQuery('')}
            showArchive={showArchive}
            onToggleArchive={() => setShowArchive((prev) => !prev)}
            onSelectArticle={setSelectedArticle}
          />
        )}

        {settings.showMultimedia && (
          <MultimediaSection
            activeTab={activeMediaTab}
            onTabChange={setActiveMediaTab}
            photos={photos}
            videos={videos}
            audioTracks={audioTracks}
            publications={publications}
            onOpenPhoto={setSelectedPhoto}
            onOpenVideo={setSelectedVideo}
            onOpenPublication={setSelectedPublication}
          />
        )}

        {settings.showServices && (
          <EServicesSection
            onSelectService={setActiveServiceForm}
            lastSubmitted={lastSubmitted}
          />
        )}
      </main>

      <PortalFooter
        settings={settings}
        onSelectMediaTab={setActiveMediaTab}
        onOpenChannels={() => setChannelsOpen(true)}
        onOpenClock={() => setClockModalOpen(true)}
        onOpenAdmin={() => setIsAdminOpen(true)}
      />

      {selectedArticle && (
        <ArticleModal article={selectedArticle} onClose={() => setSelectedArticle(null)} />
      )}
      {selectedNotice && (
        <NoticeModal
          notice={selectedNotice}
          onClose={() => setSelectedNotice(null)}
          onLaunchService={(svc) => setActiveServiceForm(svc)}
        />
      )}
      {selectedPhoto && (
        <PhotoLightboxModal gallery={selectedPhoto} onClose={() => setSelectedPhoto(null)} />
      )}
      {selectedVideo && (
        <VideoPlayerModal video={selectedVideo} onClose={() => setSelectedVideo(null)} />
      )}
      {selectedPublication && (
        <PublicationModal
          publication={selectedPublication}
          onClose={() => setSelectedPublication(null)}
        />
      )}
      {channelsOpen && (
        <ChannelsModal settings={settings} onClose={() => setChannelsOpen(false)} />
      )}
      {clockModalOpen && (
        <WallClockModal settings={settings} onClose={() => setClockModalOpen(false)} />
      )}
      {activeServiceForm && (
        <ServiceRequestModal
          serviceType={activeServiceForm}
          onClose={() => setActiveServiceForm(null)}
          onSubmitted={(record) => setLastSubmitted(record)}
        />
      )}
    </div>
  );
}
