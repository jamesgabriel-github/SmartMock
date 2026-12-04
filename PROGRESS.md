# Build progress

Read this at the start of every session. It holds only what's still to be done. The record of finished milestones is in `HISTORY.md`: search it when you need it, and don't read it all.

Never put passwords, connection strings or other secrets in this file. It goes to GitHub.

## Where we are

- **Last finished:** Milestone 14, step 1: the test paper parser (2026-12-04).
- **Next:** Milestone 14, step 2: file readers, database and the two endpoints. Then steps 3 and 4, and Milestone 15, Ready for launch.

## To build

The full prompt and check list for each milestone are in `docs/04-build-guide-claude-code.md`.

### Milestone 14: Import a test

Specs: `docs/07-import-a-test.md` (photo reading, code notes in section 8), `docs/05` section 5.6a (the tab), `docs/06` section 5.3a (endpoints and columns). Gab approved a plan in four steps, stopping after each one. Step 1 (the parser) is done. Gab's decisions and the approved choices are under Milestone 14 in `HISTORY.md`.

Step 2, file readers, database and API:

- [ ] **File readers:** new `Sources/Reading/DocxLines` (`docs/07` 8.4) and `PdfLines` (8.5), written to the box with `BoxText`. Leave `DocxText` and `PdfText` working as now; share their zip-size check.
- [ ] **Database:** a migration for `questions.import_flags`, `questions.dropped_options`, origin `imported`, `sources.purpose` and kind `photos`, then apply it to the local `smartmock` database.
- [ ] **Endpoints:** `imports/file-text` (the file kept in memory only, .md returned as written) and `banks/{id}/imports`, both run in the request (no Hangfire job). `SaveDrafts` and the source status branch on `purpose`. Share the bank and upload checks with `SourcesController`.
- [ ] **Missing answers:** Mark ready refuses an empty answer (409 `answer_needed`), mark-all-ready skips those and reports `needAnswer`, and saving in the editor clears flags and dropped options. A copied bank keeps both.
- [ ] **The rest:** the `Import` config section, `importLimits` in `Me`, the `import-file` and `import` rate limits (30 an hour), the codes `text_too_long`, `no_questions_found` and `answer_needed` in `en.ts` and `tl.ts`, the new `no_text_found` wording, and the Import tests in `docs/06` section 10.

Step 3, the tab:

- [ ] **The tab:** one text box, the upload popup, the result list, and import flags on question cards and in the editor. Take layout and styles from `Importer` and `UploadDialog` in the prototype, using tokens. .txt and .md are read in the browser. No "New" badge.

Step 4, photos and scanned PDFs:

- [ ] **Reading:** in the browser with `tesseract.js` (the fast `eng`, the standard `tgl`) and `pdfjs-dist` (legacy build), self-hosted under `public/ocr/` and loaded only when a PDF or photos are added. A script copies the workers and cores from `node_modules`; the language data is committed with its license. Photos are never uploaded.
- [ ] **Docs:** `CLAUDE.md` and `README.md` (layout, commands, licenses).
- [ ] **Gab's check:** a real school test paper as .docx and PDF, a phone photo of a printed one, and a scanned PDF.

### Milestone 15: Ready for launch

