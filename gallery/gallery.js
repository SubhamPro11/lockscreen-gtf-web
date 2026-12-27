import { SITE_CONFIG } from '/site.config.js';

const CACHE_KEY = 'lockscreengtf-gallery-cache-v1';
const FAVS_KEY = 'lockscreengtf-gallery-favs-v1';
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
  backdrop: document.getElementById('detail-backdrop'),
  dialog: document.getElementById('detail-dialog'),
  detailPrev: document.getElementById('detail-prev-btn'),
  detailNext: document.getElementById('detail-next-btn'),
  detailClose: document.getElementById('detail-close-btn'),
  detailPoster: document.getElementById('detail-poster'),
  detailVideo: document.getElementById('detail-video'),
  detailPlaceholder: document.getElementById('detail-placeholder'),
  detailPlayBtn: document.getElementById('detail-play-btn'),
  detailBadges: document.getElementById('detail-badges'),
  detailTitle: document.getElementById('detail-title'),
  detailMeta: document.getElementById('detail-meta-line'),
  detailComingNote: document.getElementById('detail-coming-note'),
  detailTags: document.getElementById('detail-tags'),
  detailFavBtn: document.getElementById('detail-fav-btn'),
  detailCopyBtn: document.getElementById('detail-copy-btn'),
  detailShareBtn: document.getElementById('detail-share-btn'),
  detailReportLink: document.getElementById('detail-report-link'),
  detailVariants: document.getElementById('detail-variants'),
  detailDisabledDl: document.getElementById('detail-disabled-dl'),
  detailNotifyLink: document.getElementById('detail-notify-link'),
  detailVerifyBox: document.getElementById('detail-verify-box'),
  detailHashes: document.getElementById('detail-hashes'),
  detailAppLink: document.getElementById('detail-app-link'),
};

const state = {
  items: [],
  filtered: [],
  shownCount: PAGE_SIZE,
  query: '',
  category: 'all',
  tag: '',
  favsOnly: false,
  sort: 'newest',
  playingQueue: [],
  favs: loadFavorites(),
  activeId: null,
  lastFocused: null,
};

const prefersReducedMotion = () =>
  window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const isSaveData = () => Boolean(navigator.connection && navigator.connection.saveData);
const isFinePointer = () =>
  window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

function loadFavorites() {
  try {
    const raw = localStorage.getItem(FAVS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : []);
  } catch {
    return new Set();
  }
}

function saveFavorites() {
  try {
    localStorage.setItem(FAVS_KEY, JSON.stringify([...state.favs]));
  } catch (_) {}
}

function toggleFavorite(id) {
  if (state.favs.has(id)) {
    state.favs.delete(id);
  } else {
    state.favs.add(id);
  }
  saveFavorites();
  document.querySelectorAll(`.card-fav-btn[data-id="${id}"]`).forEach((btn) => {
    const active = state.favs.has(id);
    btn.setAttribute('aria-pressed', String(active));
    btn.textContent = active ? '\u2665' : '\u2661';
  });
  if (state.activeId === id) updateDetailFavButton(id);
  if (state.favsOnly) applyFilters();
}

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

function isSafeHttpsUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    return new URL(rawUrl).protocol === 'https:';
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

