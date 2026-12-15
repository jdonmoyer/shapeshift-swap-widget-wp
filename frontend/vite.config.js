import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Build a single UMD-ish bundle that attaches window.ShapeshiftSwap.
// The widget self-contains its providers (wagmi/AppKit/React Query), so we
// bundle ALL peers (react, react-dom, wagmi, viem, @tanstack/react-query,
// @reown/appkit + adapters, solana adapters) into one file to avoid relying
// on the theme's/other plugins' React. CSS is extracted separately.
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: true,
    cssCodeSplit: true,
    // Code-split ESM output: keeps each emitted file small so the build stays
    // within host memory, and lets the browser fetch only what it needs.
    // The plugin enqueues shapeshift-swap.js as a type="module" entry; Rollup
    // emits named chunks + a shared vendor chunk that are loaded on demand.
    lib: {
      entry: 'src/index.jsx',
      formats: ['es'],
      fileName: () => 'shapeshift-swap.js',
    },
    rollupOptions: {
      output: {
        entryFileNames: 'shapeshift-swap.js',
        chunkFileNames: 'chunks/[name]-[hash].js',
        assetFileNames: (assetInfo) =>
          assetInfo.name && assetInfo.name.endsWith('.css')
            ? 'shapeshift-swap.css'
            : 'assets/[name][extname]',
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('@reown') || id.includes('walletconnect')) {
              return 'appkit'
            }
            if (id.includes('wagmi') || id.includes('viem') || id.includes('@tanstack')) {
              return 'web3-core'
            }
            if (id.includes('@solana') || id.includes('@project-serum')) {
              return 'solana'
            }
            if (id.includes('react')) {
              return 'react'
            }
            return 'vendor'
          }
        },
      },
    },
  },
})