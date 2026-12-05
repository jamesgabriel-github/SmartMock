# SmartMock

SmartMock is a web app for students and reviewers in the Philippines. A user builds a question bank by writing questions by hand or by generating drafts from pasted text, a web page or an uploaded file, or by importing a test paper they already have, edits everything, then takes a mock test from the bank by text or by voice.

We are building **version 1**. The owner is Gab. Plan with Gab before big changes.

## Docs

Read the doc for the area you're working on before you plan. Don't load all of them at once; they're long.

- `docs/README.md`: index, release plan, key decisions
- `docs/05-v1-screens-and-design.md`: **every version 1 screen**, navigation, wording, colors, fonts, motion and phone layout. Read the screen's section before building or changing it.
- `docs/06-v1-api-and-data.md`: **the version 1 API and database**: tables, endpoints, request and response shapes, grading, progress, error codes, rate limits and required tests. Read the endpoints you're touching before planning.
- `docs/04-build-guide-claude-code.md`: Gab's milestones, each with the prompt Gab pastes. Work on one milestone at a time, and don't start the next one's work unless Gab asks.
- `docs/prototypes/v1-ui/`: the clickable prototype Gab chose (`smartmock-v1-play.html`, with its source `app.jsx` and `style.css`). It shows how screens look and behave. Don't copy its code: it keeps data in the browser and grades on the client.
- `docs/01-smartmock-plan.md`: question sources, test modes, voice, stack and the long-term plan. Its Data model section is older than `06`.
- `docs/07-import-a-test.md`: Import a test: the test paper parser (questions, choices, answer key), flags, and reading photos in the browser
- `docs/02-basic-mode-question-generator.md`: the rule-based generator (pipeline, rules, wrong options, scoring, Filipino and Taglish)
- `docs/03-smart-mock-question-generator.md`: the AI generators. **Versions 2 and 3 only. Don't build any of it now.**
- `docs/data/basic-mode/basic-mode-rules.json`: every word list, pattern, weight and limit for basic mode
- `docs/data/basic-mode/generation.schema.json`: the generator's request and result format
- `docs/data/basic-mode/sample-output.json`: expected output for the 3 sample paragraphs in `docs/prototypes/samples.php`
- `docs/prototypes/*.php`: a throwaway PHP prototype of the basic mode rules. Use it to see how the rules behave, not as code to translate line by line.

If the docs disagree, this file wins, then `05` and `06`, then `docs/README.md`, then the other docs, and the prototype comes last. The files in this folder are the source of truth; the claude.ai links in some docs point to older planning copies, so don't fetch them. Some lines in `01-smartmock-plan.md` are older than later decisions. For example, letting users bring their own API key is not planned, and its tables are replaced by the ones in `06`.

## Version 1 scope

- Sign up, log in and log out, with a birthdate at sign-up. Students under 18 can join. The minimum age is 13 and lives in config. Signing in is needed for everything except taking a test from a share code as a guest.
- Banks: create, rename, delete.
- Questions by hand: create, edit, delete.
- Basic mode generation (rules, no AI) from pasted text, a URL, or a .txt, .md, .pdf or .docx upload. Generated questions are saved as drafts that the user reviews.
- Import a test (Gab, 2026-12-04): copy the numbered questions, choices and answer key of an existing test paper from pasted text, a .txt, .md, .pdf or .docx file, photos or a scanned PDF, as drafts. Rules only, no AI. Photos and scanned PDFs are read in the browser. See Importing a test under Product rules.
- Question formats: `objective` (runs as multiple choice or identification), `enumeration`, `trueFalse`.
- Tests: pick a bank, multiple choice or identification, Practice or Exam, the number of questions, shuffle, and an optional timer. Delivery is text or voice.
- A results page with the score and a verdict against a 75% pass mark, each answer marked right or wrong, the correct answer, the explanation (if there is one) and the source excerpt. A Results page lists every finished test.
- Home: a greeting, a big "Start a test" button, tiles (day streak, questions answered in 7 days, average of the last 5 tests, drafts to review), a "Pick up where you left off" card with Quick practice, the 7-day chart and the user's banks.
- Navigation: Home, Banks and Results in the header on desktop, and a bottom tab bar on phones with Home, Banks, Results and Account. See Navigation under Product rules.
- Progress: a day streak and a chart of questions answered on each of the last 7 days on the home page, and an "in a row" counter of correct answers in Practice mode. See Progress under Product rules.
- Sharing a bank by code: the owner turns on sharing and gets a short share code. Anyone with the code can preview the bank and take a test from it. Signed-in users can also save their own copy. See Sharing under Product rules.
- Guests: someone who isn't signed in can enter a share code and take a test from that bank by typing or tapping. Nothing is saved, and that's all a guest can do. See Guests under Product rules.
- Preferences: a Preferences page for signed-in users, opened from the account menu. The only preference in version 1 is the app language: English or Tagalog. See App language under Product rules.
- Question content: English, Filipino and Taglish. Basic mode picks its rules sentence by sentence, and identification answers to Filipino questions also get a few spelling swaps in grading. This is separate from the app language.

