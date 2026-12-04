# SmartMock documentation

Planning docs for SmartMock, a web app where students and reviewers build their own question banks (by hand, or generated from pasted text, a web page or a file) and then take mock tests from them.

Final for the start of the build on 2 December 2026 (Manila time). **For building version 1, the files in this folder are the source of truth.** Planning started in the live docs linked below, and they may be older; where they differ, these files win.

| File | Live doc | What it covers |
| --- | --- | --- |
| `01-smartmock-plan.md` | [SmartMock plan](https://claude.ai/artifact/5d4AJFv6WsFRu3FNVXNPxz) | Overview, question sources, test modes, voice, tech stack, data model, release plan, AI cost |
| `02-basic-mode-question-generator.md` | [Basic mode question generator](https://claude.ai/artifact/8eVie83Hsprt6Q2D4aAP5c) | The free, rule-based (no AI) generator: pipeline, detection rules, wrong options, scoring, Filipino and Taglish, worked example |
| `03-smart-mock-question-generator.md` | [Smart Mock question generator](https://claude.ai/artifact/DV4ivGGwCQetYi9Cvp6DBo) | The AI generator: prompt, output format, checks, limits, free and paid plans, Cloudflare and Haiku details, payments, under-18 rules |
| `04-build-guide-claude-code.md` | (this folder only) | How to build version 1 with Claude Code in VS Code: setup, then 15 milestones with a prompt to paste for each |
| `05-v1-screens-and-design.md` | (this folder only) | Every version 1 screen and how to move between them, with the wording, colors, fonts, motion and phone layout from the prototype |
| `06-v1-api-and-data.md` | (this folder only) | The version 1 database tables, API calls, grading and progress rules, error messages, rate limits and the tests to write |
| `07-import-a-test.md` | (this folder only) | Import a test (added 4 December 2026): how SmartMock finds numbered questions, choices and the answer key in a test paper, and reads photos and scanned PDFs in the browser |
| `prototypes/v1-ui/` | [SmartMock v1 prototype](https://claude.ai/artifact/PKswQkX2CPJ9SNcK3W3D5o) | The clickable prototype Gab chose, with its source. A reference for look and behavior, not app code. |
| `../README.md` | (this folder only) | What SmartMock is, the stack, how to install and run it locally, and the folder layout |
| `../CLAUDE.md` | (this folder only) | Project rules Claude Code reads at the start of every conversation: scope, stack, layout, commands, product and security rules |

The two flow diagrams in the live docs don't carry over to Markdown; each file has a one-line note where a diagram was.

## Release plan

| Version | What ships |
| --- | --- |
| 1 | Basic mode (no AI) and voice. Questions by hand or generated from pasted text, a URL, or .txt, .md, .pdf, .docx files, or imported from an existing test paper (a file, photos or a scanned PDF, read without AI). Multiple choice, identification, enumeration, true or false. Tests by text or voice, in Practice mode or Exam mode. Birthdate at sign-up. A Preferences page with the app language: English or Tagalog. A day streak, a 7-day chart of questions answered, and an "in a row" counter in Practice mode. Sharing a bank by a short code so others can take a test from it or save a copy. Guests can take a test from a share code without an account (typing only, nothing saved). |
| 2 | Smart Mock Lite (free): Cloudflare Workers AI, model gpt-oss-20b, up to 30 questions per user a day, switched off for everyone when Cloudflare's daily free allowance runs out, back at 8 AM Manila. |
| 3 | Smart Mock (paid): Claude Haiku 5.5, ₱50 a month as a 30-day pass through PayMongo (GCash, Maya), up to 100 questions per user a day, Anthropic's safeguards for users under 18. |
| 4 | Essay: self-graded for everyone, AI-graded for subscribers. |
| Later | Not decided yet: mixed-mode tests, cloud speech, AI reading of messy photos for Import a test, spaced repetition, export, shared editing of a bank. |

## Key decisions

- **Stack:** React + TypeScript (Vite) frontend, ASP.NET Core (.NET 10) backend, EF Core with PostgreSQL (decided 1 December 2026), ASP.NET Core Identity, Hangfire.
- **Coding:** done in VS Code with the Claude Code extension, guided by `CLAUDE.md`, `04-build-guide-claude-code.md`, and the detailed specs in `05` and `06`.
- **Look and screens (decided 1 December 2026):** the more engaging prototype. Each bank has a highlighter color that follows it into tests and results. Home has a big "Start a test" button (not in the header), phones get a bottom tab bar with Home, Banks, Results and Account, and results use a 75% pass mark. Fonts are self-hosted, so no visitor data goes to Google.
- **Generated questions are editable drafts.** Generation only automates the first draft from pasted text, a web page or a file. Editing never counts toward daily limits.
- **One result format for every generator** (`generation.schema.json`), behind one `IQuestionGenerator` interface.
- **Students under 18 can sign up.** Needs a birthdate at sign-up, a minimum age of 13 (confirmed 1 December 2026), and a check of the Philippine Data Privacy Act.
- **Gemini is out** (Google bars apps used by under-18s and may use free-tier prompts). **Mistral is out** (no free API). Anthropic has no free tier, so the free plan uses Cloudflare.
- **Sharing (version 1, decided 1 December 2026; by code since 2 December):** the owner turns on sharing and gets a short code (`XXXX-XXXX`); anyone with it can preview the bank without answers and take a test from it, and signed-in users can also save their own copy. No shared editing. Sharing turns off by itself after 30 days unless the owner keeps it on, and 20 wrong codes in an hour block lookups for an hour (2 December).
- **Security (version 1, decided 2 December 2026):** the user's id comes only from the login cookie, no SQL is built from strings, and in production only the app's server can reach the database, through a limited login. Details are in `../CLAUDE.md` and section 11 of `06`.
- **App language (version 1, decided 1 December 2026):** each user picks English or Tagalog on a Preferences page. It changes the interface only; questions stay in the language they were written in.
- **Progress (version 1, decided 1 December 2026):** a day streak and a 7-day chart of questions answered on the home page, and an "in a row" counter in Practice mode, all worked out from the user's own tests. No leaderboards, badges or reminders.
- **Guests (version 1, decided 1 December 2026):** signing in is optional only for taking a test from a share code. Guests can't make banks or tests of their own, can't use voice, aren't asked their age, and their results aren't saved.
- **No users' own API keys** in the first versions.
- **API keys stay on the server.** They never go in the React app, `appsettings.json` or Git.

## Folder contents

| Path | What it is |
| --- | --- |
| `data/basic-mode/basic-mode-rules.json` | Every word list, pattern, template, weight and limit for basic mode, in English and Filipino |
| `data/basic-mode/generation.schema.json` | The request and result format shared by all generators |
| `data/basic-mode/sample-output.json` | Prototype output for the 3 sample paragraphs, valid against the schema; usable as test data |
| `data/smart-mode/ai-output.schema.json` | The JSON format the AI is asked to return |
| `prototypes/*.php` | A throwaway PHP prototype of the basic mode rules, made before the switch to ASP.NET Core. Not app code. |
| `prototypes/v1-ui/` | The version 1 screen prototype: `smartmock-v1-play.html` (open in Chrome), `app.jsx`, `style.css` and a short README |

## Still open

None of these blocks building version 1.

| What | When |
| --- | --- |
| Gab reviews the Tagalog wording in `tl.ts` | Before version 1 launches |
| Choose a host | Milestone 15 of the build guide |
| What the Philippine Data Privacy Act requires for users under 18 | Before version 1 launches |
| gpt-oss-20b question quality and JSON reliability on the sample paragraphs | Before version 2 |
| PayMongo checkout with a GCash Jr or minor Maya account | Before version 3 |
