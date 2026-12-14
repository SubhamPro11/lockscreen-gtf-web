# Gallery Manual Test Checklist

Use `?catalog=/dev/catalog.sample.json` when serving locally (e.g., `npm run dev` on `http://localhost:3000/gallery/?catalog=/dev/catalog.sample.json`). Note: `wrangler dev` intentionally returns `404` for `/dev/` and `/docs/` because `.assetsignore` excludes them from deployment.

## Catalog & Network States

- [ ] **Opening soon (404):** Point to a 404 catalog URL → shows calm *"Gallery opening soon"* message (no error styling, no Retry button).
- [ ] **Empty catalog (`items: []`):** Shows *"New wallpapers are on the way."*
- [ ] **One item:** Grid renders 1 card cleanly without stretched layout; Prev/Next in modal are both disabled.
- [ ] **500 items:** Grid windows/caps initial render and loads in steps of 24 via *Load more* without freezing.
- [ ] **Slow 3G:** Skeleton cards show immediately (`CLS < 0.05`); posters lazy-load; previews stay `preload="none"` until hovered/clicked.
- [ ] **Offline with saved gallery:** Load once online, go offline in DevTools, reload → shows *"Showing saved gallery"* notice and renders cached items.
- [ ] **Blocked `localStorage`:** Disable cookies/site data in browser → gallery loads without uncaught exceptions; Favorites button degrades gracefully.

## Security & Validation

- [ ] **Invalid catalog entries:** Malformed item IDs (uppercase/spaces), missing fields, or `status: "hidden"` items are skipped without throwing.
- [ ] **XSS title:** Item with title `<img src=x onerror=alert(1)>` renders as literal text via `textContent` (no alert fires).
- [ ] **Wrong-host URLs:** Thumbnail, preview, or variant URLs on non-allowlisted hosts (e.g., `https://evil.example.com/x.mp4`) or `http://` are rejected.
- [ ] **`?catalog=` override:** Works on `localhost` / `127.0.0.1` for allowlisted/local hosts, and is ignored on production domain or non-allowlisted hosts.

## Filtering, Routing & Controls

- [ ] **Every filter combination:** Search (`title`, `tags`, `author`), Category chips, Tag chips, `Favorites` chip, Sort (`Newest`, `A–Z`), `Clear filters`, `Surprise me`. Verify URL query string updates.
- [ ] **Deep link (`#/w/<id>`):** Opening `/gallery/#/w/sample-loop-01` directly opens that item's modal.
- [ ] **Back / Forward:** Pressing browser Back closes the modal; Forward re-opens it.
- [ ] **Coming soon item:** Shows `"Coming soon"` text tag, `comingSoonNote`, `"Available from <date>"` (when set), disabled download button, and `"Get notified via Atom feed"` link.

## Accessibility & Devices

- [ ] **Keyboard-only pass:** Tab through header, theme switcher (Left/Right arrows), filters, cards (`Enter` opens), `/` focuses search, `Esc` closes modal, `Left`/`Right` navigates Prev/Next, focus stays trapped in modal and returns to trigger on close.
- [ ] **Screen reader pass:** `aria-live` announces result count changes and copy actions; modal announces title via `aria-labelledby`.
- [ ] **Mobile Safari & Chrome Android:** Tap `Preview` button toggles muted inline video; bottom sheet slides up cleanly; all tap targets ≥ 44 px; zero horizontal scroll at `320`, `390`, `768`, `1024`, `1440`, `1920` px.
- [ ] **Reduced motion (`prefers-reduced-motion: reduce`):** Hover does not autoplay; previews only play on explicit click; transitions are suppressed.
- [ ] **200% zoom & High Contrast (`forced-colors: active`):** No clipped text, overlapping controls, or invisible borders/focus rings.
