document.addEventListener('DOMContentLoaded', () => {
  initThemeSwitcher();
  initStickyHeader();
  initMobileNav();
  initActiveNavObserver();
  initCopyCommand();
  initOsDetection();
  loadLocalReleaseData();
});

function initThemeSwitcher() {
  const STORAGE_KEY = 'lockscreengtf-theme';
  const html = document.documentElement;
  const themeButtons = document.querySelectorAll('.theme-segmented-ctrl .theme-pill-btn');

  function getSystemPreference() {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function applyTheme(themeChoice) {
    const effectiveTheme = themeChoice === 'system' ? getSystemPreference() : themeChoice;
    html.classList.toggle('dark', effectiveTheme === 'dark');

    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (metaThemeColor) {
      metaThemeColor.setAttribute('content', effectiveTheme === 'dark' ? '#12110F' : '#EFEAE0');
    }

    themeButtons.forEach((btn) => {
      const isActive = btn.getAttribute('data-theme') === themeChoice;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-checked', String(isActive));
      btn.setAttribute('tabindex', isActive ? '0' : '-1');
    });
  }

  const savedTheme = localStorage.getItem(STORAGE_KEY) || 'system';
  applyTheme(savedTheme);

  themeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const chosenTheme = btn.getAttribute('data-theme');
      if (!chosenTheme) return;
      localStorage.setItem(STORAGE_KEY, chosenTheme);
      applyTheme(chosenTheme);
    });

    btn.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const group = btn.closest('.theme-segmented-ctrl');
      if (!group) return;
      const items = [...group.querySelectorAll('.theme-pill-btn')];
      const idx = items.indexOf(btn);
      const next = items[(idx + (e.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length];
      if (next) {
        e.preventDefault();
        next.click();
        next.focus();
      }
    });
  });

  if (window.matchMedia) {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      const currentChoice = localStorage.getItem(STORAGE_KEY) || 'system';
      if (currentChoice === 'system') applyTheme('system');
    });
  }
}

function initStickyHeader() {
  const header = document.querySelector('.site-header');
  if (!header) return;
  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 15);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

function initMobileNav() {
  const toggleBtn = document.getElementById('nav-toggle');
  const mobileNav = document.getElementById('mobile-nav');
  if (!toggleBtn || !mobileNav) return;

  const openIcon = toggleBtn.querySelector('.menu-open-icon');
  const closeIcon = toggleBtn.querySelector('.menu-close-icon');

  toggleBtn.addEventListener('click', () => {
    const isHidden = mobileNav.classList.toggle('hidden');
    const isOpen = !isHidden;
    toggleBtn.setAttribute('aria-expanded', String(isOpen));
    if (openIcon) openIcon.classList.toggle('hidden', isOpen);
    if (closeIcon) closeIcon.classList.toggle('hidden', !isOpen);
  });

  mobileNav.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      mobileNav.classList.add('hidden');
      toggleBtn.setAttribute('aria-expanded', 'false');
      if (openIcon) openIcon.classList.remove('hidden');
      if (closeIcon) closeIcon.classList.add('hidden');
    });
  });
}

function initActiveNavObserver() {
  const sections = document.querySelectorAll('main section[id]');
  const navLinks = document.querySelectorAll('.nav-links .nav-link');
  if (!sections.length || !navLinks.length) return;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const id = entry.target.getAttribute('id');
          navLinks.forEach((link) => {
            link.classList.toggle('is-active', link.getAttribute('href') === `#${id}`);
          });
        }
      });
    },
    { rootMargin: '-20% 0px -60% 0px' }
  );

  sections.forEach((sec) => observer.observe(sec));
}

function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.cssText = 'position:fixed;opacity:0';
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  ta.remove();
  return Promise.resolve();
}

function copyToClipboard(text) {
  if (navigator.clipboard?.writeText && window.isSecureContext) {
    return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
  }
  return fallbackCopy(text);
}

