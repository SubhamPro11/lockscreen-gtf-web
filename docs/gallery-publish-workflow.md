# Gallery Publish Workflow

How a new wallpaper goes from your PC to both the LockscreenGif desktop app and the live `/gallery/` website.

## 1. Prepare Media & Metadata (App / Gallery Repo)

1. Place your source video/GIF and metadata entry (id `^[a-z0-9-]{1,64}$`, title, author, license, category, tags, aspect, duration, `featured` flag).
2. Run `tools/build-catalog.ps1` to:
   - Encode the downloadable variants (e.g., 1080p MP4 / GIF) and compute their SHA-256 checksums.
   - Generate the ~480 px poster thumbnail (`docs/posters/<id>.webp` or `.png`).
   - Generate the 4-second muted preview (`docs/previews/<id>.mp4`, failing if `> 1.5 MB`).
   - Update `docs/catalog.json` with `generatedAt`, `variants[]`, `thumbnail`, and `preview`.

## 2. Upload Assets to Backblaze B2 (Cloud Worker Gateway)

1. Upload the generated variant files (`.mp4`, `.gif`, etc.), poster thumbnails, and preview clips to the private Backblaze B2 bucket served by `https://lockscreengtf.morbius.workers.dev`.
2. Update `catalog.json` in the bucket so `thumbnail.url`, `preview.url`, and `variants[].url` point to `https://lockscreengtf.morbius.workers.dev/...`.

## 4. Verify Live

1. Open `https://lockscreen-gtf-web.morbius.workers.dev/gallery/` (no website redeploy is needed — `/gallery/` fetches `catalog.json` at runtime).
2. Confirm the new item appears, its poster and hover preview play, and its variant download + SHA-256 match the GitHub Release asset.
