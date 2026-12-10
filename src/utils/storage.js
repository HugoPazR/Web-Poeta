// Utility for persisting reactions, comments, poems, and views.
// Firestore is the source of truth for poems/comments/reactions/views (shared across visitors).
// localStorage is kept as an offline cache/fallback for when Firebase isn't configured or a request fails.
// Auth lives in Firebase Auth + the AuthContext (see src/context/AuthContext.jsx), not here.

import { slugify } from './slug';

const STORAGE_KEY_REACTIONS = 'letrasdepaz_reactions';
const STORAGE_KEY_COMMENTS = 'letrasdepaz_comments';
const STORAGE_KEY_POEMS = 'letrasdepaz_custom_poems';
const STORAGE_KEY_VIEWS = 'letrasdepaz_views';
const STORAGE_KEY_VIEWS_DAILY = 'letrasdepaz_views_daily';
const STORAGE_KEY_LAST_SEEN = 'letrasdepaz_last_seen';
const STORAGE_KEY_USER_REACTIONS = 'letrasdepaz_user_reactions';
const STORAGE_KEY_REACTION_LOG = 'letrasdepaz_reaction_log';
const STORAGE_KEY_REACTIONS_DAILY = 'letrasdepaz_reactions_daily';
const DEVICE_REACTIONS_KEY = '_device';

// YYYY-MM-DD in the visitor's local timezone.
function todayDateStr() {
  return new Date().toLocaleDateString('en-CA');
}

function safeGetItem(key, fallback) {
  try {
    const data = window.localStorage.getItem(key);
    return data ? JSON.parse(data) : fallback;
  } catch {
    return fallback;
  }
}

function safeSetItem(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn('Storage write failed:', e);
  }
}

// Lazily import firebaseClient and only use it when a project is actually configured.
let fbModulePromise = null;
async function getFirebase() {
  if (!fbModulePromise) fbModulePromise = import('./firebaseClient');
  try {
    const fb = await fbModulePromise;
    const enabled = await fb.isEnabled();
    return enabled ? fb : null;
  } catch {
    return null;
  }
}

// Public read-only fallback over Firestore's REST API. Some visitors — notably Google's
// crawler — can't open the Firebase SDK's streaming channel, which left /poemas and
// /noticias rendering "Aún no hay…" for search engines. The REST endpoint is a plain
// HTTPS GET that works everywhere, so lists fall back to it when the SDK fails or stalls.
const FIRESTORE_PROJECT_ID = import.meta.env.VITE_FIREBASE_PROJECT_ID || 'letras-de-paz';
const FIRESTORE_REST_BASE = `https://firestore.googleapis.com/v1/projects/${FIRESTORE_PROJECT_ID}/databases/(default)/documents`;
const SDK_READ_TIMEOUT_MS = 6000;

function fromRestValue(v) {
  if (!v || typeof v !== 'object') return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromRestValue);
  if ('mapValue' in v) {
    const out = {};
    for (const [k, inner] of Object.entries(v.mapValue.fields || {})) out[k] = fromRestValue(inner);
    return out;
  }
  return null;
}

async function fetchPublicCollectionRest(name) {
  const out = [];
  let pageToken = '';
  do {
    const qs = new URLSearchParams({ pageSize: '300' });
    if (pageToken) qs.set('pageToken', pageToken);
    const res = await fetch(`${FIRESTORE_REST_BASE}/${name}?${qs}`);
    if (!res.ok) throw new Error(`Firestore REST ${name}: HTTP ${res.status}`);
    const data = await res.json();
    for (const doc of data.documents || []) {
      const fields = {};
      for (const [k, v] of Object.entries(doc.fields || {})) fields[k] = fromRestValue(v);
      out.push({ id: doc.name.split('/').pop(), ...fields });
    }
    pageToken = data.nextPageToken || '';
  } while (pageToken);
  return out;
}

function withTimeout(promise, ms) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), ms); }),
  ]).finally(() => clearTimeout(timer));
}

