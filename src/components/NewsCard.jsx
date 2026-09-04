import { Link } from 'react-router-dom';
import { getNewsSlug, toDisplayImageUrl } from '../utils/storage';

// Short editorial date, e.g. "12 AGO 2026" (uppercased via CSS).
function formatShortDate(dateStr) {
  const date = new Date(dateStr + 'T12:00:00');
  return date.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' }).replace('.', '');
}

export default function NewsCard({ item, index }) {
  const slug = getNewsSlug(item);

  return (
    <Link
      to={`/noticias/${slug}`}
      className="group block no-underline w-full h-full animate-fade-in-up focus:outline-none"
      style={{ animationDelay: `${index * 80}ms` }}
      id={`news-card-${item.id}`}
    >
      <article className="relative w-full h-full overflow-hidden rounded-[8px] paper-panel flex flex-col transition-all duration-500 ease-out group-hover:shadow-[0_20px_60px_-30px_rgba(31,37,32,0.6)] group-focus-visible:ring-2 group-focus-visible:ring-accent/50">
        {item.image && (
          <div className="relative w-full aspect-[16/9] overflow-hidden bg-parchment-warm">
            <img
              src={toDisplayImageUrl(item.image)}
              alt={item.title}
              loading="lazy"
              className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
            />
          </div>
        )}

        <div className="relative z-10 flex-1 flex flex-col p-5 md:p-6">
          <p className="text-[11px] tracking-[0.16em] uppercase text-sage font-semibold font-sans mb-2">
            {formatShortDate(item.date)}
            {item.category && <span className="text-ink-faint font-normal"> · {item.category}</span>}
          </p>

          <h3 className="font-poem text-[21px] md:text-[23px] font-semibold text-ink leading-[1.1] mb-2 group-hover:text-accent transition-colors duration-300">
            {item.title}
          </h3>

          {item.excerpt && (
            <p className="font-sans text-sm text-ink-muted leading-relaxed mt-1 line-clamp-3">
              {item.excerpt}
            </p>
          )}
        </div>
      </article>
    </Link>
  );
}