function announceCopy(message) {
  const live = document.getElementById('copy-live-region');
  if (!live) return;
  live.textContent = '';
  requestAnimationFrame(() => {
    live.textContent = message;
  });
}

function initCopyCommand() {
  document.querySelectorAll('.btn-copy-code').forEach((btn) => {
    const targetId = btn.getAttribute('data-copy-target');
    const code = document.getElementById(targetId);
    if (!code) return;

    const copyIcon = btn.querySelector('.copy-icon');
    const checkIcon = btn.querySelector('.check-icon');
    const defaultLabel = btn.getAttribute('aria-label') || 'Copy command';

    btn.addEventListener('click', async () => {
      const textToCopy = code.textContent.trim();
      try {
        await copyToClipboard(textToCopy);
      } catch (_) {}
      if (copyIcon) copyIcon.classList.add('hidden');
      if (checkIcon) checkIcon.classList.remove('hidden');
      btn.classList.add('is-copied');
      btn.setAttribute('aria-label', 'Copied to clipboard');
      announceCopy('Copied to clipboard.');
      setTimeout(() => {
        if (copyIcon) copyIcon.classList.remove('hidden');
        if (checkIcon) checkIcon.classList.add('hidden');
        btn.classList.remove('is-copied');
        btn.setAttribute('aria-label', defaultLabel);
      }, 2000);
    });
  });
}

function initOsDetection() {
  const note = document.getElementById('os-detection-note');
  const noteText = document.getElementById('os-detection-text');
  const winCard = document.getElementById('hero-win-card');
  const linuxCard = document.getElementById('hero-linux-card');
  const mobileActions = document.getElementById('mobile-pc-actions');
  const copyPageBtn = document.getElementById('btn-copy-page-link');
  const sharePageBtn = document.getElementById('btn-share-page-link');
  const navBtn = document.getElementById('nav-download-btn');
  const mobileBtn = document.getElementById('mobile-download-btn');
  if (!note || !noteText) return;

  try {
    const platform = (navigator.userAgentData?.platform || navigator.platform || '').toLowerCase();
    const ua = (navigator.userAgent || '').toLowerCase();
    const isMobile = /android|iphone|ipad|ipod|mobile/.test(ua) || navigator.userAgentData?.mobile;

    if (isMobile) {
      noteText.textContent = 'Get it on your PC — copy or share this page to open on Windows 11 or Linux.';
      note.classList.remove('hidden');
      if (mobileActions) mobileActions.classList.remove('hidden');
      if (copyPageBtn) {
        copyPageBtn.addEventListener('click', async () => {
          await copyToClipboard(window.location.href);
          copyPageBtn.textContent = 'Link copied';
          announceCopy('Page link copied to clipboard.');
          setTimeout(() => {
            copyPageBtn.textContent = 'Copy link for PC';
          }, 2000);
        });
      }
      if (sharePageBtn && navigator.share) {
        sharePageBtn.classList.remove('hidden');
        sharePageBtn.addEventListener('click', () => {
          navigator.share({ title: document.title, url: window.location.href }).catch(() => {});
        });
      }
      return;
    }

    if (platform.includes('linux') || ua.includes('linux')) {
      noteText.textContent = "You're on Linux: the alpha build is below.";
      note.classList.remove('hidden');
      if (linuxCard) linuxCard.classList.add('ring-2', 'ring-accent-orange');
      [navBtn, mobileBtn].forEach((btn) => {
        if (btn) {
          btn.textContent = 'Download for Linux (alpha)';
          btn.href = '#hero-linux-card';
        }
      });
      return;
    }

    if (platform.includes('win') || ua.includes('windows')) {
      noteText.textContent = 'Windows detected: the Windows 11 MSI installer (x64) is recommended.';
      note.classList.remove('hidden');
      if (winCard) winCard.classList.add('ring-2', 'ring-accent-orange');
    }
  } catch (_) {}
}

