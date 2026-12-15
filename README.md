# ShapeShift Swap Widget (WordPress Plugin)

A WordPress plugin that embeds the ShapeShift multi-chain swap widget
(`@shapeshiftoss/swap-widget`, npm **0.15.1**) on your site. It supports multiple
placements — shortcode, Gutenberg block, or any template/widget — from a single
Settings page.

> The widget is a **React component** (no iframe, no copy-paste script). This
> plugin bundles the widget plus all its peer dependencies into a self-contained
> ES module and mounts it on page containers.

---

## What's inside

```
shapeshift-swap-widget-wp/
├── shapeshift-swap-widget.php   # Plugin header, Settings page, shortcode, block, enqueue logic
├── block.json                   # Gutenberg block metadata (server-side render)
├── frontend/                    # Vite project that produces the bundled widget
│   ├── package.json             # Pinned deps (see "Version pinning" below)
│   ├── package-lock.json        # Lockfile (must stay valid; validated in CI)
│   ├── vite.config.js           # ESM, single-file output -> dist/ (inlineDynamicImports)
│   └── src/index.jsx            # window.ShapeshiftSwap.mount(el, options)
├── .github/workflows/ci.yml     # CI: PHP lint + frontend install/build on every PR
└── README.md
```

`frontend/dist/` is **not** committed — it is built by CI and produced locally
with `npm run build`.

### Features

- **Settings page** (`Settings → ShapeShift Swap`): stores in `wp_options` (`shapeshift_swap_widget_settings`):
  - `walletConnectProjectId` (**REQUIRED** — empty by default, you must set it)
  - `partnerCode` (optional ShapeShift affiliate code)
  - `theme` (default `dark`)
- **Shortcode** `[shapeshift_swap]` with per-instance attributes that override site defaults:
  - `theme` (`dark|light|system`)
  - `default_sell` (CAIP-19 asset id)
  - `default_buy` (CAIP-19 asset id)
  - `buy_locked` (`1`/`true` locks the buy asset)
  - `class` (extra CSS class)
- **Gutenberg block** "ShapeShift Swap Widget" (widgets category) with the same options.
- **Multiple instances per page**: each placement emits a unique container id (`shapeshift-swap-N`); the bundle mounts each independently and idempotently.
- **Assets only load when used**: the bundle + CSS are enqueued in the footer (module = deferred), versioned by file mtime, admin-guarded, and only when at least one shortcode/block is actually present on the request.
- **Config via per-container `data-ssw-options`**: each rendered container carries its full config as a JSON `data-ssw-options` attribute; the bundle mounts from that. (`wp_localize_script` does **not** emit data for module scripts, so it is not relied on; the global config is only a fallback if present.)
- **Built-in `process` shim**: the plugin prints a tiny global `window.process` shim before the module — the web3 dependencies (viem/wagmi/@reown) reference Node globals and would otherwise throw `process is not defined`. No setup needed.
- **CSS isolation**: each mount is wrapped in `isolation: isolate` so the widget's global stylesheet can't bleed into the theme (and vice-versa).

---

## Build the frontend bundle

Requires Node 18+ (tested on Node 24). Run inside `frontend/`:

```bash
cd frontend
npm install
npm run build
```

This produces (in `frontend/dist/`):

```
dist/shapeshift-swap.js        # SINGLE ESM file (~13.8 MB) — all React + web3 peers bundled
                              #   inlineDynamicImports: exactly ONE React instance. Do NOT
                              #   switch back to code-split output: splitting React across
                              #   chunks caused a duplicate-React crash at load
                              #   ('Cannot read properties of undefined (reading createContext)').
dist/shapeshift-swap.css       # widget styles (~34 kB)
```

Source maps are disabled (`sourcemap: false`) because generating a ~30 MB source map for the
large web3 bundle exceeds low-memory build hosts; the single-file bundle is ~3–4 MB gzipped.

> **Performance note:** the bundle is intentionally heavy (~13.8 MB raw / ~3–4 MB gzipped) because it
> self-contains the entire React + wagmi/viem/AppKit/Solana web3 stack. It is enqueued in the footer
> (deferred) and **only on pages that actually use the widget** — it never loads on unrelated pages.

The PHP plugin enqueues `frontend/dist/shapeshift-swap.js` as `type="module"` (WP 6.5+ `wp_enqueue_script_module`; classic-script fallback tagged module) and `shapeshift-swap.css`. **Rebuild after any source change, and redeploy `dist/` with the plugin.**

### Version pinning (important)

The build pins exact versions to satisfy `@shapeshiftoss/swap-widget@0.15.1` peer requirements while avoiding Reown's 2.x/`@wagmi/core` 3.x mismatch:

