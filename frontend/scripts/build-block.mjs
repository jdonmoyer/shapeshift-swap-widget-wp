/**
 * Build the Gutenberg block editor script (build/block.js) with esbuild.
 *
 * Output goes to the plugin root build/ directory because block.json (repo
 * root) references "file:./build/block.js" relative to the plugin root.
 *
 * @wordpress/*, react and react-dom are EXTERNAL - WordPress provides them at
 * runtime, so they are never bundled.
 */
import esbuild from 'esbuild';
import { writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname( fileURLToPath( import.meta.url ) );
const root = path.resolve( __dirname, '..', '..' );
const buildDir = path.join( root, 'build' );

const banner =
    '/* ShapeShift Swap Widget block editor - standalone (WordPress provides @wordpress/*, react, react-dom at runtime) */';

await mkdir( buildDir, { recursive: true } );

await esbuild.build( {
    entryPoints: [ path.join( root, 'frontend', 'src', 'block-editor.jsx' ) ],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: 'es2017',
    outfile: path.join( buildDir, 'block.js' ),
    external: [ '@wordpress/*', 'react', 'react-dom' ],
    banner: { js: banner },
    sourcemap: false,
    logLevel: 'info',
} );

// Minimal editor style (build/block.css).
const editorCss = [
    '/** ShapeShift Swap Widget block editor styles (placeholder). */',
    '.wp-block-shapeshift-swap-widget-swap {',
    '    min-height: 120px;',
    '    padding: 8px;',
    '}',
    '',
].join( '\n' );
await writeFile( path.join( buildDir, 'block.css' ), editorCss, 'utf8' );

// Minimal frontend view style (build/block-view.css).
const viewCss = [
    '/** ShapeShift Swap Widget block frontend view styles (placeholder). */',
    '.wp-block-shapeshift-swap-widget-swap {',
    '    margin: 0;',
    '    padding: 0;',
    '}',
    '',
].join( '\n' );
await writeFile( path.join( buildDir, 'block-view.css' ), viewCss, 'utf8' );

console.log( 'Block editor build complete: build/block.js, build/block.css, build/block-view.css' );