// Single source of truth for Cloud Gallery endpoints on the website.
// All cloud content (catalog, thumbnails, previews, downloads) lives on the Cloud Worker.
export const CLOUD_ORIGIN = 'https://lockscreengtf.morbius.workers.dev';

export const siteConfig = Object.freeze({
  cloudOrigin: CLOUD_ORIGIN,
  catalogUrl: `${CLOUD_ORIGIN}/catalog.json`,
  thumbnailBaseUrl: CLOUD_ORIGIN,
  previewBaseUrl: CLOUD_ORIGIN,
  downloadBaseUrl: CLOUD_ORIGIN,
});
