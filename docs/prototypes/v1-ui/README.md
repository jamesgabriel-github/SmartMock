# Version 1 UI prototype

The clickable prototype Gab chose for version 1 on 1 December 2026. Live copy: https://claude.ai/artifact/PKswQkX2CPJ9SNcK3W3D5o

| File | What it is |
| --- | --- |
| `smartmock-v1-play.html` | The whole prototype in one file. Open it in Chrome or Edge. It needs an internet connection for React and the fonts. |
| `app.jsx` | Its React source: every screen, the draft Tagalog table (`TL`) and the sample data |
| `style.css` | Its styles: the color tokens, components, motion and phone layout |

**This is a reference for how the app looks and behaves, not code to copy.** It keeps everything in the browser (`localStorage`), grades answers in the browser, fakes web page and PDF downloads, and accepts any log in. The real app follows:

- `docs/05-v1-screens-and-design.md` for the screens, wording, colors and motion
- `docs/06-v1-api-and-data.md` for the API, the tables and the grading rules
- `CLAUDE.md` for the project rules

Where they disagree with the prototype, they win.

Things to try in it:

- Log in with the demo login that is filled in, or type the demo share code `K7QX-4M2P` in the share-code box. In a window narrower than 720px, press Log in or sign up first: the form slides up from the bottom.
- Open Banks > Philippine History > Shared to see the share code, when sharing ends by itself, and Keep sharing.
- Switch the language to Tagalog from the avatar menu > Preferences.
- Make the window narrower than 720px to see the phone tab bar.
- Open a bank (Biology or IT Fundamentals have drafts) and press **Select** (added 7 December 2026): tick cards or Select all, then Mark ready or Delete (with an inline confirm). Select all only picks what the current filter shows. Done or Escape leaves select mode. Its code is the select-mode part of `BankView` in `app.jsx`; `docs/05` section 5.4 describes it.
- Open a bank > Import a test (added 4 December 2026). It's one text box: type or paste a test, or press Upload a file or photos (or drop files on the box) to open the upload popup with drag and drop and a preview, then Find questions. The hint under the box shows how to mark answers (`*` before the right choice, like `*b.`, or the answer before the number, like `True 2.`). The sample chips try each way: three typed papers (one with the answers written in), a Word file with bold answers, a scanned PDF and 2 photos. Reading .docx and .pdf files and photos is simulated here; the real app reads files on the server and photos with Tesseract.js in the browser. Its code is `Importer` (the tab), `UploadDialog` (the popup) and `parseTestPaper` (a smaller JavaScript version of the C# rules in `docs/07-import-a-test.md`) in `app.jsx`; `docs/05` section 5.6a maps each part to its styles.