**Not in version 1. Don't build these, and don't add packages for them:**

- any AI or LLM call (Smart Mock Lite is v2, Smart Mock is v3)
- payments or subscriptions
- essay questions (v4)
- mixed-mode tests, cloud speech, server-side OCR or AI reading of photos, spaced repetition, export
- shared editing of one bank, sharing with specific users by email or username, public search or a directory of shared banks
- anything else for guests: guest accounts, guest history, keeping a guest result after sign-up, or voice for guests
- badges, points, leaderboards, or streak reminders and notifications
- other app languages, or translating questions, answers or bank names

## Stack

- **Backend:** ASP.NET Core Web API on .NET 10 with controllers, EF Core with PostgreSQL (`Npgsql.EntityFrameworkCore.PostgreSQL`, plus `EFCore.NamingConventions` for snake_case table and column names), ASP.NET Core Identity with cookie login, and Hangfire with PostgreSQL storage (`Hangfire.PostgreSql`) for background jobs. Use the built-in rate limiter and `TimeProvider` (no packages needed).
- **Text extraction:**
  - SmartReader for web pages
  - UglyToad.PdfPig for PDF
  - DocumentFormat.OpenXml for .docx
  - plain reads for .txt and .md
- **Frontend:** React and TypeScript with Vite, plus React Router, TanStack Query and Tailwind CSS.
- **Look:** the design tokens from `docs/05` as CSS variables in `src/SmartMock.Web/src/styles/tokens.css`, mapped into Tailwind. Fonts (Unbounded, Plus Jakarta Sans, JetBrains Mono) are self-hosted `.woff2` files in `src/SmartMock.Web/public/fonts/`, never loaded from Google's CDN. Icons are inline SVG components. Charts, score rings and confetti are plain elements, SVG and canvas. No icon, chart, animation, confetti or font packages.
- **UI text:** our own typed dictionaries, `src/SmartMock.Web/src/i18n/en.ts` and `tl.ts`, with a small `t()` helper. No i18n package. Dates and numbers use `Intl` with `en-PH` or `fil-PH`.
- **Photo reading (Import a test only):** `tesseract.js` with the fast `eng` and the standard `tgl` language data (the fast set has no `tgl`), and `pdfjs-dist` (its legacy build) for PDF pages and scanned PDFs (Gab, 2026-12-04). Self-host the workers, the WebAssembly cores and the language data under `src/SmartMock.Web/public/ocr/`, never a CDN, and load them only on the Import a test tab, when a PDF or photos are added. `scripts/copy-ocr.mjs` copies the workers and cores from `node_modules` (not in Git); the language data in `public/ocr/lang/` is committed with its license.
- **Voice:** the browser's Web Speech API (`speechSynthesis`, `SpeechRecognition`). No server-side speech.
- **Tests:** xUnit for .NET. Vitest and React Testing Library for React.
- **Adding packages:** ask before adding a NuGet or npm package that isn't listed here.