// Reads a public collection: the Firebase SDK first, then the REST endpoint if the SDK is
// unavailable, fails, stalls or comes back empty. Returns null only when both fail.
async function readPublicCollection(name) {
  const fb = await getFirebase();
  if (fb) {
    try {
      const items = await withTimeout(fb.getCollection(name), SDK_READ_TIMEOUT_MS);
      if (items.length) return items;
    } catch (e) {
      console.warn(`${name}: Firebase SDK read failed, trying REST`, e);
    }
  }
  try {
    return await fetchPublicCollectionRest(name);
  } catch (e) {
    console.warn(`${name}: Firestore REST read failed, using local cache`, e);
    return null;
  }
}

// Last seen
export function getLastSeen() { return safeGetItem(STORAGE_KEY_LAST_SEEN, { comments: 0, reactions: 0 }); }
export function updateLastSeen(type) { const lastSeen = getLastSeen(); lastSeen[type] = Date.now(); safeSetItem(STORAGE_KEY_LAST_SEEN, lastSeen); }

// Reactions (aggregate counts are shared via Firestore; which emoji *you* picked stays local per browser/user)
export async function getReactions(poemId) {
  const fb = await getFirebase();
  if (fb) {
    try {
      const data = await fb.getDocData('reactions', poemId);
      const counts = (data && data.counts) || {};
      const all = safeGetItem(STORAGE_KEY_REACTIONS, {});
      all[poemId] = counts;
      safeSetItem(STORAGE_KEY_REACTIONS, all);
      return counts;
    } catch (e) {
      console.warn('getReactions: Firestore fetch failed, using local cache', e);
    }
  }
  const all = safeGetItem(STORAGE_KEY_REACTIONS, {});
  return all[poemId] || {};
}

// userId is the signed-in Firebase Auth uid, or undefined for anonymous visitors
// (whose pick is remembered per-device instead).
export function getUserReaction(poemId, userId) {
  const all = safeGetItem(STORAGE_KEY_USER_REACTIONS, {});
  if (all && typeof all[poemId] === 'string') { const migrated = { [DEVICE_REACTIONS_KEY]: { ...all } }; safeSetItem(STORAGE_KEY_USER_REACTIONS, migrated); return migrated[DEVICE_REACTIONS_KEY][poemId] || null; }
  if (userId) return (all[userId] && all[userId][poemId]) || null;
  return (all[DEVICE_REACTIONS_KEY] && all[DEVICE_REACTIONS_KEY][poemId]) || null;
}
export function setUserReaction(poemId, emoji, userId) {
  const all = safeGetItem(STORAGE_KEY_USER_REACTIONS, {});
  if (all && typeof all[poemId] === 'string') { const migrated = { [DEVICE_REACTIONS_KEY]: { ...all } }; Object.assign(all, migrated); }
  if (userId) { if (!all[userId]) all[userId] = {}; all[userId][poemId] = emoji; }
  else { if (!all[DEVICE_REACTIONS_KEY]) all[DEVICE_REACTIONS_KEY] = {}; all[DEVICE_REACTIONS_KEY][poemId] = emoji; }
  safeSetItem(STORAGE_KEY_USER_REACTIONS, all);
}

export async function getAllReactions() {
  const fb = await getFirebase();
  if (fb) {
    try {
      const docs = await fb.getCollection('reactions');
      const out = {};
      for (const d of docs) out[d.poemId || d.id] = d.counts || {};
      safeSetItem(STORAGE_KEY_REACTIONS, out);
      return out;
    } catch (e) {
      console.warn('getAllReactions: Firestore fetch failed, using local cache', e);
    }
  }
  return safeGetItem(STORAGE_KEY_REACTIONS, {});
}

// Synchronous read of whatever reaction counts were cached on a previous visit.
export function getCachedReactions() {
  return safeGetItem(STORAGE_KEY_REACTIONS, {});
}

export async function getReactionLog() {
  const fb = await getFirebase();
  if (fb) {
    try {
      const docs = await fb.getCollection('reaction_log');
      return docs.sort((a, b) => a.timestamp - b.timestamp);
    } catch (e) {
      console.warn('getReactionLog: Firestore fetch failed, using local cache', e);
    }
  }
  return safeGetItem(STORAGE_KEY_REACTION_LOG, []);
}

