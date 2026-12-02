# Build progress

Read this at the start of every session. Update it when a milestone is finished, so the next session can start from a clean conversation. Milestones and their prompts are in `docs/04-build-guide-claude-code.md`.

Never put passwords, connection strings or other secrets in this file. It goes to GitHub.

## Where we are

- **Last finished:** Milestone 4 (2026-12-02).
- **In progress:** Milestone 5: basic mode generator (logic only). Steps 1 to 3 of 4 are done, not committed yet. See "Milestone 5 so far".

## Milestones

| # | Milestone | Status |
| --- | --- | --- |
| 1 | Project skeleton and design tokens | Done |
| 2 | Database, accounts and the app shell | Done |
| 3 | Preferences and app language | Done |
| 4 | Banks and the question editor | Done |
| 5 | Basic mode generator (logic only) | In progress |
| 6 | Generate drafts from text, a web page or a file | |
| 7 | Review drafts | |
| 8 | Taking tests and results | |
| 9 | Home, streak, 7-day chart and "in a row" | |
| 10 | Share a bank by code | |
| 11 | Guests take a test from a share code | |
| 12 | Voice | |
| 13 | Filipino and Taglish | |
| 14 | Ready for launch | |

## This computer

- .NET SDK 10.0.404, Node 24.11.1, `dotnet-ef` 10.0.5 (older than the EF packages, so it prints a warning; `dotnet tool update --global dotnet-ef` clears it).
- PostgreSQL 18.4 runs as a Windows service. `psql` isn't on PATH; it's in `C:\Program Files\PostgreSQL\18\bin\`.
- The local database connection is saved in .NET user secrets as `ConnectionStrings:Default`. The `smartmock` database exists, with the `InitialAccounts` and `BanksAndQuestions` migrations applied.
- `npm test` fails with "Vitest failed to find the runner" when the path starts with a lowercase `d:`. Use `D:\`. (A `root` setting in `vite.config.ts` didn't fix it.)
- No Docker and no Python.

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

## Milestone 5 so far

The plan has four steps, and Claude stops after each one so Gab can check it.

1. **Text and sentences (done):** in `src/SmartMock.Generation`: the rules file and `BasicModeRules`, the request and result types, `IQuestionGenerator`, `GenerationJson`, `TextCleaner`, `SentenceSplitter` and `SentenceFilter` (length, questions, linking words).
2. **Facts and questions (done):** `Terms/` (`TermExtractor`, `TextProfile`, `TermPool`), `Detection/` (one class per rule, `QuestionBuilder`, `TextAnalyzer`) and `ReferenceRepairer`. `TextAnalyzer.Analyze(text)` gives every candidate question, what became of each sentence, and the term pool. All expected sample questions except the true or false are among the candidates, with matching scores, notes and rewrites.
3. **Answers and options (done):** `Answers/`. `AnswerCompleter(rules, timeProvider).Complete(analysis)` gives every candidate its accepted answers and wrong options, and takes the identification-only penalty. All expected sample questions except the true or false now match in options, accepted answers and score. At the end: 242 generator and 125 API tests, all passing.
4. **Selection and samples (next):** picking the best, true or false, skipped reasons, `RuleBasedQuestionGenerator` (it needs a `TimeProvider`), the 3-sample test and a list of any differences.

The rules in the next three lists are also written into `docs/02`.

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

Seen on made-up notes, not fixed:

- Name options mix every kind of name: "What is the largest ocean on the planet?" offers a war, "Earth" and "Random Access Memory".
- Number options come from unrelated facts ("A leaf has _____ sides" offers 206 and 12). "%" and "percent" count as different units.
- The singular and plural rule saves the odd wrong alternate ("gas" gives "ga").
- A list that doesn't start with "The" ("Precipitation includes rain, snow, sleet, and hail.") makes no enumeration.
- A two-word key term can swallow a verb ("plants need") or cut a longer term ("central processing"). A fuller common-words list would help only a little.

## Decisions made while building

Gab, 2026-12-02, with the Milestone 5 plan (written into `docs/02`, and the second also into `docs/05` and `generation.schema.json`):

- A true-or-false question **replaces** the fill-in-the-blank it's made from (every third question), alternating False and True. The history question it replaces was removed from `sample-output.json`, so the PHP prototype no longer matches that file there.
- A sentence with a good question beyond the question limit is skipped with the reason `overLimit`, "Over the question limit". Its UI text is added in Milestone 6.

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
- The light-mode green, orange and red stay as they are, although some small text in them is below WCAG AA (recorded in `docs/05` section 7). Don't change them or raise it again, including in Milestone 14's page check.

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

## Notes for later milestones

- **Breakpoints:** Tailwind's `max-[820px]:` means narrower than 820px. For "820px and narrower" in `docs/05`, write `[@media(width<=820px)]:` (`phone:` already includes 720px).
- **Milestone 6:** add `questions.source_id` with the `sources` table. The bank page gets its tabs with Generate drafts, and the empty bank gets its full sentence from `docs/05` 5.4 back.
- **Milestone 7:** the filter, draft styling, Mark ready, Back to draft, Mark all, and the rule-and-score pill. Their endpoints already exist.
- **Milestone 8:** add Take a test to the bank cards and the bank band, and fill `bestPercent`. Ask Gab how identification grading treats `-5` and `5`: `docs/06` 4.2 removes punctuation, so they'd grade as the same answer, although the editor lets one be a wrong option for the other.
- **Milestone 9:** nothing shows a date yet, so there's no `en-PH` / `fil-PH` date helper.
- **Milestone 10:** the share-code box beside the New bank form, Share on the bank band, and the "Shared by code" and "Copy of" pills.
- **Milestone 11:** ask Gab about the guest header. `CLAUDE.md` gives guest pages the language switch; the guest shell in `docs/05` section 4 lists the logo, pill and button, "and nothing else".
- **Before launch:** Gab reviews `tl.ts`. Only part of it comes from the prototype; log in, sign up, errors, not found and much of the question editor are new drafts.
- **Milestone 7:** the drafts badge on Banks, header and tab bar.
- **Milestones 10 and 11:** the share-code box on the log in page and phone start page, including hiding the bottom bar while the box is in use.
- **Milestone 14:** rate limits for register and log in; behind the host's proxy, forwarded headers so requests count as HTTPS; keep the data-protection keys somewhere that survives a redeploy, or everyone is logged out.
- **Added beyond `docs/05`:** a `danger` button variant (from the prototype), a `--flame` color token, a `--backdrop` token, and buttons at least 44px tall on phones.
- **Versions held back:** TypeScript 6.0 (`typescript-eslint` doesn't support 7), `jsdom` 29 (30 and later need a newer Node), and `Microsoft.AspNetCore.*` packages on 10.0.x (11 targets .NET 11).

## Waiting on Gab

Nothing right now.

## How to start the next session

Open a new conversation, switch to Plan mode, and send:

```
Read @PROGRESS.md, then do the next milestone using its prompt in @docs/04-build-guide-claude-code.md. Plan first.
```

At the end of a milestone: update this file, then commit and push.
