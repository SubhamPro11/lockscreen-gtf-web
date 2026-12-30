<div align="center">

<img src="assets/lockscreen-preview.png" alt="LockscreenGif Windows 11 lock screen preview" width="540" />

# LockscreenGif

### **Your Windows Lock Screen. Beyond Static.**

Official web portal, documentation, and release distribution hub for **LockscreenGif** — an independent, open-source Windows 11 utility for animated lock screens and hardware-accelerated live desktop wallpapers (with an experimental Linux Alpha).

[![License: MIT](https://img.shields.io/badge/License-MIT-c9a66b?style=flat-square&labelColor=15171a)](LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Windows%2011%2024H2%2B%20(x64)-1c1f23?style=flat-square&logo=windows&logoColor=d9d4c7&labelColor=15171a)](https://github.com/SubhamPro11/lockscreengtf)
[![Runtime](https://img.shields.io/badge/.NET-10%20Desktop%20Runtime-7f9a8a?style=flat-square&logo=dotnet&logoColor=d9d4c7&labelColor=15171a)](https://dotnet.microsoft.com/en-us/download/dotnet/10.0)
[![Deployment](https://img.shields.io/badge/Workers-Cloudflare%20Static%20Assets-c9a66b?style=flat-square&logo=cloudflare&logoColor=d9d4c7&labelColor=15171a)](https://lockscreen-gtf-web.morbius.workers.dev/)
[![Accessibility](https://img.shields.io/badge/Lighthouse%20A11y-96%2B%2F100-7f9a8a?style=flat-square&labelColor=15171a)](https://lockscreen-gtf-web.morbius.workers.dev/)

[**Live Website**](https://lockscreen-gtf-web.morbius.workers.dev/) &nbsp;&bull;&nbsp; [**Wallpaper Gallery**](https://lockscreen-gtf-web.morbius.workers.dev/gallery/) &nbsp;&bull;&nbsp; [**App Repository**](https://github.com/SubhamPro11/lockscreengtf) &nbsp;&bull;&nbsp; [**Official Releases**](https://github.com/SubhamPro11/lockscreengtf/releases)

</div>

---

## Introduction

Windows 11 Settings restricts the lock screen background to still images and provides no built-in support for animated desktop wallpapers. **LockscreenGif** bridges both gaps with two distinct subsystems:

1. **Animated Lock Screen:** Writes animation frames directly into the protected Windows lock screen cache (`SystemData`) via a one-time elevated helper, then exits completely. Once applied, Windows handles lock screen playback natively with **no permanent background process**.
2. **Live Desktop Wallpaper Engine:** Runs an active player process behind desktop icons (`WorkerW` on Windows; `mpvpaper`/`xwinwrap` on Linux Alpha) for looping videos, GIFs, and interactive HTML5/WebView2 scenes.

| Capability | Animated Lock Screen | Live Desktop Wallpaper |
| :--- | :--- | :--- |
| **Rendering Host** | Windows Desktop Compositor (`dwm.exe`) | Isolated `WorkerW` player process (`mpv` / `WebView2`) |
| **Process Lifetime** | One-time helper write, then exits | Active player process while wallpaper is running |
| **Supported Media** | `.gif`, `.mp4`, `.webm`, `.avi`, `.mov`, `.mkv` | Video, `.gif`, `.html`, WebGL, remote URLs, static images |
| **Multi-Monitor** | Primary lock display | Per-monitor, Duplicate, or Span |
| **Platform Availability** | Windows 11 (x64) | Windows 11 (x64) & Linux Alpha (x64) |

---

## Feature Showcase

### Animated Lock Screen

- **Direct GIF Support:** Existing animated `.gif` files are written straight to the lock screen cache without unnecessary re-encoding.
- **Integrated Video-to-Frame Pipeline:** Trim duration, adjust frame rate, and scale resolution for `.mp4`, `.webm`, `.avi`, `.mov`, and `.mkv` clips using **FFmpeg** and **Gifski**.
- **Protected Cache Integration:** A standalone helper (`LockscreenGif.Privileged.Helper.exe`) handles the `SystemData` write under a one-time UAC prompt while the main UI runs unprivileged.
- **25H2 Compatibility Toggle:** Built-in toggle for Windows 11 25H2 (Build `26200+`) feature ID `38943831` when Windows suppresses lock screen GIF animation.
- **Zero Ongoing Daemon:** No tray worker or polling loop remains running after setting a lock screen.

### Live Desktop Wallpaper

- **Video & GIF Playback:** Smooth looping playback via `mpv` with hardware-accelerated decoding where supported by the GPU/driver.
- **Interactive Web & HTML5:** Renders local `.html` files, Canvas/WebGL shaders, and web URLs via **Microsoft Edge WebView2**.
- **Multi-Monitor Layouts:** Target individual displays, duplicate across screens, or span a single scene.
- **Smart Auto-Pause:** Automatically pauses playback when fullscreen apps cover the desktop, when the system enters Energy Saver, or when locked.
- **WASAPI Audio Reactivity:** Captures system audio loopback on Windows so compatible web wallpapers react to music and sound.
- **Optional Tray Mode:** Keep the app accessible from the system tray while live wallpapers play; use **Exit** in the tray menu (or disable *Minimize to tray* in Settings) to quit completely.

---

## Technical Specifications

| Specification | Requirement |
| :--- | :--- |
| **Operating System** | Windows 11 24H2 or newer (Build `26100+`) &mdash; **x64 only** (ARM64 and 32-bit are not supported) |
| **Runtime** | [Microsoft .NET 10 Desktop Runtime (x64)](https://dotnet.microsoft.com/en-us/download/dotnet/10.0) (`winget install Microsoft.DotNet.DesktopRuntime.10`) |
| **UI Framework** | **WinUI 3** & Windows App SDK (`CommunityToolkit.Mvvm` architecture) |
| **Web Engine** | Microsoft Edge WebView2 Evergreen (for HTML5/web wallpapers) |
| **Media Formats** | `.gif`, `.mp4`, `.webm`, `.avi`, `.mov`, `.mkv`, `.html`, `.png`, `.jpg`, `.jpeg`, `.bmp` |
| **Linux Alpha (Experimental)** | x86_64 Linux (`AppImage`, `.deb`, `.tar.gz`); requires `mpv` + `mpvpaper` (wlroots Wayland) or `xwinwrap` (X11); GNOME Wayland unsupported |

---

## Architecture and Engineering

LockscreenGif separates unprivileged UI configuration, one-time privileged cache writes, active wallpaper playback, and diagnostic verification into isolated components:

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'background': '#15171a', 'primaryColor': '#1c1f23', 'primaryTextColor': '#d9d4c7', 'primaryBorderColor': '#c9a66b', 'lineColor': '#7f9a8a', 'secondaryColor': '#1c1f23', 'tertiaryColor': '#15171a', 'edgeLabelBackground': '#1c1f23'}}}%%
flowchart LR
    UI["WinUI 3 App<br/>(Standard User)"] -->|Trim & Encode| Media["FFmpeg + Gifski<br/>Frame Pipeline"]
    Media -->|One-Time UAC| Helper["Privileged Helper<br/>(Writes & Exits)"]
    Helper -->|Frames| Cache["Windows SystemData<br/>Lock Screen Cache"]
    UI -->|Start / Stop| Player["WallpaperPlayerProcess<br/>(mpv / WebView2)"]
    Player -->|WorkerW Layer| Desktop["Desktop Displays"]
    UI -->|Verify & Export| Diag["Diagnostics Suite<br/>(ETW + Redacted ZIP)"]
```

- **Windows Desktop Application:** Built with **WinUI 3**, Windows App SDK, and **CommunityToolkit.Mvvm**; runs in standard user space without persistent administrator rights.
- **Lock Screen Frame Processing:** Validates or transcodes media via **FFmpeg** and **Gifski**, then invokes the privileged helper once to update the `SystemData` cache.
- **Desktop Wallpaper Rendering:** Spawns a dedicated `WallpaperPlayerProcess` hosting `mpv` or `WebView2`, monitoring power, lock, and fullscreen window state.
- **Diagnostics and Recovery:** Captures Event Tracing for Windows (ETW) signals and system state to verify playback and restore default wallpapers cleanly on stop or exit.
- **Security and Privilege Handling:** Isolates `SystemData` filesystem writes to the standalone helper executable so the main UI and media decoders remain unprivileged.

---

## Diagnostics and Recovery

- **ETW Trace Validation:** Built-in **Diagnostics** panel inspects lock screen cache reads and compositor events to diagnose static-frame issues.
- **Five-Second Live Test Simulation:** Trigger an immediate live verification pass without waiting for manual lock cycles.
- **Sanitized Diagnostic ZIP Export:** Export diagnostic logs via **Settings &gt; Logs &gt; Save logs as ZIP** or **Settings &gt; Report a problem**. Paths, usernames, and machine names are redacted on a best-effort basis; review archives before sharing publicly.
- **Safe Lock Screen Removal:** Click **Remove Animated Lockscreen** inside the app (or select a standard picture/Spotlight in Windows Settings) to restore the default static lock screen.

---

## Privacy and Performance

- **Web Portal Privacy:** This website sets **zero cookies**, loads **zero third-party analytics scripts**, and serves self-hosted WOFF2 fonts on `/gallery/`.
- **App Telemetry Disclosure:** In the Windows desktop app, anonymous operational usage counts and error reports are sent to PostHog (EU) on first launch using a random installation ID (no file paths, media names, or log contents are collected) and can be switched off anytime in **Settings &gt; Share anonymous usage analytics**.
- **Resource Profile:**
  - **Lock screen mode** incurs **no ongoing app CPU or RAM usage** once frames are committed and the app closes.
  - **Live desktop wallpaper mode** keeps the player process active while rendering; hardware video decoding (`mpv` / `WebView2`) and automatic fullscreen/battery pause rules keep overhead minimal.

---

## Web Portal Architecture

This repository (`lockscreen-gtf-web`) serves the static marketing site, release download portal, and interactive `/gallery/` web app on Cloudflare Workers without a build-step framework.

```text
lockscreen-gtf-web/
├── index.html                   # Landing, Windows & Linux Alpha downloads, FAQ, JSON-LD
├── 404.html                     # Branded 404 fallback served via Workers assets config
├── site.config.js               # Single-source config (cloudOrigin, catalogUrl, allowlist)
├── gallery/
│   ├── index.html               # Interactive wallpaper gallery (strict zero-inline CSP)
│   ├── gallery.css              # Design tokens, dark/light/high-contrast styles
│   ├── gallery.js               # Catalog loader, search/filter/sort, details modal, favorites
│   └── theme.js                 # External Light/Dark/System theme switcher
├── css/
│   ├── tailwind.css             # Pre-compiled minified utility stylesheet
│   └── style.css                # Legacy instrument-panel stylesheet retained for reference
├── js/
│   └── main.js                  # Local release.json loader, OS detection, clipboard actions
├── data/
│   └── release.json             # Synced release metadata, sizes, and SHA-256 checksums
├── scripts/
│   └── update-release-data.mjs  # Explicit-tag GitHub Release + SHA256SUMS sync script
├── assets/                      # Static media (WebP/PNG previews, 1200x630 OG card)
├── fonts/                       # Self-hosted Latin WOFF2 fonts & SIL OFL licenses
├── docs/                        # Endpoint architecture, catalog spec, QA checklists
├── dev/                         # Local sample catalog & SVG posters (excluded from deploy)
├── _headers                     # Strict per-route CSP, security, and cache headers
├── .assetsignore                # Excludes dev/, docs/, scripts/, stitch/, node files
├── wrangler.jsonc               # Cloudflare Workers static assets configuration
├── package.json                 # Dev, test, preview, and deploy scripts
├── robots.txt                   # Crawler directives
├── sitemap.xml                  # Canonical sitemap (/ and /gallery/)
└── test-verify.js               # Automated content, CSP, and asset verification checks
```

---

## Local Development

```bash
# 1. Clone the repository
git clone https://github.com/SubhamPro11/lockscreen-gtf-web.git
cd lockscreen-gtf-web

# 2. Install devDependencies (wrangler)
npm install

# 3. Run the local static server (port 3000)
npm run dev

# 4. Run automated verification checks
npm test
```

To preview the exact Cloudflare Workers routing, `_headers`, and `.assetsignore` behavior locally:

```bash
npm run preview
```

---

## Cloudflare Deployment

The portal is hosted as static assets on **Cloudflare Workers** using [`wrangler.jsonc`](wrangler.jsonc) (`"name": "lockscreen-gtf-web"`, `"directory": "."`, `"not_found_handling": "404-page"`):

```bash
# Sync release metadata for a specific tag (never /releases/latest, which skips pre-releases)
node scripts/update-release-data.mjs build-130

# Verify all checks pass
npm test

# Deploy static assets to Cloudflare Workers
npm run deploy
```

---

## Download and Integrity Verification

Official installers, portable archives, and Linux Alpha builds are published on [GitHub Releases](https://github.com/SubhamPro11/lockscreengtf/releases).

Because LockscreenGif is an independent open-source project without a paid signing certificate, Windows SmartScreen may show an *"unrecognized app"* prompt. Always verify the **SHA-256** checksum before running:

```powershell
# PowerShell — verify downloaded MSI against the release SHA-256
Get-FileHash .\LockscreenGif-*-x64.msi -Algorithm SHA256
```

Compare the output against `SHA256SUMS` on the [GitHub Releases](https://github.com/SubhamPro11/lockscreengtf/releases) page or the inline checksums on the [website](https://lockscreen-gtf-web.morbius.workers.dev/).

---

## Contribution

Contributions, bug reports, and documentation improvements are welcome:

- **Web Portal Issues & PRs:** [SubhamPro11/lockscreen-gtf-web](https://github.com/SubhamPro11/lockscreen-gtf-web/issues)
- **Desktop App Issues (Windows & Linux Alpha):** [SubhamPro11/lockscreengtf/issues](https://github.com/SubhamPro11/lockscreengtf/issues) (use the `linux-alpha` label for Linux reports)

Run `npm test` before submitting pull requests to this repository.

---

## Acknowledgements and License

- **Author & Maintainer:** [Subham Kumar (SubhamPro11)](https://github.com/SubhamPro11)
- **UI & Architecture:** [WinUI 3 / Windows App SDK](https://github.com/microsoft/WindowsAppSDK) & [CommunityToolkit.Mvvm](https://github.com/CommunityToolkit/dotnet)
- **Media Pipeline:** [FFmpeg](https://www.ffmpeg.org/) and [Gifski](https://gif.ski/)

Released under the [MIT License](LICENSE).
