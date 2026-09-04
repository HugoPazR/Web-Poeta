import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getAllReactions, getCachedPoems, getCachedReactions, getCustomPoems, getPoemSlug, sortPoemsByNewest, getCachedNews, getNews, sortNewsByNewest } from '../utils/storage';
import PoemCard from '../components/PoemCard';
import NewsCard from '../components/NewsCard';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

const DAYS_FOR_NEW_BADGE = 7;
const RECENT_POEMS_ON_HOME = 3;

export default function HomePage() {
  useDocumentTitle();
  const [now] = useState(() => Date.now());
  const [allPoems, setAllPoems] = useState(() => sortPoemsByNewest(getCachedPoems()));
  const [reactionsByPoem, setReactionsByPoem] = useState(() => getCachedReactions());
  const [latestNews, setLatestNews] = useState(() => sortNewsByNewest(getCachedNews()).slice(0, 3));

  useEffect(() => {
    let cancelled = false;
    Promise.all([getCustomPoems(), getAllReactions(), getNews()]).then(([customPoems, reactions, news]) => {
      if (cancelled) return;
      setAllPoems(sortPoemsByNewest(customPoems));
      setReactionsByPoem(reactions);
      setLatestNews(sortNewsByNewest(news).slice(0, 3));
    });
    return () => { cancelled = true; };
  }, []);

  // The poet can pin a specific poem (featured flag) for the hero; otherwise the newest shows.
  const featured = allPoems.find((p) => p.featured) || allPoems[0];
  const recentPoems = allPoems.slice(0, RECENT_POEMS_ON_HOME);

  const isNew = (dateStr) => {
    const days = (now - new Date(dateStr).getTime()) / (1000 * 60 * 60 * 24);
    return days <= DAYS_FOR_NEW_BADGE;
  };

  return (
    <main className="bg-transparent min-h-screen">
      <section className="relative overflow-hidden" id="hero">
        <div className="max-w-8xl mx-auto px-8 pt-10 md:pt-14 pb-8 md:pb-10 page-padding">
          <div className="grid lg:grid-cols-[1.08fr_0.92fr] gap-10 lg:gap-14 items-center">
            <div className="animate-fade-in-up">
              <h1 className="font-poem text-[50px] sm:text-[68px] lg:text-[86px] font-semibold text-ink leading-[0.92] tracking-normal max-w-3xl" style={{ paddingBottom: '0px', marginBottom: '15px' }}>
                Versos para leer despacio.
              </h1>
              <p className="mt-7 max-w-xl text-[16px] md:text-[18px] leading-8 text-ink-muted font-sans">
                Un archivo íntimo de poemas, silencios y pequeñas revelaciones. Entra como quien abre una libreta: sin prisa, con atención.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-3">
                <Link to="/poemas" className="btn-primary rounded-none px-5 py-3 text-sm font-medium no-underline transition-colors duration-300">
                  Leer poemas
                </Link>
                <a href="/sobre-mi" className="btn-secondary rounded-none px-5 py-3 text-sm font-medium no-underline transition-colors duration-300">
                  Conocer la voz
                </a>
              </div>
            </div>

            {featured && (
              <aside className="paper-panel border-none rounded-none p-6 md:p-8 lg:p-9 animate-fade-in-up delay-2">
                <div className="flex items-center justify-between gap-6 border-b border-border-light pb-5 mb-7">
                  <p className="text-[11px] tracking-[0.2em] uppercase text-sage font-semibold font-sans">
                    Poema destacado
                  </p>
                  <span className="h-9 w-9 rounded-full bg-sage-light text-sage grid place-items-center">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M5 19.5V5.8c0-.7.5-1.3 1.2-1.4 4.6-.6 8.9.3 12.8 2.6v13.6c-3.9-2.3-8.2-3.2-12.8-2.6-.7.1-1.2.7-1.2 1.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
                      <path d="M9 8.5h5M9 12h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                  </span>
                </div>
                <h2 className="font-poem text-[34px] md:text-[42px] leading-none font-semibold text-ink mb-6">
                  {featured.title}
                </h2>
                <p className="font-poem text-xl md:text-2xl italic leading-relaxed text-ink-light">
                  &ldquo;{featured.excerpt}&rdquo;
                </p>
                <a href={`/poema/${getPoemSlug(featured)}`} className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-accent no-underline">
                  Abrir poema
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M5 12h13M13 6l6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </a>
              </aside>
            )}
          </div>
        </div>

        <div className="max-w-8xl mx-auto px-8 page-padding">
          <div className="editorial-rule" />
        </div>
      </section>

      {latestNews.length > 0 && (
        <section className="max-w-8xl mx-auto px-10 page-padding py-8 md:py-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-[11px] tracking-[0.18em] uppercase text-sage font-semibold font-sans mb-3">
                Actualidad
              </p>
              <h2 className="font-poem text-[38px] md:text-[48px] leading-none font-semibold text-ink">
                Últimas noticias
              </h2>
            </div>
            <Link
              to="/noticias"
              className="inline-flex items-center gap-2 text-sm font-semibold text-accent no-underline hover:text-accent-light transition-colors duration-300 shrink-0"
            >
              Ver todas
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M5 12h13M13 6l6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
          </div>

          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-7 items-stretch list-none">
            {latestNews.map((item, i) => (
              <li key={item.id} className="h-full">
                <NewsCard item={item} index={i} />
              </li>
            ))}
          </ul>

          <div className="mt-10 md:mt-12">
            <div className="editorial-rule" />
          </div>
        </section>
      )}

      {recentPoems.length > 0 && (
        <section className="max-w-8xl mx-auto px-10 page-padding py-8 md:py-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-[11px] tracking-[0.18em] uppercase text-sage font-semibold font-sans mb-3">
                Biblioteca
              </p>
              <h2 className="font-poem text-[38px] md:text-[48px] leading-none font-semibold text-ink">
                Poemas recientes
              </h2>
            </div>
            <Link
              to="/poemas"
              className="inline-flex items-center gap-2 text-sm font-semibold text-accent no-underline hover:text-accent-light transition-colors duration-300 shrink-0"
            >
              Ver todos los poemas
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M5 12h13M13 6l6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
          </div>

          <ul className="poems-list pb-8">
            {recentPoems.map((poem, i) => (
              <li key={poem.id} className="poem-list-item relative">
                <PoemCard poem={poem} index={i} isNew={isNew(poem.date)} reactions={reactionsByPoem[poem.id]} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
