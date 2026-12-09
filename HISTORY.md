# Build history

The record of finished milestones. **Don't read this at the start of a session**, and don't read the whole file. Search it when you're changing something an earlier milestone built, looking for a helper to reuse, or checking why a decision was made. What's left to build is in `PROGRESS.md`.

Add a milestone or step here when it's finished: its row in the table, its notes under **What exists**, and any decisions under **Decisions made while building**.

Never put passwords, connection strings or other secrets in this file. It goes to GitHub.

## Where to look

Search for the heading `### Milestone N`. Most milestones have two: one under **What exists** and one under **Decisions made while building**.

| Area | Milestone |
| --- | --- |
| Project skeleton, design tokens, shared components | 1 |
| Database, accounts, app shell, API test helpers | 2 |
| Preferences, app language, error text | 3 |
| Banks, questions, the question editor, ownership helpers | 4 |
| Basic mode generator | 5, and "Basic mode rules" under decisions |
| Sources, Hangfire job, web and file reading, uploads, rate limits | 6 |
| Reviewing drafts | 7 |
| Test setup, test runner, grading, results, clean-up job | 8, and "Grading and punctuation" under decisions |
| Home, progress, streak, chart, "in a row" | 9 |
| Sharing by code, the classmate's pages | 10 |
| Guests | 11 |
| Voice | 12 |
| Filipino and Taglish, spelling swaps | 13 |
| Import a test: the test paper parser, file readers for the box, the endpoints, the tab, the upload popup | 14 |

## Milestones finished

| # | Milestone | Status |
| --- | --- | --- |
| 1 | Project skeleton and design tokens | Done |
| 2 | Database, accounts and the app shell | Done |
| 3 | Preferences and app language | Done |
| 4 | Banks and the question editor | Done |
| 5 | Basic mode generator (logic only) | Done |
| 6 | Generate drafts from text, a web page or a file | Done |
| 7 | Review drafts | Done |
| 8 | Taking tests and results | Done |
| 9 | Home, streak, 7-day chart and "in a row" | Done |
| 10 | Share a bank by code | Done |
| 11 | Guests take a test from a share code | Done |
| 12 | Voice | Done |
| 13 | Filipino and Taglish | Done |
| 14 | Import a test | Done; Gab's check with real papers still to do |

## What exists

### Milestone 1

- `SmartMock.slnx` with the API (`GET /api/health`), an empty `SmartMock.Generation` library and two xUnit projects.
- `dotnet publish` builds React into the API's `wwwroot`. The API falls back to `index.html`, and unknown `/api` paths return 404.
- React app: `tokens.css`, self-hosted fonts, and `Button`, `Pill`, `Field`, `InlineConfirm`, `Toast`, `Ring` and the icons in `src/components/`. They take their text through props.

### Milestone 2

- **Database:** `Data/AppDbContext` (Identity without roles; tables `users`, `user_claims`, `user_logins`, `user_tokens`), migrations in `Data/Migrations/`.
- **API:** `GET /api/auth/antiforgery`, `POST /api/auth/register`, `login`, `logout`, `GET /api/me`. Controllers need sign-in unless marked `[AllowAnonymous]`, and a test lists the open ones.
- **Helpers to reuse:** `User.GetUserId()`, `ApiProblems` and `ErrorCodes` (add codes as endpoints need them), `AppCalendar.Today()` (the day in Manila).
- **API tests:** `Support/DatabaseFixture` (put database tests in `[Collection(DatabaseCollection.Name)]`) and `Support/ApiClient` (cookies and antiforgery).
- **React:** log in and sign up (desktop page, phone start page with a bottom panel), the app shell, route guards in `src/routing/`, placeholder Home, Banks and Results, a not-found page. `useToast()` shows a toast from anywhere. `src/test/app.tsx` renders the whole app against a pretend API.
- The temporary skeleton page is gone.
- Tests at the end: 51 .NET and 61 Vitest, all passing; lint and build clean. `dotnet test` says "No test is available" for the generator tests until Milestone 5.
- Checked in headless Edge: sign up, refresh, log out, the phone panel (Escape, ×, tap outside, focus back), the start page fitting 360 × 640, 375 × 667, 390 × 664 and 412 × 915, no sideways scrolling, light and dark. Not tried on a real phone.

### Milestone 3

- **API:** `GET` and `PUT /api/me/preferences`. No migration.
- **Text:** all UI text is in `src/i18n/en.ts` and `tl.ts` (flat keys such as `nav.home`). Components call `useT()`, or `useLanguage()` for the language too. `translate(language, key)` gives one particular language. `LanguageProvider` takes the account's language when signed in, otherwise the switch's choice (`localStorage`) or the browser's, and sets `<html lang>`.
- **Errors:** `errorCode(error, fields)` and `errorText(t, code)` in `src/api/errorText.ts`. Add each new code to both dictionaries as `errors.<code>`.
- **React:** the Preferences page, **Preferences** in the account menu, `LanguageSwitch` on log in, sign up and the signed-out not-found page, `putJson`, and `src/api/preferences.ts`.
- **Fixed:** the phone toast overlapped the tab bar, because the rule in `global.css` lost to a Tailwind utility.
- Tests at the end: 65 .NET and 154 Vitest, all passing; lint and build clean.
- Checked in headless Edge on a temporary database: Tagalog header and tab bar without a reload, another browser logging in to Tagalog, the start page fitting 360 × 640, 375 × 667, 390 × 664 and 412 × 915 in both languages, the Tagalog header at 721px, no sideways scrolling at 360 to 561px. Not tried on a real phone.

### Milestone 4

- **Database:** tables `banks` (all of `docs/06`, share columns unused until Milestone 10) and `questions` (no `source_id` yet). Enums are stored as their camelCase text through `Data/EnumTextConverter`.
- **API:** every endpoint in `docs/06` section 5.2, including `?status=`, `PATCH .../status` and `mark-all-ready`. `bestPercent` is null, `isShared` false and `share` null until their milestones.
- **Helpers to reuse:** `db.Banks.OwnedBy(userId)` and `db.Questions.OwnedBy(userId)` (`Data/Ownership.cs`), `ApiProblems.NotFound`, and the rules in `Questions/` (`QuestionValidator`, `AnswerText`, `ExplanationCheck`, `InputText`).
- **API tests:** `Support/Banks.cs` signs users up and makes banks and questions.
- **React:** Question banks (`pages/Banks/`) and the bank page with the question editor (`pages/Bank/`, route `/banks/:bankId`), `api/banks.ts`, `api/questions.ts`, `useErrorToast`, and `Crumb`, `Count`, `Excerpt` and `LoadError`. A 4xx answer isn't retried. `src/test/banks.ts` is the pretend banks API.
- **Fixed:** a Milestone 2 test checked focus a moment too early and sometimes failed (`AuthPage.test.tsx`).
- Tests at the end: 125 .NET and 271 Vitest, all passing; lint and build clean.
- Checked in headless Edge on a temporary database: the milestone's check list, and no sideways scrolling or clipped cards at 360, 390, 412, 721 and 1280px in both languages, light and dark. Not tried on a real phone.

### Milestone 5

- **Generator:** `RuleBasedQuestionGenerator(BasicModeRules, TimeProvider)` in `src/SmartMock.Generation`. It cleans and splits the text, runs the rules (`TextAnalyzer`), adds wrong options and accepted answers (`AnswerCompleter`), picks the best (`QuestionRanker`) and makes true or false (`TrueFalseMaker`). It keeps nothing between runs. It isn't registered in the API yet.
- **Rules:** new keys in both copies of `basic-mode-rules.json`, such as `limits`, `trueFalse` and `scoring.maxQuestionCount`. A test checks the copies match.
- **Samples:** all 17 expected questions and the skipped sentences match `sample-output.json`. Only the stats differ: timing, and 15 candidates against 13 (biology) and 17 against 15 (databases), because the C# also finds a key term after a capital "The" or "A".
- **Fixed:** the question editor split **Also accept** at every comma, so "20,000,000" became "20", "000" and "000". A comma inside a number no longer separates (`pages/Bank/questionForm.ts`, also written into `docs/05`).
- Tests at the end: 287 generator, 125 API and 280 Vitest tests, all passing; .NET build with no warnings; lint and React build clean.
- A 100,000-character made-up text takes about 2 seconds.

Seen on made-up notes, not fixed:

- Name options mix every kind of name: "What is the largest ocean on the planet?" offers a war, "Earth" and "Random Access Memory".
- Number options come from unrelated facts ("A leaf has _____ sides" offers 206 and 12). "%" and "percent" count as different units.
- The singular and plural rule saves the odd wrong alternate ("gas" gives "ga").
- A list that doesn't start with "The" ("Precipitation includes rain, snow, sleet, and hail.") makes no enumeration.
- A two-word key term can swallow a verb ("plants need") or cut a longer term ("central processing"). A fuller common-words list would help only a little.
- "Mount Apo" is taken for a person ("Who is the highest mountain…?"). "Mount" isn't among the words that mark a name as not a person.
- Both halves of an acronym pair can be wrong options together ("Central Processing Unit" and "CPU").

Gab, 2026-12-02: don't add more generator rules for the last two. Users fix such questions by editing them.

### Milestone 6

- **Database:** table `sources` and `questions.source_id` (migration `Sources`). Hangfire makes its own `hangfire` schema when the app first starts.
- **API:** the endpoints in `docs/06` section 5.3, and the `generate` rate limit (20 an hour per user, `RateLimits:Generate`).
- **Reading sources** (`src/SmartMock.Api/Sources/`): `Web/` downloads a page and refuses internal addresses (checked on every redirect and again when connecting). `Reading/` checks files by content and gets the text out of .txt, .md, .pdf, .docx and web pages. `GenerateFromSourceJob` runs it on Hangfire and doesn't retry. A new job error or reader goes here.
- **Helpers to reuse:** `RateLimitPolicies` for later rate limits, `db.Sources.OwnedBy(userId)`, `postForm`, and `ruleLabel` and `skipLabel` in `pages/Bank/labels.ts`.
- **Tests:** `Support/FakeWeb.cs` (no test touches the internet), `Support/Documents.cs` (makes PDFs, .docx files and pages), `Support/Runs.cs` (starts and runs generation jobs). The test fixture turns the Hangfire server off, except in `HangfireTests`. In React, `src/test/sources.ts` pretends runs, and `setReducedMotion` is in `src/test/screen.ts`.
- **React:** the bank page has the Questions and Generate drafts tabs (`?tab=generate`), and `pages/Bank/Generate/` holds the form, the scan and the result.
- Tests at the end: 287 generator, 273 API and 401 Vitest tests, all passing; .NET build with no warnings; lint and React build clean.
- Checked in headless Edge on a temporary database with the real Hangfire server: a Wikipedia article, a PDF, a .docx, a .md, a PDF with only a picture, a wrong file renamed to .pdf, a file over 10 MB, five internal addresses, saving ticked drafts, and no sideways scrolling at 360, 390, 412, 721 and 1280px in both languages, light and dark. The files were made for the check, not real class notes. Not tried on a real phone.
- **Fixed during the check:** a web page's "See also", reference, further reading and external link lists were read as article text (about 30,000 of 78,000 characters on Wikipedia's Photosynthesis). They're now left out (`Reading/ArticleText.cs`). On phones, a strip of the list showed above the pinned **Save** bar.

