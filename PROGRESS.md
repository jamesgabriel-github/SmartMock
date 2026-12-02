# Build progress

Read this at the start of every session. Update it when a milestone is finished, so the next session can start from a clean conversation. Milestones and their prompts are in `docs/04-build-guide-claude-code.md`.

Never put passwords, connection strings or other secrets in this file. It goes to GitHub.

## Where we are

- **Last finished:** Milestone 2 (2026-12-02).
- **Next:** Milestone 3: preferences and app language. Not started.
## Milestones

| # | Milestone | Status |
| --- | --- | --- |
| 1 | Project skeleton and design tokens | Done |
| 2 | Database, accounts and the app shell | Done |
| 3 | Preferences and app language | Next |
| 4 | Banks and the question editor | |
| 5 | Basic mode generator (logic only) | |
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
- The local database connection is saved in .NET user secrets as `ConnectionStrings:Default`. The `smartmock` database exists, with the `InitialAccounts` migration and no accounts.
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

## Decisions made while building

Gab, 2026-12-02 (also written into `docs/05`, `docs/06` and `CLAUDE.md`):

- On phones, a plain signed-out visit to `/`, and Log out, show the start page with the panel closed. `/login`, `/signup`, `?next=` links and an expired session open it.
- "Keep me logged in" on the Log in tab, unticked by default: 14 days, renewing. Otherwise, and after sign-up, a session cookie.
- In Development, cookies are Secure only when the request is HTTPS. Everywhere else, always.
- The light-mode green, orange and red stay as they are, although some small text in them is below WCAG AA (recorded in `docs/05` section 7). Don't change them or raise it again, including in Milestone 14's page check.

Approved with the Milestone 2 plan:

- A plain 401 or 403 has no error code, because `docs/06` lists none.
- Field problems (including `too_young`) are under `validation_failed`; `email_taken`, `login_failed` and `locked_out` are the top-level code.
- Passwords aren't trimmed. A birthdate in the future or over 120 years ago is `birthdate_invalid`.
- The minimum age on screen is a React constant (`MIN_AGE` in `src/api/errorText.ts`); the server's `App:MinAge` enforces it.

## Notes for later milestones

- **Milestone 3:** all UI text is still typed into components. Move it into `en.ts`, including `src/api/errorText.ts` and `authTitle`. Add Preferences to the account menu (`components/AppShell/AccountMenu.tsx`), the language switch on the signed-out pages, and `language` on `Me` is already sent.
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