## Project layout

```
README.md                       What SmartMock is and how to run it (Gab, 2026-12-02)
CLAUDE.md
PROGRESS.md                     What's still to be built, for starting a new session
HISTORY.md                      The record of finished milestones; searched only when needed
SmartMock.slnx                  Solution file
src/SmartMock.Api/              ASP.NET Core API; serves the built React app in production
  Controllers/, Contracts/      Endpoints, and one input class per request body
  Data/                         Entities, AppDbContext, OwnedBy (a user's own rows) and Migrations/
  Questions/                    Rules for questions: validation, answer comparison, check_explanation
  Sources/                      Generating drafts: the Hangfire job, its queue and the stored result; imported drafts and results; Web/ downloads pages safely, Reading/ gets the text out of pages and files, and a test paper's lines for the import box
  TestTaking/                   Tests: checking the settings, picking and copying the questions, grading and the "in a row" count; works on objects only, so guest tests can use it
  Progress/                     The day streak, 7-day chart and recent average, worked out from finished tests
  Sharing/                      Share codes, finding a bank by its code, the wrong-code limit, saving copies and guests' tests (in memory)
  Jobs/                         Jobs Hangfire runs by the clock: the daily clean-up, at 03:00 Manila
  Auth/, Config/, Errors/       Sign-in helpers, options classes and rate limits, and error codes with problem details
src/SmartMock.Generation/       Basic mode generator (RuleBasedQuestionGenerator), the test paper parser (Import/) and text cleaning; pure C#, no web or database code
  Rules/                        basic-mode-rules.json (keep it the same as the copy in docs/data), import-rules.json and their classes
  Text/                         Cleaning, sentence splitting, language detection, filters and pointing-back repairs
  Terms/                        Names, dates, numbers, acronyms and key terms across the text
  Detection/                    One class per detection rule (Filipino ones in Filipino/), a reader for each language, question wording, and TextAnalyzer
  Answers/                      Wrong options, made-up years, dates and numbers, accepted answers, and AnswerCompleter
  Selection/                    Picking the best questions, the reasons for skipped sentences, and true or false
src/SmartMock.Web/              React app
  public/fonts/                 Self-hosted fonts and their OFL-*.txt licenses
  public/ocr/                   The photo reader's files: lang/ is committed; tesseract/ and pdf/ are copied in
  scripts/                      copy-ocr.mjs, which does that copying before npm run dev and npm run build
  src/api/                      fetch wrapper (antiforgery header, problem details) and TanStack Query hooks
  src/components/               Shared components: Button, Pill, Field, InlineConfirm, Toast, Ring, icons; AppShell/
  src/pages/                    One folder per screen in docs/05; Bank/Import/reading/ reads photos and scans in the browser
  src/routing/                  The route table and the signed-in and signed-out guards
  src/i18n/                     en.ts, tl.ts and t()
  src/styles/                   tokens.css and global styles
  src/test/                     Vitest setup and a pretend API for whole-app tests
tests/SmartMock.Generation.Tests/
tests/SmartMock.Api.Tests/      Integration tests with WebApplicationFactory, on a throwaway PostgreSQL database
docs/                           Planning docs (read-only unless asked)
```

- **In development:** the Vite dev server proxies `/api` to the API.
- **In production:** the API serves the React build from `wwwroot`, with a fallback to `index.html`. Everything runs on one site, so login cookies just work.

## Commands

Run these from the project root. Keep this list, and Getting started in `README.md`, correct when the setup changes. `dotnet test` needs the local PostgreSQL and the `ConnectionStrings:Default` user secret: the API tests make a `smartmock_test_*` database and drop it afterward. Stop a running API before building.

