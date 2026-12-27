const fs = require('fs');
const assert = require('assert');

// 1. Verify index.html content & targets
const html = fs.readFileSync('index.html', 'utf8');

// Required features & sync points
assert(html.includes('WinUI 3'), 'index.html missing WinUI 3 reference');
assert(html.includes('CommunityToolkit.Mvvm'), 'index.html missing CommunityToolkit.Mvvm reference');
assert(html.includes('cmd-build'), 'index.html missing cmd-build id');
assert(html.includes('Remove Animated Lockscreen'), 'index.html missing in-app removal instruction');
assert(html.includes('Diagnostics panel'), 'index.html missing diagnostics workflow');
assert(html.includes('btn-copy-build'), 'index.html missing build copy button');

// Nav anchor targets exist
const navTargets = ['how-it-works', 'requirements', 'linux-alpha', 'linux-deps', 'troubleshooting', 'faq', 'faq-smartscreen', 'opensource', 'privacy'];
navTargets.forEach(target => {
  assert(html.includes(`id="${target}"`), `Target id="${target}" not found in index.html`);
});

assert(!/\bTODO\b/i.test(html), 'index.html must not contain TODO placeholders');
assert(!/\blorem\b/i.test(html), 'index.html must not contain lorem ipsum');
assert(!/\bundefined\b/.test(html), 'index.html must not contain undefined strings');

assert(html.includes('linux-alpha'), 'index.html missing linux-alpha reference');
assert(html.includes('css/tailwind.css'), 'index.html missing static tailwind.css');

// Copy button targets exist
const copyTargetMatches = [...html.matchAll(/data-copy-target="([^"]+)"/g)];
assert(copyTargetMatches.length > 0, 'No data-copy-target found');
copyTargetMatches.forEach(m => {
  const targetId = m[1];
  assert(html.includes(`id="${targetId}"`), `Copy target id="${targetId}" not found in index.html`);
});

// 2. Verify style.css syntax (balanced braces)
const css = fs.readFileSync('css/style.css', 'utf8');
const openBraces = (css.match(/\{/g) || []).length;
const closeBraces = (css.match(/\}/g) || []).length;
assert.strictEqual(openBraces, closeBraces, `Unbalanced braces in style.css: {=${openBraces}, }=${closeBraces}`);
assert(css.includes('.terminal-code.is-multiline'), 'style.css missing multiline terminal style');

// 3. Verify README.md sync
const readme = fs.readFileSync('README.md', 'utf8');
assert(readme.includes('WinUI 3'), 'README.md missing WinUI 3');
assert(readme.includes('Diagnostics'), 'README.md missing Diagnostics');
assert(readme.includes('CommunityToolkit.Mvvm'), 'README.md missing CommunityToolkit.Mvvm');

// 4. Verify local assets
assert(fs.existsSync('assets/overhead-desk-workstation.jpg'), 'Missing overhead-desk-workstation.jpg asset');
assert(fs.existsSync('assets/lockscreen-preview.webp'), 'Missing lockscreen-preview.webp asset');
assert(fs.existsSync('assets/og-card.png'), 'Missing og-card.png asset');
assert(fs.existsSync('data/release.json'), 'Missing data/release.json');
assert(fs.existsSync('scripts/update-release-data.mjs'), 'Missing scripts/update-release-data.mjs');
assert(fs.existsSync('css/tailwind.css'), 'Missing compiled css/tailwind.css');

// 5. Verify Gallery Phase 1 & Amendments
['site.config.js', 'gallery/index.html', 'gallery/gallery.css', 'gallery/gallery.js', 'gallery/theme.js'].forEach(f => {
  assert(fs.existsSync(f), `Missing ${f}`);
});
assert(html.includes('href="/gallery/"'), 'index.html missing /gallery/ link');
const html404 = fs.readFileSync('404.html', 'utf8');
assert(html404.includes('href="/gallery/"'), '404.html missing /gallery/ link');

const galleryHtml = fs.readFileSync('gallery/index.html', 'utf8');
assert(!galleryHtml.includes('fonts.googleapis.com'), 'gallery/index.html must not load Google Fonts');
assert(!/<script(?![^>]*\bsrc=)[^>]*>/i.test(galleryHtml), 'gallery/index.html must not contain inline scripts');
assert(!/<style\b/i.test(galleryHtml), 'gallery/index.html must not contain inline styles');

const assetsIgnore = fs.readFileSync('.assetsignore', 'utf8');
['dev/', 'docs/', 'scripts/', 'tests/', 'test-verify.js'].forEach(pattern => {
  assert(assetsIgnore.includes(pattern), `.assetsignore missing ${pattern}`);
});

const siteConfig = fs.readFileSync('site.config.js', 'utf8');
assert(!/contactEmail\s*:\s*['"]PLACEHOLDER['"]/.test(siteConfig), 'site.config.js contactEmail is still PLACEHOLDER — set a real email before deploying');
assert(siteConfig.includes('https://lockscreengtf.morbius.workers.dev/catalog.json'), 'site.config.js catalogUrl must point to https://lockscreengtf.morbius.workers.dev/catalog.json');
assert(siteConfig.includes("'lockscreengtf.morbius.workers.dev'"), 'site.config.js hostAllowlist must include lockscreengtf.morbius.workers.dev');
assert(!/github\.io/i.test(siteConfig), 'site.config.js must not reference github.io');

const wranglerCfg = fs.readFileSync('wrangler.jsonc', 'utf8');
assert(wranglerCfg.includes('"name": "lockscreen-gtf-web"'), 'wrangler.jsonc name must remain lockscreen-gtf-web');

const headersTxt = fs.readFileSync('_headers', 'utf8');
const galleryCspMatch = headersTxt.match(/\/gallery\/\*[\s\S]*?Content-Security-Policy:\s*([^\r\n]+)/);
assert(galleryCspMatch, '_headers missing /gallery/* Content-Security-Policy');
const galleryCsp = galleryCspMatch[1];
assert(galleryCsp.includes("script-src 'self'"), '/gallery/* CSP script-src must be self only');
assert(!galleryCsp.includes('unsafe-inline'), '/gallery/* CSP must not include unsafe-inline');
assert(galleryCsp.includes("img-src 'self' data: https://lockscreengtf.morbius.workers.dev;"), '/gallery/* CSP img-src must allow only self, data:, and cloud origin');
assert(galleryCsp.includes("media-src 'self' https://lockscreengtf.morbius.workers.dev;"), '/gallery/* CSP media-src must allow only self and cloud origin');
assert(galleryCsp.includes("connect-src 'self' https://lockscreengtf.morbius.workers.dev;"), '/gallery/* CSP connect-src must allow only self and cloud origin');
assert(!/github\.io/i.test(headersTxt), '_headers must not reference github.io');

['dev/catalog.sample.json', 'docs/gallery-catalog-additions.md', 'docs/gallery-publish-workflow.md', 'gallery/gallery.js', 'gallery/index.html'].forEach(f => {
  assert(!/github\.io/i.test(fs.readFileSync(f, 'utf8')), `${f} must not reference github.io`);
});
assert(fs.existsSync('docs/cloud-endpoints.md'), 'Missing docs/cloud-endpoints.md');

console.log('ALL CHECKS PASSED!');
