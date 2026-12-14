import { SITE_CONFIG } from '/site.config.js';

const CACHE_KEY = 'lockscreengtf-gallery-cache-v1';
const PAGE_SIZE = 24;
const VIRTUAL_THRESHOLD = 300;
const NEW_DAYS_MS = 14 * 24 * 60 * 60 * 1000;
const ID_RE = /^[a-z0-9-]{1,64}$/;

const els = {
  header: document.querySelector('.site-header'),
  navToggle: document.getElementById('nav-toggle'),
  mobileNav: document.getElementById('mobile-nav'),
  notice: document.getElementById('notice-banner'),
  search: document.getElementById('search-input'),
  sort: document.getElementById('sort-select'),
  surpriseBtn: document.getElementById('surprise-btn'),
  clearBtn: document.getElementById('clear-filters-btn'),
  catChips: document.getElementById('category-chips'),
  tagChips: document.getElementById('tag-chips'),
  resultsCount: document.getElementById('results-count'),
  liveRegion: document.getElementById('live-region'),
  skeleton: document.getElementById('loading-skeleton'),
  statePanel: document.getElementById('state-panel'),
  stateTitle: document.getElementById('state-title'),
  stateBody: document.getElementById('state-body'),
  stateRetry: document.getElementById('state-retry-btn'),
  stateHome: document.getElementById('state-home-link'),
  featuredSection: document.getElementById('featured-section'),
  featuredGrid: document.getElementById('featured-grid'),
  catalogSection: document.getElementById('catalog-section'),
  catalogGrid: document.getElementById('catalog-grid'),
  loadMoreWrap: document.getElementById('load-more-wrap'),
  loadMoreBtn: document.getElementById('load-more-btn'),
  legalBtn: document.getElementById('legal-takedown-btn'),
};

const state = {
  items: [],
  filtered: [],
  shownCount: PAGE_SIZE,
  query: '',
  category: 'all',
  tag: '',
  sort: 'newest',
  playingQueue: [],
};

const prefersReducedMotion = () =>
  window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const isSaveData = () => Boolean(navigator.connection && navigator.connection.saveData);
const isFinePointer = () =>
  window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

function isAllowedUrl(rawUrl, allowLocalOverride) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const u = new URL(rawUrl, window.location.origin);
    if (allowLocalOverride && (u.hostname === 'localhost' || u.hostname === '127.0.0.1')) {
      return u.protocol === 'http:' || u.protocol === 'https:';
    }
    return u.protocol === 'https:' && SITE_CONFIG.hostAllowlist.includes(u.hostname);
  } catch {
    return false;
  }
}

function resolveCatalogUrl() {
  const params = new URLSearchParams(window.location.search);
  const override = params.get('catalog');
  const isLocalHost =
    window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  if (override && isLocalHost) {
    try {
      const parsed = new URL(override, window.location.origin);
      const okHost =
        parsed.hostname === 'localhost' ||
        parsed.hostname === '127.0.0.1' ||
        SITE_CONFIG.hostAllowlist.includes(parsed.hostname);
      if (okHost) return { url: parsed.toString(), isOverride: true };
    } catch (_) {}
  }
  return { url: SITE_CONFIG.catalogUrl, isOverride: false };
}

function validateItem(raw, allowLocalOverride) {
  if (!raw || typeof raw !== 'object') return null;
  if (typeof raw.id !== 'string' || !ID_RE.test(raw.id)) return null;
  if (raw.status === 'hidden') return null;

  const title = typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : raw.id;
  const author = typeof raw.author === 'string' ? raw.author.trim() : 'Community';
  const category = typeof raw.category === 'string' && raw.category.trim() ? raw.category.trim() : 'Uncategorized';
  const tags = Array.isArray(raw.tags) ? raw.tags.filter((t) => typeof t === 'string' && t.trim()).map((t) => t.trim()) : [];
  const durationSeconds = typeof raw.durationSeconds === 'number' && raw.durationSeconds > 0 ? Math.round(raw.durationSeconds) : null;
  const added = typeof raw.added === 'string' ? raw.added : '';

  const variants = Array.isArray(raw.variants)
    ? raw.variants.filter((v) => v && typeof v === 'object' && isAllowedUrl(v.url, allowLocalOverride))
    : [];

  const futureAvailable =
    typeof raw.availableFrom === 'string' &&
    !Number.isNaN(Date.parse(raw.availableFrom)) &&
    Date.parse(raw.availableFrom) > Date.now();

  const isComingSoon = raw.status === 'coming_soon' || futureAvailable || variants.length === 0;

  const thumbUrl = raw.thumbnail && isAllowedUrl(raw.thumbnail.url, allowLocalOverride) ? raw.thumbnail.url : '';
  const previewUrl = raw.preview && isAllowedUrl(raw.preview.url, allowLocalOverride) ? raw.preview.url : '';

  const addedMs = added ? Date.parse(added) : NaN;
  const isNew = !Number.isNaN(addedMs) && Date.now() - addedMs <= NEW_DAYS_MS && Date.now() >= addedMs;

  return {
    id: raw.id,
    title,
    author,
    category,
    tags,
    durationSeconds,
    added,
    addedMs: Number.isNaN(addedMs) ? 0 : addedMs,
    featured: Boolean(raw.featured),
    isComingSoon,
    isNew,
    thumbUrl,
    previewUrl,
    variants,
  };
}

