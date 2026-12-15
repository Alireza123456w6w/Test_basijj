import { ArrowLeft, Newspaper, X } from 'lucide-react';
import { toPersianDigits, type NewsArticle, type NewsCategory } from '../utils/portalLogic';
import { resolveAssetUrl } from '../utils/runtimeConfig';

interface NewsSectionProps {
  articles: NewsArticle[];
  activeCategory: NewsCategory;
  onCategoryChange: (category: NewsCategory) => void;
  searchQuery: string;
  onClearSearch: () => void;
  showArchive: boolean;
  onToggleArchive: () => void;
  onSelectArticle: (article: NewsArticle) => void;
}

const CATEGORIES: { key: NewsCategory; label: string }[] = [
  { key: 'all', label: 'همه اخبار' },
  { key: 'jehadi', label: 'خدمات اجتماعی و جهادی' },
  { key: 'cultural', label: 'فرهنگی و آموزشی' },
  { key: 'martyrs', label: 'ایثار و شهادت' },
];

export function NewsSection({
  articles,
  activeCategory,
  onCategoryChange,
  searchQuery,
  onClearSearch,
  showArchive,
  onToggleArchive,
  onSelectArticle,
}: NewsSectionProps) {
  const visibleArticles =
    showArchive || searchQuery.trim() || activeCategory !== 'all'
      ? articles
      : articles.slice(0, 3);

  return (
    <section id="news" aria-label="اخبار و اطلاعیه‌های پایگاه" className="flex flex-col gap-gutter-lg scroll-mt-6">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md border-b-2 border-light-primary pb-gutter-sm">
        <div className="flex items-center gap-gutter-sm">
          <Newspaper className="w-6 h-6 text-light-primary shrink-0" aria-hidden="true" />
          <h2 className="font-headline text-headline-lg font-bold text-light-primary">
            اخبار و اطلاعیه‌های پایگاه
          </h2>
        </div>

        <button
          type="button"
          onClick={onToggleArchive}
          className="inline-flex items-center gap-gutter-xs font-label text-label-lg font-medium text-light-primary hover:text-light-secondary transition-colors duration-150 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
        >
          <span>{showArchive ? 'نمایش خلاصه صفحه اول' : 'آرشیو اخبار'}</span>
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Category filter ribbon + active search notice */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex flex-wrap items-center gap-gutter-xs" role="group" aria-label="فیلتر موضوعی اخبار">
          {CATEGORIES.map((cat) => {
            const active = activeCategory === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => onCategoryChange(cat.key)}
                className={
                  active
                    ? 'px-gutter-md py-1.5 rounded border border-light-primary bg-light-primary text-light-on-primary font-label text-label-sm font-medium whitespace-nowrap shrink-0 cursor-pointer'
                    : 'px-gutter-md py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:border-light-primary hover:text-light-primary font-label text-label-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150'
                }
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {searchQuery.trim() && (
          <div className="flex items-center gap-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded px-gutter-md py-1.5">
            <span className="font-label text-label-sm text-light-on-surface">
              نتایج جستجو برای «{searchQuery.trim()}»: {toPersianDigits(articles.length)} مورد
            </span>
            <button
              type="button"
              onClick={onClearSearch}
              className="inline-flex items-center gap-1 font-label text-label-sm text-light-primary hover:text-light-secondary cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>پاک کردن</span>
            </button>
          </div>
        )}
      </div>

      {visibleArticles.length === 0 ? (
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
          <p className="font-title text-title-md text-light-on-surface">
            خبری مطابق با عبارت جستجو یا دسته‌بندی انتخاب‌شده یافت نشد.
          </p>
          <button
            type="button"
            onClick={() => {
              onClearSearch();
              onCategoryChange('all');
            }}
            className="inline-flex items-center px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-sm cursor-pointer"
          >
            نمایش تمامی اخبار پایگاه
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
          {visibleArticles.map((article) => (
            <article
              key={article.id}
              className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col"
            >
              <img
                src={resolveAssetUrl(article.img)}
                alt={article.alt}
                referrerPolicy="no-referrer"
                className="aspect-video w-full object-cover border-b border-light-outline-variant"
              />
              <div className="p-gutter-md flex flex-col gap-gutter-sm flex-1 justify-between">
                <div className="flex flex-col gap-gutter-xs">
                  <header className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm font-medium text-light-secondary tabular-nums">
                      {article.date} — {article.categoryLabel}
                    </span>
                    <h3 className="font-title text-title-md font-semibold text-light-on-surface leading-snug">
                      {article.title}
                    </h3>
                  </header>
                  <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                    {article.summary}
                  </p>
                </div>

                <div className="pt-gutter-sm border-t border-light-outline-variant flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => onSelectArticle(article)}
                    className="font-label text-label-sm font-medium text-light-primary hover:text-light-secondary inline-flex items-center gap-gutter-xs cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
                  >
                    <span>مشاهده خبر</span>
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
