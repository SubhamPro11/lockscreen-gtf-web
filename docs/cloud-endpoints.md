# Cloud & Website Endpoints

## Worker Separation
- **Website Worker (`lockscreen-gtf-web`)**: `https://lockscreen-gtf-web.morbius.workers.dev` — serves static website pages and local site assets only.
- **Cloud Worker (`lockscreengtf`)**: `https://lockscreengtf.morbius.workers.dev` — serves cloud gallery data and media (`catalog.json`, thumbnails, previews, and downloadable files).

## Paths Requested by Shipped App Versions
- Shipped `LockscreenGif` desktop versions default to `https://lockscreengtf.morbius.workers.dev` (`HttpCloudCatalogSource.DefaultBaseUrl`) and request:
  - `GET /catalog.json` on `https://lockscreengtf.morbius.workers.dev`
  - Media, thumbnail, and preview URLs referenced inside `catalog.json`
- No shipped app version requests `/catalog.json` from `lockscreen-gtf-web.morbius.workers.dev`.
- Existing static routes on `lockscreen-gtf-web.morbius.workers.dev` (`/`, `/index.html`, `/404.html`, `/assets/*`, `/css/*`, `/js/*`, `/fonts/*`) remain unchanged and unredirected.
