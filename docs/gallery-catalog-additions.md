# Gallery Catalog Additions (`catalog.json`)

The LockscreenGif website (`/gallery/`) reads the same `catalog.json` manifest as the desktop app, hosted at:

`https://SubhamPro11.github.io/lockscreengif-gallery/catalog.json`

The desktop app ignores unknown JSON fields, so the additive fields below are safe to include without breaking older app versions.

## Additive Item Fields

| Field | Type | Purpose |
| --- | --- | --- |
| `featured` | `boolean` | Optional. When `true`, shows the item in the **Featured** row at the top of `/gallery/` (hidden when no items are featured or when filters are active). |
| `preview` | `object` | Optional. `{ url, width, height, sizeBytes }` pointing to a short muted looping MP4 hosted on GitHub Pages (`docs/previews/<id>.mp4`). When omitted, `/gallery/` shows the poster image only (no hover preview). |

### `status` and Availability Rules

- `"hidden"`: Never rendered on `/gallery/`.
- `"coming_soon"`, or a future `availableFrom` date, or an empty `variants[]` array: Rendered with a text `"Coming soon"` badge, `comingSoonNote`, optional `"Available from <date>"`, a disabled download button, and a `"Get notified"` link to `https://github.com/SubhamPro11/lockscreengif-gallery/releases.atom`.
- `"available"` with at least one valid variant: Rendered normally; items with `added` within the last 14 days also show a `"New"` badge.

---

## Generating Previews in `tools/build-catalog.ps1` (App Repo)

For each item in the catalog, `tools/build-catalog.ps1` should generate a lightweight preview MP4:

- **Duration:** First `4` seconds (`-t 4`)
- **Audio:** Muted (`-an`)
- **Resolution:** `480` px wide, height scaled evenly (`-vf "scale=480:-2:flags=lanczos,fps=24"`)
- **Frame rate:** `24` fps
- **Codec & Pixel Format:** H.264 `yuv420p` (`-c:v libx264 -pix_fmt yuv420p`)
- **Quality & Web Streaming:** `-crf 28 -movflags +faststart`
- **Output path:** `docs/previews/<id>.mp4`

### Exact `ffmpeg` Command

```powershell
ffmpeg -y -i "$inputVideo" `
  -t 4 `
  -an `
  -vf "scale=480:-2:flags=lanczos,fps=24" `
  -c:v libx264 -preset slow -crf 28 -pix_fmt yuv420p `
  -movflags +faststart `
  "$outPreviewMp4"
```

### Size Budget Guard (Fail > 1.5 MB)

`tools/build-catalog.ps1` **must fail** if any generated `docs/previews/<id>.mp4` exceeds `1.5 MB` (`1,572,864` bytes):

```powershell
$maxPreviewBytes = 1572864 # 1.5 MB
$previewSize = (Get-Item $outPreviewMp4).Length
if ($previewSize -gt $maxPreviewBytes) {
    throw "Preview $outPreviewMp4 is $previewSize bytes (limit: $maxPreviewBytes bytes / 1.5 MB). Increase -crf or shorten source clip."
}
```

Then record the `preview` object on the catalog item:

```json
"preview": {
  "url": "https://SubhamPro11.github.io/lockscreengif-gallery/previews/<id>.mp4",
  "width": 480,
  "height": 270,
  "sizeBytes": 412890
}
```
