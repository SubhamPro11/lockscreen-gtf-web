# Cloud & Website Endpoints

Two Cloudflare Workers exist and stay strictly separate:

| Worker | Host | Responsibility |
| --- | --- | --- |
| `lockscreen-gtf-web` (this repo) | `https://lockscreen-gtf-web.morbius.workers.dev` | Static website pages and assets only (`wrangler.jsonc` `assets.directory = "."`). |
| `lockscreengtf` (separate Cloud Worker repo) | `https://lockscreengtf.morbius.workers.dev` | Gateway to the private Backblaze B2 bucket: `/catalog.json`, thumbnails, 4s previews, downloadable wallpaper/lockscreen files, `/health`. |

## Website Paths Kept Intact for Shipped App Versions

All existing routes on `https://lockscreen-gtf-web.morbius.workers.dev` remain unchanged with no redirects:

- `/` and `/index.html` — Main landing & download page
- `/404.html` — Custom 404 page
- `/gallery/` — Interactive web gallery (fetches catalog, thumbnails, previews, and downloads from `https://lockscreengtf.morbius.workers.dev`)
- `/data/release.json` — Desktop app release metadata
- `/assets/*`, `/css/*`, `/js/*`, `/fonts/*` — Static site assets
- `/sitemap.xml`, `/robots.txt` — Search & crawler metadata

App binary downloads and update checks continue to use `https://github.com/SubhamPro11/lockscreengtf/releases/...` and are unaffected.
