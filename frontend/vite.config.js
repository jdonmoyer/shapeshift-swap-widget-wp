import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Build a single ESM file that attaches window.ShapeshiftSwap.
// The widget self-contains its providers (wagmi/AppKit/React Query), so we
// bundle ALL peers (react, react-dom, wagmi, viem, @tanstack/react-query,
// @reown/appkit + adapters, solana adapters) into ONE file. A single-file
// output (inlineDynamicImports, no manualChunks) guarantees exactly one React
// instance: earlier code-split builds produced a duplicate/broken React in the
// web3 chunks, which crashed the widget at load with
// 'Cannot read properties of undefined (reading createContext)'.
// CSS is extracted separately.
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    cssCodeSplit: true,
    lib: {
      entry: 'src/index.jsx',
      formats: ['es'],
      fileName: () => 'shapeshift-swap.js',
    },
    rollupOptions: {
      output: {
        entryFileNames: 'shapeshift-swap.js',
        chunkFileNames: 'chunks/[name]-[hash].js',
        inlineDynamicImports: true,
        assetFileNames: (assetInfo) =>
          assetInfo.name && assetInfo.name.endsWith('.css')
            ? 'shapeshift-swap.css'
            : 'assets/[name][extname]',
      },
    },
  },
})