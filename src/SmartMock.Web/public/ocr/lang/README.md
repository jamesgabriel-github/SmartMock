# Language data for the photo reader

Tesseract's trained data, gzipped, and committed so the app serves it itself (docs/07 section 4). Apache-2.0; the license is in `LICENSE.txt` beside this file.

| File | From | Why this one (Gab, 2026-12-04) |
| --- | --- | --- |
| `eng.traineddata.gz` | [tessdata_fast](https://github.com/tesseract-ocr/tessdata_fast), tag 4.1.0, `eng.traineddata` | The fast English data. |
| `tgl.traineddata.gz` | [tessdata](https://github.com/tesseract-ocr/tessdata), tag 4.1.0, `tgl.traineddata` | Tagalog. The fast set has no `tgl`. |

SHA-256 of the files before zipping:

```
7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2  eng.traineddata
767262b949901ea733023999f1b2d451f0fe82004166bd6b1074f8361967da8b  tgl.traineddata
```

When a file here changes, change `cachePath` in `src/pages/Bank/Import/reading/ocr.ts` too. Browsers keep the old data under that name.

The other folders under `public/ocr/` are copied from `node_modules` by `scripts/copy-ocr.mjs` and aren't in Git.