```
dotnet build
dotnet test
dotnet run --project src/SmartMock.Api     # http://localhost:5080
cd src/SmartMock.Web && npm install        # first time, and after packages change
cd src/SmartMock.Web && npm run dev        # http://localhost:5173; first copies the photo reader's files
cd src/SmartMock.Web && npm test           # Vitest
cd src/SmartMock.Web && npm run lint
cd src/SmartMock.Web && npm run build      # also copies them
dotnet publish src/SmartMock.Api -c Release   # also builds React into wwwroot
dotnet ef migrations add <Name> --project src/SmartMock.Api --output-dir Data/Migrations
dotnet ef database update --project src/SmartMock.Api
```

## Product rules

### Questions

- **One answer, three wrong options.** Each question stores one correct answer, up to 3 wrong options, and accepted alternate answers. Whether it runs as multiple choice or identification is decided when the test starts, not when the question is written. Without 3 wrong options, a question runs as identification even in a multiple-choice test. Enumeration and true-or-false questions always run in their own format.
- **Generated questions are drafts.** They have status `draft` until the user accepts them (`ready`), and only `ready` questions appear in tests. Users can edit everything, including generated questions. Generation only writes the first draft.
- **Origin.** `manual`, `basic` or `imported` in version 1 (`smart` comes later). Keep the source sentence, the rule name and the score with each generated question.
- **Explanations.** The explanation is optional and editable. If the answer changes on a question that has an explanation, set a flag that shows "Check this explanation" until the user saves the explanation again.
- **Status.** Hand-written questions start as `ready`. Editing keeps the status. Users can mark a draft ready, put a ready question back to draft, or mark all drafts in a bank ready at once.

### Generation

- **One shape for every generator.** Generators implement `IQuestionGenerator` and return the `GenerationResult` shape from `generation.schema.json`. Basic mode is `RuleBasedQuestionGenerator`. AI generators will plug in behind the same interface in later versions.
- **Rules come from data.** Basic mode reads its word lists, patterns, weights and limits from `basic-mode-rules.json`, bound to an options class at startup. Don't hard-code them. Use `[GeneratedRegex]` for patterns that are fixed in code.
- **Skipped sentences.** Return them in `skipped` with a reason, and show them to the user.
- **Preview, then save.** A generation run is a Hangfire job that stores its result on the `sources` row. The screen replays which sentences became questions, lists the questions with a tick box each (all ticked), and saves only the ticked ones as drafts. Each run asks for up to `Generation:QuestionsPerRun` questions (default 30). Details are in `docs/06` section 5.3.

### Importing a test

- **One text box** (Gab, 2026-12-04). The tab is a text box the user types or pastes into, or fills from a file or photos. Files go to `POST /api/imports/file-text`, which returns their text (Word numbering rebuilt, bold, underlined or highlighted choices marked with `*` before the letter) and stores nothing. The user checks the text in the box, then Find questions sends only the text. Both calls run in the request; imports have no Hangfire job.
- **Rules, not AI.** `TestPaperParser` in `SmartMock.Generation/Import/` finds numbered questions, lettered choices, parts and the answer key, following `docs/07`. Its word lists come from `import-rules.json`, in English and Filipino. It returns an `ImportResult`, stored on a `sources` row with `purpose = import`, and the user saves the ticked questions as drafts, as with Generate drafts.
- **Missing answers.** A question with no answer is still imported, as a draft with an empty answer and the `noAnswer` flag. It can't be marked Ready until it has an answer; mark-all-ready skips it.
- **Flags.** Problems the user should check are stored in `import_flags` and shown as pills until the question is saved in the editor.
- **Photos stay on the device.** Photos and scanned PDF pages are read in the browser, the user checks the text, and only the text is sent. Never upload the images.
- **See it in the prototype.** The Import a test tab works in the prototype: `Importer` (the tab), `UploadDialog` (the upload popup) and `parseTestPaper` (the rules in JavaScript) in `docs/prototypes/v1-ui/app.jsx`. `docs/05` section 5.6a lists which parts and styles to take, and section 10 what the prototype fakes.

### Tests and grading