function showNotice(text) {
  if (!els.notice) return;
  els.notice.textContent = text;
  els.notice.classList.remove('hidden');
}

function showState({ title, body, showRetry = false, showHome = false }) {
  els.skeleton.classList.add('hidden');
  els.featuredSection.classList.add('hidden');
  els.catalogSection.classList.add('hidden');
  els.stateTitle.textContent = title;
  els.stateBody.textContent = body;
  els.stateRetry.classList.toggle('hidden', !showRetry);
  els.stateHome.classList.toggle('hidden', !showHome);
  els.statePanel.classList.remove('hidden');
}

function stopVideo(card) {
  const video = card.querySelector('video');
  if (video) {
    video.pause();
  }
  card.classList.remove('is-playing');
  const btn = card.querySelector('.card-preview-btn');
  if (btn) btn.textContent = 'Preview';
  state.playingQueue = state.playingQueue.filter((c) => c !== card);
}

function playVideo(card) {
  const video = card.querySelector('video');
  if (!video || !video.dataset.src) return;
  if (!video.src) video.src = video.dataset.src;

  while (state.playingQueue.length >= 2) {
    const oldest = state.playingQueue.shift();
    if (oldest && oldest !== card) stopVideo(oldest);
  }
  if (!state.playingQueue.includes(card)) state.playingQueue.push(card);

  card.classList.add('is-playing');
  const btn = card.querySelector('.card-preview-btn');
  if (btn) btn.textContent = 'Pause';
  video.play().catch(() => stopVideo(card));
}

const visibilityObserver = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) stopVideo(entry.target);
    }
  },
  { threshold: 0.1 }
);

function createCard(item) {
  const article = document.createElement('article');
  article.className = 'card';
  article.dataset.id = item.id;

  const media = document.createElement('div');
  media.className = 'card-media';

  if (item.thumbUrl) {
    const img = document.createElement('img');
    img.className = 'card-poster';
    img.src = item.thumbUrl;
    img.alt = `${item.title} wallpaper preview`;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.addEventListener('error', () => {
      img.remove();
      const ph = document.createElement('div');
      ph.className = 'card-placeholder';
      ph.textContent = item.title;
      media.prepend(ph);
    });
    media.appendChild(img);
  } else {
    const ph = document.createElement('div');
    ph.className = 'card-placeholder';
    ph.textContent = item.title;
    media.appendChild(ph);
  }

  if (item.previewUrl) {
    const video = document.createElement('video');
    video.className = 'card-video';
    video.dataset.src = item.previewUrl;
    video.preload = 'none';
    video.muted = true;
    video.playsInline = true;
    video.loop = true;
    video.setAttribute('aria-hidden', 'true');
    video.addEventListener('error', () => {
      stopVideo(article);
      video.remove();
      const btn = article.querySelector('.card-preview-btn');
      if (btn) btn.remove();
    });
    media.appendChild(video);

    const previewBtn = document.createElement('button');
    previewBtn.type = 'button';
    previewBtn.className = 'card-preview-btn';
    previewBtn.textContent = 'Preview';
    previewBtn.setAttribute('aria-label', `Toggle video preview for ${item.title}`);
    previewBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (article.classList.contains('is-playing')) {
        stopVideo(article);
      } else {
        playVideo(article);
      }
    });
    media.appendChild(previewBtn);

    if (isFinePointer() && !prefersReducedMotion() && !isSaveData()) {
      article.addEventListener('mouseenter', () => playVideo(article));
      article.addEventListener('mouseleave', () => stopVideo(article));
      article.addEventListener('focusin', () => playVideo(article));
      article.addEventListener('focusout', (e) => {
        if (!article.contains(e.relatedTarget)) stopVideo(article);
      });
    }
    visibilityObserver.observe(article);
  }

  const badges = document.createElement('div');
  badges.className = 'card-badges';
  if (item.isNew) {
    const b = document.createElement('span');
    b.className = 'badge badge-accent';
    b.textContent = 'New';
    badges.appendChild(b);
  }
  if (item.isComingSoon) {
    const b = document.createElement('span');
    b.className = 'badge';
    b.textContent = 'Coming soon';
    badges.appendChild(b);
  }
  if (badges.childElementCount > 0) media.appendChild(badges);

  const body = document.createElement('div');
  body.className = 'card-body';

  const titleLink = document.createElement('a');
  titleLink.className = 'card-title-link';
  titleLink.href = `#/w/${encodeURIComponent(item.id)}`;
  titleLink.textContent = item.title;
  body.appendChild(titleLink);

  const meta = document.createElement('div');
  meta.className = 'card-meta';
  const catSpan = document.createElement('span');
  catSpan.textContent = item.category;
  meta.appendChild(catSpan);
  if (item.durationSeconds) {
    const durSpan = document.createElement('span');
    durSpan.textContent = `${item.durationSeconds}s`;
    meta.appendChild(durSpan);
  }
  body.appendChild(meta);

  article.appendChild(media);
  article.appendChild(body);
  return article;
}