// Raw per-poem, per-day NET new-reaction records (unlike reaction_log, this only counts a
// reaction once per person per poem — switching an existing reaction to a different emoji
// doesn't add to it, since that doesn't change the net reaction total). Used to build
// admin stats that reflect the real counter instead of every click event.
export async function getReactionsDailyRaw() {
  const fb = await getFirebase();
  if (fb) {
    try {
      const docs = await fb.getCollection('reactions_daily');
      safeSetItem(STORAGE_KEY_REACTIONS_DAILY, docs);
      return docs;
    } catch (e) {
      console.warn('getReactionsDailyRaw: Firestore fetch failed, using local cache', e);
    }
  }
  const cached = safeGetItem(STORAGE_KEY_REACTIONS_DAILY, []);
  return Array.isArray(cached) ? cached : [];
}

export async function addReaction(poemId, emoji, userId) {
  const currentReaction = getUserReaction(poemId, userId);
  if (currentReaction === emoji) return getReactions(poemId);

  const isNetNewReaction = !currentReaction;
  const deltas = { [emoji]: 1 };
  if (currentReaction) deltas[currentReaction] = -1;

  const fb = await getFirebase();
  if (fb) {
    try {
      await fb.incrementFields('reactions', poemId, { counts: deltas });
    } catch (e) {
      console.error('addReaction: Firestore update failed', e);
    }
    try {
      await fb.addDocData('reaction_log', { poemId, emoji, timestamp: Date.now() });
    } catch { /* non-critical */ }
    if (isNetNewReaction) {
      try {
        const date = todayDateStr();
        await fb.incrementFields('reactions_daily', `${poemId}_${date}`, { poemId, date, count: 1 });
      } catch { /* non-critical: only affects the "reactions over time" reconciliation */ }
    }
  }

  // local cache (used as fallback + immediate optimistic value if Firestore is unavailable)
  const all = safeGetItem(STORAGE_KEY_REACTIONS, {});
  if (!all[poemId]) all[poemId] = {};
  if (currentReaction && all[poemId][currentReaction] > 0) all[poemId][currentReaction]--;
  all[poemId][emoji] = (all[poemId][emoji] || 0) + 1;
  safeSetItem(STORAGE_KEY_REACTIONS, all);

  setUserReaction(poemId, emoji, userId);

  const log = safeGetItem(STORAGE_KEY_REACTION_LOG, []);
  log.push({ poemId, emoji, timestamp: Date.now() });
  if (log.length > 200) log.splice(0, log.length - 200);
  safeSetItem(STORAGE_KEY_REACTION_LOG, log);

  return fb ? getReactions(poemId) : all[poemId];
}

// Comments (shared via Firestore)
export async function getComments(poemId) {
  const fb = await getFirebase();
  if (fb) {
    try {
      const docs = await fb.getCollectionWhere('comments', 'poemId', poemId);
      const sorted = docs.sort((a, b) => b.timestamp - a.timestamp);
      const localAll = safeGetItem(STORAGE_KEY_COMMENTS, {});
      localAll[poemId] = sorted;
      safeSetItem(STORAGE_KEY_COMMENTS, localAll);
      return sorted;
    } catch (e) {
      console.warn('getComments: Firestore fetch failed, using local cache', e);
    }
  }
  const all = safeGetItem(STORAGE_KEY_COMMENTS, {});
  return (all[poemId] || []).sort((a, b) => b.timestamp - a.timestamp);
}

export async function getAllComments() {
  const fb = await getFirebase();
  if (fb) {
    try {
      const docs = await fb.getCollection('comments');
      return docs.sort((a, b) => b.timestamp - a.timestamp);
    } catch (e) {
      console.warn('getAllComments: Firestore fetch failed, using local cache', e);
    }
  }
  const all = safeGetItem(STORAGE_KEY_COMMENTS, {});
  const flat = [];
  for (const [poemId, comments] of Object.entries(all)) {
    for (const c of comments) flat.push({ ...c, poemId });
  }
  return flat.sort((a, b) => b.timestamp - a.timestamp);
}

