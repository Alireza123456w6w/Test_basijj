/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminPortalView } from './components/AdminPortalView';
import { AdminSecurityPanel } from './components/AdminSecurityPanel';
import { EServicesSection } from './components/EServicesSection';
import { HeroSection } from './components/HeroSection';
import { MaintenanceScreen } from './components/MaintenanceScreen';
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
import {
  INITIAL_AUDIO_TRACKS,
  INITIAL_HERO_SLIDES,
  INITIAL_NEWS,
  INITIAL_NOTICES,
  INITIAL_PHOTO_REPORTS,
  INITIAL_PORTAL_SETTINGS,
  INITIAL_PUBLICATIONS,
  INITIAL_VIDEO_REPORTS,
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
import { resolveApiUrl } from './utils/runtimeConfig';

interface PortalApiPayload {
  slides: HeroSlide[];
  notices: NoticeItem[];
  news: NewsArticle[];
  settings?: PortalSettings;
  security?: { maintenanceMode: boolean };
  multimedia: {
    photos: PhotoGalleryItem[];
    videos: VideoReportItem[];
    audio: AudioTrackItem[];
    publications: PublicationItem[];
  };
}

export default function App() {
  const [slides, setSlides] = useState<HeroSlide[]>(INITIAL_HERO_SLIDES);
  const [notices, setNotices] = useState<NoticeItem[]>(INITIAL_NOTICES);
  const [news, setNews] = useState<NewsArticle[]>(INITIAL_NEWS);
  const [settings, setSettings] = useState<PortalSettings>(INITIAL_PORTAL_SETTINGS);
  const [photos, setPhotos] = useState<PhotoGalleryItem[]>(INITIAL_PHOTO_REPORTS);
  const [videos, setVideos] = useState<VideoReportItem[]>(INITIAL_VIDEO_REPORTS);
  const [audioTracks, setAudioTracks] = useState<AudioTrackItem[]>(INITIAL_AUDIO_TRACKS);
  const [publications, setPublications] = useState<PublicationItem[]>(INITIAL_PUBLICATIONS);

  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [maintenanceMode, setMaintenanceMode] = useState(false);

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
  const [activeServiceForm, setActiveServiceForm] = useState<ServiceType | null>(null);
  const [lastSubmitted, setLastSubmitted] = useState<ServiceRequestRecord | null>(null);

  const loadPortalData = useCallback(async () => {
    try {
      const res = await fetch(resolveApiUrl('/api/portal'));
      if (!res.ok) return;
      const data = (await res.json()) as PortalApiPayload | null;
      if (!data) return;
      if (Array.isArray(data.slides) && data.slides.length) setSlides(data.slides);
      if (Array.isArray(data.notices)) setNotices(data.notices);
      if (Array.isArray(data.news)) setNews(data.news);
      if (data.settings) setSettings({ ...INITIAL_PORTAL_SETTINGS, ...data.settings });
      if (typeof data.security?.maintenanceMode === 'boolean') {
        setMaintenanceMode(data.security.maintenanceMode);
      }
      if (data.multimedia) {
        if (Array.isArray(data.multimedia.photos)) setPhotos(data.multimedia.photos);
        if (Array.isArray(data.multimedia.videos)) setVideos(data.multimedia.videos);
        if (Array.isArray(data.multimedia.audio)) setAudioTracks(data.multimedia.audio);
        if (Array.isArray(data.multimedia.publications)) setPublications(data.multimedia.publications);
      }
    } catch {
      // Hydrated initial dataset remains active
    }
  }, []);

  useEffect(() => {
    void loadPortalData();
  }, [loadPortalData]);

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
      <>
        <AdminPortalView
          adminToken={adminToken}
          onTokenChange={setAdminToken}
          onExitAdmin={() => setIsAdminOpen(false)}
          onPortalMutated={loadPortalData}
        />
        {adminToken && (
          <AdminSecurityPanel adminToken={adminToken} onChanged={loadPortalData} />
        )}
      </>
    );
  }

  if (maintenanceMode) {
    return (
      <>
        <MaintenanceScreen siteTitle={settings.siteTitle} onOpenAdmin={() => setIsAdminOpen(true)} />
        {adminToken && (
          <AdminSecurityPanel adminToken={adminToken} onChanged={loadPortalData} />
        )}
      </>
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
        onJumpToTracking={handleJumpToTracking}
        onOpenAdmin={() => setIsAdminOpen(true)}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg flex flex-col gap-section">
        <HeroSection
          slides={slides}
          notices={notices}
          onOpenArticleById={handleOpenArticleById}
          onOpenNotice={setSelectedNotice}
          onViewAllNotices={handleViewAllNotices}
        />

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

        <EServicesSection
          onSelectService={setActiveServiceForm}
          lastSubmitted={lastSubmitted}
        />
      </main>

      <PortalFooter
        settings={settings}
        onSelectMediaTab={setActiveMediaTab}
        onOpenChannels={() => setChannelsOpen(true)}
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
      {activeServiceForm && (
        <ServiceRequestModal
          serviceType={activeServiceForm}
          onClose={() => setActiveServiceForm(null)}
          onSubmitted={(record) => setLastSubmitted(record)}
        />
      )}
      {adminToken && (
        <AdminSecurityPanel adminToken={adminToken} onChanged={loadPortalData} />
      )}
    </div>
  );
}