function syncUrlQuery() {
  const params = new URLSearchParams(window.location.search);
  const setOrDel = (k, v, def = '') => (v && v !== def ? params.set(k, v) : params.delete(k));
  setOrDel('q', state.query);
  setOrDel('cat', state.category, 'all');
  setOrDel('tag', state.tag);
  setOrDel('sort', state.sort, 'newest');
  const qs = params.toString();
  const next = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
  window.history.replaceState(null, '', next);
}

function renderFilterChips() {
  const cats = ['all', ...new Set(state.items.map((i) => i.category))].sort((a, b) =>
    a === 'all' ? -1 : b === 'all' ? 1 : a.localeCompare(b)
  );
  els.catChips.replaceChildren();
  const catLabel = document.createElement('span');
  catLabel.className = 'chip-label';
  catLabel.textContent = 'Category';
  els.catChips.appendChild(catLabel);

  for (const cat of cats) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip-btn';
    btn.textContent = cat === 'all' ? 'All' : cat;
    btn.setAttribute('aria-pressed', String(state.category === cat));
    btn.addEventListener('click', () => {
      state.category = cat;
      state.shownCount = PAGE_SIZE;
      applyFilters();
    });
    els.catChips.appendChild(btn);
  }

  const tagCounts = new Map();
  for (const item of state.items) {
    for (const t of item.tags) tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
  }
  const topTags = [...tagCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 10)
    .map(([t]) => t);

  els.tagChips.replaceChildren();
  if (topTags.length === 0) {
    els.tagChips.classList.add('hidden');
    return;
  }
  els.tagChips.classList.remove('hidden');
  const tagLabel = document.createElement('span');
  tagLabel.className = 'chip-label';
  tagLabel.textContent = 'Tags';
  els.tagChips.appendChild(tagLabel);

  for (const t of topTags) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip-btn';
    btn.textContent = `#${t}`;
    btn.setAttribute('aria-pressed', String(state.tag === t));
    btn.addEventListener('click', () => {
      state.tag = state.tag === t ? '' : t;
      state.shownCount = PAGE_SIZE;
      applyFilters();
    });
    els.tagChips.appendChild(btn);
  }
}

function applyFilters() {
  const q = state.query.trim().toLowerCase();
  const filtered = state.items.filter((item) => {
    if (state.category !== 'all' && item.category !== state.category) return false;
    if (state.tag && !item.tags.includes(state.tag)) return false;
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.author.toLowerCase().includes(q) ||
      item.tags.some((t) => t.toLowerCase().includes(q))
    );
  });

  filtered.sort((a, b) => {
    if (state.sort === 'az') return a.title.localeCompare(b.title);
    return b.addedMs - a.addedMs || a.title.localeCompare(b.title);
  });

  state.filtered = filtered;
  syncUrlQuery();
  renderFilterChips();

  const hasFilters = Boolean(q || state.category !== 'all' || state.tag);
  els.clearBtn.classList.toggle('hidden', !hasFilters);

  const countText = `${filtered.length} wallpaper${filtered.length === 1 ? '' : 's'}`;
  els.resultsCount.textContent = countText;
  els.liveRegion.textContent = `Showing ${countText}`;

  const featuredItems = !hasFilters ? state.items.filter((i) => i.featured) : [];
  els.featuredGrid.replaceChildren(...featuredItems.map(createCard));
  els.featuredSection.classList.toggle('hidden', featuredItems.length === 0);

  if (filtered.length === 0 && state.items.length > 0) {
    els.catalogSection.classList.add('hidden');
    showState({
      title: 'No matching wallpapers',
      body: 'Try clearing your search or choosing another category.',
      showRetry: false,
      showHome: false,
    });
    return;
  }

  els.statePanel.classList.add('hidden');
  els.catalogSection.classList.remove('hidden');

  const limit = state.filtered.length > VIRTUAL_THRESHOLD ? Math.min(state.shownCount, VIRTUAL_THRESHOLD) : state.shownCount;
  const visible = filtered.slice(0, limit);
  els.catalogGrid.replaceChildren(...visible.map(createCard));
  els.loadMoreWrap.classList.toggle('hidden', filtered.length <= visible.length);
}