export async function addComment(poemId, { name, text }) {
  const comment = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    poemId,
    name: name?.trim() || 'Anónimo',
    text: text.trim(),
    timestamp: Date.now(),
  };

  const fb = await getFirebase();
  if (fb) {
    try {
      await fb.setDocData('comments', `${poemId}_${comment.id}`, comment);
    } catch (e) {
      console.error('addComment: Firestore save failed', e);
    }
  }

  const all = safeGetItem(STORAGE_KEY_COMMENTS, {});
  if (!all[poemId]) all[poemId] = [];
  all[poemId].push(comment);
  safeSetItem(STORAGE_KEY_COMMENTS, all);

  return fb ? getComments(poemId) : getComments(poemId);
}

export async function deleteComment(poemId, commentId) {
  const fb = await getFirebase();
  if (fb) {
    try {
      await fb.deleteDocData('comments', `${poemId}_${commentId}`);
    } catch (e) {
      console.error('deleteComment: Firestore delete failed', e);
    }
  }
  const all = safeGetItem(STORAGE_KEY_COMMENTS, {});
  if (all[poemId]) {
    all[poemId] = all[poemId].filter(c => c.id !== commentId);
    safeSetItem(STORAGE_KEY_COMMENTS, all);
  }
}

// Views (shared via Firestore, atomic increment)
export async function getViews(poemId) {
  const fb = await getFirebase();
  if (fb) {
    try {
      const data = await fb.getDocData('views', poemId);
      const views = (data && data.views) || 0;
      const all = safeGetItem(STORAGE_KEY_VIEWS, {});
      all[poemId] = views;
      safeSetItem(STORAGE_KEY_VIEWS, all);
      return views;
    } catch (e) {
      console.warn('getViews: Firestore fetch failed, using local cache', e);
    }
  }
  const all = safeGetItem(STORAGE_KEY_VIEWS, {});
  return all[poemId] || 0;
}

export async function getAllViews() {
  const fb = await getFirebase();
  if (fb) {
    try {
      const docs = await fb.getCollection('views');
      const out = {};
      for (const d of docs) out[d.poemId || d.id] = d.views || 0;
      return out;
    } catch (e) {
      console.warn('getAllViews: Firestore fetch failed, using local cache', e);
    }
  }
  return safeGetItem(STORAGE_KEY_VIEWS, {});
}

// Raw per-poem, per-day view records since daily tracking shipped — each entry is
// { poemId, date: 'YYYY-MM-DD', views }. Days before this feature shipped have no data.
// Used to build both the "reads over time" totals and "most-read poems this month".
export async function getViewsDailyRaw() {
  const fb = await getFirebase();
  if (fb) {
    try {
      const docs = await fb.getCollection('views_daily');
      safeSetItem(STORAGE_KEY_VIEWS_DAILY, docs);
      return docs;
    } catch (e) {
      console.warn('getViewsDailyRaw: Firestore fetch failed, using local cache', e);
    }
  }
  const cached = safeGetItem(STORAGE_KEY_VIEWS_DAILY, []);
  return Array.isArray(cached) ? cached : [];
}

export async function addView(poemId) {
  try {
    const key = `letrasdepaz_viewed_${poemId}`;
    const last = window.sessionStorage.getItem(key);
    const now = Date.now();
    const thresholdMs = 3000;
    if (last && now - Number(last) < thresholdMs) return getViews(poemId);
    window.sessionStorage.setItem(key, String(now));
  } catch { /* sessionStorage unavailable, continue anyway */ }

  const date = todayDateStr();

  const fb = await getFirebase();
  if (fb) {
    try {
      await fb.incrementFields('views', poemId, { views: 1 });
    } catch (e) {
      console.error('addView: Firestore update failed', e);
    }
    try {
      await fb.incrementFields('views_daily', `${poemId}_${date}`, { poemId, date, views: 1 });
    } catch { /* non-critical: only affects the "reads over time" chart */ }
  }

  const all = safeGetItem(STORAGE_KEY_VIEWS, {});
  all[poemId] = (all[poemId] || 0) + 1;
  safeSetItem(STORAGE_KEY_VIEWS, all);

  const dailyAll = safeGetItem(STORAGE_KEY_VIEWS_DAILY, {});
  dailyAll[date] = (dailyAll[date] || 0) + 1;
  safeSetItem(STORAGE_KEY_VIEWS_DAILY, dailyAll);

  return fb ? getViews(poemId) : all[poemId];
}

