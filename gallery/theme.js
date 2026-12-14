(() => {
  const STORAGE_KEY = 'lockscreengtf-theme';
  const html = document.documentElement;

  function getSystemPreference() {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function applyTheme(choice) {
    const effective = choice === 'system' ? getSystemPreference() : choice;
    html.classList.toggle('dark', effective === 'dark');

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', effective === 'dark' ? '#12110F' : '#EFEAE0');
    }

    document.querySelectorAll('.theme-segmented-ctrl .theme-pill-btn').forEach((btn) => {
      const isActive = btn.getAttribute('data-theme') === choice;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-checked', String(isActive));
      btn.setAttribute('tabindex', isActive ? '0' : '-1');
    });
  }

  let saved = 'system';
  try {
    saved = localStorage.getItem(STORAGE_KEY) || 'system';
  } catch (_) {}
  applyTheme(saved);

  document.addEventListener('DOMContentLoaded', () => {
    applyTheme(saved);

    document.querySelectorAll('.theme-segmented-ctrl .theme-pill-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chosen = btn.getAttribute('data-theme');
        if (!chosen) return;
        saved = chosen;
        try {
          localStorage.setItem(STORAGE_KEY, chosen);
        } catch (_) {}
        applyTheme(chosen);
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
        if (saved === 'system') applyTheme('system');
      });
    }
  });
})();