async function loadCatalog() {
  els.skeleton.classList.remove('hidden');
  els.statePanel.classList.add('hidden');

  const { url, isOverride } = resolveCatalogUrl();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (res.status === 404) {
      showState({
        title: 'Gallery opening soon',
        body: 'The community wallpaper catalog is being prepared. Download LockscreenGif in the meantime.',
        showRetry: false,
        showHome: true,
      });
      els.resultsCount.textContent = '0 wallpapers';
      return;
    }

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const data = await res.json();
    if (!data || !Array.isArray(data.items)) throw new Error('Invalid catalog format');

    if (typeof data.schemaVersion === 'number' && data.schemaVersion > SITE_CONFIG.supportedSchemaVersion) {
      showNotice('A newer catalog version is live. Refresh the page or update LockscreenGif if any items look unfamiliar.');
    }

    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(data));
    } catch (_) {}

    ingestCatalog(data, isOverride);
  } catch (_) {
    clearTimeout(timer);
    let cached = null;
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (raw) cached = JSON.parse(raw);
    } catch (_) {}

    if (cached && Array.isArray(cached.items)) {
      showNotice('Showing saved gallery (offline or catalog unreachable).');
      ingestCatalog(cached, isOverride);
      return;
    }

    showState({
      title: 'Could not load gallery',
      body: 'Check your connection and try again, or grab the LockscreenGif app directly.',
      showRetry: true,
      showHome: true,
    });
    els.resultsCount.textContent = 'Unavailable';
  }
}

function ingestCatalog(data, allowLocalOverride) {
  els.skeleton.classList.add('hidden');
  const valid = data.items.map((item) => validateItem(item, allowLocalOverride)).filter(Boolean);
  state.items = valid;

  if (valid.length === 0) {
    showState({
      title: 'New wallpapers are on the way.',
      body: 'Check back soon or subscribe to the release feed for updates.',
      showRetry: false,
      showHome: true,
    });
    els.resultsCount.textContent = '0 wallpapers';
    return;
  }

  applyFilters();
}

function initHeaderAndFooter() {
  if (els.header) {
    const onScroll = () => els.header.classList.toggle('is-scrolled', window.scrollY > 15);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  if (els.navToggle && els.mobileNav) {
    const openIcon = els.navToggle.querySelector('.menu-open-icon');
    const closeIcon = els.navToggle.querySelector('.menu-close-icon');
    els.navToggle.addEventListener('click', () => {
      const hidden = els.mobileNav.classList.toggle('hidden');
      els.navToggle.setAttribute('aria-expanded', String(!hidden));
      if (openIcon) openIcon.classList.toggle('hidden', !hidden);
      if (closeIcon) closeIcon.classList.toggle('hidden', hidden);
    });
  }

  if (els.legalBtn) {
    els.legalBtn.addEventListener('click', () => {
      const subject = encodeURIComponent('LockscreenGif Gallery — Legal / Takedown Request');
      window.location.href = `mailto:${SITE_CONFIG.contactEmail}?subject=${subject}`;
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) [...state.playingQueue].forEach(stopVideo);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement !== els.search && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      els.search.focus();
    }
  });
}

function initFiltersFromUrl() {
  const params = new URLSearchParams(window.location.search);
  state.query = params.get('q') || '';
  state.category = params.get('cat') || 'all';
  state.tag = params.get('tag') || '';
  state.sort = params.get('sort') === 'az' ? 'az' : 'newest';

  els.search.value = state.query;
  els.sort.value = state.sort;

  els.search.addEventListener('input', () => {
    state.query = els.search.value;
    state.shownCount = PAGE_SIZE;
    applyFilters();
  });

  els.sort.addEventListener('change', () => {
    state.sort = els.sort.value;
    applyFilters();
  });

  els.clearBtn.addEventListener('click', () => {
    state.query = '';
    state.category = 'all';
    state.tag = '';
    state.sort = 'newest';
    state.shownCount = PAGE_SIZE;
    els.search.value = '';
    els.sort.value = 'newest';
    applyFilters();
  });

  els.surpriseBtn.addEventListener('click', () => {
    const pool = state.filtered.filter((i) => !i.isComingSoon);
    if (!pool.length) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    window.location.hash = `#/w/${encodeURIComponent(pick.id)}`;
  });

  els.loadMoreBtn.addEventListener('click', () => {
    state.shownCount += PAGE_SIZE;
    applyFilters();
  });

  els.stateRetry.addEventListener('click', loadCatalog);
}

initHeaderAndFooter();
initFiltersFromUrl();
loadCatalog();