// Synchronous read of whatever poems were cached on a previous visit, so the UI can render
// them instantly instead of waiting on Firebase's init + first Firestore round-trip.
export function getCachedPoems() {
  return safeGetItem(STORAGE_KEY_POEMS, []);
}

// Only one poem can be the "destacado" at a time (shown in the homepage hero). When one is
// marked featured, this clears the flag on every other poem, in Firestore + local cache.
async function unfeatureOtherPoems(exceptId, fb) {
  const poems = safeGetItem(STORAGE_KEY_POEMS, []);
  let changed = false;
  for (const p of poems) {
    if (p.id !== exceptId && p.featured) {
      p.featured = false;
      changed = true;
      if (fb) {
        try { await fb.setDocData('poems', p.id, { featured: false }); } catch (e) { console.error('unfeatureOtherPoems failed', p.id, e); }
      }
    }
  }
  if (changed) safeSetItem(STORAGE_KEY_POEMS, poems);
}

// Custom poems (shared via Firestore)
export async function getCustomPoems() {
  const poems = await readPublicCollection('poems');
  if (poems) {
    const normalized = poems.map(p => ({ ...p, isCustom: true }));
    safeSetItem(STORAGE_KEY_POEMS, normalized);
    return normalized;
  }
  return safeGetItem(STORAGE_KEY_POEMS, []);
}

export async function addCustomPoem({ title, body, excerpt, featured }) {
  const trimmedTitle = title.trim();

  // Slugs power the poem's URL (e.g. /poema/soy-poeta). Older poems saved before this
  // feature don't have a stored slug, so their effective slug is computed on the fly —
  // include that here too, or a new poem's title could silently collide with one of theirs.
  const existingPoems = await getCustomPoems();
  const existingSlugs = new Set(existingPoems.map((p) => p.slug || slugify(p.title)));
  const baseSlug = slugify(trimmedTitle) || 'poema';
  let slug = baseSlug;
  let suffix = 2;
  while (existingSlugs.has(slug)) {
    slug = `${baseSlug}-${suffix}`;
    suffix++;
  }

  const newPoem = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    slug,
    title: trimmedTitle,
    body: body.trim(),
    excerpt: excerpt?.trim() || body.trim().split('\n')[0].slice(0, 80) + '...',
    date: new Date().toISOString().split('T')[0],
    // date only has day precision, so it can't order same-day poems — createdAt can.
    createdAt: Date.now(),
    featured: Boolean(featured),
    isCustom: true,
  };

  const fb = await getFirebase();
  if (fb) {
    try {
      await fb.setDocData('poems', newPoem.id, newPoem);
    } catch (e) {
      console.error('addCustomPoem: Firestore save failed — this poem will only be visible on this device until it syncs', e);
    }
  }

  const poems = safeGetItem(STORAGE_KEY_POEMS, []);
  poems.push(newPoem);
  safeSetItem(STORAGE_KEY_POEMS, poems);
  if (newPoem.featured) await unfeatureOtherPoems(newPoem.id, fb);
  return newPoem;
}

// Slug is intentionally left untouched here even if the title changes — poem URLs are
// shared, indexed by search engines, and listed in sitemap.xml, so keeping them stable
// across edits matters more than the slug always matching the current title exactly.
export async function updateCustomPoem(poemId, { title, body, excerpt, featured }) {
  const trimmedTitle = title.trim();
  const trimmedBody = body.trim();
  const updates = {
    title: trimmedTitle,
    body: trimmedBody,
    excerpt: excerpt?.trim() || trimmedBody.split('\n')[0].slice(0, 80) + '...',
    featured: Boolean(featured),
  };

  const fb = await getFirebase();
  if (fb) {
    try {
      await fb.setDocData('poems', poemId, updates);
    } catch (e) {
      console.error('updateCustomPoem: Firestore update failed', e);
    }
  }

  const poems = safeGetItem(STORAGE_KEY_POEMS, []);
  const updated = poems.map((p) => (p.id === poemId ? { ...p, ...updates } : p));
  safeSetItem(STORAGE_KEY_POEMS, updated);
  if (updates.featured) await unfeatureOtherPoems(poemId, fb);
  return updated.find((p) => p.id === poemId);
}

