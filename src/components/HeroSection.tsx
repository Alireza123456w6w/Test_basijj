import { useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Megaphone } from 'lucide-react';
import {
  nextSlideIndex,
  prevSlideIndex,
  toPersianDigits,
  type HeroSlide,
  type NoticeItem,
} from '../utils/portalLogic';
import { resolveAssetUrl } from '../utils/runtimeConfig';
import { FramedImage } from './FramedImage';

interface HeroSectionProps {
  slides: HeroSlide[];
  notices: NoticeItem[];
  onOpenArticleById: (newsId: string) => void;
  onOpenNotice: (notice: NoticeItem) => void;
  onViewAllNotices: () => void;
}

export function HeroSection({
  slides,
  notices,
  onOpenArticleById,
  onOpenNotice,
  onViewAllNotices,
}: HeroSectionProps) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const slide = slides[currentSlide] ?? slides[0];

  if (!slide) return null;

  function renderNoticeBadge(notice: NoticeItem) {
    if (notice.variant === 'important') {
      return (
        <span className="inline-flex items-center px-gutter-sm py-0.5 bg-light-secondary-container text-light-on-secondary-container rounded-sm border border-light-outline-variant font-label text-label-sm font-medium">
          {notice.badgeText}
        </span>
      );
    }
    if (notice.variant === 'active') {
      return (
        <span className="inline-flex items-center px-gutter-sm py-0.5 bg-light-tertiary text-light-on-tertiary rounded-sm font-label text-label-sm font-medium">
          {notice.badgeText}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-gutter-sm py-0.5 bg-light-surface-container text-light-primary rounded-sm border border-light-outline-variant font-label text-label-sm font-medium">
        {notice.badgeText}
      </span>
    );
  }

  return (
    <section aria-label="رویدادهای ویژه و اطلاعیه‌ها" className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
      {/* Featured Slider (8 columns) */}
      <div className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col justify-between">
        <div className="relative w-full bg-light-primary flex flex-col sm:aspect-video">
          <div className="aspect-video sm:aspect-auto sm:h-full w-full overflow-hidden">
            <FramedImage
              src={resolveAssetUrl(slide.img)}
              alt={slide.alt}
              className="w-full h-full"
            />
          </div>
          <div className="sm:absolute sm:inset-x-0 sm:bottom-0 z-10 bg-light-primary sm:bg-light-primary/95 text-light-on-primary p-gutter-md sm:p-gutter-lg border-t-2 border-gold-accent flex flex-col gap-gutter-xs">
            <div className="flex items-center justify-between gap-gutter-md">
              <span className="inline-flex items-center px-gutter-sm py-0.5 bg-light-secondary text-light-on-secondary rounded-sm font-label text-label-sm font-medium">
                {slide.tag}
              </span>
              <span className="font-label text-label-sm text-gold-accent tabular-nums">
                {slide.date}
              </span>
            </div>
            <h2 className="font-headline text-title-lg sm:text-headline-md font-bold text-light-on-primary text-balance">
              {slide.title}
            </h2>
            <p className="font-body text-body-md text-light-on-primary/90 text-pretty line-clamp-2">
              {slide.desc}
            </p>
          </div>
        </div>

        <div className="px-gutter-md py-gutter-sm bg-light-surface-container-low border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-xs">
            <button
              type="button"
              onClick={() => setCurrentSlide((prev) => prevSlideIndex(prev, slides.length))}
              aria-label="اسلاید قبلی"
              className="inline-flex items-center justify-center w-8 h-8 bg-light-surface-container-lowest border border-light-outline-variant rounded hover:border-light-primary text-light-primary transition-colors duration-150 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setCurrentSlide((prev) => nextSlideIndex(prev, slides.length))}
              aria-label="اسلاید بعدی"
              className="inline-flex items-center justify-center w-8 h-8 bg-light-surface-container-lowest border border-light-outline-variant rounded hover:border-light-primary text-light-primary transition-colors duration-150 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <span className="font-label text-label-sm text-light-on-surface-variant px-gutter-sm tabular-nums">
              {toPersianDigits(currentSlide + 1)} از {toPersianDigits(slides.length)}
            </span>

            <div className="hidden sm:flex items-center gap-1.5 mr-gutter-xs" role="tablist" aria-label="انتخاب اسلاید">
              {slides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === currentSlide}
                  aria-label={`اسلاید ${toPersianDigits(idx + 1)}`}
                  onClick={() => setCurrentSlide(idx)}
                  className={
                    idx === currentSlide
                      ? 'w-5 h-2 rounded-sm bg-light-primary transition-colors cursor-pointer'
                      : 'w-2 h-2 rounded-sm bg-light-outline-variant hover:bg-light-primary/60 transition-colors cursor-pointer'
                  }
                />
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenArticleById(slide.newsId)}
            className="inline-flex items-center gap-gutter-xs font-label text-label-lg font-medium text-light-primary hover:text-light-secondary transition-colors duration-150 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
          >
            <span>مشاهده مشروح خبر</span>
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Side Panel: Urgent Notices & Campaigns (4 columns) */}
      <aside className="lg:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-md flex flex-col justify-between overflow-hidden">
        <div>
          <div className="bg-light-primary text-light-on-primary px-gutter-md py-gutter-sm border-b-2 border-gold-accent flex items-center justify-between">
            <div className="flex items-center gap-gutter-sm">
              <Megaphone className="w-4 h-4 text-gold-accent shrink-0" aria-hidden="true" />
              <h2 className="font-title text-title-md font-semibold">پویش‌ها و اطلاعیه‌های فوری</h2>
            </div>
            <span className="inline-flex items-center justify-center min-w-6 h-6 px-gutter-sm bg-light-secondary text-light-on-secondary rounded-sm tabular-nums font-label text-label-sm font-medium">
              {toPersianDigits(notices.length)}
            </span>
          </div>

          <ul className="divide-y divide-light-outline-variant">
            {notices.map((notice) => (
              <li key={notice.id}>
                <button
                  type="button"
                  onClick={() => onOpenNotice(notice)}
                  className="w-full text-right p-gutter-md flex flex-col gap-gutter-xs hover:bg-light-surface-container-low transition-colors duration-150 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-light-primary"
                >
                  <div className="w-full flex items-center justify-between gap-gutter-sm">
                    {renderNoticeBadge(notice)}
                    <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
                      {notice.date}
                    </span>
                  </div>
                  <span className="font-title text-title-md font-semibold text-light-on-surface hover:text-light-primary leading-snug">
                    {notice.title}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="p-gutter-md bg-light-surface-container-low border-t border-light-outline-variant flex items-center justify-center">
          <button
            type="button"
            onClick={onViewAllNotices}
            className="w-full inline-flex items-center justify-center gap-gutter-sm bg-light-surface-container-lowest text-light-primary hover:bg-light-surface-container px-gutter-lg py-gutter-sm rounded border border-light-outline-variant transition-colors duration-150 font-label text-label-lg font-medium cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
          >
            مشاهده همه اطلاعیه‌ها
          </button>
        </div>
      </aside>
    </section>
  );
}
