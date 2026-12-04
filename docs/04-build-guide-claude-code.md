# Building SmartMock version 1 with Claude Code in VS Code

This guide takes you from an empty folder to a working version 1. You work in VS Code with the Claude Code extension. For each milestone you paste one prompt, review Claude's plan, let it build, check the result, and commit.

`CLAUDE.md` in the root of `D:\SmartMock` holds the project rules. Claude Code reads it at the start of every conversation, so the prompts below can stay short.

Two docs hold the details the prompts point to:

- `docs/05-v1-screens-and-design.md`: every screen, how navigation works, the wording, colors, fonts and motion.
- `docs/06-v1-api-and-data.md`: the database tables, the API calls, grading and the error messages.

The prototype you picked is in `docs/prototypes/v1-ui/`. Open `smartmock-v1-play.html` in Chrome next to the app you're building to compare them.

**Where things stand (2 December 2026).** The docs in this folder are final for version 1, and everything you decided is in them, so Claude Code shouldn't have to guess. A few things are still open, and none of them blocks building:

- **The Tagalog wording** in `tl.ts`: you review it before launch.
- **The host:** chosen in Milestone 15.
- **The Philippine Data Privacy Act** rules for users under 18: checked before launch.

If Claude Code finds a gap or a contradiction in the docs, it asks you instead of guessing (`CLAUDE.md` tells it to). Bring the question to the SmartMock project, and the docs get fixed there and saved here.

## 1. Install what you need

| Tool | Notes |
| --- | --- |
| VS Code | Version 1.94 or later |
| Claude Code extension | In VS Code, press Ctrl+Shift+X, search "Claude Code" (publisher Anthropic), and click Install. Sign in with a paid Claude plan (Pro, Max, Team or Enterprise) or a Claude Console account. |
| .NET 10 SDK | From dot.net. Check with `dotnet --version`. |
| Node.js LTS | From nodejs.org. Check with `node --version`. |
| Git for Windows | From git-scm.com. Check with `git --version`. |
| PostgreSQL | From postgresql.org, with pgAdmin. Remember the password you set for the `postgres` user. |
| EF Core tools | In a terminal: `dotnet tool install --global dotnet-ef` |
| C# Dev Kit extension | Optional. It helps when you read the C# code yourself. |

## 2. Set up the folder

