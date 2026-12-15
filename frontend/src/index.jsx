import '@shapeshiftoss/swap-widget/style.css'
import React from 'react'
import { createRoot } from 'react-dom/client'
import { SwapWidget } from '@shapeshiftoss/swap-widget'

// Per-container root registry so mounts are idempotent (no double-init).
const roots = new Map()

/**
 * Mount a SwapWidget into the given element.
 * Idempotent per container id: mounting twice on the same element re-renders
 * in place rather than creating a duplicate widget. Options come from
 * wp_localize_script (window.ShapeShiftSwapConfig) merged with per-instance
 * overrides.
 *
 * @param {HTMLElement|string} el  Container element or its id.
 * @param {object} [options]       Per-instance options overriding global config.
 * @returns {{root: object, element: HTMLElement}} handle
 */
function mount(el, options = {}) {
  const element = typeof el === 'string' ? document.getElementById(el) : el
  if (!element) {
    // If the target doesn't exist yet, retry on DOMContentLoaded.
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => mount(el, options))
    }
    return null
  }

  const id = element.id || element.getAttribute('data-ssw-container') || 'mount'
  const existing = roots.get(id)
  if (existing && existing.element === element) {
    // Already mounted; re-render with merged options to honor updates.
    existing.root.render(
      <Isolated>
        <SwapWidget {...mergedOptions(options)} />
      </Isolated>
    )
    return existing
  }

  const root = createRoot(element)
  root.render(
    <Isolated>
      <SwapWidget {...mergedOptions(options)} />
    </Isolated>
  )
  const handle = { root, element }
  roots.set(id, handle)
  return handle
}

/** Merge global config + per-instance options into SwapWidget props. */
function mergedOptions(instanceOptions) {
  const cfg =
    (typeof window !== 'undefined' && window.ShapeShiftSwapConfig) || {}
  const global = cfg.global || {}

  const props = {
    walletConnectProjectId: global.walletConnectProjectId,
    partnerCode: global.partnerCode,
    theme: global.theme,
  }

  // Per-placement overrides (both from the data-attr bag and direct options).
  const bag = instanceOptions || {}
  Object.keys(bag).forEach((k) => {
    if (bag[k] !== undefined && bag[k] !== null && bag[k] !== '') {
      props[k] = bag[k]
    }
  })

  // Coerce boolean-ish fields that came through HTML data attributes.
  if ('isBuyAssetLocked' in props) {
    props.isBuyAssetLocked = !!props.isBuyAssetLocked
  }

  return props
}

/**
 * CSS-containment wrapper (isolation: isolate) so the widget's global
 * stylesheet cannot bleed into the surrounding theme, and the theme cannot
 * restyle the widget.
 */
function Isolated({ children }) {
  return React.createElement('div', { style: { isolation: 'isolate' } }, children)
}

// Expose a single global mount API.
window.ShapeShiftSwap = window.ShapeShiftSwap || {}
window.ShapeShiftSwap.mount = mount

// Auto-mount any containers already present in the DOM (e.g. shortcodes output
// in the body before footer scripts run). Uniquely keyed, idempotent.
function autoMount() {
  if (!window.ShapeShiftSwapConfig || !window.ShapeShiftSwapConfig.placements) {
    return
  }
  Object.keys(window.ShapeShiftSwapConfig.placements).forEach((containerId) => {
    const el = document.getElementById(containerId)
    if (!el) {
      return
    }
    // Re-derive options from the element's data attribute if present, else global.
    let opts = window.ShapeShiftSwapConfig.placements[containerId] || {}
    const raw = el.getAttribute('data-ssw-options')
    if (raw) {
      try {
        opts = Object.assign({}, opts, JSON.parse(raw))
      } catch (_) {
        /* keep opts as-is */
      }
    }
    mount(el, opts)
  })
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', autoMount)
} else {
  autoMount()
}

export default { mount }