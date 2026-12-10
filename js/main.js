document.addEventListener('DOMContentLoaded', () => {
  initThemeSwitcher();
  initStickyHeader();
  initMobileNav();
  initActiveNavObserver();
  initCopyCommand();
  initOsDetection();
  fetchLiveReleaseData();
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
    
    if (effectiveTheme === 'dark') {
      html.classList.add('dark');
    } else {
      html.classList.remove('dark');
    }

    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (metaThemeColor) {
      metaThemeColor.setAttribute('content', effectiveTheme === 'dark' ? '#12110F' : '#EFEAE0');
    }

    themeButtons.forEach(btn => {
      const btnTheme = btn.getAttribute('data-theme');
      const isActive = btnTheme === themeChoice;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-checked', String(isActive));
    });
  }

  const savedTheme = localStorage.getItem(STORAGE_KEY) || 'system';
  applyTheme(savedTheme);

  themeButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const chosenTheme = btn.getAttribute('data-theme');
      if (!chosenTheme) return;
      localStorage.setItem(STORAGE_KEY, chosenTheme);
      applyTheme(chosenTheme);
    });
  });

  if (window.matchMedia) {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      const currentChoice = localStorage.getItem(STORAGE_KEY) || 'system';
      if (currentChoice === 'system') {
        applyTheme('system');
      }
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

  mobileNav.querySelectorAll('a').forEach(link => {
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

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const id = entry.target.getAttribute('id');
        navLinks.forEach(link => {
          const href = link.getAttribute('href');
          link.classList.toggle('is-active', href === `#${id}`);
        });
      }
    });
  }, { rootMargin: '-20% 0px -60% 0px' });

  sections.forEach(sec => observer.observe(sec));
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

function initCopyCommand() {
  const buttons = document.querySelectorAll('.btn-copy-code');
  buttons.forEach(btn => {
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
      btn.setAttribute('aria-label', 'Command copied to clipboard');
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
  const winCard = document.getElementById('hero-win-card');
  const linuxCard = document.getElementById('hero-linux-card');
  if (!note) return;

  try {
    const platform = (navigator.userAgentData?.platform || navigator.platform || '').toLowerCase();
    const ua = (navigator.userAgent || '').toLowerCase();
    const isMobile = /android|iphone|ipad|ipod|mobile/.test(ua) || navigator.userAgentData?.mobile;

    if (isMobile) {
      note.textContent = 'Viewing on a mobile device — open this page on your Windows 11 or Linux PC to download.';
      note.classList.remove('hidden');
      return;
    }

    if (platform.includes('linux') || ua.includes('linux')) {
      note.textContent = "You're on Linux: the experimental Alpha build is highlighted below.";
      note.classList.remove('hidden');
      if (linuxCard) linuxCard.classList.add('ring-2', 'ring-accent-orange');
      return;
    }

    if (platform.includes('win') || ua.includes('windows')) {
      note.textContent = 'Windows detected: the Windows 11 MSI installer (x64) is recommended.';
      note.classList.remove('hidden');
      if (winCard) winCard.classList.add('ring-2', 'ring-accent-orange');
      return;
    }
  } catch (_) {}
}

function isSafeReleaseUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' &&
      (parsed.hostname === 'github.com' || parsed.hostname.endsWith('.github.com') || parsed.hostname === 'objects.githubusercontent.com');
  } catch {
    return false;
  }
}

function formatMiB(bytes) {
  if (!bytes || typeof bytes !== 'number') return '';
  return `(${(bytes / (1024 * 1024)).toFixed(1)} MiB)`;
}

function parseSha256Sums(text) {
  const map = {};
  if (!text) return map;
  for (const line of text.split(/\r?\n/)) {
    const match = line.trim().match(/^([a-fA-F0-9]{64})\s+\*?(.+)$/);
    if (match) map[match[2].trim()] = match[1].toLowerCase();
  }
  return map;
}

function extractVersion(tagOrName) {
  const m = (tagOrName || '').match(/(\d+\.\d+\.\d+)/);
  return m ? `v${m[1]}` : tagOrName;
}