Seen, not fixed:

- Leaving the Generate drafts tab forgets a result that wasn't saved, as the prototype does.
- A long article lists hundreds of skipped sentences (310 for the Wikipedia article).
- Generator: "What is Such a combination of proteins called?" comes from a sentence that starts with "Such".

### Milestone 7

- **No API or database change.** The status, mark-all-ready and filter endpoints came with Milestone 4.
- **React:** the Questions tab is now `pages/Bank/QuestionsTab.tsx`, with the All, Drafts and Ready filter (`?filter=`), Mark all drafts ready, draft cards, Mark ready and Back to draft, and the "Generated · rule · score" pill (`originLabel` in `pages/Bank/labels.ts`). The drafts badge is on Banks in the header and tab bar (`useDraftCount` in `api/banks.ts`, so the shell now loads the bank list). `Tabs` takes `pressed` for a filter, and `Pill` takes `wrap`.
- Tests at the end: 287 generator, 273 API and 444 Vitest tests, all passing; .NET build with no warnings; lint and React build clean.
- Checked in headless Edge on a temporary database: the milestone's check list on drafts generated from Wikipedia's Photosynthesis, and no sideways scrolling or clipped cards at 360, 390, 412, 721 and 1280px in both languages, light and dark. Not tried on a real phone.

Seen on that article, not fixed:

- "The term photosynthesis usually refers to…" gives the answer "term photosynthesis usually".
- A sentence starting "Such archaeal photosynthesis…" became a question with the rule Person and the answer "Purple Earth".

### Milestone 8

#### Step 1: setup (done)

- **Database:** tables `attempts` and `attempt_answers` (migration `Attempts`). `share_code` is unused until Milestone 10, and `best_run` until Milestone 9.
- **API:** `POST /api/attempts` and the `Tests` config section (`TestOptions`, not read yet). The rules are in `src/SmartMock.Api/TestTaking/` (`TestSettings`, `TestBuilder`), which doesn't depend on the bank being the user's own, so shared and guest tests can reuse it. `db.Attempts.OwnedBy(userId)`. `Test` has the new field `secondsLeft`; its items' `check` is always null so far.
- **React:** `/test/new` (`pages/TestSetup/`), **Take a test** on bank cards and the bank band, `ChoiceCards`, `api/attempts.ts`, and `errorText` and `useErrorToast` take vars (for `{max}`). `/test/:attemptId` is a placeholder (`pages/TakeTest/`, key `test.placeholder`) to be replaced.
- **Tests:** `StartTestTests.cs`, `Support/Attempts.cs` and `TestSetupPage.test.tsx`. At the end: 287 generator, 296 API and 496 Vitest tests, all passing; .NET build with no warnings; lint and React build clean. Not yet checked in a browser.
- Without shuffle, questions saved from one generation run (same `created_at`) come in the order of the text.

#### Step 2: runner (done)

- **API:** `GET /api/attempts/{id}/test`, `POST .../check`, `POST .../submit` and `DELETE /api/attempts/{id}`. Check, submit and Leave lock the attempt's row, so they never overlap. No migration. `Test` has the new field `bankId`.
- **Submit returns only `{ id }` for now** (`SubmitResponse`). Step 3 turns it into `Result`.
- **Grading** (`TestTaking/`): `AnswerNormalizer`, `Grader` and `TestMarking` (check and submit). They work on `Attempt` and `AttemptAnswer` objects only, so guest tests can use them.
- **React:** `pages/TakeTest/` (`TakeTestPage` loads the test and gives `Runner` a `TestAdapter` of check, submit and leave, which guests can replace). `AppShell focus` hides the navigation. `/results/:attemptId` is a placeholder (`pages/Result/`, keys `result.*`) to be replaced. Submitting calls `testFinished` and replaces the history entry.
- **Tests:** `GradingTests.cs`, `RunTestTests.cs` and `TakeTestPage.test.tsx`. At the end: 287 generator, 393 API and 575 Vitest tests, all passing; .NET build with no warnings; lint and React build clean.
- Checked in headless Edge on a temporary database: a Practice test from setup with all four answer types, a refresh in the middle, an Exam in Tagalog, the timer running out (the page's clock moved forward), Leave, and no sideways scrolling at 360, 390, 412, 721 and 1280px with 4 and 50 questions, also with the sheet held at the start of its slide and shake. Screenshots looked at in light and dark, not every screen in both. Not tried on a real phone.

#### Step 3: results page (done)

- **API:** `GET /api/attempts/{id}`, and submit returns the same `ResultResponse` (built from an `Attempt` object, so guest tests can use it). `Grader.VerdictFor`. Banks now send `bestPercent`. No migration.
- **React:** `pages/Result/`, `components/Confetti.tsx`, `i18n/dates.ts` (`manilaDate`, `daysAgo`, `agoText`) and `useResult`. Submit stores the result with `keepResult`, which also marks it as just finished (in memory), so confetti plays once.
- **Tests:** `ResultTests.cs`, `ResultPage.test.tsx`, `dates.test.ts` and `src/test/results.ts`. At the end: 287 generator, 414 API and 629 Vitest tests, all passing; .NET build with no warnings; lint and React build clean.
- Checked in headless Edge on a temporary database: confetti after passing and not after a reload, a deleted bank, and no sideways scrolling at 360, 390, 412, 721 and 1280px in both languages, light and dark ("Napakahusay!" stays on one line at 360px). Screenshots looked at for some of these, not all. Not tried on a real phone.

#### Step 4: history and clean-up (done)

- **API:** `GET /api/attempts?before=&limit=`. No migration. `Jobs/CleanUpJob` deletes tests left unfinished for 24 hours and sources unsaved for 7 days; `Jobs/ScheduledJobs` schedules it for 03:00 Manila, only where the job server runs (`RunsJobs()`).
- **React:** `pages/Results/` (the history with Show more), `pages/TestSetup/useStartATest.ts` (**Start a test**, for Home too), `useHistory` and `readLatestBankId` in `api/attempts.ts`, `banksQuery`, and `timeText` in `i18n/dates.ts`.
- **Tests:** `HistoryTests.cs`, `CleanUpTests.cs`, one more in `HangfireTests.cs`, `ResultsPage.test.tsx` and `src/test/results.ts` (`aRow`, `aPage`). At the end: 287 generator, 437 API and 652 Vitest tests, all passing; .NET build with no warnings; lint and React build clean.
- Checked in headless Edge on a temporary database: the milestone's check list (the 5-minute timer by moving the page's clock forward), Results newest first, Start a test, Show more with 25 tests, the clean-up triggered from the Hangfire dashboard, and no sideways scrolling, clipping or tap targets under 44px on Results at 360, 390, 412, 721 and 1280px in both languages, light and dark. Screenshots looked at for some of these, not all. Not tried on a real phone.

### Milestone 9

#### Step 1: API (done)

- **API:** `GET /api/me/progress` (`Controllers/ProgressController`, worked out by `Progress/ProgressBuilder`). `AppCalendar.DayOf` gives the Manila day of a moment. No migration.
- **In a row:** `TestTaking/AnswerRuns` walks the checked answers in the order checked (the position settles a tie). Check and `Test` now send the real `inARow` and `bestRun`, and submit saves `best_run` (Practice only; 0 with nothing checked).
- **Tests:** `ProgressTests.cs`, `InARowTests.cs` and `Support/SetClock.cs`, a clock a test can set to a Manila time. Moving it more than 14 days past a log in ends the login. At the end: 287 generator and 460 API tests, all passing; .NET build with no warnings. React wasn't changed.

#### Step 2: Home, counter and results chip (done)

- **No API or database change.**
- **React:** `pages/Home/` (Hello, Tiles, ContinueCard, WeekChart, YourBanks), `api/progress.ts`, `pages/TestSetup/useBeginTest.ts` (starts a test and opens it, for setup and Quick practice), the "in a row" counter in the runner and the "best run" chip on a result. `Figures` moved to `components/`. `i18n/dates.ts` has `manilaHour`, `dayText` and `weekdayText`.
- **Tests:** `HomePage.test.tsx`, `src/test/progress.ts`, and more in the runner, result and date tests. `homeHeading` in `src/test/app.tsx` finds Home. At the end: 287 generator, 460 API and 731 Vitest tests, all passing; .NET build with no warnings; lint clean; the React build passes with a chunk size warning (see the notes below).
- Checked in headless Edge on a temporary database: the milestone's check list (Quick practice from 12 Ready questions, three in a row then a wrong one, a refresh in the middle, the streak and today's bar after the test), the result's chip, Start a test and the drafts tile, and no sideways scrolling or clipping on Home, the runner and a result at 360, 390, 412, 721 and 1280px, light and dark (Home and the result in both languages, the runner mostly in English), with tap targets of at least 44px on phones and no console errors. Screenshots looked at for some of these, not all. Not tried on a real phone.
- **Fixed during the check:** at 360px the counter pushed **Leave** onto a line of its own, and "Ngayon", wider than its chart column, pushed that day's bar aside. It now spills evenly on both sides.

### Milestone 10

Plan approved by Gab (2026-12-03), in three steps, stopping after each. All share endpoints and `/s/...` pages need sign-in until Milestone 11.

#### Step 1: API (done)