- `@reown/appkit*` **1.8.24** (widget wants `^1.8.17`, NOT 2.x)
- `wagmi` **2.19.5**, `@wagmi/core` **2.22.1**, `@wagmi/connectors` **6.2.0** (pinned via `overrides` — Reown's nested connectors 8.2.5 imports `@wagmi/core/tempo`, which only exists in core 3.x and breaks the wagmi 2.x build)
- `viem` **2.58.13**, `@tanstack/react-query` **5.108.7**
- `@solana/web3.js` **1.99.0**, phantom **0.9.30**, solflare **0.6.34**
- `react` / `react-dom` **18.3.1** (widget supports 18 or 19)

---

## Install the plugin

### 1. Build the bundle (required)

The plugin's front-end bundle is **not** shipped in the repo. Build it first:

```bash
cd frontend
npm install
npm run build
cd ..
```

### 2. Zip it

From the repo root:

```bash
zip -r shapeshift-swap-widget.zip shapeshift-swap-widget.php block.json frontend
```

Or zip the whole checkout folder (excluding `.git`, `node_modules`). The zip
root must contain the plugin files/folder so WordPress sees the plugin header.

> **No build needed if you use a GitHub release:** published releases attach a
> pre-built `shapeshift-swap-widget.zip` (built automatically by the release
> workflow) — download and install that directly, skipping steps 1–2.

### 3. Upload

**Via wp-admin**: `Plugins → Add New → Upload Plugin` → choose the zip →
`Install Now` → `Activate`.

**Via FTP / SFTP / SSH**: upload the plugin folder to `wp-content/plugins/`, then
activate from `Plugins` in wp-admin.

### 4. Configure (REQUIRED)

After activating, open **Settings → ShapeShift Swap** and set a **WalletConnect /
Reown Project ID** (get one free at dashboard.reown.com). The widget renders
nothing until this is set. Optionally add an affiliate `partnerCode` and choose
the default `theme`.

---

## Usage

### Shortcode

```php
<!-- single, defaults from Settings -->
[shapeshift_swap]

<!-- override theme + default assets + lock buy + custom class -->
[shapeshift_swap theme="light" default_sell="eip155:1/erc20:0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48" default_buy="eip155:1/slip44:60" buy_locked="1" class="my-swap-box"]

<!-- multiple instances on one page are fine -->
[shapeshift_swap theme="dark"]
[shapeshift_swap theme="system" default_sell="eip155:1/slip44:60"]
```

### Gutenberg block

Add the **"ShapeShift Swap Widget"** block (widgets category) to any post/page.
Configure theme, default sell/buy assets, and buy-lock in the inspector. Multiple
blocks per page are supported.

### Sidebar / any template widget

Drop the shortcode into a text/custom-HTML widget, or call the renderer directly
in a template:

```php
<?php echo do_shortcode( '[shapeshift_swap theme="dark"]' ); ?>
```

---

## Development / CI

CI (`.github/workflows/ci.yml`) runs on every PR:

1. **PHP lint** — `php -l` on `shapeshift-swap-widget.php`.
2. **Lockfile validity** — parses `frontend/package-lock.json` as JSON.
3. **Frontend build** — `npm ci` then `npm run build`.

No `dist/` is committed; CI builds it from source.

---

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| Widget blank in browser | First confirm `walletConnectProjectId` is set (Settings page). The widget renders nothing until AppKit initializes. |
| Widget blank after install/update | **Clear your caching layers.** Cloudflare, WP-Optimize, and Jetpack Boost can serve a stale page/bundle. Hard-refresh (Cmd/Ctrl+Shift+R), and clear page + CDN caches in WP-Optimize/Cloudflare. The bundle is ~13.8 MB and cached aggressively (30-day cache headers). |
| Bundle 404 / stale | Rebuild `frontend/dist` and redeploy; asset URLs are versioned by file mtime. |
| `process is not defined` in console | Shouldn't happen — the plugin prints a global `window.process` shim before the module. If you removed it, restore `print_process_shim()`. |
| `Cannot read properties of undefined (reading 'createContext')` | This means React got bundled twice. Use the shipped single-file build (`inlineDynamicImports`); do **not** re-enable code-split output or split React into its own chunk. |
| "Cannot use import statement outside a module" | Old WP (<6.5) fallback must tag the script `type="module"`; verify the loader tag filter applied. |
| Theme CSS bleeding into widget | The mount wraps in `isolation: isolate`; if a theme rule still leaks, scope overrides under `.shapeshift-swap-wrap`. |
| Redirect flows (Cosmos/Zcash/Tron/Sui/TON/NEAR/Starknet) | The widget redirects to app.shapeshift.com to complete swaps on those chains — expected UX. |