- **Practice or Exam.** In Practice mode, show right or wrong, the correct answer and the explanation after each question. In Exam mode, show nothing until the student submits, then show it all on the results page.
- **Grading happens on the server.** Multiple choice is an exact match on the chosen option.
- **How each question runs** is decided when the test starts and saved on the attempt: enumeration and true-or-false keep their format; an objective question runs as multiple choice only in a multiple-choice test and only with exactly 3 wrong options; otherwise it runs as identification.
- **Every attempt keeps a copy.** `attempt_answers` copies the prompt, answer, items, alternates, choices, explanation and excerpt when the test starts. Grading and results read the copy, never the live question.
- **Identification.** Normalise both sides before comparing:
  - lowercase
  - trim, and collapse extra spaces
  - strip accents (`Normalize(FormD)`, then drop the accent marks)
  - count curly apostrophes and double quotes as straight ones
  - ignore one final period

  Other punctuation counts, so "-5" isn't "5". Other ways of writing an answer go in its accepted answers (Gab, 2026-12-02). Then compare against the answer and the accepted alternates, allowing a 1-letter typo for answers of 6 or more letters (Levenshtein distance 1). The wrong, missing or extra character must be a letter or a space, never a digit or punctuation, and only letters count toward the 6 (Gab, 2026-12-02).
- **Filipino spellings** (Gab, 2026-12-04). Only for questions basic mode marked `fil`, answers are also compared after the swaps in `grading.spellingSwaps` of the rules file (such as `tion` to `syon` and `ph` to `f`), so "normalization" matches "normalisasyon". Details are in `docs/06` section 4.2.
- **Enumeration.** Each item counts once, in any order. The question scores the share of items right (2 of 3 is 0.67), and only a full score counts as fully correct.
- **Score and verdict.** The test's score is the sum of the question scores, and the percent is rounded. The pass mark is 75% (`Tests:PassMark` in config). The results page shows Excellent! (90 and up), Passed! (the pass mark and up), Almost there (50 and up) or Keep reviewing. Confetti plays only right after finishing at or above the pass mark.
- **Leaving and timers.** Leave deletes the unfinished attempt. When the timer runs out, the client submits and the attempt is marked as timed out. Unfinished attempts never show in Results or progress, and a daily job deletes them after 24 hours.
- **Voice answers.** A voice answer is a transcript. It goes through the same grading as a typed answer, after the user confirms it.

### Progress

- **Day streak.** The number of days in a row, up to today, on which the user finished at least one test. If they haven't finished one yet today, count back from yesterday, so the streak only resets after a whole day with no test. Days are calendar days in Philippine time (`Asia/Manila`, set in config). Any finished test counts: Practice or Exam, from their own bank or a shared one. Unfinished tests don't count.
- **7-day chart.** The number of questions answered on each of the last 7 days, today included, from finished tests, plus the total for those 7 days. A day with nothing shows an empty bar.
- **In a row.** In Practice mode, the test shows how many questions in a row the student has got fully right, starting from 2. A wrong answer, or an enumeration that's only partly right, resets it to 0. The attempt keeps the longest run in `best_run`, and the results page shows it when it's 2 or more. Exam mode has no counter, because nothing is marked until the end. Guests see the counter and their best run on the results page, but nothing is saved.
- **Worked out, not stored.** The streak and the chart are computed from the user's own finished attempts when the home page asks for them (`GET /api/me/progress`). Don't keep them in separate tables. Only the user sees their own progress.

### Navigation

