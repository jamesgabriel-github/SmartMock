# Build progress

Read this at the start of every session. It holds only what's still to be done. The record of finished milestones is in `HISTORY.md`: search it when you need it, and don't read it all.

Never put passwords, connection strings or other secrets in this file. It goes to GitHub.

## Where we are

- **Last finished:** Bulk select on the Bank page: mark ready or delete several questions at once (2026-12-07). Before that, Milestone 14, step 4: photos and scanned PDFs, which completes Import a test (2026-12-05), and fixes for photos (2026-12-05 and 2026-12-06).
- **Next:** steps 2 and 3 of More dependable photo reading (under To build), then Milestone 15, Ready for launch. Gab's checks of Milestone 14 and of bulk select are under Waiting on Gab.

## To build

The full prompt and check list for each milestone are in `docs/04-build-guide-claude-code.md`.

### More dependable photo reading (Gab, 2026-12-06), before Milestone 15

Plan approved by Gab; stop after each step. Step 1 (wording) is done, and what was tested is in `HISTORY.md`. React and docs only; no packages; photos stay on the device.

- [ ] **Step 2: read again around a missing number.** In `reading/`: keep each line's box and words (`layout.ts`); find a line numbered n whose next numbered line is n+2 (numbers as in `PaperReader.Question()`, same page, at most 3 a page). `DrawPage` takes a region (fractions of the page), drawn from the original (`images.ts`, `pdf.ts`). Draw from line n to line n+2 with capitals about 40px, then 50px if n+1 still isn't there. Replace or insert only the line starting n+1, matched by height on the page. On failure keep the first reading; Cancel still stops. Check the math photo gives 14 of 14 in headless Edge.
- [ ] **Step 3: "Lines to check"** under the box after photos or a scan. A word rated under 75 marks its line; each entry shows that strip of the photo (`lineStrip`, a data URL), the line with the doubtful words in `<mark>`, **Show in the box** (selects and scrolls to it) and **Looks right**. An entry goes once its line in the box changes; identical lines go by order. Over 40 lines: only a message. In memory only; **Undo** brings back the earlier list; nothing new is sent; Find questions isn't blocked. Strips come from whichever reading is used, before its canvas is freed. Strings: `import.checkTitle` "Lines to check ({n})", `checkHelp` "The reader wasn’t sure about these. Compare each with the picture. It can miss mistakes too, so look over the rest.", `checkShow` "Show in the box", `checkOk` "Looks right", `checkPicture` "This line in the photo", `checkMany` "The reader wasn’t sure about much of this text. Check all of it, or try a clearer photo.", with Tagalog drafts. Before settling on 75, count what it flags and misses on other pages. Click through at 360px and desktop, both languages, light and dark. Update `docs/05` 5.6a and `docs/07` section 4.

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

- **Photos of part of a page:** on a crop of four questions, the reader moved the "d)" choices to the end, as if they were another column.
- **Suggested accepted answers:** suggest other ways of writing the correct answer, for the user to add to **Also accept**.
- **Smaller React bundle:** the main script is 596 kB (180 kB zipped), over Vite's 500 kB warning. Loading some pages only when opened would fix it. Milestone 15 at the latest. The photo reader and pdf.js are already loaded only when needed.

## Notes for the work ahead

- **Voice and hand-written questions:** they have no `language`, so they're read and heard as English, also when written in Filipino. They don't get the spelling swaps either.
- **Voice on real devices:** if recognizers often write a spoken "B" as "be" or "C" as "see", consider taking those as the letters.
- **Import docs:** `docs/07` section 4 and `docs/05` section 5.6a don't have the wording approved with Milestone 14, step 4, and `docs/07` still calls the `tgl` data fast. The decisions are in `HISTORY.md`.
- **Breakpoints:** Tailwind's `max-[820px]:` means narrower than 820px. For "820px and narrower" in `docs/05`, write `[@media(width<=820px)]:` (`phone:` already includes 720px).
- **Versions held back:** TypeScript 6.0 (`typescript-eslint` doesn't support 7), `jsdom` 29 (30 and later need a newer Node), and `Microsoft.AspNetCore.*` packages on 10.0.x (11 targets .NET 11).
- **Browser checks:** headless Edge needs focus emulation (`Emulation.setFocusEmulationEnabled`) for the clipboard, and right after a resize it can still show the desktop menu at a phone width; load the page at that width to be sure. It can also mark a page hidden, which stops animations (a result's ring stays near 0%); `Page.bringToFront` fixes that.

## Waiting on Gab

- Bulk select's check, on a real phone if possible: Select, pick a few drafts and Ready questions, Mark ready and Delete in both languages. Only checked in headless Edge on made-up questions.
- Milestone 14's check: import a real school test paper as .docx and PDF, a phone photo of a printed one (on a real phone if possible), and a scanned PDF. Only made-up papers have been used.
- Milestone 13's check: try real Filipino notes from Araling Panlipunan or Filipino class. Only made-up paragraphs have been used, so expect to tune the patterns.
- Milestone 12's checks with a real microphone: a whole test by voice in Chrome or Edge, Voice in Firefox (read aloud, then type), and no Voice for a guest. An Android phone too, if there's one to try.
- Some choices made while building are marked "not yet seen by Gab" under **Decisions made while building** in `HISTORY.md`.

## This computer

- .NET SDK 10.0.404, Node 24.11.1, `dotnet-ef` 10.0.5 (older than the EF packages, so it prints a warning; `dotnet tool update --global dotnet-ef` clears it).
- PostgreSQL 18.4 runs as a Windows service. `psql` isn't on PATH; it's in `C:\Program Files\PostgreSQL\18\bin\`.
- The local database connection is saved in .NET user secrets as `ConnectionStrings:Default`. The `smartmock` database exists, with the `InitialAccounts`, `BanksAndQuestions`, `Sources`, `Attempts` and `ImportATest` migrations applied.
- `npm test` fails with "Vitest failed to find the runner" when the path starts with a lowercase `d:`. Use `D:\`. (A `root` setting in `vite.config.ts` didn't fix it.)
- No Docker and no Python.

## How to start the next session

Open a new conversation, switch to Plan mode, and send:

```
Read @PROGRESS.md, then do the next milestone using its prompt in @docs/04-build-guide-claude-code.md. Plan first.
```

At the end of a milestone or step: add its details to `HISTORY.md`, remove the finished work from this file, then commit and push.