function formatSize(bytes) {
  if (typeof bytes !== 'number' || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function validateItem(raw, allowLocalOverride) {
  if (!raw || typeof raw !== 'object') return null;
  if (typeof raw.id !== 'string' || !ID_RE.test(raw.id)) return null;
  if (raw.status === 'hidden') return null;

  const title = typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : raw.id;
  const author = typeof raw.author === 'string' && raw.author.trim() ? raw.author.trim() : 'Community';
  const license = typeof raw.license === 'string' && raw.license.trim() ? raw.license.trim() : '';
  const licenseUrl = isSafeHttpsUrl(raw.licenseUrl) ? raw.licenseUrl : '';
  const category = typeof raw.category === 'string' && raw.category.trim() ? raw.category.trim() : 'Uncategorized';
  const tags = Array.isArray(raw.tags) ? raw.tags.filter((t) => typeof t === 'string' && t.trim()).map((t) => t.trim()) : [];
  const durationSeconds = typeof raw.durationSeconds === 'number' && raw.durationSeconds > 0 ? Math.round(raw.durationSeconds) : null;
  const aspect = typeof raw.aspect === 'string' && raw.aspect.trim() ? raw.aspect.trim() : '';
  const added = typeof raw.added === 'string' ? raw.added : '';
  const availableFrom = typeof raw.availableFrom === 'string' ? raw.availableFrom : '';
  const comingSoonNote = typeof raw.comingSoonNote === 'string' ? raw.comingSoonNote.trim() : '';

  const variants = Array.isArray(raw.variants)
    ? raw.variants
        .filter((v) => v && typeof v === 'object' && isAllowedUrl(v.url, allowLocalOverride))
        .map((v) => ({
          label: typeof v.label === 'string' && v.label.trim() ? v.label.trim() : `${v.height || ''}p`.replace(/^p$/, 'Download'),
          format: typeof v.format === 'string' ? v.format.toUpperCase() : '',
          sizeBytes: typeof v.sizeBytes === 'number' ? v.sizeBytes : 0,
          sha256: typeof v.sha256 === 'string' ? v.sha256 : '',
          url: v.url,
        }))
    : [];

  const futureAvailable = availableFrom && !Number.isNaN(Date.parse(availableFrom)) && Date.parse(availableFrom) > Date.now();
  const isComingSoon = raw.status === 'coming_soon' || Boolean(futureAvailable) || variants.length === 0;

  const thumbUrl = raw.thumbnail && isAllowedUrl(raw.thumbnail.url, allowLocalOverride) ? raw.thumbnail.url : '';
  const previewUrl = raw.preview && isAllowedUrl(raw.preview.url, allowLocalOverride) ? raw.preview.url : '';

  const addedMs = added ? Date.parse(added) : NaN;
  const isNew = !Number.isNaN(addedMs) && Date.now() - addedMs <= NEW_DAYS_MS && Date.now() >= addedMs;

  return {
    id: raw.id,
    title,
    author,
    license,
    licenseUrl,
    category,
    tags,
    durationSeconds,
    aspect,
    added,
    addedMs: Number.isNaN(addedMs) ? 0 : addedMs,
    availableFrom,
    comingSoonNote,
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

function copyText(text, announceMsg) {
  const done = () => {
    els.liveRegion.textContent = '';
    requestAnimationFrame(() => {
      els.liveRegion.textContent = announceMsg;
    });
  };
  if (navigator.clipboard?.writeText && window.isSecureContext) {
    return navigator.clipboard.writeText(text).then(done).catch(() => {});
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.cssText = 'position:fixed;opacity:0';
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  ta.remove();
  done();
  return Promise.resolve();
}

function stopVideo(card) {
  const video = card.querySelector('video');
  if (video) video.pause();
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
      if (article.classList.contains('is-playing')) stopVideo(article);
      else playVideo(article);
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

  const favBtn = document.createElement('button');
  favBtn.type = 'button';
  favBtn.className = 'card-fav-btn';
  favBtn.dataset.id = item.id;
  const isFav = state.favs.has(item.id);
  favBtn.setAttribute('aria-pressed', String(isFav));
  favBtn.setAttribute('aria-label', `Favorite ${item.title}`);
  favBtn.textContent = isFav ? '\u2665' : '\u2661';
  favBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleFavorite(item.id);
  });
  media.appendChild(favBtn);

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
  setOrDel('fav', state.favsOnly ? '1' : '');
  setOrDel('sort', state.sort, 'newest');
  const qs = params.toString();
  window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`);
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
    btn.setAttribute('aria-pressed', String(state.category === cat && !state.favsOnly));
    btn.addEventListener('click', () => {
      state.category = cat;
      state.favsOnly = false;
      state.shownCount = PAGE_SIZE;
      applyFilters();
    });
    els.catChips.appendChild(btn);
  }

  const favFilterBtn = document.createElement('button');
  favFilterBtn.type = 'button';
  favFilterBtn.className = 'chip-btn';
  favFilterBtn.textContent = `Favorites (${state.favs.size})`;
  favFilterBtn.setAttribute('aria-pressed', String(state.favsOnly));
  favFilterBtn.addEventListener('click', () => {
    state.favsOnly = !state.favsOnly;
    state.shownCount = PAGE_SIZE;
    applyFilters();
  });
  els.catChips.appendChild(favFilterBtn);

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
    if (state.favsOnly && !state.favs.has(item.id)) return false;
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

  const hasFilters = Boolean(q || state.category !== 'all' || state.tag || state.favsOnly);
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

function updateDetailFavButton(id) {
  const active = state.favs.has(id);
  els.detailFavBtn.setAttribute('aria-pressed', String(active));
  els.detailFavBtn.textContent = active ? '\u2665 Favorited' : '\u2661 Favorite';
}

function getDetailNeighbors(id) {
  const list = state.filtered.length ? state.filtered : state.items;
  const idx = list.findIndex((i) => i.id === id);
  if (idx === -1) return { prev: null, next: null };
  return {
    prev: idx > 0 ? list[idx - 1] : null,
    next: idx < list.length - 1 ? list[idx + 1] : null,
  };
}

function openDetail(id) {
  const item = state.items.find((i) => i.id === id);
  if (!item) return;

  if (!state.activeId) state.lastFocused = document.activeElement;
  state.activeId = id;

  // Media
  els.detailVideo.pause();
  els.detailVideo.removeAttribute('src');
  els.detailVideo.classList.add('hidden');
  els.detailPoster.classList.add('hidden');
  els.detailPlaceholder.classList.add('hidden');
  els.detailPlayBtn.classList.add('hidden');

  if (item.thumbUrl) {
    els.detailPoster.src = item.thumbUrl;
    els.detailPoster.alt = `${item.title} wallpaper preview`;
    els.detailPoster.classList.remove('hidden');
  } else {
    els.detailPlaceholder.textContent = item.title;
    els.detailPlaceholder.classList.remove('hidden');
  }

  if (item.previewUrl) {
    els.detailVideo.src = item.previewUrl;
    els.detailVideo.classList.remove('hidden');
    els.detailPlayBtn.classList.remove('hidden');
    if (!prefersReducedMotion() && !isSaveData()) {
      els.detailPlayBtn.textContent = 'Pause';
      els.detailVideo.play().catch(() => {
        els.detailPlayBtn.textContent = 'Play';
      });
    } else {
      els.detailPlayBtn.textContent = 'Play';
    }
  }

  // Badges & text
  els.detailBadges.replaceChildren();
  if (item.isNew) {
    const b = document.createElement('span');
    b.className = 'badge badge-accent';
    b.textContent = 'New';
    els.detailBadges.appendChild(b);
  }
  if (item.isComingSoon) {
    const b = document.createElement('span');
    b.className = 'badge';
    b.textContent = 'Coming soon';
    els.detailBadges.appendChild(b);
  }

  els.detailTitle.textContent = item.title;
  const parts = [`By ${item.author}`, item.category];
  if (item.durationSeconds) parts.push(`${item.durationSeconds}s`);
  if (item.aspect) parts.push(item.aspect);
  if (item.added) parts.push(`Added ${item.added}`);
  els.detailMeta.textContent = parts.join(' \u00B7 ');

  if (item.license) {
    els.detailMeta.appendChild(document.createTextNode(' \u00B7 '));
    if (item.licenseUrl) {
      const a = document.createElement('a');
      a.href = item.licenseUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = item.license;
      els.detailMeta.appendChild(a);
    } else {
      els.detailMeta.appendChild(document.createTextNode(item.license));
    }
  }

  // Tags
  els.detailTags.replaceChildren(
    ...item.tags.map((t) => {
      const s = document.createElement('span');
      s.className = 'badge';
      s.textContent = `#${t}`;
      return s;
    })
  );

  // Coming soon note
  const noteParts = [];
  if (item.comingSoonNote) noteParts.push(item.comingSoonNote);
  if (item.availableFrom) noteParts.push(`Available from ${item.availableFrom}`);
  if (item.isComingSoon && noteParts.length) {
    els.detailComingNote.textContent = noteParts.join(' — ');
    els.detailComingNote.classList.remove('hidden');
  } else {
    els.detailComingNote.classList.add('hidden');
  }

  // Actions
  updateDetailFavButton(item.id);
  const issueTitle = encodeURIComponent(`Gallery item report: ${item.title} (${item.id})`);
  const issueBody = encodeURIComponent(`Item ID: ${item.id}\nTitle: ${item.title}\n\nReason for report:\n`);
  els.detailReportLink.href = `https://github.com/${SITE_CONFIG.galleryRepoOwner}/${SITE_CONFIG.galleryRepoName}/issues/new?title=${issueTitle}&body=${issueBody}`;
  els.detailShareBtn.classList.toggle('hidden', !navigator.share);
  els.detailAppLink.href = SITE_CONFIG.appDownloadUrl;

  // Downloads & Verify
  els.detailVariants.replaceChildren();
  els.detailHashes.replaceChildren();
  els.detailVerifyBox.open = false;

  if (item.isComingSoon) {
    els.detailDisabledDl.classList.remove('hidden');
    els.detailNotifyLink.href = SITE_CONFIG.releaseFeedUrl;
    els.detailNotifyLink.classList.remove('hidden');
    els.detailVerifyBox.classList.add('hidden');
  } else {
    els.detailDisabledDl.classList.add('hidden');
    els.detailNotifyLink.classList.add('hidden');

    for (const v of item.variants) {
      const sizeStr = formatSize(v.sizeBytes);
      const label = [v.label, v.format, sizeStr].filter(Boolean).join(' \u2014 ');
      const a = document.createElement('a');
      a.className = 'btn-primary';
      a.href = v.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = label;
      els.detailVariants.appendChild(a);

      if (v.sha256) {
        const row = document.createElement('div');
        row.className = 'detail-hash-row';
        const code = document.createElement('code');
        code.className = 'detail-hash-code';
        code.textContent = `${v.label}: ${v.sha256}`;
        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'btn-secondary';
        copyBtn.textContent = 'Copy';
        copyBtn.addEventListener('click', () => {
          copyText(v.sha256, `Copied SHA-256 for ${v.label}`);
          copyBtn.textContent = 'Copied';
          setTimeout(() => (copyBtn.textContent = 'Copy'), 1500);
        });
        row.appendChild(code);
        row.appendChild(copyBtn);
        els.detailHashes.appendChild(row);
      }
    }
    els.detailVerifyBox.classList.toggle('hidden', els.detailHashes.childElementCount === 0);
  }

  const { prev, next } = getDetailNeighbors(id);
  els.detailPrev.disabled = !prev;
  els.detailNext.disabled = !next;

  els.backdrop.classList.remove('hidden');
  els.backdrop.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  els.dialog.focus();
}