export async function deleteCustomPoem(poemId) {
  const fb = await getFirebase();
  if (fb) {
    try {
      await fb.deleteDocData('poems', poemId);
    } catch (e) {
      console.error('deleteCustomPoem: Firestore delete failed', e);
    }
  }
  const poems = safeGetItem(STORAGE_KEY_POEMS, []).filter(p => p.id !== poemId);
  safeSetItem(STORAGE_KEY_POEMS, poems);
  return poems;
}

// Helpers
export function getPoemTitle(poemId, allPoems) {
  const poem = allPoems.find((p) => p.id === poemId);
  return poem ? poem.title : 'Poema desconocido';
}

// The URL-facing identifier for a poem. Poems published before this feature shipped have
// no stored `slug` field, so it's derived from the title on the fly for those.
export function getPoemSlug(poem) {
  return poem.slug || slugify(poem.title);
}

// Sample poems and older custom poems only have day-precision `date`, so same-day poems
// need `createdAt` (ms precision) to break ties and sort newest-first correctly.
function getPoemSortKey(poem) {
  return poem.createdAt || new Date(poem.date).getTime();
}
export function sortPoemsByNewest(poems) {
  return [...poems].sort((a, b) => getPoemSortKey(b) - getPoemSortKey(a));
}

// Newsletter subscription. Doc id is the normalized email itself, so re-subscribing
// just updates the timestamp instead of creating duplicates.
export async function subscribeToNewsletter(email) {
  const normalized = email.trim().toLowerCase();
  const fb = await getFirebase();
  if (!fb) throw new Error('No se pudo conectar. Intenta de nuevo más tarde.');
  await fb.setDocData('subscribers', normalized, { email: normalized, createdAt: Date.now() });
}

// Admin-only (see firestore.rules): list/remove newsletter subscribers.
export async function getSubscribers() {
  const fb = await getFirebase();
  if (!fb) return [];
  try {
    const docs = await fb.getCollection('subscribers');
    return docs.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  } catch (e) {
    console.warn('getSubscribers: Firestore fetch failed', e);
    return [];
  }
}

export async function deleteSubscriber(email) {
  const fb = await getFirebase();
  if (!fb) return;
  await fb.deleteDocData('subscribers', email);
}

// ─── News / Noticias ───────────────────────────────────────────────
// Events the poet took part in and publications that talk about the poems.
// Same Firestore-as-source-of-truth + localStorage-cache pattern as poems.
const STORAGE_KEY_NEWS = 'letrasdepaz_news';

// Synchronous read of whatever news were cached on a previous visit, so the list can
// render instantly instead of waiting on Firebase's first round-trip.
export function getCachedNews() {
  return safeGetItem(STORAGE_KEY_NEWS, []);
}

export async function getNews() {
  const items = await readPublicCollection('news');
  if (items) {
    safeSetItem(STORAGE_KEY_NEWS, items);
    return items;
  }
  return safeGetItem(STORAGE_KEY_NEWS, []);
}

// Normalizes the free-form admin inputs into the stored shape. `links` comes in as an
// array of { label, url }; `tags` as an array of strings. Empty entries are dropped.
function normalizeNewsInput({ title, image, date, author, category, body, excerpt, links, tags, featured }) {
  const trimmedBody = (body || '').trim();
  const cleanLinks = (links || [])
    .map((l) => ({ label: (l.label || '').trim(), url: (l.url || '').trim() }))
    .filter((l) => l.url);
  const cleanTags = (tags || [])
    .map((t) => t.trim())
    .filter(Boolean);
  return {
    title: (title || '').trim(),
    image: toDisplayImageUrl((image || '').trim()),
    date: date || new Date().toISOString().split('T')[0],
    author: (author || '').trim() || 'Hugo Paz Rojas',
    category: (category || '').trim() || 'Noticia',
    body: trimmedBody,
    excerpt: (excerpt || '').trim() || (trimmedBody.split('\n')[0] || '').slice(0, 140),
    links: cleanLinks,
    tags: cleanTags,
    featured: Boolean(featured),
  };
}