1. In VS Code, choose File > Open Folder and pick `D:\SmartMock`. You should see `CLAUDE.md` and `docs`.
2. Open a terminal in VS Code (Ctrl+`) and run:
   ```
   git init
   git add .
   git commit -m "Add planning docs and CLAUDE.md"
   ```
3. Create a **private** repository on GitHub called `smartmock` and push to it. GitHub shows the exact commands after you create it. This is your backup. It's also what lets me (Claude in the SmartMock project) read the code later if you want a review.

## 3. Using Claude Code

1. **Open it.** Click the Spark icon at the top right of the editor, or open the Command Palette (Ctrl+Shift+P) and type "Claude Code".
2. **Choose a mode.** The mode selector is at the bottom of the prompt box:
   - **Plan:** Claude reads the code and writes a plan, but changes nothing until you approve.
   - **Manual:** Claude asks before every file edit and most commands. Use this while you're learning the codebase.
   - **Edit automatically:** Claude edits without asking. Use this once you trust the plan.
3. **Mention files.** Type `@` plus a file name to point Claude at it, for example `@docs/02-basic-mode-question-generator.md`.
4. **Undo.** Hover a message and use rewind to undo Claude's file edits back to that point. Rewind doesn't undo commands Claude ran, and it doesn't replace Git, so commit after every milestone.

### The loop for each milestone

1. Start a **new conversation**, so the last milestone's details don't crowd this one.
2. Switch to **Plan** and paste the milestone's prompt.
3. Read the plan. Ask for changes until it matches what you want. It's fine to ask "why?".
4. Approve, and let it build in Manual mode or Edit automatically.
5. Ask it to run the tests if it hasn't already. Everything should pass.
6. Try the feature yourself using the "Check" list, side by side with the prototype.
7. Commit: `git add .`, then `git commit -m "<milestone name>"`, then `git push`.

### When something goes wrong

- **Explain it in one message.** Say what you did, what you expected and what happened. Paste the error text.
- **When a screen looks wrong,** point Claude at the screen's section in `docs/05` and describe the difference from the prototype. A screenshot pasted into the prompt box helps too.
- **Start over cleanly.** If two corrections don't fix it, start a new conversation and describe the problem again with what you've learned.
- **Undo a bad change.** Use rewind, or `git restore .` to go back to your last commit.
- **Bring it back here.** For questions about the plan, design or rules, ask me in the SmartMock project.

## 4. Milestones

Each milestone ends with something you can try in the browser. Do them in order.

### Before Milestone 1: check that Claude Code understood the docs

Start one conversation in **Plan** mode with this prompt. It writes nothing, and it shows you whether Claude Code read the rules the way you meant them.

```
Read CLAUDE.md and @docs/README.md. In about 10 bullets, tell me what we're building in version 1, what's out of scope, and how you'll work with me. Then skim @docs/05-v1-screens-and-design.md and @docs/06-v1-api-and-data.md and list anything that looks unclear or contradictory. Don't write any code or create any files.
```

If it lists something real, ask about it in the SmartMock project before you start. Otherwise go on to Milestone 1 in a new conversation.

### Milestone 1: Project skeleton and design tokens

```
Set up the empty SmartMock solution as described in CLAUDE.md (Stack, Project layout, Commands): the solution file, src/SmartMock.Api (ASP.NET Core Web API, .NET 10, controllers), src/SmartMock.Generation (class library), src/SmartMock.Web (React + TypeScript with Vite, React Router, TanStack Query, Tailwind CSS, Vitest), tests/SmartMock.Generation.Tests and tests/SmartMock.Api.Tests (xUnit).
Add GET /api/health returning {"status":"ok"}, a Vite dev proxy from /api to the API, and the production setup where the API serves the React build. Add a .gitignore for .NET, Node and VS Code, and one passing test on each side.
Set up the look from sections 2 and 3 of @docs/05-v1-screens-and-design.md: tokens.css with the light and dark colors and the five highlighter hues mapped into Tailwind, the three self-hosted fonts in public/fonts (I'll download the .woff2 files if you tell me which ones), and the shared components (Button with its variants, Pill, Field, InlineConfirm, Toast, Ring, and the SVG icons from docs/prototypes/v1-ui/app.jsx). Show them on a temporary page at / that also shows the health check result.
No database or login yet. Plan first.
```

Check:

- `dotnet test` and `npm test` pass.
- Start the API and `npm run dev`. http://localhost:5173 shows that the API is OK, with the buttons and pills looking like the prototype's.
- Switch Windows to dark mode and the page turns dark.

### Milestone 2: Database, accounts and the app shell

```
Add PostgreSQL with EF Core (Npgsql, snake_case names) and ASP.NET Core Identity with cookie login, following CLAUDE.md and the users table, Conventions and section 5.1 of @docs/06-v1-api-and-data.md (antiforgery, problem details with error codes, 401 instead of redirects, and one helper that reads the user's id from the login cookie). Keep the connection string in dotnet user-secrets as ConnectionStrings:Default, matching Getting started in README.md.
Sign up asks for name, email, password and birthdate, and rejects anyone under the minimum age in config (13).
React: the log in and sign up page from section 5.1 of @docs/05-v1-screens-and-design.md (on desktop the form is on the page; on phones a start page whose Log in or sign up button, stuck to the bottom of the screen, opens the form in a panel from the bottom), without the share-code box for now, and the app shell from section 4: the routes, the desktop header with Home, Banks and Results, the phone tab bar (Home, Banks, Results, Account), the account menu with Log out, and placeholder pages for Home, Banks and Results. Pages that need an account send signed-out visitors to /login?next=<path>.
Integration tests for register, the under-13 rejection, log in, log out, and a missing antiforgery header. Propose how the tests get a database. Plan first.
```

Check:

- You can sign up, log in, refresh the page and stay logged in, and log out.
- A birthdate under 13 is refused.
- On desktop the form is on the page. At phone width, Log in or sign up opens it in a panel from the bottom on the Log in tab (and /signup opens it on the Sign up tab). Escape, the × button and a tap outside close it, and focus goes back to the button.
- At phone width the tab bar appears at the bottom, and the header navigation disappears.
- `appsettings.json` has no password in it.

### Milestone 3: Preferences and app language

```
Add the Preferences page and the app language, following App language under Product rules in CLAUDE.md and section 5.13 of @docs/05-v1-screens-and-design.md.
Set up the UI text dictionaries src/SmartMock.Web/src/i18n/en.ts and tl.ts with a small t() helper and a language context, and move every existing string into them. Start tl.ts from the TL table at the top of docs/prototypes/v1-ui/app.jsx. Save the choice in users.language through GET and PUT /api/me/preferences. Preferences opens from the account menu, and changing it updates the page right away. Signed-out pages use the browser's language, with an English or Tagalog switch kept in localStorage. Error codes from the API are shown with t("errors.<code>").
Tests: tl.ts has every key en.ts has; PUT accepts only en or tl; a user can't read or change another user's preferences; the header shows Tagalog after switching. Plan first.
```

Check:

- Switch to Tagalog on Preferences and confirm the header and tab bar change without a reload.
- Log in from another browser and confirm the app is still in Tagalog.

From here on, every milestone adds its text to both `en.ts` and `tl.ts`.

### Milestone 4: Banks and the question editor

```
Build banks and hand-written questions: the Question banks page, the bank page's Questions tab and the question editor from sections 5.3, 5.4 and 5.5 of @docs/05-v1-screens-and-design.md, with the banks and questions tables and the endpoints in section 5.2 of @docs/06-v1-api-and-data.md.
Each bank gets its highlighter hue when created. Questions come in three formats (objective, enumeration, trueFalse) with an optional explanation and the check_explanation rule. Hand-written questions are origin manual and status ready. Leave out the Share button, the Generate drafts tab and the draft actions for now.
Follow Who the user is, Request bodies, Ownership and Queries in the Conventions of @docs/06-v1-api-and-data.md: read a user's banks and questions through one helper (such as db.Banks.OwnedBy(userId)), give each request body its own input class, and use LINQ only.
Tests for every endpoint, including that another user's bank or question returns 404, that an extra userId or id in a request body is ignored, and the check_explanation rule. Plan first.
```

Check:

- Create a bank, rename it, and add one question of each format.
- Change an answer and confirm "Check this explanation" appears, and that editing the explanation clears it.
- Sign in as a second user and confirm you can't open the first user's bank, even by typing its number into the address bar.

### Milestone 5: Basic mode generator (logic only)

This is the biggest milestone. It has no screens, just the generator and its tests.

```
Implement basic mode in src/SmartMock.Generation as RuleBasedQuestionGenerator : IQuestionGenerator, following @docs/02-basic-mode-question-generator.md. English only for now.
Copy docs/data/basic-mode/basic-mode-rules.json into the project, bind it to an options class, and take every word list, pattern, weight and limit from it. Return the GenerationResult shape in docs/data/basic-mode/generation.schema.json.
The PHP prototype in docs/prototypes/ shows how the rules behave; use it as a reference, not code to translate line by line.
Tests: the three sample paragraphs in docs/prototypes/samples.php should produce the questions in docs/data/basic-mode/sample-output.json (compare format, prompt, answer, options as a set, and acceptedAnswers; ignore stats and timing). Also add small unit tests for each rule and filter.
Plan first, split the work into steps, and stop after each step so I can check it.
```

Check:

- All tests pass.
- Ask Claude to list any question that differs from `sample-output.json` and explain why.

### Milestone 6: Generate drafts from text, a web page or a file

```
Add the Generate drafts tab from section 5.6 of @docs/05-v1-screens-and-design.md, with the sources table, the endpoints and the job in section 5.3 of @docs/06-v1-api-and-data.md, and the URL and upload rules in CLAUDE.md's Security rules.
Use SmartReader for web pages, PdfPig for PDF and DocumentFormat.OpenXml for .docx. The job extracts the text, runs the generator and stores the result on the source; the page polls GET /api/sources/{id}, replays the sentence scan, lists the questions with tick boxes and the skipped sentences with their reasons, and saves only the ticked ones as drafts. Include "See the text SmartMock read" with "Edit and generate again".
Tests: text under 10 words, private and loopback URLs (also through a redirect), a file over 10 MB, a renamed file of the wrong type, and saving drafts twice. Plan first.
```

Check:

- Try a Wikipedia article, a PDF of your notes, and a .docx.
- A scanned PDF gives the "couldn't find any text" message.
- `http://localhost` and `http://192.168.1.1` are refused.

### Milestone 7: Review drafts

```
Add draft review to the bank page, following the Questions tab in section 5.4 of @docs/05-v1-screens-and-design.md: the All, Drafts and Ready filter with counts, the draft styling and pills (status, format, origin with rule and score), Mark ready, Back to draft, Mark all drafts ready, and the drafts badge on Banks in the header and tab bar. Only ready questions can appear in tests. Endpoints are in section 5.2 of @docs/06-v1-api-and-data.md. Plan first.
```

Check: generate from a page, then fix two drafts, delete one, mark one ready, and mark the rest ready at once. The Banks badge goes down to nothing.

### Milestone 8: Taking tests and results

```
Build test taking: test setup, the test runner, the results page and the Results history, from sections 5.9 to 5.12 of @docs/05-v1-screens-and-design.md. Use the attempts and attempt_answers tables, the rules in section 4.1 and 4.2, and the endpoints in section 5.4 of @docs/06-v1-api-and-data.md. Text delivery only for now; voice comes in milestone 12.
Grade on the server from the attempt's own copy of each question. Practice checks each answer as it goes; Exam sends all answers on submit. Include the timer, Leave, the keyboard shortcuts, the verdict against the 75% pass mark, the confetti, "New best for this bank", the breakdown by type and "Show only mistakes". Make "Start a test" on the Results page open setup as described in section 4.
Unit tests for grading: letter case, punctuation (it counts, apart from one final period), accents, a 1-letter typo on answers of 6+ letters (and not on shorter ones), accepted alternates, enumeration in any order and partly right, true or false, and run_as for objective questions without 3 wrong options. Integration tests: another user's attempt returns 404, and a test can't be checked after the deadline.
Plan first, split the work into steps (setup, runner, results, history), and stop after each step so I can check it.
```

Check:

- Take one test in Practice mode and one in Exam mode, and compare them with the prototype.
- Type "jose rizal" for "José Rizal" and confirm it's marked right. Then, in another test, type "jose rizl" and confirm it's right with "Counted as correct", which shows only for a small typo or an accepted alternate.
- Set a 5-minute timer, wait it out, and confirm the result says time ran out.
- Results lists both tests, newest first.

### Milestone 9: Home, streak, 7-day chart and "in a row"

```
Build the Home page from section 5.2 of @docs/05-v1-screens-and-design.md: the greeting, the big Start a test button, the four tiles, the "Pick up where you left off" card with Quick practice, the Last 7 days chart and Your banks. Add GET /api/me/progress as described in section 4.3 of @docs/06-v1-api-and-data.md, worked out from the user's finished attempts in Philippine time, using TimeProvider.
In Practice mode, show the "{n} in a row" counter from 2 up, reset it on a wrong or partly right answer, save the longest run as best_run, and show "best run {n} in a row" on the results page.
Tests with a fake clock: a streak that crosses midnight in Asia/Manila; a day with no test resets it; no test yet today keeps yesterday's streak; unfinished attempts don't count; the chart always has 7 days, with 0 for empty days; another user's attempts never count; best_run with a partly right enumeration in the middle of a run. Plan first.
```

Check:

- Take a test and confirm the streak shows 1, the flame lights up and today's bar grows by the number of questions.
- In Practice mode, get three right in a row and watch the counter, then get one wrong and watch it reset.
- Quick practice starts a 10-question Practice test straight away.

### Milestone 10: Share a bank by code

```
Add bank sharing by code: the Share panel with the big share code, Copy code and Copy link, the shared bank preview at /s/{code}, the "Got a code from a classmate?" box on the Question banks page and the pills on bank cards, from sections 5.1 (the code field), 5.3, 5.7 and 5.8 of @docs/05-v1-screens-and-design.md, following the Sharing rules and the share-code security rule in CLAUDE.md and sections 4.4 and 5.5 of @docs/06-v1-api-and-data.md.
Codes are 8 characters with no 0, O, 1 or I, stored without the dash and shown as XXXX-XXXX. One helper on the server and one in React normalize what people type (any case, spaces, the dash, or a pasted link).
Signed-in users can take a test from a shared bank (saved in their own history with the share code) and save a copy. Guests come in the next milestone, so for now /s/{code} can ask signed-out visitors to log in. Add the rate limits for the share endpoints.
Sharing ends by itself after 30 days, with Keep sharing on the panel (share_expires_at, the extend endpoint, and the CleanUpJob step), and the wrong-code limit: after 20 wrong codes in an hour, share calls return 429 share_tries_used for an hour, counted in memory by account or IP address. Both are in section 4.4 of @docs/06-v1-api-and-data.md.
Tests: code normalizing; the preview never includes answers, drafts, explanations or the owner's email; a turned-off or replaced code returns 404; a code stops working at share_expires_at and Keep sharing keeps the code and moves the date (fake clock); the 21st wrong code is blocked even when it's right, and the block lifts after an hour; a copy is independent of the original and copies_count goes up; a test taken from a shared bank still shows its result after sharing is turned off; only signed-in users can save a copy; owners can't copy their own bank. Plan first.
```

Check:

- Share a bank from one account, type its code (in lowercase, without the dash) into Question banks in a second account (use a private window), take a test from it, then save a copy.
- Edit the copy and confirm the original didn't change.
- Turn sharing off and confirm the code now says it doesn't work, while the saved copy is still there.
- Copy link and open it: it shows the same preview.
- The share panel says when sharing turns off by itself. To test the end without waiting 30 days, set `share_expires_at` to a minute from now in the database, then confirm the code stops working and the panel shows sharing as off.
- Type 20 made-up codes in a row, then the right one: it says too many codes didn't work. Another account can still open the code.

### Milestone 11: Guests take a test from a share code

```
Let people take a test from a share code without an account, following the Guests rules and the share-code security rule in CLAUDE.md, section 4.5 of @docs/06-v1-api-and-data.md, and the guest parts of sections 4, 5.1, 5.8, 5.9 and 5.11 of @docs/05-v1-screens-and-design.md.
Signed out, /s/{code} shows the preview with "Take a test" and "Log in to save a copy". The log in page (and the phone start page) gets the share-code box. Guests see the guest shell (logo, Guest pill, "Log in or sign up") and nothing else. Guest tests live in IMemoryCache under a random id, expire after 2 hours, run text only, and use the same runner and grader through the guest-tests check and submit endpoints. The results page shows the guest note.
Tests: a guest can preview, start, check and submit; answers never come back before a question is checked or the test is submitted; turning off sharing, replacing the code or the code ending ends a guest test in progress with a 404; wrong codes are counted by IP address for guests, and a guest test that's already open keeps working during a block; voice is refused; a signed-out request to any other endpoint returns 401; no rows are written to the database. Plan first.
```

Check:

- In a private window, without logging in, type a share code into the start page's share box and take one test in Practice mode and one in Exam mode.
- Confirm there's no Voice option and no way to reach banks, copies or history.
- Start a guest test, turn sharing off from the owner's account, and confirm the guest's next answer says the test has ended.

### Milestone 12: Voice

```
Add voice delivery using only the browser's Web Speech API, following Text vs voice delivery in @docs/01-smartmock-plan.md and the Delivery option and voice bar in sections 5.9 and 5.10 of @docs/05-v1-screens-and-design.md.
Read each question aloud with speechSynthesis in the question's language; for multiple choice, read the options as A to D. Listen with SpeechRecognition, show the transcript, and let the user use it or discard it before it counts. Map spoken answers as described in section 5.10. Offer Voice only to signed-in users whose browser has speechSynthesis (never to guests). Where SpeechRecognition is missing, read questions aloud and let the user type, with the hint from section 5.9. Always keep the typed answer box so the user can switch mid-test. Plan first.
```

Check:

- Take a whole test by voice in Chrome or Edge.
- In Firefox, Voice reads questions aloud and the hint says to type answers.
- As a guest on a shared bank, the Voice option is hidden.

### Milestone 13: Filipino and Taglish

```
Add Filipino and Taglish to basic mode following the Filipino and Taglish section of @docs/02-basic-mode-question-generator.md and the Filipino entries in basic-mode-rules.json: per-sentence language detection, the Filipino patterns and question words, and the Filipino spelling swaps in identification grading. Add tests using the example sentences in the doc. Plan first.
```

Check: try real Filipino notes from Araling Panlipunan or Filipino class. These patterns haven't been tested on real notes yet, so expect to tune them.

This milestone is about the language of the notes and answers. It's separate from the app language in Milestone 3.

### Milestone 14: Import a test

Added by Gab on 4 December 2026.

```
Add the Import a test tab from section 5.6a of @docs/05-v1-screens-and-design.md: one text box the user types or pastes into, or fills from a file or photos, then checks before Find questions. Follow @docs/07-import-a-test.md for the parser and section 5.3a of @docs/06-v1-api-and-data.md for the two endpoints (imports/file-text and banks/{id}/imports, both in the request, no Hangfire job) and the new columns (questions.import_flags, questions.dropped_options, origin imported, sources.purpose, kind photos), with a migration.
Follow section 8 of docs/07 (Code notes) for where each piece goes and what to reuse. Build TestPaperParser in SmartMock.Generation/Import/ with its word lists in import-rules.json. Write its tests first, against the sample papers and expected results in @docs/data/import/README.md, and don't change an expected file to make a test pass. Add new DocxLines and PdfLines readers (Word's numbering rebuilt, bold, underline and highlight kept; PdfPig blocks and lines) and BoxText, which turns their lines into the box's text with * before marked choices. Leave DocxText and PdfText as they are.
For the tab, follow the "In the prototype" table in section 5.6a of docs/05: take the layout, wording and styles of Importer and UploadDialog from docs/prototypes/v1-ui/app.jsx and style.css, split into real components, and leave out what section 10 lists. parseTestPaper in app.jsx is the same rules in JavaScript, for reference only.
Photos and scanned PDFs are read in the browser with tesseract.js (eng and tgl) and pdfjs-dist, self-hosted under public/ocr/ and loaded only on this tab. Photos are never uploaded.
Also: Mark ready refuses a question with an empty answer (409 answer_needed), mark-all-ready skips them and reports needAnswer, and the question cards and editor show the import flags.
Plan first, split the work into steps (parser, file readers and the two endpoints, the tab, photo reading), and stop after each step so I can check it.
```

Check:

- Import a real test paper as a .docx and as a PDF, one with an answer key and one without.
- Open the prototype's Import a test tab next to yours and compare the box, the upload popup (desktop and phone) and the result list.
- Drag a .docx onto the text box: the upload popup opens with it and previews its text. Do the same with two phone photos and a scanned PDF (page thumbnails, then Read the pages).
- Upload a .docx with the answers in bold: the text appears in the box with a * before each answer's letter (*b.) before you press Find questions.
- Photograph a printed test with your phone and import it. Fix a misread number in the text box before Find questions.
- A scanned PDF offers "Read the pages".
- A draft without an answer can't be marked Ready; Mark all drafts ready leaves it and says so.
- In the browser's network tab, no photo is uploaded.

### Milestone 15: Ready for launch

```
Prepare version 1 for launch: check every page against @docs/05-v1-screens-and-design.md at 360, 390 and 412px wide and on desktop, in light and dark mode and with reduced motion turned on; check that every string is in en.ts and tl.ts; add a privacy policy page (what we store, birthdate, users under 18, and that nothing about guests is stored), the not-found page, friendly error messages for every code in section 8 of @docs/06-v1-api-and-data.md, the remaining rate limits from section 9, the daily clean-up job, and production settings from environment variables. Set up database access as in section 11 of @docs/06-v1-api-and-data.md: the database reachable only from the app's server, a limited smartmock_app login for the running app, a smartmock_owner login that runs migrations from a migration bundle in the deploy step (never at startup), and the one-time SQL script for them, checked against Hangfire. Don't choose a host yet; list what each step needs. Plan first.
```

Before launch, also:

- **Review the Tagalog.** Read every string in `tl.ts`, or ask a Filipino teacher to.
- **Choose a host.** Ask me in the SmartMock project for a comparison.
- **Lock down the database.** Once the host is chosen, run the setup from section 11 of `docs/06`, and confirm that the app's login can't create or drop a table and that the database can't be reached from your own internet connection.
- **Check the law.** Confirm what the Philippine Data Privacy Act requires for users under 18.

## 5. Decisions this guide follows

All decided by Gab on 1 December 2026:

- **Database:** PostgreSQL.
- **Minimum age:** 13.
- **Questions without 3 wrong options:** in a multiple-choice test, they're asked as identification. Enumeration and true-or-false questions keep their own format.
- **Uploaded files:** up to 10 MB.
- **Sharing a bank (added to version 1):** by a short share code (Gab, 2 December 2026), with a link holding the same code as a shortcut. Anyone with the code can preview the questions without answers and take a test from the bank. People who are signed in can also save their own copy. No shared editing.
- **Share-code safety (2 December 2026):** sharing turns off by itself after 30 days unless the owner keeps it on, and 20 wrong codes in an hour block share-code lookups for an hour.
- **Server safety (2 December 2026):** the user's id comes only from the login cookie, no SQL is built from strings, and in production the database is reachable only from the app's server, which uses a limited login.
- **App language (added to version 1):** a Preferences page where each user picks English or Tagalog for the interface. Questions stay in the language they were written in.
- **Progress (added to version 1):** a day streak, a 7-day chart of questions answered, and an "in a row" counter in Practice mode, all worked out from the user's own tests. No leaderboards, badges or reminders.
- **Look and screens:** the more engaging prototype, with each bank's highlighter color, the big "Start a test" button on Home instead of in the header, and a bottom tab bar on phones with Home, Banks, Results and Account (no Start test button there, 2 December 2026).
- **Guests (added to version 1):** signing in is optional only for taking a test from a share code. Guests type or tap their answers (no voice), their results aren't saved, and they aren't asked their age. Everything else needs an account.
- **Import a test (4 December 2026):** added to version 1, files and photos. Rules find the questions and the answer key; photos and scanned PDFs are read in the browser, so they never leave the device.
- **Web pages:** the user pastes the URL of a public page on the internet, and the server downloads it. The server downloads at most 5 MB from that URL, which is far more than a normal article page. Addresses on a local network are refused.
