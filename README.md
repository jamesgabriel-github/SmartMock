# SmartMock

SmartMock is a web app for students and reviewers who learn by testing themselves. Write your own questions, generate editable drafts from notes, files or web pages, or import a test paper you already have, then take mock tests in Practice or Exam mode, with voice support. Share a bank with a short code so classmates can practice too. Available in English and Tagalog.

> **Status (5 December 2026):** version 1 is being built one milestone at a time, following the [build guide](docs/04-build-guide-claude-code.md). Milestones 1 to 14 are built, up to importing a test paper from text, files, photos or scans. Milestone 15, getting ready for launch, is next.

## What version 1 does

- **Question banks.** Write questions by hand, or generate drafts from pasted text, a public web page, or a .txt, .md, .pdf or .docx file (up to 10 MB). Generation uses plain rules, no AI. Every generated question is a draft you review and edit before it can appear in a test.
- **Import a test.** Copy the questions, choices and answer key of a test paper from pasted text, a .txt, .md, .pdf or .docx file, photos or a scanned PDF. Photos and scans are read in your browser and never uploaded.
- **Question formats.** Objective (asked as multiple choice or identification), enumeration, and true or false.
- **Tests.** Pick a bank, multiple choice or identification, Practice or Exam mode, how many questions, shuffle and an optional timer. Answer by typing or by voice.
- **Results.** A score against a 75% pass mark, every answer marked right or wrong, the correct answer, the explanation and the source excerpt, plus a history of every finished test.
- **Progress.** A day streak, a chart of questions answered over the last 7 days, and an "in a row" counter in Practice mode.
- **Sharing by code.** Turn on sharing to get a code like `K7QX-4M2P`. Classmates type it in to preview the bank (without answers), take a test, or save their own copy. Codes stop working after 30 days unless you keep sharing on.
- **Guests.** Anyone with a share code can take that test without an account. Nothing about guests is saved.
- **Accounts.** Sign up with a birthdate; the minimum age is 13. The interface can be switched between English and Tagalog.

## Roadmap

| Version | What ships |
| --- | --- |
| 1 | Everything above: basic mode generation (no AI), voice, sharing by code, guests, English and Tagalog |
| 2 | Smart Mock Lite (free): AI-generated drafts through Cloudflare Workers AI, up to 30 questions per user a day |
| 3 | Smart Mock (₱50 a month): AI-generated drafts with Claude Haiku, up to 100 questions per user a day, paid through PayMongo (GCash, Maya) |
| 4 | Essay questions: self-graded for everyone, AI-graded for subscribers |

Details are in [docs/README.md](docs/README.md).

## Tech stack

| Part | What we use |
| --- | --- |
| Frontend | React and TypeScript with Vite, React Router, TanStack Query and Tailwind CSS |
| Backend | ASP.NET Core Web API on .NET 10, with ASP.NET Core Identity (cookie login) |
| Database | PostgreSQL through Entity Framework Core (Npgsql) |
| Background jobs | Hangfire, stored in PostgreSQL |
| Reading sources | SmartReader (web pages), PdfPig (PDF), Open XML SDK (.docx) |
| Reading photos and scans | Tesseract.js and pdf.js, in the browser |
| Voice | The browser's Web Speech API |
| Tests | xUnit for .NET; Vitest and React Testing Library for React |

You don't need WAMP, XAMPP, Apache, MySQL or PHP. ASP.NET Core has its own web server, Vite serves the React app during development, and PostgreSQL runs as its own service. In production the API serves the built React app, so everything runs as one site.

## Getting started

### What to install

