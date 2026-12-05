/* Copies what the photo reader of Import a test loads at run time from node_modules into public/ocr/, so the app
   serves it itself and nothing comes from a CDN (docs/07 section 4). Runs before "npm run dev" and
   "npm run build". The copies aren't in Git. The language data in public/ocr/lang/ is, and isn't touched. */
import { cpSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs'
import { dirname, extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const web = join(dirname(fileURLToPath(import.meta.url)), '..')
const modules = join(web, 'node_modules')
const ocr = join(web, 'public', 'ocr')

/** [from node_modules, to public/ocr] */
const copies = [
  // Tesseract: its worker, and the three builds of the engine, of which a browser loads the one it can run.
  ['tesseract.js/dist/worker.min.js', 'tesseract/worker.min.js'],
  ['tesseract.js/dist/worker.min.js.LICENSE.txt', 'tesseract/worker.min.js.LICENSE.txt'],
  ['tesseract.js/LICENSE.md', 'tesseract/LICENSE.md'],
  ['tesseract.js-core/tesseract-core-lstm.wasm.js', 'tesseract/core/tesseract-core-lstm.wasm.js'],
  ['tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'tesseract/core/tesseract-core-simd-lstm.wasm.js'],
  ['tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js', 'tesseract/core/tesseract-core-relaxedsimd-lstm.wasm.js'],
  ['tesseract.js-core/LICENSE', 'tesseract/core/LICENSE'],
  // pdf.js: its worker, the decoders scans are compressed with, and stand-ins for fonts a PDF doesn't carry.
  ['pdfjs-dist/legacy/build/pdf.worker.min.mjs', 'pdf/pdf.worker.min.mjs'],
  ['pdfjs-dist/LICENSE', 'pdf/LICENSE'],
  ...[
    'jbig2.wasm',
    'jbig2_nowasm_fallback.js',
    'openjpeg.wasm',
    'openjpeg_nowasm_fallback.js',
    'qcms_bg.wasm',
    'LICENSE_JBIG2',
    'LICENSE_OPENJPEG',
    'LICENSE_PDFJS_JBIG2',
    'LICENSE_PDFJS_OPENJPEG',
    'LICENSE_PDFJS_QCMS',
    'LICENSE_QCMS',
  ].map((name) => [`pdfjs-dist/wasm/${name}`, `pdf/wasm/${name}`]),
  ['pdfjs-dist/standard_fonts', 'pdf/standard_fonts'],
]

const missing = copies.filter(([from]) => !existsSync(join(modules, from)))
if (missing.length > 0) {
  console.error(`copy-ocr: not found in node_modules (run npm install):\n  ${missing.map(([from]) => from).join('\n  ')}`)
  process.exit(1)
}

// Emptied first, so nothing from an older version of a package stays behind.
const folders = ['tesseract', 'pdf']
for (const folder of folders) rmSync(join(ocr, folder), { recursive: true, force: true })

for (const [from, to] of copies) {
  const target = join(ocr, to)
  mkdirSync(dirname(target), { recursive: true })
  cpSync(join(modules, from), target, { recursive: true })
}

// A file with no extension isn't served: its address gets the app's own page instead. So the licenses get one.
for (const folder of folders) {
  for (const entry of readdirSync(join(ocr, folder), { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.startsWith('LICENSE') || extname(entry.name)) continue
    const path = join(entry.parentPath, entry.name)
    renameSync(path, `${path}.txt`)
  }
}