- [ ] **Page check:** every page against `docs/05` at 360, 390 and 412px and on desktop, light, dark and reduced motion.
- [ ] **Text:** every string in `en.ts` and `tl.ts`, and a friendly message for every code in `docs/06` section 8.
- [ ] **Privacy policy page:** what we store, birthdate, users under 18, and that nothing about guests is stored. In Chrome and Edge, speech recognition generally sends the microphone audio to Google's or Microsoft's servers; SmartMock stores none of it, but the policy should say so.
- [ ] **Not-found page** (check what's there; one was added in Milestone 2).
- [ ] **Rate limits:** the remaining ones in `docs/06` section 9, including register and log in.
- [ ] **Daily clean-up job** (check what `Jobs/CleanUpJob` already covers).
- [ ] **Production settings** from environment variables. Behind the host's proxy, forwarded headers so requests count as HTTPS. Keep the data-protection keys somewhere that survives a redeploy, or everyone is logged out.
- [ ] **Database access** (`docs/06` section 11): `smartmock_app` and `smartmock_owner` logins, a migration bundle in the deploy step, the one-time SQL script, and a check that Hangfire starts with the limited login.
- [ ] **Hosting:** don't choose a host yet; list what each step needs.

Gab, before launch:

- Review the Tagalog in `tl.ts`. Only part of it comes from the prototype; log in, sign up, errors, not found and much of the question editor are new drafts.
- Choose a host, then lock down the database and confirm the app's login can't create or drop a table.
- Check what the Philippine Data Privacy Act requires for users under 18.

### No milestone chosen yet

- **Suggested accepted answers:** suggest other ways of writing the correct answer, for the user to add to **Also accept**.
- **Smaller React bundle:** the main script is 545 kB (164 kB zipped), just over Vite's 500 kB warning. Loading some pages only when opened would fix it. Milestone 15 at the latest; Milestone 14's photo reader must load only on its tab.

## Notes for the work ahead

- **Voice and hand-written questions:** they have no `language`, so they're read and heard as English, also when written in Filipino. They don't get the spelling swaps either.
- **Voice on real devices:** if recognizers often write a spoken "B" as "be" or "C" as "see", consider taking those as the letters.
- **`README.md`:** its status line still says Milestones 1 to 6 are done.
- **Breakpoints:** Tailwind's `max-[820px]:` means narrower than 820px. For "820px and narrower" in `docs/05`, write `[@media(width<=820px)]:` (`phone:` already includes 720px).
- **Versions held back:** TypeScript 6.0 (`typescript-eslint` doesn't support 7), `jsdom` 29 (30 and later need a newer Node), and `Microsoft.AspNetCore.*` packages on 10.0.x (11 targets .NET 11).
- **Browser checks:** headless Edge needs focus emulation (`Emulation.setFocusEmulationEnabled`) for the clipboard, and right after a resize it can still show the desktop menu at a phone width; load the page at that width to be sure. It can also mark a page hidden, which stops animations (a result's ring stays near 0%); `Page.bringToFront` fixes that.

## Waiting on Gab

- Milestone 13's check: try real Filipino notes from Araling Panlipunan or Filipino class. Only made-up paragraphs have been used, so expect to tune the patterns.
- Milestone 12's checks with a real microphone: a whole test by voice in Chrome or Edge, Voice in Firefox (read aloud, then type), and no Voice for a guest. An Android phone too, if there's one to try.
- Some choices made while building are marked "not yet seen by Gab" under **Decisions made while building** in `HISTORY.md`.

## This computer

- .NET SDK 10.0.404, Node 24.11.1, `dotnet-ef` 10.0.5 (older than the EF packages, so it prints a warning; `dotnet tool update --global dotnet-ef` clears it).
- PostgreSQL 18.4 runs as a Windows service. `psql` isn't on PATH; it's in `C:\Program Files\PostgreSQL\18\bin\`.
- The local database connection is saved in .NET user secrets as `ConnectionStrings:Default`. The `smartmock` database exists, with the `InitialAccounts`, `BanksAndQuestions`, `Sources` and `Attempts` migrations applied.
- `npm test` fails with "Vitest failed to find the runner" when the path starts with a lowercase `d:`. Use `D:\`. (A `root` setting in `vite.config.ts` didn't fix it.)
- No Docker and no Python.

## How to start the next session

Open a new conversation, switch to Plan mode, and send:

```
Read @PROGRESS.md, then do the next milestone using its prompt in @docs/04-build-guide-claude-code.md. Plan first.
```

At the end of a milestone or step: add its details to `HISTORY.md`, remove the finished work from this file, then commit and push.