function closeDetail() {
  if (!state.activeId) return;
  state.activeId = null;
  els.detailVideo.pause();
  els.backdrop.classList.add('hidden');
  els.backdrop.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  if (window.location.hash.startsWith('#/w/')) {
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
  }
  if (state.lastFocused && typeof state.lastFocused.focus === 'function') {
    state.lastFocused.focus();
  }
}

function handleHashRoute() {
  const m = window.location.hash.match(/^#\/w\/([a-z0-9-]{1,64})$/);
  if (m && state.items.length) {
    openDetail(m[1]);
  } else if (!m && state.activeId) {
    closeDetail();
  }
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
      showNotice('Cloud wallpaper gateway is currently unreachable — showing your saved gallery.');
      ingestCatalog(cached, isOverride);
      return;
    }

    showState({
      title: 'Cloud gallery unreachable',
      body: `Could not reach the cloud wallpaper gateway (${SITE_CONFIG.cloudOrigin}). This may be a temporary network or CORS issue—try again shortly, or grab the LockscreenGif app directly.`,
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
  handleHashRoute();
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
    if (document.hidden) {
      [...state.playingQueue].forEach(stopVideo);
      if (state.activeId) els.detailVideo.pause();
    }
  });
}

function initModalEvents() {
  els.detailClose.addEventListener('click', closeDetail);
  els.backdrop.addEventListener('click', (e) => {
    if (e.target === els.backdrop) closeDetail();
  });

  els.detailPlayBtn.addEventListener('click', () => {
    if (els.detailVideo.paused) {
      els.detailVideo.play().then(() => (els.detailPlayBtn.textContent = 'Pause')).catch(() => {});
    } else {
      els.detailVideo.pause();
      els.detailPlayBtn.textContent = 'Play';
    }
  });

  els.detailFavBtn.addEventListener('click', () => {
    if (state.activeId) toggleFavorite(state.activeId);
  });

  els.detailCopyBtn.addEventListener('click', () => {
    copyText(window.location.href, 'Wallpaper link copied to clipboard.');
    els.detailCopyBtn.textContent = 'Copied';
    setTimeout(() => (els.detailCopyBtn.textContent = 'Copy link'), 1500);
  });

  els.detailShareBtn.addEventListener('click', () => {
    if (navigator.share) {
      navigator.share({ title: els.detailTitle.textContent, url: window.location.href }).catch(() => {});
    }
  });

  els.detailPrev.addEventListener('click', () => {
    const { prev } = getDetailNeighbors(state.activeId);
    if (prev) window.location.hash = `#/w/${encodeURIComponent(prev.id)}`;
  });

  els.detailNext.addEventListener('click', () => {
    const { next } = getDetailNeighbors(state.activeId);
    if (next) window.location.hash = `#/w/${encodeURIComponent(next.id)}`;
  });

  window.addEventListener('hashchange', handleHashRoute);

  document.addEventListener('keydown', (e) => {
    if (state.activeId) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeDetail();
        return;
      }
      if (e.key === 'ArrowLeft') {
        const { prev } = getDetailNeighbors(state.activeId);
        if (prev) window.location.hash = `#/w/${encodeURIComponent(prev.id)}`;
        return;
      }
      if (e.key === 'ArrowRight') {
        const { next } = getDetailNeighbors(state.activeId);
        if (next) window.location.hash = `#/w/${encodeURIComponent(next.id)}`;
        return;
      }
      if (e.key === 'Tab') {
        const focusables = [...els.dialog.querySelectorAll('a[href], button:not([disabled]), summary, [tabindex]:not([tabindex="-1"])')].filter(
          (el) => !el.classList.contains('hidden') && el.offsetParent !== null
        );
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
      return;
    }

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
  state.favsOnly = params.get('fav') === '1';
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
    state.favsOnly = false;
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
initModalEvents();
initFiltersFromUrl();
loadCatalog();