- **No migration or new package.** The share columns and `attempts.share_code` were already there.
- **API:** the endpoints in `docs/06` section 5.5 except the two guest ones (`Controllers/ShareController` for the owner, `SharedController` for a code). `isShared` and `share` are real on the bank endpoints. `Test` has the new field `shareCode`. The `shared-read`, `shared-start` and `copy` rate limits, the `Sharing` config section, and the clean-up step that turns off ended shares.
- **Helpers to reuse** (`src/SmartMock.Api/Sharing/`): `SharedBankFinder` (every share endpoint finds its bank through it, with the wrong-code limit), `ShareCode.Read`, `db.Banks.Shared(now)`, `WrongCodeLimit`, `BankCopier`. `Auth/Caller.Of` names who is calling. `TestBuilder.Start` builds an attempt from any bank.
- **Text:** the five new error codes are in `en.ts` and `tl.ts` (new Tagalog drafts).
- **Tests:** `SharingTests.cs`, `SharedBankTests.cs`, `ShareLimitTests.cs`, `ShareCodeTests.cs`, one more in `CleanUpTests.cs`, and `Support/Shares.cs`. At the end: 287 generator, 525 API and 736 Vitest tests, all passing; .NET build with no warnings; lint clean; the React build passes with the chunk size warning.

#### Step 2: React, the owner's side (done)

- **No API or database change.**
- **React:** **Share** on the bank band and the share panel (`pages/Bank/Share/`), **Got a code from a classmate?** beside New bank (`pages/Banks/OpenSharedForm.tsx`), and the "Shared by code" and "Copy of" pills on bank cards. `api/sharing.ts` has the owner's calls and `SHARE_DAYS` (30, for words and dates; the server's `Sharing:DaysOn` decides).
- **Helpers to reuse:** `components/CodeForm.tsx` (the code field with its button) and `components/shareCode.ts` (`typedCode`, `readCode`, `formatCode`), `components/Filled.tsx` (elements inside a translated sentence), `shortDateText` and `daysUntil` in `i18n/dates.ts`. The pretend API takes `shares` (`aShare` in `src/test/banks.ts`).
- **Open** on the code field goes to `/s/{code}`, which shows not found until step 3.
- **Tests:** `SharePanel.test.tsx`, `OpenSharedForm.test.tsx`, `shareCode.test.ts` and one more in `BanksPage.test.tsx`. At the end: 287 generator, 525 API and 836 Vitest tests, all passing; lint clean; the React build passes with the chunk size warning.
- Checked in headless Edge on a temporary database: the code field, the panel off, on, ending in 2 days and over (end dates set in the database), Copy code and Copy link (also refused), Keep sharing, a new code, turning off, the pills, and no sideways scrolling, clipping or tap targets under 44px on phones on Question banks and the panel at 360, 390, 412, 721, 820 and 1280px, light and dark (English, and Tagalog for most states). Screenshots looked at for some of these, not all. Not tried on a real phone.

#### Step 3: React, the classmate's side (done)

