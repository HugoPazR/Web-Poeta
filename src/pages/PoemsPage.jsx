import { useEffect, useMemo, useState } from 'react';
import { getAllReactions, getCachedPoems, getCachedReactions, getCustomPoems, sortPoemsByNewest } from '../utils/storage';
import PoemCard from '../components/PoemCard';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

const DAYS_FOR_NEW_BADGE = 7;
const POEMS_PER_PAGE = 10;

export default function PoemsPage() {
  useDocumentTitle('Poemas', {
    description: 'La biblioteca completa de poemas de Letras de Paz. Versos para leer despacio.',
  });

  const [query, setQuery] = useState('');
  const [now] = useState(() => Date.now());
  const [allPoems, setAllPoems] = useState(() => sortPoemsByNewest(getCachedPoems()));
  const [isLoading, setIsLoading] = useState(() => getCachedPoems().length === 0);
  const [reactionsByPoem, setReactionsByPoem] = useState(() => getCachedReactions());
  const [rawPage, setRawPage] = useState(1);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getCustomPoems(), getAllReactions()]).then(([customPoems, reactions]) => {
      if (cancelled) return;
      setAllPoems(sortPoemsByNewest(customPoems));
      setReactionsByPoem(reactions);
      setIsLoading(false);
    });
    return () => { cancelled = true; };
  }, []);

  const visiblePoems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allPoems;
    return allPoems.filter(
      (p) => p.title.toLowerCase().includes(q) || p.body.toLowerCase().includes(q)
    );
  }, [allPoems, query]);

  const totalPages = Math.max(1, Math.ceil(visiblePoems.length / POEMS_PER_PAGE));
  const page = Math.min(rawPage, totalPages);

  const pagePoems = useMemo(
    () => visiblePoems.slice((page - 1) * POEMS_PER_PAGE, page * POEMS_PER_PAGE),
    [visiblePoems, page]
  );

  const goToPage = (n) => {
    setRawPage(n);
    document.getElementById('poems-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleQueryChange = (value) => {
    setQuery(value);
    setRawPage(1);
  };

  const isNew = (dateStr) => {
    const days = (now - new Date(dateStr).getTime()) / (1000 * 60 * 60 * 24);
    return days <= DAYS_FOR_NEW_BADGE;
  };

  return (
    <main className="bg-transparent min-h-screen">
      <section className="max-w-8xl mx-auto px-10 page-padding py-8 md:py-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div>
            <p className="text-[11px] tracking-[0.18em] uppercase text-sage font-semibold font-sans mb-3">
              Biblioteca
            </p>
            <h1 className="font-poem text-[42px] md:text-[56px] leading-none font-semibold text-ink">
              Poemas publicados
            </h1>
          </div>

          <div className="w-full md:max-w-md">
            <div className="relative">
              <input
                type="search"
                value={query}
                onChange={(e) => handleQueryChange(e.target.value)}
                placeholder="Buscar un poema o un verso..."
                aria-label="Buscar poemas"
                className="
                  w-full pl-14 pr-11 py-3.5 rounded-none
                  bg-white/85 border border-border shadow-sm
                  font-sans text-sm text-ink placeholder:text-ink-faint/70
                  focus:outline-none focus:border-accent focus:ring-4 focus:ring-accent/10
                  transition-all duration-300
                "
              />
              <svg className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-faint pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="m21 21-4.35-4.35M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Z" />
              </svg>
              {query && (
                <button
                  onClick={() => handleQueryChange('')}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-3 top-1/2 -translate-y-1/2 grid h-8 w-8 place-items-center rounded-none text-ink-faint hover:text-ink hover:bg-parchment-warm transition-colors"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                </button>
              )}
            </div>
            <p className="text-xs text-ink-faint mt-3 font-sans">
              {query
                ? `${visiblePoems.length} ${visiblePoems.length === 1 ? 'resultado' : 'resultados'}`
                : `${allPoems.length} ${allPoems.length === 1 ? 'poema publicado' : 'poemas publicados'}`}
            </p>
          </div>
        </div>

        {isLoading ? (
          <div className="pb-24 text-center animate-fade-in">
            <p className="font-poem text-xl text-ink-faint italic">Cargando poemas...</p>
          </div>
        ) : visiblePoems.length > 0 ? (
          <>
            <ul id="poems-list" className={`poems-list ${totalPages > 1 ? '' : 'pb-24'}`}>
              {pagePoems.map((poem, i) => (
                <li key={poem.id} className="poem-list-item relative">
                  <PoemCard poem={poem} index={i} isNew={isNew(poem.date)} reactions={reactionsByPoem[poem.id]} />
                </li>
              ))}
            </ul>

            {totalPages > 1 && (
              <nav aria-label="Paginación de poemas" className="flex items-center justify-center gap-2 pt-10 pb-24">
                <button
                  onClick={() => goToPage(page - 1)}
                  disabled={page === 1}
                  className="rounded-none px-4 py-2.5 text-sm font-medium font-sans text-ink-faint hover:text-accent transition-colors duration-300 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:text-ink-faint bg-transparent border border-border"
                >
                  ← Anterior
                </button>

                <div className="flex items-center gap-1 mx-2">
                  {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((n) => (
                    <button
                      key={n}
                      onClick={() => goToPage(n)}
                      aria-current={n === page ? 'page' : undefined}
                      className={`h-9 w-9 grid place-items-center rounded-none text-sm font-medium font-sans transition-colors duration-300 ${
                        n === page
                          ? 'bg-accent text-parchment'
                          : 'text-ink-faint hover:text-accent bg-transparent'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => goToPage(page + 1)}
                  disabled={page === totalPages}
                  className="rounded-none px-4 py-2.5 text-sm font-medium font-sans text-ink-faint hover:text-accent transition-colors duration-300 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:text-ink-faint bg-transparent border border-border"
                >
                  Siguiente →
                </button>
              </nav>
            )}
          </>
        ) : (
          <div className="pb-24 text-center animate-fade-in paper-panel rounded-[8px] p-10">
            <p className="font-poem text-2xl text-ink-muted italic mb-4">
              {allPoems.length === 0
                ? 'Aún no hay poemas publicados.'
                : 'Ningún poema coincide con tu búsqueda.'}
            </p>
            {query && (
              <button onClick={() => handleQueryChange('')} className="text-accent text-sm hover:underline font-sans">
                Ver todos los poemas
              </button>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
