# Gallery Publish Workflow

How a new wallpaper goes from your PC to both the LockscreenGif desktop app and the live `/gallery/` website.

## 1. Prepare Media & Metadata (App / Gallery Repo)

1. Place your source video/GIF and metadata entry (id `^[a-z0-9-]{1,64}$`, title, author, license, category, tags, aspect, duration, `featured` flag).
2. Run `tools/build-catalog.ps1` to:
   - Encode the downloadable variants (e.g., 1080p MP4 / GIF) and compute their SHA-256 checksums.
   - Generate the ~480 px poster thumbnail (`docs/posters/<id>.webp` or `.png`).
   - Generate the 4-second muted preview (`docs/previews/<id>.mp4`, failing if `> 1.5 MB`).
   - Update `docs/catalog.json` with `generatedAt`, `variants[]`, `thumbnail`, and `preview`.

## 2. Upload Downloadable Assets to GitHub Releases

1. Create or update the release in `SubhamPro11/lockscreengif-gallery`.
2. Upload the generated variant files (`.mp4`, `.gif`, etc.) so the `variants[].url` links resolve with HTTP `200`.

## 3. Publish `docs/` to GitHub Pages

1. Commit and push `docs/catalog.json`, `docs/posters/`, and `docs/previews/` to the gallery repo (`SubhamPro11/lockscreengif-gallery`).
2. Wait ~1 minute for GitHub Pages to publish `https://SubhamPro11.github.io/lockscreengif-gallery/catalog.json`.

## 4. Verify Live

1. Open `https://lockscreen-gtf-web.morbius.workers.dev/gallery/` (no website redeploy is needed — `/gallery/` fetches `catalog.json` at runtime).
2. Confirm the new item appears, its poster and hover preview play, and its variant download + SHA-256 match the GitHub Release asset.
