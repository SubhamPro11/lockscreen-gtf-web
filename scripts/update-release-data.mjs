#!/usr/bin/env node
/**
 * Fetches an explicit GitHub release tag (never /releases/latest, which skips
 * pre-releases), verifies SHA256SUMS for every downloadable asset, and writes
 * data/release.json.
 *
 * Usage: node scripts/update-release-data.mjs <tag>
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const REPO = 'SubhamPro11/lockscreengtf';
const SITE_URL = 'https://lockscreen-gtf-web.morbius.workers.dev';
const tag = process.argv[2] || 'build-130';

if (tag === 'latest') {
  console.error('Error: pass an explicit release tag (e.g. build-130), never "latest".');
  process.exit(1);
}

const headers = { 'User-Agent': 'LockscreenGif-Release-Sync' };

async function fetchJson(url) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`GitHub API ${res.status} for ${url}`);
  return res.json();
}

async function fetchText(url) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
  return res.text();
}

function parseSha256Sums(text) {
  const map = new Map();
  for (const line of text.split(/\r?\n/)) {
    const m = line.trim().match(/^([a-fA-F0-9]{64})\s+\*?(.+)$/);
    if (m) map.set(m[2].trim(), m[1].toLowerCase());
  }
  return map;
}

function formatMiB(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
}

function extractVersion(release, assets) {
  const sources = [release.name, release.body, ...(assets || []).map((a) => a.name)];
  for (const s of sources) {
    const m = (s || '').match(/(\d+\.\d+\.\d+)/);
    if (m) return m[1];
  }
  return release.tag_name;
}

function extractWhatsNew(body) {
  if (!body) return [];
  const bullets = [];
  for (const line of body.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (/^[-*]\s+/.test(trimmed)) {
      const clean = trimmed
        .replace(/^[-*]\s+/, '')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/\*\*/g, '')
        .replace(/`/g, '');
      if (
        clean &&
        !/^(Windows|Linux|SHA256SUMS)/i.test(clean) &&
        bullets.length < 5
      ) {
        bullets.push(clean);
      }
    }
  }
  return bullets;
}

async function main() {
  const release = await fetchJson(`https://api.github.com/repos/${REPO}/releases/tags/${encodeURIComponent(tag)}`);
  const assets = release.assets || [];
  const sumsAsset = assets.find((a) => a.name === 'SHA256SUMS');
  if (!sumsAsset) {
    throw new Error(`Release ${tag} is missing the SHA256SUMS asset.`);
  }

  const sumsText = await fetchText(sumsAsset.browser_download_url);
  const shaMap = parseSha256Sums(sumsText);

  const pick = (key, predicate) => {
    const asset = assets.find(predicate);
    if (!asset) throw new Error(`Release ${tag} is missing asset for "${key}".`);
    const sha256 = shaMap.get(asset.name);
    if (!sha256) {
      throw new Error(`SHA256SUMS in release ${tag} is missing checksum for "${asset.name}".`);
    }
    return {
      name: asset.name,
      size: asset.size,
      sizeMiB: formatMiB(asset.size),
      url: asset.browser_download_url,
      sha256,
    };
  };

  const data = {
    siteUrl: SITE_URL,
    repo: REPO,
    tag: release.tag_name,
    version: extractVersion(release, assets),
    prerelease: Boolean(release.prerelease),
    publishedAt: release.published_at,
    releaseUrl: release.html_url,
    whatsNew: extractWhatsNew(release.body),
    assets: {
      msi: pick('msi', (a) => a.name.endsWith('.msi')),
      zip: pick('zip', (a) => a.name.endsWith('-win-x64.zip') || (a.name.endsWith('.zip') && !a.name.includes('linux'))),
      appimage: pick('appimage', (a) => a.name.endsWith('.AppImage')),
      deb: pick('deb', (a) => a.name.endsWith('.deb')),
      targz: pick('targz', (a) => a.name.endsWith('.tar.gz')),
      sha256sums: {
        name: sumsAsset.name,
        size: sumsAsset.size,
        url: sumsAsset.browser_download_url,
      },
    },
  };

  const outPath = path.resolve('data/release.json');
  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await fs.writeFile(outPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
  console.log(`Wrote ${outPath} for ${data.tag} (v${data.version})`);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