async function fetchLiveReleaseData() {
  try {
    // Use /releases (not /releases/latest) so prereleases such as alpha builds are included
    const res = await fetch('https://api.github.com/repos/SubhamPro11/lockscreengtf/releases?per_page=15');
    if (!res.ok) return;
    const releases = await res.json();
    if (!Array.isArray(releases) || !releases.length) return;

    const winRelease = releases.find(r => !r.draft && r.assets?.some(a => a.name.endsWith('.msi')));
    const linuxRelease = releases.find(r => !r.draft && r.assets?.some(a => a.name.endsWith('.AppImage') || a.name.endsWith('.deb')));

    if (winRelease) {
      const msiAsset = winRelease.assets.find(a => a.name.endsWith('.msi'));
      const zipAsset = winRelease.assets.find(a => a.name.endsWith('-win-x64.zip') || (a.name.endsWith('.zip') && !a.name.includes('linux')));
      if (msiAsset && isSafeReleaseUrl(msiAsset.browser_download_url)) {
        ['hero-btn-download', 'nav-download-btn', 'mobile-download-btn', 'req-btn-msi'].forEach(id => {
          const el = document.getElementById(id);
          if (el) el.href = msiAsset.browser_download_url;
        });
        const sizeEl = document.getElementById('win-msi-size');
        if (sizeEl && msiAsset.size) sizeEl.textContent = formatMiB(msiAsset.size);
      }
      if (zipAsset && isSafeReleaseUrl(zipAsset.browser_download_url)) {
        ['hero-btn-zip', 'req-btn-zip'].forEach(id => {
          const el = document.getElementById(id);
          if (el) el.href = zipAsset.browser_download_url;
        });
        const sizeEl = document.getElementById('win-zip-size');
        if (sizeEl && zipAsset.size) sizeEl.textContent = formatMiB(zipAsset.size);
      }
      const winVer = document.getElementById('win-version-badge');
      if (winVer) winVer.textContent = extractVersion(winRelease.name || winRelease.tag_name);

      const sumsAsset = winRelease.assets.find(a => a.name === 'SHA256SUMS');
      if (winRelease.tag_name !== 'build-130' && sumsAsset && isSafeReleaseUrl(sumsAsset.browser_download_url)) {
        const el = document.getElementById('win-msi-sha');
        if (el) el.textContent = 'Verify via SHA256SUMS on GitHub Releases';
      }
    }

    if (linuxRelease) {
      const appImage = linuxRelease.assets.find(a => a.name.endsWith('.AppImage'));
      const deb = linuxRelease.assets.find(a => a.name.endsWith('.deb'));
      const targz = linuxRelease.assets.find(a => a.name.endsWith('.tar.gz'));

      if (appImage && isSafeReleaseUrl(appImage.browser_download_url)) {
        ['hero-btn-appimage', 'linux-card-appimage'].forEach(id => {
          const el = document.getElementById(id);
          if (el) el.href = appImage.browser_download_url;
        });
        ['linux-appimage-size', 'linux-card-appimage-size'].forEach(id => {
          const el = document.getElementById(id);
          if (el && appImage.size) el.textContent = formatMiB(appImage.size);
        });
      }
      if (deb && isSafeReleaseUrl(deb.browser_download_url)) {
        ['hero-btn-deb', 'linux-card-deb'].forEach(id => {
          const el = document.getElementById(id);
          if (el) el.href = deb.browser_download_url;
        });
        const cardSize = document.getElementById('linux-card-deb-size');
        if (cardSize && deb.size) cardSize.textContent = formatMiB(deb.size);
      }
      if (targz && isSafeReleaseUrl(targz.browser_download_url)) {
        ['hero-btn-targz', 'linux-card-targz'].forEach(id => {
          const el = document.getElementById(id);
          if (el) el.href = targz.browser_download_url;
        });
        const cardSize = document.getElementById('linux-card-targz-size');
        if (cardSize && targz.size) cardSize.textContent = formatMiB(targz.size);
      }

      const ver = extractVersion(linuxRelease.name || linuxRelease.tag_name);
      ['linux-version-badge', 'linux-section-version'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.textContent = ver;
      });
      const notesLink = document.getElementById('release-notes-link');
      const tagLabel = document.getElementById('release-tag-label');
      if (notesLink && isSafeReleaseUrl(linuxRelease.html_url)) notesLink.href = linuxRelease.html_url;
      if (tagLabel) tagLabel.textContent = linuxRelease.tag_name;

      const sumsAsset = linuxRelease.assets.find(a => a.name === 'SHA256SUMS');
      if (linuxRelease.tag_name !== 'build-130' && sumsAsset && isSafeReleaseUrl(sumsAsset.browser_download_url)) {
        ['linux-appimage-sha', 'linux-card-appimage-sha', 'linux-card-deb-sha', 'linux-card-targz-sha'].forEach(id => {
          const el = document.getElementById(id);
          if (el) el.textContent = 'Verify via SHA256SUMS on GitHub Releases';
        });
      }
    }
  } catch (_) {}
}