// Only one news item can be the "destacada" at a time. When one is marked featured, this
// clears the flag on every other item (in Firestore + local cache) so the page always has a
// single, unambiguous featured story.
async function unfeatureOtherNews(exceptId, fb) {
  const items = safeGetItem(STORAGE_KEY_NEWS, []);
  let changed = false;
  for (const n of items) {
    if (n.id !== exceptId && n.featured) {
      n.featured = false;
      changed = true;
      if (fb) {
        try { await fb.setDocData('news', n.id, { featured: false }); } catch (e) { console.error('unfeatureOtherNews failed', n.id, e); }
      }
    }
  }
  if (changed) safeSetItem(STORAGE_KEY_NEWS, items);
}

export async function addNews(input) {
  const data = normalizeNewsInput(input);

  // Slugs power each news item's URL (e.g. /noticias/recital-en-la-plaza) and, like poems,
  // must stay unique so two items never collide on the same URL.
  const existing = await getNews();
  const existingSlugs = new Set(existing.map((n) => n.slug || slugify(n.title)));
  const baseSlug = slugify(data.title) || 'noticia';
  let slug = baseSlug;
  let suffix = 2;
  while (existingSlugs.has(slug)) {
    slug = `${baseSlug}-${suffix}`;
    suffix++;
  }

  const newItem = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    slug,
    ...data,
    createdAt: Date.now(),
  };

  const fb = await getFirebase();
  if (fb) {
    try {
      await fb.setDocData('news', newItem.id, newItem);
    } catch (e) {
      console.error('addNews: Firestore save failed — this item will only be visible on this device until it syncs', e);
    }
  }

  const items = safeGetItem(STORAGE_KEY_NEWS, []);
  items.push(newItem);
  safeSetItem(STORAGE_KEY_NEWS, items);
  if (newItem.featured) await unfeatureOtherNews(newItem.id, fb);
  return newItem;
}

// Slug is left untouched on edit for the same reason as poems: news URLs are shared and
// indexed, so keeping them stable matters more than matching a freshly edited title.
export async function updateNews(newsId, input) {
  const updates = normalizeNewsInput(input);

  const fb = await getFirebase();
  if (fb) {
    try {
      await fb.setDocData('news', newsId, updates);
    } catch (e) {
      console.error('updateNews: Firestore update failed', e);
    }
  }

  const items = safeGetItem(STORAGE_KEY_NEWS, []);
  const updated = items.map((n) => (n.id === newsId ? { ...n, ...updates } : n));
  safeSetItem(STORAGE_KEY_NEWS, updated);
  if (updates.featured) await unfeatureOtherNews(newsId, fb);
  return updated.find((n) => n.id === newsId);
}

export async function deleteNews(newsId) {
  const fb = await getFirebase();
  if (fb) {
    try {
      await fb.deleteDocData('news', newsId);
    } catch (e) {
      console.error('deleteNews: Firestore delete failed', e);
    }
  }
  const items = safeGetItem(STORAGE_KEY_NEWS, []).filter((n) => n.id !== newsId);
  safeSetItem(STORAGE_KEY_NEWS, items);
  return items;
}

// The URL-facing identifier for a news item (mirrors getPoemSlug).
export function getNewsSlug(item) {
  return item.slug || slugify(item.title);
}

// Google Drive "share"/"view" links point at a viewer page, not the raw image, so an <img>
// can't render them. This rewrites the common Drive link shapes to the thumbnail endpoint,
// which does serve an embeddable image (the file must be shared "anyone with the link").
// Any non-Drive URL is returned unchanged.
export function toDisplayImageUrl(url) {
  if (!url) return url;
  const m = String(url).match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=[^&]+&)?id=|thumbnail\?(?:[^&]*&)?id=)([\w-]+)/);
  return m ? `https://drive.google.com/thumbnail?id=${m[1]}&sz=w1600` : url;
}

// News always carry ms-precision `createdAt`, but fall back to the day-precision date just
// in case, so the list can reliably sort newest-first.
export function sortNewsByNewest(items) {
  return [...items].sort((a, b) => (b.createdAt || new Date(b.date).getTime()) - (a.createdAt || new Date(a.date).getTime()));
}
