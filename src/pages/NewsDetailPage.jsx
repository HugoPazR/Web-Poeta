import { useParams, Link, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { getNews, getNewsSlug, sortNewsByNewest, toDisplayImageUrl } from '../utils/storage';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

const SITE_URL = 'https://letrasdepaz.com';

function formatDate(dateStr) {
  const date = new Date(dateStr + 'T12:00:00');
  return date.toLocaleDateString('es-ES', { year: 'numeric', month: 'long', day: 'numeric' });
}

function ShareButtons({ url, title }) {
  const [copied, setCopied] = useState(false);
  const encodedUrl = encodeURIComponent(url);
  const encodedText = encodeURIComponent(title);

  const shareLinks = [
    { name: 'WhatsApp', href: `https://wa.me/?text=${encodedText}%20${encodedUrl}`, path: 'M12 2a10 10 0 0 0-8.6 15l-1.3 4.7 4.8-1.3A10 10 0 1 0 12 2Zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-1.7-.1-.4-.1-.9-.3-1.6-.6-2.8-1.2-4.6-4-4.7-4.2-.1-.2-1.1-1.4-1.1-2.7 0-1.3.7-1.9.9-2.2.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 1.9c.1.2.1.4 0 .5l-.4.6-.3.3c-.1.1-.3.3-.1.5.1.3.7 1.1 1.4 1.8.9.8 1.7 1 2 1.2.2.1.4.1.5-.1l.7-.8c.2-.2.3-.2.6-.1l1.8.9c.3.1.4.2.5.3.1.2.1.7-.1 1.3Z' },
    { name: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`, path: 'M22 12a10 10 0 1 0-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.3c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.4v7A10 10 0 0 0 22 12Z' },
    { name: 'X', href: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedText}`, path: 'M18.9 2h3.3l-7.2 8.3L23.5 22h-6.6l-5.2-6.8L5.7 22H2.4l7.7-8.8L2 2h6.8l4.7 6.2L18.9 2Zm-1.2 18h1.8L7.4 3.9H5.5L17.7 20Z' },
  ];

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard unavailable */ }
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="text-xs tracking-[0.14em] uppercase text-ink-faint font-sans">Compartir</span>
      {shareLinks.map((s) => (
        <a
          key={s.name}
          href={s.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Compartir en ${s.name}`}
          title={`Compartir en ${s.name}`}
          className="grid h-9 w-9 place-items-center rounded-full border border-border text-ink-muted hover:text-accent hover:border-accent/40 transition-colors duration-300"
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d={s.path} />
          </svg>
        </a>
      ))}
      <button
        onClick={copyLink}
        aria-label="Copiar enlace"
        title="Copiar enlace"
        className="grid h-9 w-9 place-items-center rounded-full border border-border text-ink-muted hover:text-accent hover:border-accent/40 transition-colors duration-300"
      >
        {copied ? (
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M5 13l4 4L19 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </button>
      {copied && <span className="text-xs text-accent font-sans">¡Enlace copiado!</span>}
    </div>
  );
}

export default function NewsDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [allNews, setAllNews] = useState(null); // null while loading

  useEffect(() => {
    let cancelled = false;
    getNews().then((items) => {
      if (!cancelled) setAllNews(items);
    });
    return () => { cancelled = true; };
  }, []);

  const item = allNews ? allNews.find((n) => getNewsSlug(n) === slug) : null;
  useDocumentTitle(item?.title, { description: item?.excerpt, image: toDisplayImageUrl(item?.image) || undefined });

  // Structured data (schema.org NewsArticle) so search engines and link previews understand
  // the page — mirrors the CreativeWork block PoemPage adds for poems.
  useEffect(() => {
    if (!item) return undefined;
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.text = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'NewsArticle',
      headline: item.title,
      description: item.excerpt,
      datePublished: item.date,
      url: `${SITE_URL}/noticias/${slug}`,
      image: toDisplayImageUrl(item.image) || `${SITE_URL}/assets/Logo_Letras_de_Paz.png`,
      inLanguage: 'es',
      author: { '@type': 'Person', name: item.author || 'Hugo Paz Rojas' },
      publisher: { '@type': 'Organization', name: 'Letras de Paz' },
    });
    document.head.appendChild(script);
    return () => script.remove();
  }, [item, slug]);

  if (allNews === null) {
    return (
      <main className="max-w-3xl mx-auto px-10 page-padding py-14 text-center animate-fade-in">
        <p className="font-poem text-xl text-ink-faint italic">Cargando noticia...</p>
      </main>
    );
  }

  if (!item) {
    return (
      <main className="max-w-3xl mx-auto px-10 page-padding py-14 text-center animate-fade-in">
        <div className="paper-panel rounded-[8px] p-10">
          <p className="font-poem text-3xl text-ink-muted italic mb-6">
            Esta noticia ya no está disponible...
          </p>
          <Link to="/noticias" className="text-sm text-accent hover:text-accent-light transition-colors duration-300 no-underline">
            Ver todas las noticias
          </Link>
        </div>
      </main>
    );
  }

  const sorted = sortNewsByNewest(allNews);
  const currentIndex = sorted.findIndex((n) => getNewsSlug(n) === slug);
  const prevItem = sorted[currentIndex - 1];
  const nextItem = sorted[currentIndex + 1];
  const tags = Array.isArray(item.tags) ? item.tags : [];
  const links = Array.isArray(item.links) ? item.links : [];
  const shareUrl = `${SITE_URL}/noticias/${slug}`;

  return (
    <main className="max-w-4xl mx-auto px-10 page-padding py-6 md:py-10">
      <button
        onClick={() => navigate(-1)}
        className="mb-5 inline-flex items-center gap-2 text-sm text-ink-faint hover:text-accent transition-colors duration-300 font-sans tracking-wide cursor-pointer bg-transparent border-none p-0"
      >
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M19 12H6M12 18l-6-6 6-6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Volver
      </button>

      <article className="paper-panel rounded-[8px] overflow-hidden animate-fade-in-up">
        {item.image && (
          <div className="w-full aspect-[16/9] overflow-hidden bg-parchment-warm">
            <img src={toDisplayImageUrl(item.image)} alt={item.title} className="w-full h-full object-cover" />
          </div>
        )}

        <div className="px-6 py-8 md:px-12 md:py-10">
          <header className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-3 mb-4">
              {item.category && (
                <span className="bg-sage-light text-sage text-[10px] tracking-[0.15em] uppercase px-3 py-1 rounded-full font-sans">
                  {item.category}
                </span>
              )}
              <time className="text-[11px] tracking-[0.18em] uppercase text-ink-faint font-sans">
                {formatDate(item.date)}
              </time>
            </div>

            <h1 className="font-poem text-[36px] md:text-[52px] font-semibold text-ink mb-4 leading-[1.02] tracking-normal">
              {item.title}
            </h1>

            <p className="text-sm text-ink-muted font-sans mb-6">
              Por <span className="text-ink font-medium">{item.author}</span>
            </p>
          </header>

          <div className="editorial-rule mb-6 md:mb-8" />

          <div className="max-w-3xl font-sans text-[16px] md:text-[17px] leading-8 text-ink-light whitespace-pre-wrap mb-8">
            {item.body}
          </div>

          {links.length > 0 && (
            <div className="max-w-3xl mb-8">
              <h2 className="text-[11px] tracking-[0.18em] uppercase text-sage font-semibold font-sans mb-3">
                Enlaces relacionados
              </h2>
              <ul className="space-y-2 list-none">
                {links.map((l, i) => (
                  <li key={i}>
                    <a
                      href={l.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-sm text-accent hover:text-accent-light transition-colors duration-300 no-underline break-all"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
                        <path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      {l.label || l.url}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {tags.length > 0 && (
            <div className="max-w-3xl mb-8 flex flex-wrap gap-2">
              {tags.map((tag) => (
                <span key={tag} className="text-xs text-ink-muted bg-parchment-warm px-3 py-1 rounded-full font-sans">
                  #{tag}
                </span>
              ))}
            </div>
          )}

          <div className="editorial-rule mb-6" />

          <ShareButtons url={shareUrl} title={item.title} />

          <nav className="mt-10 pt-6 border-t border-border-light">
            <div className="grid grid-cols-2 gap-4">
              {prevItem ? (
                <Link to={`/noticias/${getNewsSlug(prevItem)}`} className="group no-underline rounded-[8px] btn-secondary p-4 transition-colors duration-300">
                  <span className="text-xs text-ink-faint font-sans tracking-wide mb-2 flex items-center gap-2">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M19 12H6M12 18l-6-6 6-6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    Anterior
                  </span>
                  <span className="font-poem text-lg text-ink-muted group-hover:text-accent transition-colors duration-300 line-clamp-1">
                    {prevItem.title}
                  </span>
                </Link>
              ) : (
                <div />
              )}
              {nextItem ? (
                <Link to={`/noticias/${getNewsSlug(nextItem)}`} className="group no-underline rounded-[8px] btn-secondary p-4 text-right transition-colors duration-300">
                  <span className="text-xs text-ink-faint font-sans tracking-wide mb-2 flex items-center justify-end gap-2">
                    Siguiente
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M5 12h13M12 6l6 6-6 6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                  <span className="font-poem text-lg text-ink-muted group-hover:text-accent transition-colors duration-300 line-clamp-1">
                    {nextItem.title}
                  </span>
                </Link>
              ) : (
                <div />
              )}
            </div>
          </nav>
        </div>
      </article>
    </main>
  );
}
