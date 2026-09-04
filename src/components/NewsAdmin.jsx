import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getNews, addNews, updateNews, deleteNews, getNewsSlug, sortNewsByNewest, toDisplayImageUrl } from '../utils/storage';

const CATEGORY_OPTIONS = ['Evento', 'Publicación', 'Reconocimiento', 'Prensa', 'Noticia'];

function emptyForm() {
  return {
    title: '',
    image: '',
    date: new Date().toISOString().split('T')[0],
    author: 'Hugo Paz Rojas',
    category: 'Evento',
    body: '',
    excerpt: '',
    linksText: '',   // one per line, "Etiqueta | https://url"
    tagsText: '',     // comma separated
    featured: false,  // show as the big "destacada" on /noticias
  };
}

// Parses the links textarea ("Etiqueta | https://url" per line) into { label, url }[].
function parseLinks(text) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [first, ...rest] = line.split('|');
      if (rest.length) return { label: first.trim(), url: rest.join('|').trim() };
      return { label: '', url: first.trim() };
    });
}

function parseTags(text) {
  return text.split(',').map((t) => t.trim()).filter(Boolean);
}

export default function NewsAdmin() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [mode, setMode] = useState('list'); // 'list' | 'form'
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [message, setMessage] = useState(null);

  const load = async () => {
    const data = await getNews();
    setItems(sortNewsByNewest(data));
    setIsLoading(false);
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time fetch on mount
    load();
  }, []);

  const setField = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const setChecked = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.checked }));

  const startNew = () => {
    setEditingId(null);
    setForm(emptyForm());
    setMode('form');
  };

  const startEdit = (item) => {
    setEditingId(item.id);
    setForm({
      title: item.title || '',
      image: item.image || '',
      date: item.date || new Date().toISOString().split('T')[0],
      author: item.author || 'Hugo Paz Rojas',
      category: item.category || 'Evento',
      body: item.body || '',
      excerpt: item.excerpt || '',
      linksText: (item.links || []).map((l) => (l.label ? `${l.label} | ${l.url}` : l.url)).join('\n'),
      tagsText: (item.tags || []).join(', '),
      featured: Boolean(item.featured),
    });
    setMode('form');
  };

  const cancel = () => {
    setEditingId(null);
    setForm(emptyForm());
    setMode('list');
  };

  const showMessage = (text) => {
    setMessage(text);
    setTimeout(() => setMessage(null), 3000);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.body.trim()) return;

    const payload = {
      title: form.title,
      image: form.image,
      date: form.date,
      author: form.author,
      category: form.category,
      body: form.body,
      excerpt: form.excerpt,
      links: parseLinks(form.linksText),
      tags: parseTags(form.tagsText),
      featured: form.featured,
    };

    if (editingId) {
      await updateNews(editingId, payload);
      showMessage('Noticia actualizada exitosamente.');
    } else {
      await addNews(payload);
      showMessage('Noticia publicada exitosamente.');
    }
    await load();
    cancel();
  };

  const handleDelete = async (id) => {
    if (window.confirm('¿Seguro que quieres eliminar esta noticia?')) {
      await deleteNews(id);
      await load();
      if (editingId === id) cancel();
    }
  };

  const inputCls = 'w-full px-5 py-3 rounded-[5px] bg-white border border-border font-sans text-sm text-ink placeholder:text-ink-faint/50 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent/15';
  const labelCls = 'block text-[11px] tracking-[0.14em] uppercase text-ink-faint font-sans mb-2';

  if (isLoading) {
    return (
      <div className="py-20 text-center text-ink-faint animate-fade-in">
        <p className="font-poem italic text-lg">Cargando noticias...</p>
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      {message && (
        <div className="mb-8 px-5 py-4 rounded-[4px] bg-white border border-accent/30 animate-slide-down">
          <p className="text-sm text-accent font-sans">{message}</p>
        </div>
      )}

      {mode === 'list' && (
        <>
          <div className="flex items-center justify-between mb-6">
            <h2 className="font-poem text-2xl text-ink">Mis Noticias</h2>
            <button
              onClick={startNew}
              className="px-5 py-2.5 rounded-[5px] bg-ink text-parchment text-sm font-sans font-medium tracking-wide hover:bg-accent transition-colors duration-300"
            >
              + Nueva noticia
            </button>
          </div>

          <div className="bg-white border border-border rounded-[6px] overflow-hidden">
            {items.length > 0 ? (
              <div className="divide-y divide-border-light">
                {items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between p-5 hover:bg-parchment-warm transition-colors duration-200 gap-4">
                    <div className="flex items-center gap-4 min-w-0 flex-1 cursor-pointer" onClick={() => navigate(`/noticias/${getNewsSlug(item)}`)}>
                      {item.image ? (
                        <img src={toDisplayImageUrl(item.image)} alt="" className="h-14 w-20 object-cover rounded-[4px] shrink-0 bg-parchment-warm" />
                      ) : (
                        <div className="h-14 w-20 rounded-[4px] shrink-0 bg-parchment-warm grid place-items-center text-ink-faint text-xs font-sans">Sin foto</div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h4 className="font-poem text-lg text-ink hover:text-accent transition-colors truncate">{item.title}</h4>
                          {item.featured && (
                            <span className="shrink-0 bg-accent/10 text-accent text-[10px] tracking-[0.12em] uppercase px-2 py-0.5 rounded-full font-sans font-medium">
                              Destacada
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-ink-faint mt-1 font-sans">
                          {item.category} · {item.date}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        onClick={() => startEdit(item)}
                        className="text-xs text-ink-faint hover:text-accent px-3 py-1.5 border border-border hover:border-accent/40 rounded-[4px] transition-colors font-sans"
                      >
                        Editar
                      </button>
                      <button
                        onClick={() => handleDelete(item.id)}
                        className="text-xs text-ink-faint hover:text-accent px-3 py-1.5 border border-border hover:border-accent/40 rounded-[4px] transition-colors font-sans"
                      >
                        Eliminar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-10 text-center text-ink-faint">
                <p className="font-poem italic">Aún no has publicado noticias.</p>
                <button onClick={startNew} className="mt-4 text-accent hover:underline text-sm font-sans">
                  Publicar la primera
                </button>
              </div>
            )}
          </div>
        </>
      )}

      {mode === 'form' && (
        <form onSubmit={handleSubmit} className="max-w-2xl mx-auto">
          <h2 className="font-poem text-2xl mb-6 text-ink">
            {editingId ? 'Editar noticia' : 'Publicar una noticia'}
          </h2>
          <div className="space-y-6">
            <div>
              <label htmlFor="news-title" className={labelCls}>Título</label>
              <input id="news-title" type="text" value={form.title} onChange={setField('title')} placeholder="Título de la noticia..." required
                className="w-full px-5 py-3.5 rounded-[5px] bg-white border border-border font-poem text-xl text-ink placeholder:text-ink-faint/50 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent/15" />
            </div>

            <div>
              <label htmlFor="news-image" className={labelCls}>Imagen principal (URL)</label>
              <input id="news-image" type="url" value={form.image} onChange={setField('image')} placeholder="https://... (enlace a una imagen)" className={inputCls} />
              {form.image && (
                <div className="mt-3 aspect-[16/9] w-full max-w-sm overflow-hidden rounded-[5px] border border-border bg-parchment-warm">
                  <img src={toDisplayImageUrl(form.image)} alt="Vista previa" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="news-date" className={labelCls}>Fecha</label>
                <input id="news-date" type="date" value={form.date} onChange={setField('date')} className={inputCls} />
              </div>
              <div>
                <label htmlFor="news-author" className={labelCls}>Autor</label>
                <input id="news-author" type="text" value={form.author} onChange={setField('author')} placeholder="Autor" className={inputCls} />
              </div>
              <div>
                <label htmlFor="news-category" className={labelCls}>Categoría</label>
                <input id="news-category" list="news-category-options" value={form.category} onChange={setField('category')} placeholder="Evento, Publicación..." className={inputCls} />
                <datalist id="news-category-options">
                  {CATEGORY_OPTIONS.map((c) => <option key={c} value={c} />)}
                </datalist>
              </div>
            </div>

            <label htmlFor="news-featured" className="flex items-start gap-3 p-4 rounded-[5px] bg-white border border-border cursor-pointer hover:border-accent/40 transition-colors">
              <input id="news-featured" type="checkbox" checked={form.featured} onChange={setChecked('featured')} className="mt-0.5 h-4 w-4 accent-[#A5543B]" />
              <span>
                <span className="block text-sm font-sans font-medium text-ink">Marcar como noticia destacada</span>
                <span className="block text-xs text-ink-faint font-sans mt-0.5">Aparecerá en grande arriba de la página de Noticias. Solo puede haber una destacada; al activar esta, se desmarca la anterior.</span>
              </span>
            </label>

            <div>
              <label htmlFor="news-body" className={labelCls}>Contenido completo</label>
              <textarea id="news-body" value={form.body} onChange={setField('body')} placeholder="Cuenta la noticia: el evento, la publicación, los detalles..." required rows={12}
                className="w-full px-5 py-4 rounded-[5px] bg-white border border-border font-sans text-[15px] text-ink leading-relaxed placeholder:text-ink-faint/50 resize-y min-h-[220px] focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent/15" />
            </div>

            <div>
              <label htmlFor="news-excerpt" className={labelCls}>Resumen (opcional)</label>
              <input id="news-excerpt" type="text" value={form.excerpt} onChange={setField('excerpt')} placeholder="Si lo dejas vacío, usaremos el inicio del contenido" className={inputCls} />
            </div>

            <div>
              <label htmlFor="news-links" className={labelCls}>Enlaces relacionados (uno por línea)</label>
              <textarea id="news-links" value={form.linksText} onChange={setField('linksText')} rows={3}
                placeholder={'Nota en el periódico | https://...\nPublicación en Instagram | https://...'}
                className="w-full px-5 py-3 rounded-[5px] bg-white border border-border font-sans text-sm text-ink placeholder:text-ink-faint/50 resize-y focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent/15" />
              <p className="text-xs text-ink-faint font-sans mt-2">Formato: <span className="italic">Etiqueta | URL</span>. Si solo pones la URL, se muestra tal cual.</p>
            </div>

            <div>
              <label htmlFor="news-tags" className={labelCls}>Tags (separados por comas)</label>
              <input id="news-tags" type="text" value={form.tagsText} onChange={setField('tagsText')} placeholder="recital, poesía, Valledupar" className={inputCls} />
            </div>
          </div>

          <div className="flex justify-end gap-3 mt-8">
            <button type="button" onClick={cancel}
              className="px-8 py-3.5 rounded-[5px] border border-border text-ink-faint text-sm font-sans font-medium tracking-wide hover:text-ink hover:border-accent/40 transition-colors duration-300">
              Cancelar
            </button>
            <button type="submit" disabled={!form.title.trim() || !form.body.trim()}
              className="px-8 py-3.5 rounded-[5px] bg-ink text-parchment text-sm font-sans font-medium tracking-wide hover:bg-accent disabled:opacity-30 disabled:cursor-not-allowed transition-colors duration-300">
              {editingId ? 'Guardar cambios' : 'Publicar noticia'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