- **Desktop (wider than 720px):** a sticky header with the logo, Home, Banks and Results (the current one as a solid pill; Banks shows a badge with the number of drafts), and the avatar menu (name, email, age, Preferences, Log out). No "Start a test" in the header (Gab, 2026-12-01).
- **Phone (720px and narrower):** the header shows only the logo. A bottom tab bar has Home, Banks, Results and Account. No Start test button in the tab bar either (Gab, 2026-12-02).
- **Start a test** (Home's big button and the Results page button) opens setup for the current bank on a bank page, else the bank of the latest test, else the first bank with Ready questions.
- **Focus mode:** while taking a test, the navigation and tab bar are hidden. The test's own Leave button is the way out.
- **Routes** are listed in `docs/05` section 4.

### Screens and design

- Build each screen as described in `docs/05`: same content, order, wording and states. Use the prototype to see it working.
- Use the tokens, never raw hex values. Each bank keeps its highlighter `hue` (0 to 4) from creation, and its pages, test sheet and results use it.
- Confirm deletes, Leave, Submit exam and Turn off sharing with the inline confirm component. Never use `window.confirm` or `alert`.
- Every animation stops under `prefers-reduced-motion`. Every page works at 360px wide with no sideways scrolling, in light and dark.

### App language

- **Two languages.** English (`en`, the default) and Tagalog (`tl`). The user picks one on the Preferences page. It's saved on the account (`users.language`) through `GET` and `PUT /api/me/preferences`, so it follows them to every device, and the app switches right away without a reload. The server accepts only `en` or `tl`.
- **Interface only.** The language changes buttons, menus, labels, messages, page titles and date formats. It never translates questions, answers, explanations, bank names or anything else a user wrote, and it doesn't change the generator or the grader. Basic mode picks its rules from the language of the notes themselves.
- **Voice follows the question.** Reading aloud and listening use the question's language, not the app language.
- **Every string in both languages.** All UI text comes from `en.ts` and `tl.ts`, never typed straight into a component. `tl.ts` must have every key that `en.ts` has, checked by TypeScript and a test. Gab reviews the Tagalog wording before launch.
- **Server messages.** The API returns an error code (for example `bank_name_required`) in its problem details, not a sentence. The React app shows the text for that code in the user's language.
- **Signed out.** The log in, sign up and guest pages use the browser's language (Tagalog if it starts with `fil` or `tl`, otherwise English), with an English or Tagalog switch kept in the browser only. After log in, the account's setting wins.

### Sharing

- **Code, then test or copy.** Banks are shared by a short code, not a full URL (Gab, 2026-12-02). The owner turns on sharing for a bank and gets a share code to give classmates. Anyone with the code types it into the share box (on the start page, or on Question banks when signed in) to preview the bank and take a test from its `ready` questions, signed in or not. Signed-in users can also save a copy. Nobody but the owner can ever change the original.
- **The link is a shortcut.** `/s/{code}` opens the same preview, and the share panel offers it as a secondary **Copy link** for group chats. The code is the main way to share.
- **Tests from a shared bank.** A signed-in user's test from a shared bank is saved in their own history like any other attempt, with the share code. Like every attempt, it keeps its own copy of each question, so the result still reads correctly if the owner later edits the bank, deletes it or turns sharing off.
- **The code.** Exactly 8 characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (no 0, O, 1 or I, so it's easy to read aloud and type), made by a cryptographically secure generator, unique, and not derived from the bank id. Store it without a dash and show it as `XXXX-XXXX`. The share box accepts any letter case, spaces, the dash, or a pasted link that ends in a code (anything from `?` or `#` on is ignored; Gab, 2026-12-03), and normalizes it before calling the API; the server normalizes too. The owner can turn sharing off, or make a new code, which stops the old one right away. People type codes by hand, so keep the rate limits and the wrong-code limit on the share endpoints (see Security rules).
- **Sharing ends by itself** (Gab, 2026-12-02). A code works for 30 days (`Sharing:DaysOn`) from when it was made, so a code passed around a group chat doesn't keep working forever. The owner can press **Keep sharing** to make it last 30 days from today, with the same code. When the time is up, the code stops working at once and the bank shows sharing as off. Turning it on again makes a new code.
- **What the preview shows.** The bank name, the owner's display name (first name only), the number of questions by format, and the question prompts. It never shows answers, wrong options, explanations, drafts, the owner's email or birthdate, sources, or attempts.
- **What a copy holds.** Only `ready` questions, copied into a new bank owned by the person saving it, with status `ready` and every field (answer, wrong options, alternates, explanation, source excerpt). The copy keeps `copiedFromBankId` and the owner's display name for a "Copy of ..." label. After that it's an ordinary bank: editing either one never changes the other, and turning sharing off doesn't touch copies already saved.
- **Counting.** Store how many times a bank was copied. Don't store or show who copied it.

### Guests

- **What a guest can do.** Opening `/s/{code}` while signed out goes straight to the preview, not to the login page. From there a guest can take a test from the bank's `ready` questions with the usual settings (multiple choice or identification, Practice or Exam, number of questions, shuffle, timer). The login page also has a box where a guest types a share code.
- **What a guest can't do.** Create or edit banks and questions, generate drafts, save a copy, see a test history, or use voice. The Voice option is hidden for guests and the server only starts guest tests with text delivery. Every endpoint outside the share ones below still needs a signed-in user.
- **No age check, nothing personal.** Guests aren't asked for a name, email or birthdate (Gab, 2026-12-01), and nothing that identifies a guest is stored. The age check stays at sign-up.
- **Guest tests aren't saved.** The server keeps a guest test in memory (`IMemoryCache`), never in the database, under a random id from a cryptographically secure generator. It holds a copy of the questions picked (like `attempt_answers`), the settings and the answers checked so far, and expires 2 hours after it starts. Cap how many guest tests can be open at once.
- **Grading is the same.** Guest answers go through the same grader on the server. In Practice mode the server returns right or wrong, the correct answer and the explanation only after each answer is checked. In Exam mode it returns them only after the guest submits.
- **Sharing turned off.** Turning sharing off, making a new code, or sharing ending after 30 days ends guest tests in progress for the old code: the next call returns 404.
- **After the test.** The results page says the result isn't saved and offers sign-up or log in. The guest result isn't carried over to a new account.

## Security rules

- **Secrets.**
  - No secrets in code, `appsettings.json`, the React app or Git.
  - Use `dotnet user-secrets` locally and environment variables in production.
  - Never print or log a connection string.
- **Users see only their own data.**
  - Every query is scoped to the signed-in user. Another user's bank, question, source or attempt returns 404. Add a test for this on each new endpoint.
  - The user's id comes only from the login cookie, never from the URL, the query string or the request body (Gab, 2026-12-02).
  - Each request body is its own input class with only the fields that endpoint accepts. Never bind a request to an EF entity, so an extra `userId`, `id`, `shareCode` or `copiesCount` in the JSON is ignored.
  - Bank and question ids are plain numbers (12, 13, 14…), so one missing filter would let a signed-in user step through other people's banks. Load a user's rows through one shared helper (see Conventions in `docs/06`) instead of writing the filter by hand in each endpoint.
- **Database queries** (Gab, 2026-12-02). Use EF Core LINQ, which sends every value to PostgreSQL as a parameter. If raw SQL is ever needed, use `FromSql` or `ExecuteSql` with an interpolated string, which EF also turns into parameters. Never build SQL by joining or formatting strings, and never pass anything a user typed to `FromSqlRaw` or `ExecuteSqlRaw`.
- **Database access** (Gab, 2026-12-02). Details are in section 11 of `docs/06`.
  - In production the database accepts connections only from the app's server, never from the whole internet.
  - The app connects with its own limited login that can only read and write rows in SmartMock's tables. It isn't the `postgres` superuser or the database owner, and it can't create, change or drop tables.
  - Migrations run in the deploy step with a separate owner login, never from the app when it starts in production.
  - Locally, one login is fine.
- **The one exception is a share code.** These endpoints check the share code instead of the owner, and return 404 for an unknown, turned-off, replaced or ended code:
  - `GET /api/shared/{code}`: the preview, with only the fields listed under Sharing. Works without signing in.
  - `POST /api/shared/{code}/tests`: starts a test from the bank's `ready` questions. Works without signing in. A signed-in user gets a normal attempt; a guest gets a guest test id.
  - `POST /api/shared/{code}/guest-tests/{id}/check` (check one Practice answer) and `POST /api/shared/{code}/guest-tests/{id}/submit`: work without signing in, and only reach that one guest test.
  - `POST /api/shared/{code}/copy`: needs a signed-in user.

  Rate-limit all of them per IP address, and per user when signed in, so codes can't be guessed and guests can't flood the server. Antiforgery protection applies to these POSTs too.

  **Wrong-code limit** (Gab, 2026-12-02). After 20 wrong codes in an hour, block share-code lookups for an hour: every share endpoint returns 429 `share_tries_used`, even for a right code, so a guesser can't keep probing. Count by account when signed in and by IP address when signed out, in memory only. A guest test that's already open keeps working. The numbers and the details are in section 4.4 of `docs/06`.

  Test that a turned-off, replaced or ended code returns 404 (also for a guest test already started), that the 21st wrong code is blocked, that the preview never contains answers, that a guest test never returns an answer before it's checked or submitted, and that a signed-out request to any other endpoint returns 401.
- **Cookies.** HttpOnly, Secure, SameSite=Lax. Use antiforgery protection on POST, PUT, PATCH and DELETE. In Development only, Secure follows the request, because Vite and the API talk plain HTTP (Gab, 2026-12-02). The readable `XSRF-TOKEN` cookie is the one that isn't HttpOnly.
- **URL import.** The user gives the URL of a public web page, and the server downloads it.
  - Allow only `http` and `https`.
  - Resolve DNS and refuse loopback, private, link-local and other internal addresses. Check again on every redirect.
  - Allow at most 5 redirects and a 10-second timeout, and download at most 5 MB.
- **Uploads.**
  - Accept only .txt, .md, .pdf and .docx, checked by content as well as by extension, for Generate drafts and Import a test alike. Photos are never uploaded.
  - Allow up to 10 MB per file.
  - Extract the text, save it to the `sources` row, and don't keep the file in `wwwroot`. A file sent to Import a test is read in memory only and never written to disk.
- **Logging.** Log a source's id and a hash of its text, never the full text.
- **Personal data.** Store the birthdate of people who sign up. Store nothing about guests; rate limiting and the wrong-code limit keep IP addresses in memory only, and logs never include them. Don't send personal data to any outside service.

## How to work here

- **Plan first.** For anything bigger than a one-sentence change, show a plan and wait for approval.
- **Read the spec for the part you touch.** For a screen, its section in `docs/05` (and try it in the prototype). For an endpoint or table, `docs/06`. If the spec is unclear or seems wrong, ask Gab instead of guessing, and say what the prototype does.
- **Both languages.** Any new or changed UI text goes into `en.ts` and `tl.ts` in the same change.
- **Tests come with every change.** Run `dotnet test`, and `npm test` when React changed, before saying a task is done. If something fails, say so and show the failure.
- **Small steps.** Keep each change small enough to review. Commit only when Gab asks. Never force-push, never commit secrets, and never edit a migration that has already been applied.
- **Keep this file correct.** Update it when a command, package or convention changes, and update `README.md` when the setup steps or the stack change.
- **Progress file.** Gab starts a new conversation for each milestone. Read `PROGRESS.md` at the start. It holds only what's still to be done.
- **History file** (Gab, 2026-12-04). `HISTORY.md` is the record of finished milestones: what exists, helpers to reuse, checks, known problems and decisions. Don't read it at the start or load it whole. Search it when you're changing something an earlier milestone built, looking for a helper to reuse, or checking why a decision was made. When a milestone or step is finished, add its details to `HISTORY.md` and remove the finished work from `PROGRESS.md`. Never put secrets in either file.
- **Commit message for each milestone.** When a milestone (or a numbered step of one) is finished, its tests pass and `PROGRESS.md` and `HISTORY.md` are updated, write a commit message for it and show it to Gab. Don't commit: Gab commits and pushes. The first line names the change and ends with the milestone, such as `Add banks and the question editor (Milestone 4)`. After a blank line, list what changed in short bullets, wrapped at about 72 characters, like the earlier commits in `git log`. Base it on `git status` and `git diff`, and say if anything shouldn't be committed.