function isSafeReleaseUrl(url) {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'github.com' ||
        parsed.hostname.endsWith('.github.com') ||
        parsed.hostname === 'objects.githubusercontent.com')
    );
  } catch {
    return false;
  }
}

async function loadLocalReleaseData() {
  try {
    const res = await fetch('data/release.json');
    if (!res.ok) return;
    const data = await res.json();
    if (!data?.assets) return;

    const verLabel = `v${data.version}`;
    ['win-version-badge', 'linux-version-badge', 'linux-section-version'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.textContent = verLabel;
    });

    const { msi, zip, appimage, deb, targz, sha256sums } = data.assets;

    if (msi && isSafeReleaseUrl(msi.url)) {
      ['hero-btn-download', 'req-btn-msi'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.href = msi.url;
      });
      ['win-msi-size', 'req-msi-size'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.textContent = `(${msi.sizeMiB})`;
      });
      ['win-msi-sha', 'req-msi-sha'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.textContent = msi.sha256;
      });
      const cmdHash = document.getElementById('cmd-hash');
      if (cmdHash) {
        cmdHash.textContent = `(Get-FileHash .\\${msi.name} -Algorithm SHA256).Hash -eq '${msi.sha256}'`;
      }
    }

    if (zip && isSafeReleaseUrl(zip.url)) {
      ['hero-btn-zip', 'req-btn-zip'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.href = zip.url;
      });
      ['win-zip-size', 'req-zip-size'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.textContent = `(${zip.sizeMiB})`;
      });
      const shaEl = document.getElementById('win-zip-sha');
      if (shaEl) shaEl.textContent = zip.sha256;
    }

    if (appimage && isSafeReleaseUrl(appimage.url)) {
      ['hero-btn-appimage', 'linux-card-appimage'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.href = appimage.url;
      });
      ['linux-appimage-size', 'linux-card-appimage-size'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.textContent = `(${appimage.sizeMiB})`;
      });
      ['linux-appimage-sha', 'linux-card-appimage-sha'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.textContent = appimage.sha256;
      });
    }

    if (deb && isSafeReleaseUrl(deb.url)) {
      ['hero-btn-deb', 'linux-card-deb'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.href = deb.url;
      });
      ['linux-deb-size', 'linux-card-deb-size'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.textContent = `(${deb.sizeMiB})`;
      });
      const shaEl = document.getElementById('linux-card-deb-sha');
      if (shaEl) shaEl.textContent = deb.sha256;
    }

    if (targz && isSafeReleaseUrl(targz.url)) {
      ['hero-btn-targz', 'linux-card-targz'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.href = targz.url;
      });
      ['linux-targz-size', 'linux-card-targz-size'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.textContent = `(${targz.sizeMiB})`;
      });
      const shaEl = document.getElementById('linux-card-targz-sha');
      if (shaEl) shaEl.textContent = targz.sha256;
    }

    if (sha256sums && isSafeReleaseUrl(sha256sums.url)) {
      const el = document.getElementById('sha256sums-win-link');
      if (el) el.href = sha256sums.url;
    }

    const notesLink = document.getElementById('release-notes-link');
    const tagLabel = document.getElementById('release-tag-label');
    if (notesLink && isSafeReleaseUrl(data.releaseUrl)) notesLink.href = data.releaseUrl;
    if (tagLabel) tagLabel.textContent = data.tag;

    const whatsNewTag = document.getElementById('whats-new-tag');
    const whatsNewList = document.getElementById('whats-new-list');
    if (whatsNewTag) whatsNewTag.textContent = data.tag.toUpperCase();
    if (whatsNewList && Array.isArray(data.whatsNew) && data.whatsNew.length) {
      whatsNewList.replaceChildren(
        ...data.whatsNew.map((item) => {
          const li = document.createElement('li');
          li.textContent = item;
          return li;
        })
      );
    }
  } catch (_) {}
}