- **No API or database change, and no new package.**
- **React:** `pages/Shared/` (the preview at `/s/:code` and the two failure pages), `/s/:code/test/new` (`pages/TestSetup/SharedSetupPage.tsx`), Banks highlighted on the preview, and Leave and the result's crumb and buttons going back to the shared bank when there's a `shareCode` (`pages/Result/places.ts`).
- **Helpers to reuse:** `SharedCode` (reads the code in the address and shows the preview's page or why not), `useShared`, `useStartSharedTest`, `useCopyShared` and `refusalOf` in `api/sharing.ts`, and `SetupForm` and `SetupFrame`, which both setup pages use. `ApiError` has `retryAfter`.
- **A dead code is asked about once.** A dead answer is kept as data and never goes stale; a blocked one is asked again only when the page is opened again. Neither re-asks on focus or reconnect.
- **Tests:** `SharedPage.test.tsx`, `SharedSetupPage.test.tsx`, `src/test/shares.ts` (`aPreview`), and more in the runner and result tests. The pretend API's replies can carry headers. At the end: 287 generator, 525 API and 892 Vitest tests, all passing; lint clean; the React build passes with the chunk size warning.
- Checked in headless Edge on a temporary database with the published app: the milestone's whole check list with two accounts (a third for the 20 wrong codes), including ending a share by setting its date in the database, and no sideways scrolling, clipping or tap targets under 44px on phones on the preview, both setup pages, a shared result and the failure pages at 360, 390, 412, 721, 820 and 1280px, in both languages, light and dark; no console errors. Screenshots looked at for some of these, not all. Not tried on a real phone.
- **Fixed during the check:** the **Timer** and **Bank** lists in setup were 43px tall on phones, and the failure pages' title was in a system font.

### Milestone 11

Plan approved by Gab (2026-12-03), in three steps, stopping after each. No migration or new package.

#### Step 1: API (done)

- **API:** the preview and starting a test work signed out, and `Controllers/GuestTestsController` has the guest `check` and `submit`. A guest's start answers `{ guestTestId, test }`. The `shared-answer` rate limit and the `Guests` config section.
- **Guest tests** (`Sharing/GuestTestStore`): an `Attempt` object never added to the database, so `TestBuilder`, `TestMarking` and `ResultResponse` are shared. Expiry follows `TimeProvider`.
- **Helpers to reuse:** `User.FindUserId()` (null for a guest), `Controllers/Refusals`, `SharedBankFinder.StillOpensAsync` and `Errors/BodyLimitAttribute`.
- **Text:** `errors.voice_needs_account`, `guests_busy` and `guest_test_not_found` (new Tagalog drafts).
- **Tests:** `GuestTests.cs`. Each runs its own API, since all guests there count as one address. At the end: 287 generator, 552 API and 895 Vitest tests, all passing; .NET build with no warnings; lint clean; the React build passes with the chunk size warning.
- Not tried against the real server in a browser yet (step 3). The body limit is tested with a stated size only, not a chunked one.

#### Step 2: React, getting in (done)

- **No API or database change, and no new package.**
- **React:** `/s/:code` is open to anyone (`SignedInOrGuest` in `routing/guards.tsx`), with the new `GuestShell` for guests; the guest preview and failure pages; and the share-code box (`pages/Auth/GuestBox.tsx`) on the log in page and phone start page. The start page's bottom bar is hidden by a rule in `global.css`.
- **Helpers to reuse:** `components/AppShell/ShellParts.tsx` (`ShellHeader`, `Brand`, `ShellMain`), the `accent-outline` button, and `labelHidden` and `buttonVariant` on `CodeForm`. A page tells a guest by `!useMe().data`.
- **Tests:** more in `SharedPage.test.tsx` and `AuthPage.test.tsx`. At the end: 287 generator, 552 API and 923 Vitest tests, all passing; .NET build with no warnings; lint clean; the React build passes with the chunk size warning.
- Checked in headless Edge on a temporary database with the published app: the start page fitting 360 × 640, 375 × 667, 390 × 664 and 412 × 915, the bottom bar hiding, a code opened by tapping, Log in to save a copy, Back to the start page, signing up and coming back, a code opened after logging out, and no sideways scrolling, clipping or tap targets under 44px on phones on the start page, the preview, a bank with no Ready questions, and both failure pages at 360, 375, 390, 412, 721, 820 and 1280px, in both languages, light and dark. Screenshots looked at for some of these, not all. Not tried on a real phone.
- **Fixed during the check:** in Tagalog at 360px, a long **Open test** button left the code field too narrow for a whole code. It now reads "Buksan".
- **Changed after the check:** removing the bottom bar, as the prototype does, moved the code field 76px down as it was tapped (at 360 × 640). The bar now turns invisible and keeps its space. Checked again at 360 × 640, 375 × 667, 390 × 664 and 412 × 915 in both languages, with the React build alone: the field stays put, and a tapped **Open test** opens the code.

#### Step 3: React, the guest's test (done)

- **No migration or new package.** One API fix, below.
- **React:** guests set up at `/s/:code/test/new`, take the test at `/s/:code/test` and see it at `/s/:code/result`, with the same `SetupForm`, `Runner` and result view (`ResultView`). `GuestShell focus` hides **Log in or sign up** during a test.
- **A guest's test** is held in React state above the routes (`pages/Shared/guestRun.ts` and `GuestRunProvider`). Each change names the test it's for, so a late reply changes nothing. `TestAdapter.check` may return null: the test is over and the page says so.
- **Helpers to reuse:** `api/guestTests.ts`, `pages/Shared/CodeNotice` and `BackToStart`, `keepRefusal` in `api/sharing.ts`, `sessionExpired` in `api/session.ts`.
- **Fixed:** a guest page stays when asking who is signed in fails, instead of turning into the load error. A body over the limit that didn't announce its size got a 500; it now gets the 400 in `docs/06` (`Errors/BodyLimitAttribute`).
- **Tests:** `GuestTest.test.tsx`, `guestRun.test.ts` and `BodyLimitTests.cs`, which runs on a real server (the test server doesn't count body bytes). At the end: 287 generator, 553 API and 960 Vitest tests, all passing; .NET build with no warnings; lint clean; the React build passes with the chunk size warning.
- Checked in headless Edge on a temporary database with the published app, with the share rate limits raised: the milestone's check list, a code typed on the start page, Back and Forward mid-test, a refresh, Leave, the timer running out, a new code and an ended code mid-test, a test the server no longer had (restarted), a block on codes, both changed-session cases, no attempt rows for guests, oversized chunked bodies, and no sideways scrolling, clipping or tap targets under 44px on phones on guest setup, the test, the result and the ended pages at 360, 375, 390, 412, 721, 820 and 1280px, in both languages, light and dark; no console errors. Screenshots looked at for a few of these. Not tried on a real phone.

Seen, not fixed:

- On a shared bank's setup, if the session has ended, the first **Start** shows "Your session expired. Refresh the page and try again." (the antiforgery token was the signed-in user's). A second press goes to log in; a refresh instead shows guest setup.

### Milestone 12

Plan approved by Gab (2026-12-04), in two steps, stopping after each. No API change, migration or new package.

#### Step 1: choosing Voice and reading aloud (done)

- **React:** **Delivery** in setup (`pages/TestSetup/DeliveryField.tsx`; `SetupForm` now takes `guest` instead of `note`) and the voice bar with **Read aloud** (`pages/TakeTest/VoiceBar.tsx`). `Tabs` takes `describedBy`.
- **Helpers to reuse** (`pages/TakeTest/speech.ts`): `canSpeak`, `canListen`, `spokenQuestion`, `readAloud` and `stopSpeaking`.
- **Text:** the words said with a question are `spoken.*` keys, taken in the question’s language with `translate`. A question with no language (every hand-written one) is read as English.
- **Fixed:** with the session ended, starting a shared test by voice only said "Voice answers need an account". It now goes to log in and back.
- **Tests:** `speech.test.ts`, `VoiceTest.test.tsx`, `src/test/speech.ts` (a pretend browser voice) and more in the setup and guest tests. At the end: 287 generator, 553 API and 993 Vitest tests, all passing; lint clean; the React build passes with the chunk size warning.
- Checked in headless Edge on a temporary database with the published app: Delivery in setup, each kind of question read as it appears, **Read aloud**, speech stopping on a check, the hint without `SpeechRecognition`, guests seeing only Text, and no sideways scrolling, clipping or tap targets under 44px on phones on setup and a voice test at 360, 390, 412, 721 and 1280px in both languages, light and dark; no console errors. Screenshots looked at for a few of these. The sound itself wasn’t heard. Not tried on a real phone.

#### Step 2: speaking answers (done)

- **No API or database change, and no new package.**
- **React:** **Speak answer**, the "Heard" line, **Use this answer** and **Discard** in the voice bar. `pages/TakeTest/useListening.ts` drives `SpeechRecognition`, and `spokenAnswer.ts` puts the words into the answer (it reuses `ANSWER_SEPARATOR` from the question editor). `Button` has a `listening` variant with the `pulse-ring` animation.
- **Tests:** `spokenAnswer.test.ts`, more in `VoiceTest.test.tsx`, and a pretend microphone in `src/test/speech.ts`. At the end: 287 generator, 553 API and 1059 Vitest tests, all passing; lint clean; the React build passes with the chunk size warning.
- Checked in headless Edge on a temporary database with the published app, with a pretend `SpeechRecognition`: a whole voice test of all four answer types, the pulse stopping under reduced motion, the microphone off after moving on, and no sideways scrolling, clipping or tap targets under 44px on phones with the voice bar idle, listening, heard and showing each message at 360, 390, 412, 721 and 1280px, in both languages, light and dark (measured with the sheet's slide finished); no console errors. Edge's own recognizer, which has no microphone there, gave "Microphone access is off". Screenshots looked at for a few of these.
- **Not tried:** a real microphone, hearing the voice, Firefox, or a real phone.

### Milestone 13

Plan approved by Gab (2026-12-04), in three steps, stopping after each. No migration, new package, API shape change or UI change.

#### Step 1: data, language detection, splitting and filters (done)

- **Rules:** `languages.fil` in both copies of `basic-mode-rules.json` has the keys it lacked, linked units ("milyong"), patterns the code can compile, and spaCy's Tagalog stop words merged with ours (`Rules/spaCy-LICENSE.txt`).
- **Generator:** `BasicModeRules` binds `grading.spellingSwaps` and `languages.fil` (`EnglishRules` and `FilipinoRules` share `LanguageRules`). `Text/LanguageDetector` is new. `SentenceSplitter` splits with both languages' abbreviations, and `SentenceFilter` and `ReferenceRepairer` can be built for either.
- Tests at the end: 337 generator and 553 API tests, all passing; .NET build with no warnings. React wasn't changed.

#### Step 2: Filipino rules, answers and the generator (done)

- **No API, database or React change, and no new package.** The app's generation runs now make Filipino questions by themselves (`auto`).
- **Generator:** `TextAnalyzer` picks an `EnglishReader` or `FilipinoReader` (`Detection/LanguageReader`) for each sentence. The Filipino rules are in `Detection/Filipino/`; the acronym, enumeration, date, number, name and key term rules are shared. `GeneratedQuestion.Language` is the sentence's, `auto` detects, and `en` and `fil` force a language.
- **Helpers to reuse:** `LanguageCodes`, `Patterns.FromShape` (a sentence shape in the rules file as a pattern) and `FilipinoTerm`.
- Tests: `FilipinoRuleTests.cs`, `FilipinoGenerationTests.cs` and one more in `SourceDraftTests.cs`. At the end: 384 generator and 554 API tests, all passing; .NET build with no warnings. The English samples still match.
- A 100,000-character made-up Filipino text takes about 1.3 seconds.
- Run on four made-up Filipino and Taglish paragraphs. Not run on real notes, and not tried in a browser yet (step 3).

Seen on those paragraphs, not fixed:

- "niya" or "nitong" in the middle of a sentence points back, but the sentence is asked as it is ("Sa anong taon isinulat din niya ang El Filibusterismo?").
- Verbs can be taken for key terms ("Ang potosintesis ay _____ sa chloroplast", answer "nagaganap").
- Name options mix places, groups and peoples, as in English ("Pilipinas", "Espanya", "Espanyol" for "Katipunan").

#### Step 3: spelling in grading, docs and check (done)

- **No API shape, database or React change, and no new package.**
- **Grading:** `TestTaking/SpellingSwaps` (the pairs in `grading.spellingSwaps`, registered in `Program.cs`) applies to `fil` questions, enumeration items included. `Grader.Grade`, `TestMarking.Check` and `TestMarking.Submit` take it.
- **Docs:** `docs/02` (the Filipino section and the older "English only" lines), `docs/06` (`language` and 4.2) and `CLAUDE.md`.
- **Tests:** more in `GradingTests.cs`, and `FilipinoGradingTests.cs` (notes to a graded test, signed in and guest). At the end: 384 generator, 579 API and 1059 Vitest tests, all passing; .NET build with no warnings; lint clean; the React build passes with the chunk size warning.
- Checked in headless Edge on a temporary database with the published app: drafts generated from made-up Filipino, Taglish and English notes, saved and marked Ready; a Practice and an Exam identification test and a guest test typed with the other spellings; an English and a hand-written question graded without swaps; no sideways scrolling at 360px through the guest test and its result; no console errors. Screenshots looked at for a few of these. Not run on real notes, and not tried on a real phone.

Seen, not fixed:

- One `dotnet test` run was cut off: the test host crashed while a Hangfire server in the tests was shutting down and logging to the Windows event log ("Cannot access a disposed object… EventLogInternal"). Two later runs passed.

### Milestone 14

Plan approved by Gab (2026-12-04), in four steps, stopping after each: the parser; file readers, database and endpoints; the tab; photos and scanned PDFs.

#### Step 1: the test paper parser (done)

- **No API, database or React change, and no new package.**
- **Generator:** `Import/TestPaperParser` (`Parse(text, fromPhoto, maxQuestions)` returns an `ImportResult`), made of `PaperLine`, `AnswerKey`, `PaperReader`, `ChoiceSplitter`, `KeyMatcher`, `QuestionBuilder` and `PaperWords`. Its word lists and limits are in `Rules/import-rules.json`, an embedded resource loaded by `ImportRules.Load()`. Nothing in the app calls it yet.
- **Helpers to reuse:** `BoxText.Write` (a file's `ImportLine`s as the box's text, with `*` before a marked choice), for step 2's readers. `Text/AnswerFold` is the folding that was inside the API's `AnswerText`, which now calls it.
- **Speed:** the parser will run inside the request, so `LongTextTests` fills a 100,000-character box with awkward text and allows 5 seconds each; the slowest takes about 2.
- **Tests:** in `tests/SmartMock.Generation.Tests/Import/`, with the 11 sample papers in `docs/data/import/` against their expected results (none changed). At the end: 532 generator and 579 API tests, all passing. React wasn't changed. They were run with `-c Release`, because an API running from the Debug build locks its files.
- **Not tried:** a real test paper. Only the made-up samples.

#### Step 2: file readers, database and the two endpoints (done, 2026-12-05)

- **No new package, and no tab yet.** React changed only in `errors.*` wording, `Me.importLimits` and the test fixture.
- **Endpoints:** `Controllers/ImportsController`: `POST /api/imports/file-text` (multipart, stores nothing) and `POST /api/banks/{id}/imports` (parses in the request, saves one `done` source with `purpose = import`). `GET /api/sources/{id}` and `SaveDrafts` branch on `Source.Purpose`; an import's result is sent as stored, without `sentences`.
- **Readers (`Sources/Reading/`):** `BoxFile.Read(kind, content, limit)` gives a file's text for the box. `.docx` goes through `DocxLines` (with `DocxNumbering` and `DocxStyles`), `.pdf` through `PdfLines` and the row reader `PdfPage`, both then through `BoxText.Write`; `.txt` and `.md` come back as written. `DocxText` and `PdfText` still serve Generate drafts.
- **Never on disk:** ASP.NET writes uploads over 64 KB to a temp file. `UploadInMemoryAttribute` keeps the form in memory and runs before antiforgery, which also reads it. A test watches the temp folder, with a Generate drafts upload as the control.
- **Helpers to reuse:** `Sources/UploadedFile.ReadAsync` (the upload checks), `db.Banks.OwnsAsync` (in `Data/Ownership.cs`), `SourceText.Prepare`, `CutAt`, `HasEnoughWords`, `Hash` and `FitPrompt`, `Reading/DocxZip.CheckSize`. In tests: `Support/Imports.cs`, and `PlacedPdf` and `ImportSample` in `Support/Documents.cs`.
- **Database:** migration `ImportATest`: `sources.purpose`, `questions.import_flags` and `dropped_options`, origin `imported`, kind `photos`. Applied to the local `smartmock` database.
- **Questions:** responses add `importFlags`, `droppedOptions`, `sourceKind` and `sourceLabel`. Marking Ready with an empty answer is 409 `answer_needed`; mark-all-ready returns `{ updated, needAnswer }`; saving in the editor clears the flags and dropped options; a copied bank keeps both.
- **Config:** the `Import` section (`ImportOptions`), sent to the app as `importLimits` in `Me`. Rate limits `ImportFile` and `Import`, 30 an hour each.
- **Tests:** `ImportReadingTests`, `ImportTests` and `ImportedQuestionTests`. At the end: 532 generator, 628 API and 1062 React tests, all passing; lint clean; the React build passes with the chunk-size warning (546 kB). The .NET ones were run with `-c Release`, for the same reason as step 1.
- **Checked:** two school-style PDFs printed by headless Edge, sent through both endpoints on a throwaway database: a two-column justified paper (14 of 14 questions, answers from bold) and a mixed one (tabbed choices, a 2 by 2 grid, a wrapped question, a list, true or false, identification, a key table; all 7 items and their answers).
- **Known limits:** in a PDF, underlines and highlights aren't seen, and headers, footers and page numbers come through as lines (one may join a choice, and a centred footer on a two-column page may land after the left column). In a .docx, one bold choice among several tabbed on a line gets no `*`, because `docs/07` marks whole lines.
- **Not tried:** a real test paper or a PDF saved from Word (Gab's check is in step 4), and nothing in a browser, as there's no tab yet.

#### Step 3: the Import a test tab (done, 2026-12-05)

- **React only.** No API change and no new package.
- **The tab:** `pages/Bank/Import/`: `ImportTab` (the box, its notes and Undo, drop on the box), `UploadDialog` (the popup), `ImportResultList`, and `readDocument.ts`, which reads .txt and .md in the browser with the server's checks (`FileTypes.IsText`, the same encodings, line endings and cut). .docx and PDF go to `file-text`. The API hooks are in `api/imports.ts`.
- **Helpers to reuse:** `components/useModalDialog` (a modal `<dialog>`: scroll lock, focus, Escape and backdrop; `AuthSheet` uses it too), the `.card-dialog` style in `global.css` (a centred card, a bottom sheet on phones), `pages/Bank/PickCard` (`PickCard`, `SkippedList`) and `pages/Bank/pick.ts` (`usePicked`), shared with Generate drafts. In tests: `test/imports.ts`.
- **Elsewhere:** three bank tabs with short names below 400px; import flags on question cards and in the editor; "Add the answer first" on **Mark ready**; the mark-all-ready toast counts the ones that need an answer. A true-or-false draft with no answer shows none and preselects none (it would have read as True). `Excerpt` keeps line breaks.
- **Tests:** at the end 1198 React tests, 532 generator and 628 API tests, all passing; lint clean; the React build passes with the chunk-size warning (577 kB). The .NET ones were run with `-c Release`.
- **Checked** in headless Edge, on the published app with a throwaway database (since dropped): samples 03 and 07 pasted, the sample .docx (the box matches its expected text), a PDF printed by Edge, a PDF with only a drawing (the scan message), a Windows-1252 .txt with curly quotes (only a real browser decodes those; jsdom doesn't), wrong, oversize and misnamed files, Undo, saving, the cards, the editor and mark-all-ready. At 360, 390, 399, 400, 412, 720, 721 and 1280px (dark at 360, 412 and 1280px): no sideways scrolling. Tagalog at 360 and 412px. No console errors in the desktop and Tagalog runs. The empty tab and popup were compared with the prototype.
- **Fixed from that check:** the full tab names wrapped at 400 to 412px (tighter padding on phones); **Delete** dropped to the left when a card's buttons wrapped; a long file name made the pinned Save bar tall (one line on phones now).
- **Known limits:** in Tagalog the full tab names still take two lines from 400px until the screen is wide enough. Reduced motion wasn't checked in the browser, nor a drop of a real file (covered by tests only).
- **Not tried:** a real test paper, or a real phone.

#### Step 4: photos and scanned PDFs (done, 2026-12-05)

- **React only.** No API or database change. New npm packages, both listed in `CLAUDE.md`: `tesseract.js` 7.0.0 (with `tesseract.js-core`) and `pdfjs-dist` 6.5.438 (its legacy build). Run `npm install` after pulling.
- **Reading (`pages/Bank/Import/reading/`):** `images.ts` (a photo shrunk to 2,000px, greyed and rotated), `pdf.ts` (`openPdf`: page count, whether any page has text, drawing a page), `ocr.ts` (`startOcr`: `eng` and `tgl`), `layout.ts` (the box's text rebuilt from word boxes) and `readPages.ts` (one page after another, with progress and Cancel). Both libraries are loaded with `import()`, only when a PDF or photos are added.
- **Self-hosted files:** `scripts/copy-ocr.mjs` (`predev` and `prebuild`) copies the Tesseract worker and three engine builds, the pdf.js worker, decoders and standard fonts into `public/ocr/tesseract/` and `pdf/` (ignored by Git and by lint). `public/ocr/lang/` is committed: `eng` from `tessdata_fast` and `tgl` from `tessdata`, both tag 4.1.0, about 5.3 MB gzipped, with their license, sources and SHA-256. Change `cachePath` in `ocr.ts` when they change.
- **Serving:** the API doesn't serve unknown file extensions, and an extensionless file gets the app's page, so the script gives licenses `.txt` and leaves out pdf.js's color profiles.
- **Popup:** new `DropZone`, `FilePreview` (page thumbnails, the scan warning), `PhotoGrid`, `ReadingProgress` and `NumberBadge`. `useModalDialog` has a third argument, `held`, which keeps a dialog open (Escape and taps outside do nothing).
- **Tab:** the fill note for photos and scans in the warning color; `from: "photos"` with the label "{n} photos" or "{file} (scanned)".
- **Tests:** `PhotoImport.test.tsx` (the reader, pdf.js and the canvas work are mocked), `reading/layout.test.ts` and `reading/images.test.ts`; shared helpers in `test/importTab.ts`. At the end 1271 React tests, 532 generator and 628 API tests, all passing; lint clean; the React build passes with the chunk-size warning (main script 596 kB, 180 kB zipped). The .NET ones were run with `-c Release`.
- **Tagalog or Filipino data** (made-up pages, character mistakes): `eng` with `tgl` made 27 on 7 pages, 13 of them on the 3 Filipino pages. `eng` with `fil` made 40 to 43, 9 to 11 on the Filipino pages, and took about twice as long. `tgl` was kept.
- **Checked** in headless Edge with outside sites blocked, on the published app with a throwaway database (since dropped): none of the reader's files load before a PDF or photo is added, nothing comes from another site, a scan is never sent to the server and only text is posted. 2 photos read in about 2 seconds and 10 scanned pages in about 8. Also: a missing worker, engine or `tgl` file, a blank picture, a broken one, Escape and taps outside while reading, Cancel, leaving the page, and a 12-page scan. At 360, 390, 412, 720, 721 and 1280px (dark at 360 and 1280px), English and Tagalog: no sideways scrolling in the page or popup, no popup button under 44px on phones, no console errors. Photos and a scan were also read through the Vite dev server.
- **Fixed from that check:** side-by-side choices came out with single spaces, which the parser couldn't split (hence `layout.ts`); color profiles and licenses weren't served; focus stayed on the dialog after Cancel; the photo buttons wrapped unevenly.
- **Known limits:** printed blanks (`_____`) are usually lost; some characters are misread ("1. b" as "L. b", "c. 30" as "e. 30"); the reader's paragraphs add blank lines. A scan with no readable words says "these photos". If the reader fails to start, its idle worker stays until a reload. Cancel pressed just as a page is handed over can log a harmless error from tesseract.js, and the library prints "Estimating resolution as N". A first read downloads about 9 MB, plus about 2 MB for pdf.js.
- **Not tried:** a real test paper, a real phone, or a scan stored as JBIG2 or JPX.

#### After step 4: small print and misread numbers (done, 2026-12-05)

- **Why:** Gab's photo of a printed math paper (768×1024, capitals about 10px high) gave only 3 of 14 questions. "4." was read as "ts," so numbering stopped, and "14." as "1l,".
- **Reading (Gab, 2026-12-05):** a page is read once as before, and `letterHeight` (`reading/layout.ts`) takes the middle height of its capitals and digits. Under 30px, `biggerEdge` (`reading/images.ts`) has it drawn again from the original to make them 32px, up to 3,500px on the long edge, and read again; if that fails, the first reading stands. `photoCanvas` takes an optional long edge, and smooths with `imageSmoothingQuality = 'high'`. Typeface detection was set aside: the reader can't use it.
- **Parser (Gab, 2026-12-05):** one passed-over number no longer ends the numbering, unless it starts a line further down in the same part. `stats.missingNumbers` lists them, and the results say "Number {n} wasn't found. Check it in your text." (new Tagalog drafts). Results stored before have no list, so it defaults to empty. `docs/05` 5.6a, `docs/07` and the sample results in `docs/data/import/` say so.
- **Tests:** at the end 539 generator, 628 API and 1288 React tests, all passing; lint clean; the React build passes with the chunk-size warning (597 kB). The .NET ones were run with `-c Release`.
- **Checked** in headless Edge through the Vite dev server, calling `readPages`, then the parser on what it gave: Gab's photo 13 of 14 questions (4 read as "L.", and reported missing), the same page small inside a 3000×4000 picture 14 of 14, and an image-only PDF of it 14 of 14. About 5 to 6 seconds each, starting the reader included. Not clicked through the popup.
- **Known limits:** no size reads everything: in the browser "4." was right on this photo at long edges 2400 to 3000 and 3400 to 3500, and "L." at 3200 to 3277. Digits and fractions in choices are sometimes misread without any sign ("4242" as "5242"). Two missing numbers in a row still end the numbering, and a misread last number isn't noticed. On a crop of only four questions, the reader moved the "d)" choices to the end, as if they were another column.
- **Not tried:** a real phone, another real paper, or a real scanned PDF.

#### After that: saying where to look (done, 2026-12-05)

- **Why:** "4." on Gab's photo is still read as "L.". Changing the size drawn isn't dependable (on that photo 26 and 30px letters miss it, 28 doesn't), and Gab chose not to guess the number in the parser: tell the user where to look instead.
- **Missing numbers:** the warning now reads "Number {n} wasn't found. Look in your text just before number {n+1}." (React only; new Tagalog drafts).
- **Loose choices:** `stats.looseChoicesAfter` lists the questions another set of choices starts under (`PaperReader.NoteLooseChoices`, `ChoiceSplitter.SetAfterSentence`), left out where a passed-over number already says so. It catches two misread numbers in a row and a misread last number. The results show "Some choices after number {n} aren't linked to a question..." (new Tagalog drafts). `docs/05` 5.6a, `docs/07` and the sample results say so. No migration.
- **Tests:** at the end 550 generator, 628 API and 1292 React tests, all passing (.NET with `-c Release`); lint clean; the React build passes with the chunk-size warning (598 kB). One earlier `npm test` run had 2 failures while the computer was busy; the next run passed in full.
- **Checked:** the parser on the photo reader's text of Gab's photo: 4 reported missing and no loose choices; with 5 garbled too, loose after 3; with only 14 garbled, loose after 13. The new warnings weren't looked at in a real browser.
- **Known limits:** nothing points out a lost question without choices, or one whose "a)" was misread. Wrong characters inside a question ("648 ÷ 9" read as "648 + 9") give no sign.

#### More dependable photo reading, step 1: wording (done, 2026-12-06)

Plan approved by Gab (2026-12-06), in three steps, stopping after each: wording; reading again around a missing number; a list of lines to check. Steps 2 and 3 are in `PROGRESS.md`.

- **Tested first, on Gab's math photo (in Node, not the browser):** reading each question again enlarged didn't help overall (4 to 9 of 14 questions fully right, against 8 for the app's reading), though it recovered "4.". Reading only the stretch from question 3 to 5 got "4." at 3.5 to 6 times the original, not at 3.2. Tesseract's standard `eng` data did worse (5 to 6 of 14), and its best data didn't run in the reader. Words rated under 75 were 18 of 255 and held 6 of the 8 wrong ones. "÷", "½", "¾", "√" and "x²" are misread even in sharp print.
- **Wording (React only):** the photo note now also names math signs; the photo tips ask for a page that fills the photo and warn about copies from chat apps; a new `upload.betterSource` line points to a Word file or a text PDF, in the empty popup, under the photo tips and under the scan warning. New Tagalog drafts. `docs/05` 5.6a and `docs/07` section 4 say so.
- **Tests:** at the end 1294 React tests passing; lint clean; the React build passes with the chunk-size warning (599 kB). .NET wasn't touched or run. Not looked at in a browser.

#### Bulk select on the Bank page (done, 2026-12-07)

Mark ready or delete several questions at once; spec in `docs/05` 5.4 (Select mode) and `docs/06` 5.2, 8 and 10. An earlier delete-only version (`19181b5`) was reverted (`f20e6f6`); its endpoint, request class and tests were reused, the rest follows the docs. Built in three steps (API, tab, check).

- **API:** `POST /api/banks/{id}/questions/mark-ready` (`{ updated, needAnswer }`) and `.../delete` (`{ deleted }`), both in `QuestionsController`, both taking `PickedQuestionsRequest { ids }`. The bank's owner is checked first (404); then one `ExecuteUpdate`/`ExecuteDelete` over `OwnedBy(user)` where `BankId` is the bank and `ids.Contains(id)`, so ids from another bank or user are ignored. `PickedIds` takes repeats out first, so 500 different ids pass however many are sent; empty is `no_questions_picked`, over 500 is `too_many_questions_picked` (400 on field `ids`). Mark ready counts only drafts: those with an answer change, those without are `needAnswer`, Ready ones aren't counted. Attempts keep their copies (`QuestionId` goes null).
- **React:** `useMarkQuestionsReady` and `useDeleteQuestions` in `api/questions.ts` send picks of over 500 in batches (`MOST_PICKED`) and add up the counts. `SelectBar.tsx` is the sticky bar; `QuestionCard` takes a `selection` prop and, when it's set, renders the card as a `<label>` (spans instead of paragraphs, since a label can't hold them) with a tick box named "Select: {question}". `QuestionsTab` holds the picks (`chosen` is only what the filter shows), Escape (closes the confirm first, then leaves select mode), and focus (Select all on entering, Select after Done or Escape, Delete after a cancelled or failed confirm, Select all after a change, the filter when the bank is empty). Select mode ends by itself when the last question is deleted. New `SelectIcon` and `TrashIcon`; `bank.*` and `question.selectLabel` strings with Tagalog from the prototype's table.
- **Tests:** `QuestionTests` and `BankTests` (the select-mode tests of `docs/06` section 10, plus 500 against 501 ids and attempts keeping their copies), `SelectMode.test.tsx` (20 tests, including a pick of 502 sent as 500 and 2, and Tagalog). At the end 550 generation tests, 637 API tests and 1330 React tests passing; lint and type-check clean.
- **Checked in headless Edge on a temporary database with the published app:** select mode on a bank of 21 questions (drafts, Ready, an imported draft with no answer) at 360, 390, 412, 720 and 1280px, in English and Tagalog, light and dark: no sideways scrolling, the bar stuck under the header while scrolling (58px on phones, header 51px; 66px on desktop, header 62.6px), no tap target under 44px on phones, no console errors. Also the delete confirm, Escape (the confirm first, then select mode, focus back on Select), Mark ready's toast above the tab bar, and reduced motion (the bar, the count and the cards don't animate). Screenshots looked at for 360 and 1280px, not every combination. Not tried on a real phone.
- **Found in the check and fixed:** at 360px Select all was 34px tall (now 44px on phones), and the three buttons wrapped onto two rows, in Tagalog even after tighter padding. Below 400px the check and trash icons are now left out, so the row fits in both languages (`docs/05` says so).
- **Known limits:** the bar's sticky offset (58 and 66px) is hard-coded to the header's height, so a change to the header needs the two numbers changed in `SelectBar.tsx`. The Tagalog mark-ready toast wasn't seen in the browser (its strings are tested). While the 21 cards in the check popped in, screenshots sometimes stalled until the page was brought to the front.

## Decisions made while building

### Milestone 14

Gab, 2026-12-04, while planning:

- Numbering starts again at 1 after a part header, a Directions or Panuto line, or a short line naming a part type (such as "IDENTIFICATION"). Not at any "1.".
- Tagalog photo reading uses `tgl` from Tesseract's standard data, because the fast set has no `tgl`. English uses the fast `eng`.
- No "New" badge on the Import a test tab.

Approved with the plan, where the specs are silent or clash:

- Cleaning keeps wide gaps: each piece between tabs or runs of spaces is cleaned by itself, so the "two spaces between choices" rule still works.
- "True 2. The Sun is a star." with no part header is true or false (no choices, no blank, and the answer is a full true or false word).
- Under a part header, every line before the first question is directions. Without a header, only a line starting with Directions, Instructions, Panuto or Direksyon is.
- "3/4" and "km/h" aren't split into alternates; "0.75" or "8-10" inside a key answer doesn't start a new entry; "Sagot: 1898" under a question is its answer, not a key heading.
- A key without a heading needs at least 3 pairs. Key groups pair with numbering groups in order, and essay parts are passed over when the counts differ.
- A wholly bold line holding several choices gets no `*`.
- `import-rules.json` also has the prototype's extra words ("write the correct term", "maramihang pagpipilian").
- For step 2: `file-text` returns .md text as written.
- For steps 2 and 3: questions also return `importFlags`, `droppedOptions`, `sourceKind` and `sourceLabel`; a saved copy of a bank keeps the flags, and its pill reads just "Imported".
- For step 3: a new line when `stats.truncated` ("Only the first {n} questions were kept. Import the rest separately."), and every import flag pill is warning-colored.

Made while building step 1, not yet seen by Gab:

- A part type's title line (`titles` and `titleSuffixes` in the rules file) starts a part, or only gives the type to a header that has no questions yet. Parts started this way count in `stats.parts`.
- Numbering that starts again under directions alone is a part with no name.
- Answers are compared as grading does (one final period ignored). The editor's `AnswerText.Same` is unchanged.
- `refersToChoices` has more phrases than `docs/07` lists, such as "all of these" and "both a and c".
- An answer over 1,000 characters isn't split into alternates.

Gab, 2026-12-05, while building step 2:

- A PDF is read with the app's own row reader (`PdfPage`), not PdfPig's Docstrum blocks, which put choices set side by side out of order. `docs/07` 8.5 was rewritten.

Approved with the step 2 plan:

- An imported draft drops a wrong option that's the same as its answer (a paper listing a choice twice).
- `label` is required when `from` is `file` or `photos`, and cut at 200 characters. Typed text is labelled "Typed or pasted text". For `file` it's also saved as `file_name`.
- In a PDF only bold choices get a `*`.

Made while building step 2, not yet seen by Gab:

- A PDF page is two columns only where numbered questions (a number and at least three words) start on both sides of an empty strip, so a key set in rows is read across.
- A row of PDF choices with only some bold is split into a line each, so the bold one is marked. A plain number or letter before bold text doesn't count against it.
- Slanted PDF text (watermarks) is dropped. A number or letter set far before its text stays with it.
- In a .docx, the older-Word copy of a text box is skipped.
- `.txt` and `.md` line endings become `\n`. An unknown `from` is `validation_failed`. `text_too_long` is checked before `text_too_short`.

Approved with the step 3 plan:

- Photos wait for step 4: the popup takes only .txt, .md, .pdf and .docx, and the wording says "file", not "file or photos".
- PDFs show their text in the preview, as a .docx does; page thumbnails come with pdf.js in step 4. A scanned PDF says only "This PDF is a scan, so it has no text to copy."
- "Answers that were bold, underlined or highlighted start with `*`" shows when the returned text has a line starting with `*` and a letter.
- A full box says so. Leaving the tab clears the box and the result.
- In the result list an enumeration shows "Items a · b · from the answer key" in place of the Answer line.

Made while building step 3, not yet seen by Gab:

- The popup's button reads "Choose a file", as it takes one.
- A full box reads "The box is full at {n} characters. Anything past that was left out."
- A file the popup turns down leaves the one already chosen in place.
- The server's errors, rate limit included, show under **Find questions**; `no_questions_found` also clears the older result.
- The result is "changed since" only while the box differs from the text searched, so undoing an edit clears the warning.
- "Had {n} choices" doesn't count the answer when the key's answer isn't a choice.
- Source excerpts keep their line breaks everywhere, results included.
- The full tab names show from 400px, as `docs/05` says (the prototype switches at 420px).

Approved with the step 4 plan, where the specs are silent:

- Filipino photo reading stays on `tgl`, after comparing it with `fil` (above).
- The fill note after a scanned PDF reads "Read from {file} (scanned). Photos can be misread: …".
- A scan with more than 10 pages reads the first 10 and adds "Only the first 10 pages were read."
- Text from photos or a scan that's too long adds "The text was long, so only the first part is in the box."
- A photo that won't open says "{name} isn't a JPG, PNG or WebP picture."

Made while building step 4, not yet seen by Gab:

- The box's text is rebuilt from where the words are: a gap wider than half the line height becomes two spaces, except after a number or letter marker, and "a.9" at the start of a choice becomes "a. 9".
- The reader finds the page layout itself (automatic page segmentation).
- If pdf.js can't open a PDF, it still goes to the server, with the text preview.
- If the browser closes the popup while it's reading (a second Escape can), it opens again.
- A photo or scan with no letters says "We couldn't read any text in these photos…"; a scanned page that can't be drawn shows the `file_unreadable` message.
- The lock beside the privacy line is an SVG icon, not the prototype's emoji. On a photo, **Rotate** and the arrows share a row, with **Remove** under them.
- The source label ("2 photos", "paper.pdf (scanned)") is saved in the app language at the time.
- The new Tagalog wording is a draft.

### Milestone 13

Gab, 2026-12-04, while planning (written into `docs/02` and `06`):

- The spelling swaps apply only to questions basic mode marked `fil`. English and hand-written questions are graded as before.
- Use spaCy's Tagalog stop-word list now.

Approved with the plan (written into `docs/02`):

- A sentence with no marker words is English. A capitalised marker counts only as the first word ("Na" for sodium doesn't).
- In Filipino sentences, only a name after si, ni, kay, sina, nina or kina is a person.
- Names aren't joined across "ng" or "sa", so "Kasunduan sa Paris" reads as two names.
- No Filipino "this treaty" repair; "ang prosesong ito" is kept with the 0.7 penalty.
- "It" or "Ito" only takes a term defined by a sentence of the same language.
- "Ang ibig sabihin ng X ay Y": Y up to 5 words, with wrong options only when X is an acronym.
- No "Kailan" or "Sa anong taon" from a sentence that contains "ay", starts with a name or a listed word, or has a comma before "noong".
- "Normalisasyon ang tawag sa…" gives the answer "normalisasyon", unless it's a name.
- No added singular or plural for terms from Filipino sentences.
- Wrong options come from the whole text, both languages together.
- Swaps: a match after them counts as the match it is (answer `exact`, accepted answer `alternate`, one letter apart `typo`). The unswapped comparison stays, and the 6 letters are counted after the swaps.

Added during step 2, and approved by Gab with the step 3 plan (written into `docs/02`):

- An "ay ang" definition with a comma and a later "at" or "o" is read as a list ("ang ugat, tangkay at dahon").
- Only "Si", not "Sina", opening a sentence makes a "Sino" question or is who a later "Siya" means.
- When "Ito" stands for a plural, it keeps "mga" ("Ang mga …").
- A number keeps its linker ("20 milyong", as in "20 milyong dolyar"), and "20 milyon" and the digits are accepted.
- A wrong date has the answer's form and month language: "Hunyo 12, 1898" isn't offered "June 12, 1896" or an "ika-" date.
- English months, units, stop words and title words count in Filipino sentences too.

Approved with the step 3 plan:

- The correct answer, as typed or after the swaps, is `exact`; then an accepted answer is `alternate`; then one letter apart, before or after the swaps, is `typo`.
- The items of a Filipino enumeration get the swaps too.

### Milestone 12

Gab, 2026-12-04, approved with the plan (written into `docs/05` 5.10):

- Each question is read as it appears, and **Read aloud** says it again. (The prototype reads only on the button.) After a refresh the browser may stay silent until the button is pressed.
- A spoken list splits at commas, semicolons, "and", a pause, and "at" for Filipino questions.
- Spoken items go into the empty boxes first; if they don’t fit, from box 1.
- Words that match no choice, or aren’t true or false, say "That didn’t match a choice. Try again, or tap one."
- A choice that is itself a letter is picked by saying it; "letter B" picks bubble B. Words with both true and false, or "not true", pick nothing.
- If nothing is heard, the microphone just switches off.

Added during step 1 (not yet seen by Gab):

- A question that’s only passed over isn’t read: reading starts 0.4 s after it appears.
- Speech also stops as soon as a check, submit or Leave is sent.
- The Tagalog for **Read aloud** and the Delivery hints starts from the prototype; "patlang", "Tama o mali?" and "Magbigay ng {n} sagot." are new drafts.

Added during step 2 (not yet seen by Gab):

- The microphone stays on through pauses until it's tapped off or the browser stops it.
- Speaking again replaces what was heard. Moving to another question, checking, submitting or Leave drops words that weren't used.
- **Read aloud** switches the microphone off and keeps what was heard.
- Chrome on Android is known to send heard words again, longer each time; the longer one replaces the shorter. Not tried on a phone.
- The Tagalog for "That didn't match a choice…" is a new draft; the rest of the voice bar's starts from the prototype.

### Milestone 11

Gab, 2026-12-03, approved with the step 3 plan (written into `docs/05`):

- A guest's result survives a trip to **Sign up or log in** and back with the browser's Back button. A refresh or signing in forgets it.
- During a test on phones, with the log in button gone, the guest header's language switch moves up to the first line.
- A block on codes that reaches a guest test already gone shows the "Too many codes didn't work" page.
- A signed-in page whose start finds nobody signed in goes to log in and back. A guest page whose start finds someone signed in opens their ordinary test.

Added during step 3 (not yet seen by Gab): the guest setup line, ended pages and result note have new Tagalog drafts.

Gab, 2026-12-03, approved with the step 2 plan (written into `docs/05` in step 3):

- On phones the guest header has the logo, pill and button on one line, and the language switch on a second.
- Test setup for a shared bank stayed behind log in until step 3.

Gab, 2026-12-03, after the step 2 browser check (written into `docs/05`): the phone start page's hidden bottom bar keeps its space, so the share-code field doesn't move.

Added during step 2 (not yet seen by Gab):

- Someone who logged out, or whose session ended, on another page can still type a code and open it as a guest. Logging out or an expired session on the preview itself goes to log in as elsewhere.
- A guest preview that fails to load shows the error and **Try again**, with no crumb.
- The guest preview, failure pages, Guest pill and share-code box have new Tagalog drafts.

Gab, 2026-12-03, approved with the plan (the API ones are written into `docs/06`, the screen ones into `docs/05`):

- The guest header has the language switch.
- Sharing turned off mid-test: a page titled "This test has ended." with "Sharing may be off or may have ended, or the owner made a new code. Ask them for the current one." and **Back to the start page**. When only the 2 hours ran out (`guest_test_not_found`): "This test has ended. Start it again with the share code." with **Back to shared bank**.
- "Log in or sign up" is hidden during a guest's test.
- A repeated guest check returns the stored grade again.
- The guest logo isn't a link, and "SmartMock" beside it hides on phones, as in the prototype.
- Leave on a guest test calls nothing.
- A guest's `Test.attemptId` is null.
- With no Ready questions, **Log in to save a copy** is disabled along with **Take a test**.

Added during step 1 (not yet seen by Gab; written into `docs/06`):

- A guest test's start and check take at most 16 KB, and its submit 256 KB.
- A guest test whose code has stopped working is dropped, and that call counts as a wrong code.
- A repeated check's `inARow` is the current run.

### Milestone 10

Gab, 2026-12-03, approved with the step 3 plan (written into `docs/05` in Milestone 11):

- Counts of 1 get singular wording on the preview, in the "Saved …" toast and in "Wait 1 minute".
- A start or a save that finds the code dead or blocked changes the page to the matching failure page, with no toast.
- Setup opened directly for a shared bank with no Ready questions shows the band and "This bank has no Ready questions yet."
- A typed address such as `/s/k7qx-4m2p` is rewritten to the plain 8 characters. One that can't be a code shows "This code doesn't work" without asking the server.

Added during step 3 (not yet seen by Gab):

- A test from a shared bank always leads back to the shared bank, also when its owner has since deleted it; the preview then says the code doesn't work.
- **Open my copy** is an underlined button without an outline.
- The preview's and failure pages' Tagalog is a new draft; "Back to shared bank" is from the prototype.

Added during step 2 (not yet seen by Gab):

- Counts of 1 get singular wording in the share panel: "Only your 1 Ready question is shared.", "saved as a copy 1 time", "shares 1 Ready question".
- The open **Share** button has the accent outline from `docs/05`, with the prototype's light tint (the prototype outlines it in the dark ink color).
- Opening the panel loads the bank again, so the copy count and end date are current.
- All the share panel's Tagalog is a new draft, except "Share", "Shared", the pills, the code field's label and its error, which start from the prototype.

Gab, 2026-12-03, approved with the plan (written into `docs/05` and `docs/06`):

- `Test` gets `shareCode`, so Leave on a shared test can go back to the preview.
- Setup for a shared bank shows only "{n} ready questions", with no best score.
- A shared bank with no Ready questions: Take a test and Save a copy are disabled with "This bank has no Ready questions yet.", and copying answers `no_ready_questions`.
- In a pasted link, anything from `?` or `#` on is ignored.

Added during step 1 (not yet seen by Gab):

- A copy's questions keep the original's dates, so they list and run in the same order.
- Turning off sharing that's already off just succeeds.

### Milestone 9

Gab, 2026-12-03, approved with the plan (written into `docs/05`):

- Home's greeting and date follow Philippine time. The date comes from `today` in the progress.
- With tests taken but the last one's bank gone or without Ready questions, the card shows the newest bank with Ready questions under "Start here", with "{n} questions ready." (as in the prototype).
- With no banks, **Your banks** keeps its heading and **Manage banks**, with no cards.
- Counts of 1 get singular wording: "question answered in the last 7 days", "average of your last test", "draft waiting for review →", "1 question ready."
- Tests finished before this milestone keep an empty `best_run`.

Added during step 1 and approved by Gab with the step 2 plan (written into `docs/06`): in a `Test`, each checked item's `check` holds `inARow` and `bestRun` as they stood right after that check. The counter uses the `Test`'s own `inARow`.

Added during step 2 (not yet seen by Gab; the first two are written into `docs/05`):

- Home appears once the progress and the banks are both in, with **Try again** if either won't load.
- Screen readers hear each day of the chart as "{day}: {n} answered", also when it's 0.
- With no bank to test, the Start a test icon doesn't pulse.
- As in the prototype, the streak tile's flame is faded orange until there's a test today.
- The singular wordings and the "{day}: {n} answered" line are new Tagalog drafts.

### Milestone 8

Approved by Gab with the step 4 plan (2026-12-03):

- The history is newest first by finish time. `limit` is 20 unless asked, held to 1 to 50, and a `before` that isn't one of your finished tests is a 404.
- Older history rows read "3 days ago, 3:42 PM", as in the prototype.
- **Start a test** opens setup with the latest test's bank if it still has Ready questions, so **Back** goes to that bank. Otherwise setup picks the first bank with some.
- The clean-up also deletes a temporary upload left behind for a source it removes. A test's 24 hours count from its start.

Gab, 2026-12-03, with the step 3 plan (written into `docs/05` and, for the time taken, `docs/06`):

- With the bank deleted, a result's two buttons become one **Results** button.
- "{mm:ss} taken" is capped at the timer.

Approved with the step 3 plan:

- "New best for this bank" shows whenever `isNewBest` is true, also when a result is reopened (the prototype shows it only right after finishing).
- The "best run" chip is left for Milestone 9.
- From the prototype: a blank answer reads "(blank)", the breakdown shows part scores with 1 decimal, and "Show only mistakes" on a perfect test leaves the list empty.
- Result rows don't repeat "Counted as correct".

Gab, 2026-12-02, in step 2 (written into `docs/04`): "Counted as correct" shows only for an accepted alternate or a 1-letter typo. "jose rizal" for "José Rizal" is an exact match, with no note.

Added during step 2 (not yet seen by Gab; the first two are written into `docs/06`):

- A choice outside 0 to 3, a true-or-false text other than `True` or `False`, or only blank items counts as no answer. Only as many enumeration answers are read as there are items.
- A test without a timer never times out, whatever the client says.
- `Test` gets `bankId`, so Leave can go back to the bank after a refresh.
- Answers typed but not checked in Practice are graded when the test is submitted, as the prototype does. See results asks first while any question is blank, also after checking the last one.
- A refresh in Practice opens the first unchecked question.
- If the time runs out and sending fails: "Time’s up, but your answers weren’t sent." with Try again.
- With more than 20 questions, the phone navigator's rows are shorter than 44px.

Gab, 2026-12-02, approved with the Milestone 8 plan (written into `CLAUDE.md`, `docs/02`, `04`, `05` and `06` in step 2):

- Identification grading ignores one final period, on both the typed and the saved answer.
- Curly apostrophes and double quotes count as straight ones.
- The 1-letter typo: the wrong, missing or extra character must be a letter or a space, never a digit or punctuation, and only letters count toward the 6.
- In Practice, on the last question, **See results** takes the place of the disabled Skip, asking "{n} unanswered. See results anyway?".
- `Check` gets a `response` field (what the student answered), so a refreshed Practice test can redraw checked questions.
- `Test` gets `secondsLeft` (built in step 1), so a wrong device clock can't end a test early.
- The "in a row" counter and `best_run` are Milestone 9's; until then they're 0 and null.
- Setup leaves out Delivery until Milestone 12. The API accepts `text` and `voice`.
- A refresh in Exam mode loses the unsubmitted answers (no browser storage).

### Grading and punctuation (after Milestone 7)

Gab, 2026-12-02. Written into `CLAUDE.md` and the docs in Milestone 8, step 2:

- Identification grading doesn't remove punctuation. Other ways of writing an answer go in the list of accepted answers (**Also accept**).
- SmartMock will suggest accepted answers based on the correct answer, especially one with punctuation. Not being built yet.

### Milestone 7

Gab, 2026-12-02, with the Milestone 7 plan:

- Saving a new question while the Drafts filter is on switches to All (also written into `docs/05`).
- `rate_limited` now reads "Too many tries. Wait a while and try again." (also in `docs/06`).

Approved with the Milestone 7 plan:

- The card being edited stays on the list if the filter changes.
- When a card leaves the list (a status change under a filter, or Delete), the focus moves to the next card, or to the filter if there isn't one.
- One draft marked by Mark all has its own singular wording.

Added during the browser check (not yet seen by Gab): Mark all and Write a question stay together when the toolbar wraps, and the badge on the phone tab bar grows to the right, away from the icon.

Approved by Gab with the step 4 plan of Milestone 5 (2026-12-02, written into `docs/02`):

- A sentence whose best answer is taken gives its next best.
- Singular and plural, acronym pairs, accents and "20 million" / "20,000,000" count as the same answer. Enumerations are compared as whole lists.
- A False statement keeps "a" and "an" correct. If no wrong option fits, the question stays a fill-in-the-blank.
- Basic mode refuses a count below 1 or above 50, mode `smart` and language `fil`. True or false needs `objective` among the formats.

### Basic mode rules (Milestone 5, steps 1 to 3)

These are also written into `docs/02`.

Approved with the plan:

- Settings that exist only in the spec or the PHP prototype (subject up to 5 words, 2 to 6 list items, key term lengths, plural endings to skip, million and billion, true or false) become new keys in **both** copies of `basic-mode-rules.json`. A test checks the copies match. Step 2 added `limits` and a few word lists under `languages.en`, and cut `yearPrepositions` to `in`.
- "What term refers to…?" only when the subject starts with an article and isn't a name, so "Photosynthesis is the process…" asks "What is the process…?" as in the sample.
- Key term score: 0.4 plus 0.05 for every use, the first included.
- "In what year" only for "in {year}".
- Built although the prototype skips them: no answer elsewhere in the question, whole-word blanks, billion as digits, "This treaty…" repaired before sentences starting with "This" are skipped.
- A blank line ends a sentence.
- The short stand-in list of common words, until a full list is chosen.

Added during step 1: an initial doesn't end a sentence ("Manuel L. Quezon"), unless the next word is a number or one that usually opens a sentence.

Added during step 2:

- A sentence about a person isn't asked as a definition ("What was a doctor?"), only with "Who…?".
- No definition from "There is…", "One … is…" or a subject holding "which", "that" and the like. No "called" answer from "named after…", "called to…".
- Lists may leave out the comma before "and". They still have to start with "The", as the spec says.
- A bracket after a term is left out of the answer, an acronym's long form isn't a person, and "consists", "refers", "includes" and "means" end a key term.

Approved by Gab before step 3 (2026-12-02), and written into `docs/02` with the two points added during step 3:

- No wrong option sits inside another, as whole words ("primary" beside "primary key").
- No wrong option is another way of writing the answer (singular or plural, acronym pair), and two options aren't the singular and plural of each other.
- "Inside" and "already in the question" mean whole words, so "MySQL" can be a wrong option for "SQL".
- Made-up years are never in the future.
- Made-up numbers: whole stays whole, a percentage never passes 100, and 0.75 and 0.25 are spare factors.
- Date options match the answer's form: full dates, or month and year.

Added during step 3:

- An answer that's already in the future, or over 100%, isn't held to those two limits.
- A made-up date is never a February 29 that doesn't exist.

Gab, 2026-12-02, with the Milestone 5 plan (written into `docs/02`, and the second also into `docs/05` and `generation.schema.json`):

- A true-or-false question **replaces** the fill-in-the-blank it's made from (every third question), alternating False and True. The history question it replaces was removed from `sample-output.json`, so the PHP prototype no longer matches that file there.
- A sentence with a good question beyond the question limit is skipped with the reason `overLimit`, "Over the question limit". Its UI text is added in Milestone 6.

### Milestone 6

Approved by Gab with the plan (2026-12-02):

- Common Markdown marks are removed from .md files (headings, bold and italics, list bullets, link addresses); the words stay.
- The `generate` rate limit is built now, not in Milestone 15 (Ready for launch).
- The downloader names itself only `SmartMock`. Web pages lose headings, tables and reference marks such as [1].
- Files are checked by content. A .docx that unpacks to something huge is refused. Text that isn't UTF-8 is read as Windows-1252.
- The job doesn't retry, and always deletes the temporary upload. Saving drafts works once, even if sent twice at the same moment.
- A cut text says "That was long, so SmartMock read only the first 100,000 characters."
- After saving, the bank shows the Questions tab with the new drafts on top.

Added during the browser check (not yet seen by Gab): the closing lists of a web page are left out.

### Milestones 2 to 4

Gab, 2026-12-02, with the Milestone 4 plan (the last two also written into `docs/05` and `docs/06`):

- No "Take a test" button on bank cards or the bank band until Milestone 8.
- A question over 1,000 characters is `prompt_too_long`.
- A wrong option matches the answer only if they're the same apart from capitals, accents and extra spaces. Symbols count.

Approved with the Milestone 4 plan:

- All of section 5.2's endpoints are built now, so Milestone 7 is screen work only.
- Until Milestone 6, an empty bank reads "No questions yet. Write one."
- One draft, and deleting a bank with one question, have their own singular wording.

Gab, 2026-12-02 (also written into `docs/05`, `docs/06` and `CLAUDE.md`):

- On phones, a plain signed-out visit to `/`, and Log out, show the start page with the panel closed. `/login`, `/signup`, `?next=` links and an expired session open it.
- "Keep me logged in" on the Log in tab, unticked by default: 14 days, renewing. Otherwise, and after sign-up, a session cookie.
- In Development, cookies are Secure only when the request is HTTPS. Everywhere else, always.
- The light-mode green, orange and red stay as they are, although some small text in them is below WCAG AA (recorded in `docs/05` section 7). Don't change them or raise it again, including in Milestone 15's page check.

Gab, 2026-12-02, with the Milestone 3 plan:

- A new account starts in English, even if the sign-up page was showing Tagalog. Sign-up sends no language; people change it in Preferences.

Approved with the Milestone 3 plan:

- A wrong language is `language_invalid` under `validation_failed`.
- The phone start page's top bar has the language switch, with a 44px tap area that doesn't make the bar taller.
- After log out, the signed-out pages go back to the switch's or browser's language.
- The app changes language once the server has saved. If saving fails, a toast says so and nothing changes.
- "SmartMock", "Tama! +1" and people's names are the same in both languages.

Approved with the Milestone 2 plan:

- A plain 401 or 403 has no error code, because `docs/06` lists none.
- Field problems (including `too_young`) are under `validation_failed`; `email_taken`, `login_failed` and `locked_out` are the top-level code.
- Passwords aren't trimmed. A birthdate in the future or over 120 years ago is `birthdate_invalid`.
- The minimum age on screen is a React constant (`MIN_AGE` in `src/api/errorText.ts`); the server's `App:MinAge` enforces it.

## Added beyond the specs

- **Added beyond `docs/05`:** a `danger` button variant (from the prototype), a `--flame` color token, a `--backdrop` token, and buttons at least 44px tall on phones.