- [.NET 10 SDK](https://dot.net) (`dotnet --version`)
- [Node.js](https://nodejs.org) 24 LTS or later (`node --version`)
- [PostgreSQL](https://www.postgresql.org/download/) with pgAdmin. Remember the password you set for the `postgres` user.
- [Git](https://git-scm.com) (`git --version`)
- The EF Core tools: `dotnet tool install --global dotnet-ef`
- VS Code with the Claude Code extension, if you're building with Claude Code (see section 1 of the [build guide](docs/04-build-guide-claude-code.md))

### First-time setup

Run these from the project root.

1. Get the code and open the folder in VS Code.
2. Install the React app's packages (run this again after pulling changes to them):
   ```
   cd src/SmartMock.Web
   npm install
   ```
3. Save your local database connection in .NET user secrets, so it never goes into Git. Replace `<your password>` with your PostgreSQL password:
   ```
   dotnet user-secrets set "ConnectionStrings:Default" "Host=localhost;Port=5432;Database=smartmock;Username=postgres;Password=<your password>" --project src/SmartMock.Api
   ```
4. Create the database and its tables (run this again after pulling new migrations):
   ```
   dotnet ef database update --project src/SmartMock.Api
   ```

### Run it

Use two terminals:

```
dotnet run --project src/SmartMock.Api
```

```
cd src/SmartMock.Web
npm run dev
```

Then open http://localhost:5173. The React dev server passes `/api` calls on to the API, which runs on http://localhost:5080.

`npm run dev` and `npm run build` first copy the photo reader's files from `node_modules` into `src/SmartMock.Web/public/ocr/`, so the app serves them itself.

### Run the tests and the linter

```
dotnet test
cd src/SmartMock.Web && npm test
cd src/SmartMock.Web && npm run lint
```

- `dotnet test` needs PostgreSQL running and the connection saved in step 3. The API tests make their own `smartmock_test_...` database and delete it afterward, so your data isn't touched. If a run is stopped halfway, delete the leftover database in pgAdmin.
- Stop a running API before `dotnet build` or `dotnet test`, because Windows locks its files.
- If `npm test` says "Vitest failed to find the runner", the terminal's path starts with a lowercase `d:`. Run `cd D:\SmartMock\src\SmartMock.Web` (capital D) and try again.

### Build for production

```
dotnet publish src/SmartMock.Api -c Release
```

This also builds the React app into the API's `wwwroot`, so the published API serves the whole site. Hosting isn't chosen yet; it's part of Milestone 15.

## Project layout

```
README.md                       This file
CLAUDE.md                       Project rules for Claude Code
SmartMock.slnx                  Solution file
src/SmartMock.Api/              ASP.NET Core API; serves the built React app in production
src/SmartMock.Generation/       Basic mode question generator (pure C#)
src/SmartMock.Web/              React app
tests/SmartMock.Generation.Tests/
tests/SmartMock.Api.Tests/
docs/                           Planning docs, specs and the prototype
```

## Docs

| File | What it covers |
| --- | --- |
| [CLAUDE.md](CLAUDE.md) | The project rules: scope, stack, layout, commands, product rules and security rules. Claude Code reads it at the start of every conversation. |
| [docs/README.md](docs/README.md) | Index of the docs, the release plan and the key decisions |
| [docs/04-build-guide-claude-code.md](docs/04-build-guide-claude-code.md) | How to build version 1 with Claude Code in VS Code, in 15 milestones |
| [docs/05-v1-screens-and-design.md](docs/05-v1-screens-and-design.md) | Every version 1 screen, the navigation, wording, colors, fonts and motion |
| [docs/06-v1-api-and-data.md](docs/06-v1-api-and-data.md) | The database tables, API calls, grading rules, error messages, rate limits and required tests |
| [docs/02-basic-mode-question-generator.md](docs/02-basic-mode-question-generator.md) | How the rule-based question generator works |
| [docs/07-import-a-test.md](docs/07-import-a-test.md) | Importing a test paper: the parser and reading photos in the browser |
| [docs/prototypes/v1-ui/](docs/prototypes/v1-ui/) | The clickable prototype. Open `smartmock-v1-play.html` in Chrome or Edge to see how every screen looks and behaves. |

If two docs disagree, `CLAUDE.md` wins, then `05` and `06`, then the rest. The prototype comes last.

## Third-party files

| What | License | Where the license is |
| --- | --- | --- |
| Fonts: Unbounded, Plus Jakarta Sans, JetBrains Mono | SIL Open Font License | `src/SmartMock.Web/public/fonts/` |
| Tesseract's English and Tagalog language data | Apache-2.0 | `src/SmartMock.Web/public/ocr/lang/`, with where the files came from |
| Tesseract.js, its engine and pdf.js, with pdf.js's decoders and fonts | Apache-2.0 for Tesseract.js, its engine and pdf.js; the decoders and fonts have their own | Copied in beside the files, under `src/SmartMock.Web/public/ocr/tesseract/` and `pdf/` |

## Ground rules

- **No secrets in Git.** Connection strings and keys go in `dotnet user-secrets` on your computer and in environment variables in production, never in `appsettings.json` or the React app.
- **Users see only their own data.** The only exception is a bank shared by code, and even then nobody sees its answers before taking the test.
- **Tests come with every change.** Run `dotnet test` and `npm test` before calling a change done.
- **One milestone at a time.** Plan, build, check against the prototype, then commit.
