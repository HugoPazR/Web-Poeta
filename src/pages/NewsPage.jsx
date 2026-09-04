import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getCachedNews, getNews, getNewsSlug, sortNewsByNewest, toDisplayImageUrl } from '../utils/storage';
import NewsCard from '../components/NewsCard';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

function formatLongDate(dateStr) {
  const date = new Date(dateStr + 'T12:00:00');
  return date.toLocaleDateString('es-ES', { year: 'numeric', month: 'long', day: 'numeric' });
}

// The large editorial "featured" block: image on the left, story on the right.
function FeaturedNews({ item }) {
  return (
    <article className="paper-panel rounded-[8px] overflow-hidden grid md:grid-cols-2 mb-12 md:mb-16 animate-fade-in-up">
      <Link
        to={`/noticias/${getNewsSlug(item)}`}
        className="relative block min-h-[260px] md:min-h-full bg-parchment-warm group overflow-hidden no-underline"
      >
        {item.image ? (
          <img
            src={toDisplayImageUrl(item.image)}
            alt={item.title}
            className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <div className="absolute inset-0 grid place-items-center text-ink-faint font-poem italic">Sin imagen</div>
        )}
      </Link>

      <div className="p-7 md:p-10 lg:p-12 flex flex-col justify-center">
        <p className="text-[11px] tracking-[0.2em] uppercase text-accent font-semibold font-sans mb-4">
          Noticia destacada
        </p>
        <p className="text-[11px] tracking-[0.16em] uppercase text-sage font-semibold font-sans mb-4">
          {formatLongDate(item.date)}
          {item.category && <span className="text-ink-faint font-normal"> · {item.category}</span>}
        </p>
        <h2 className="font-poem text-[34px] md:text-[44px] lg:text-[50px] font-semibold text-ink leading-[1.02] mb-5">
          {item.title}
        </h2>
        {item.excerpt && (
          <p className="font-sans text-[15px] md:text-base text-ink-muted leading-8 mb-7 max-w-prose">
            {item.excerpt}
          </p>
        )}
        <Link
          to={`/noticias/${getNewsSlug(item)}`}
          className="btn-secondary self-start rounded-none px-6 py-3 text-sm font-medium no-underline transition-colors duration-300"
        >
          Leer la nota
        </Link>
      </div>
    </article>
  );
}

export default function NewsPage() {
  useDocumentTitle('Noticias', {
    description: 'Eventos, recitales y publicaciones donde se habla de los poemas de Letras de Paz.',
  });

  const [allNews, setAllNews] = useState(() => sortNewsByNewest(getCachedNews()));
  const [isLoading, setIsLoading] = useState(() => getCachedNews().length === 0);
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('Todas');

  useEffect(() => {
    let cancelled = false;
    getNews().then((items) => {
      if (cancelled) return;
      setAllNews(sortNewsByNewest(items));
      setIsLoading(false);
    });
    return () => { cancelled = true; };
  }, []);

  const categories = useMemo(() => {
    const set = new Set();
    allNews.forEach((n) => { if (n.category) set.add(n.category); });
    return ['Todas', ...Array.from(set)];
  }, [allNews]);

  const isFiltering = activeCategory !== 'Todas' || query.trim() !== '';

  const visibleNews = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allNews.filter((n) => {
      if (activeCategory !== 'Todas' && n.category !== activeCategory) return false;
      if (!q) return true;
      const haystack = `${n.title} ${n.excerpt || ''} ${n.body || ''} ${(n.tags || []).join(' ')}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [allNews, query, activeCategory]);

  // When browsing (no filter), one item gets the big "destacada" treatment and the rest fill
  // the grid. The poet can pin a specific item (featured flag); otherwise the newest is used.
  // When filtering/searching, every match goes straight into the grid.
  const featured = !isFiltering
    ? (allNews.find((n) => n.featured) || visibleNews[0])
    : null;
  const gridNews = featured ? visibleNews.filter((n) => n.id !== featured.id) : visibleNews;

  return (
    <main className="bg-transparent min-h-screen">
      <section className="max-w-8xl mx-auto px-10 page-padding py-8 md:py-12">
        <div className="mb-8 md:mb-10">
          <p className="text-[11px] tracking-[0.18em] uppercase text-sage font-semibold font-sans mb-3">
            Actualidad
          </p>
          <h1 className="font-poem text-[42px] md:text-[56px] leading-none font-semibold text-ink">
            Noticias
          </h1>
        </div>

        {isLoading ? (
          <div className="pb-24 text-center animate-fade-in">
            <p className="font-poem text-xl text-ink-faint italic">Cargando noticias...</p>
          </div>
        ) : allNews.length === 0 ? (
          <div className="pb-24 text-center animate-fade-in paper-panel rounded-[8px] p-10">
            <p className="font-poem text-2xl text-ink-muted italic">Aún no hay noticias publicadas.</p>
          </div>
        ) : (
          <>
            {featured && <FeaturedNews item={featured} />}

            {/* "Más noticias" toolbar: heading + category chips + search */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-8">
              <h2 className="font-poem text-[30px] md:text-[38px] leading-none font-semibold text-ink">
                {isFiltering ? 'Resultados' : 'Más noticias'}
              </h2>

              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                {categories.length > 1 && (
                  <div className="flex flex-wrap items-center gap-2">
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        onClick={() => setActiveCategory(cat)}
                        className={`px-4 py-1.5 rounded-full text-xs font-sans font-medium tracking-wide transition-colors duration-200 border ${
                          activeCategory === cat
                            ? 'bg-ink text-parchment border-ink'
                            : 'bg-transparent text-ink-faint border-border hover:text-ink hover:border-accent/40'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                )}

                <div className="relative w-full sm:w-56">
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Buscar..."
                    aria-label="Buscar noticias"
                    className="w-full pl-4 pr-10 py-2.5 rounded-none bg-white/85 border border-border shadow-sm font-sans text-sm text-ink placeholder:text-ink-faint/70 focus:outline-none focus:border-accent focus:ring-4 focus:ring-accent/10 transition-all duration-300"
                  />
                  <svg className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-faint pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="m21 21-4.35-4.35M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Z" />
                  </svg>
                </div>
              </div>
            </div>

            {gridNews.length > 0 ? (
              <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-7 pb-24 items-stretch list-none">
                {gridNews.map((item, i) => (
                  <li key={item.id} className="h-full">
                    <NewsCard item={item} index={i} />
                  </li>
                ))}
              </ul>
            ) : (
              <div className="pb-24 text-center animate-fade-in paper-panel rounded-[8px] p-10">
                <p className="font-poem text-xl text-ink-muted italic mb-4">
                  {isFiltering ? 'Ninguna noticia coincide con tu búsqueda.' : 'No hay más noticias por ahora.'}
                </p>
                {isFiltering && (
                  <button
                    onClick={() => { setQuery(''); setActiveCategory('Todas'); }}
                    className="text-accent text-sm hover:underline font-sans"
                  >
                    Ver todas las noticias
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}
