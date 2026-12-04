# SmartMock plan

Nov 29, 2026 · @Gab

> **For version 1, `CLAUDE.md`, `05` and `06` replace this plan wherever they differ.** This is the original plan, kept for the reasons behind the choices and the long-term phases. For example, its typo rule, data model and database choice are older than `06`, and its AI and essay parts are for later versions.

## Overview

SmartMock lets a student build a question bank three ways (write it, point at a web page, or upload a file), edit everything, then take a mock test from it as multiple choice or identification, by text or by voice. Essay is feasible too, graded by AI against a rubric (see Test modes).

The one design choice that makes the rest simple: every question is stored with one correct answer, a few wrong options, and accepted alternate answers. That lets the same question be shown as multiple choice or as identification, chosen when the test starts, not when the question is written.

> Diagram (question flow · 3 sources, 1 review step): the flow diagram is only in the [live doc](https://claude.ai/artifact/5d4AJFv6WsFRu3FNVXNPxz).

## Question sources

Every source ends in the same place: draft questions in a bank that the user reviews and edits before any test. Generated questions start as drafts and only become usable once the user accepts them, so bad AI output never reaches a test unseen.

| Source | What the user does | What the system does | Main risk |
| --- | --- | --- | --- |
| Manual | Types the question, the answer, wrong options, optional explanation | Validates and saves | None; this is also the editor used for the other two |
| Web page | Pastes a URL, picks how many questions and the difficulty | Fetches the page, strips menus and ads to the main text, sends it to the AI, saves drafts | Pages behind logins, paywalls or heavy JavaScript return little text; show the extracted text so the user can fix or paste it |
| Text file | Uploads .txt, .md, .pdf or .docx | Extracts text, splits long files into chunks, generates per chunk, saves drafts | Scanned PDFs have no text (Import a test can read them in the browser); very long files cost more to process |
| Import a test (added 4 December 2026) | Types or pastes a test paper that already has questions, with or without an answer key, into one text box, or fills the box from a file (.txt, .md, .pdf, .docx) or photos, then checks the text | Turns files into text (photos and scanned PDFs with OCR in the browser); finds the numbered questions, choices and answer key in the checked text with rules (no AI); saves drafts | Messy photos and handwriting read badly; unusual layouts may need fixing in the text box. Details in `docs/07-import-a-test.md` |

For both generated sources, keep the extracted text as the source record. Each generated question links back to the passage it came from, so the user can check it and the explanation can quote it.

Generation runs as a background job, because a long page or file can take 10 to 60 seconds. The page shows a progress state and the drafts appear when ready.

### Basic vs Smart Mock generation

Generation has a toggle. Off (the default), plain C# rules turn sentences into questions at no cost. On (Smart Mock), the AI writes them. Both produce editable drafts in the same format.

How basic mode works:

1. Split the text into sentences. Skip ones that are very short, very long, or start with a pronoun ("It", "This", "They") unless the previous sentence's subject can be put in its place.
2. Find a key term in each sentence:
   - **Definitions:** "X is / are / refers to / means / is called Y" makes a question asking for X.
   - **Names:** runs of capitalised words that are not at the start of the sentence (people, places, events).
   - **Dates and numbers:** years, dates, amounts.
   - **Important words:** words that appear often in this text but are not common words (a stopword list plus a simple frequency score, TF-IDF).
3. Blank out the key term. The sentence becomes the question and the term becomes the answer.
4. For multiple choice, take wrong options from other key terms of the same kind in the same text: other names for a name, other years for a year.

Example: "Photosynthesis is the process by which plants convert sunlight into chemical energy." becomes "\_\_\_\_\_ is the process by which plants convert sunlight into chemical energy." with the answer Photosynthesis.

Limits of basic mode: it only asks about facts written in one sentence, copies the wording instead of paraphrasing, cannot ask "why" or "how" questions, and works best on textbook-style writing. Expect users to delete or fix some questions. Filipino text needs its own stopword list and definition patterns ("ay", "ang tawag sa"). For better term detection without AI, a small free Python service with spaCy can find names and nouns, but plain C# is enough to start.

Detailed rules, a tested example and open questions: [Basic mode question generator](https://claude.ai/artifact/8eVie83Hsprt6Q2D4aAP5c).

Smart Mock (AI) details, prompt, checks and cost limits: [Smart Mock question generator](https://claude.ai/artifact/DV4ivGGwCQetYi9Cvp6DBo).

## Test modes

**Practice mode or Exam mode (decided 1 December 2026).** Before starting, the student picks one. In Practice mode, each answer shows right away whether it was right, the correct answer and the explanation. In Exam mode, nothing shows until the student submits; the results page then lists every question with their answer, the correct answer and the explanation. Questions without an explanation (basic mode or hand-written, unless the user added one) show just the correct answer.

The user picks a bank, a mode, a delivery (text or voice), the number of questions, and optionally a timer and shuffle.

| Mode | How it is shown | How it is checked | Cost to grade |
| --- | --- | --- | --- |
| Multiple choice | Question plus the correct answer and 3 wrong options, shuffled | Exact match on the chosen option | Free, instant |
| Identification | Question only; the user types or says the answer | Normalise case, spaces and punctuation, compare to the answer and accepted alternates, allow small typos (e.g. 1 to 2 letters off). If still unsure, optionally ask the AI whether it means the same thing | Free for most answers; a small AI call for borderline ones |
| Essay | An open prompt; the user writes or dictates a longer answer | AI grades against a rubric and a model answer | One AI call per answer |
| Mixed | Each question uses the type it was written for | As above per question | Mixed |

### Is essay possible?

Yes, and it fits well after the AI versions, since grading uses the AI. Each essay question carries a rubric: 2 to 5 criteria (for example "names the three causes", "gives an example", "clear structure"), each with points, plus a model answer. After submission the AI scores each criterion, quotes the part of the answer that earned or missed it, and suggests what to add.

Three rules keep it honest:

- Label it a practice score, not an official grade. AI grading is good for feedback but can be off by a point or two.
- Let the user see the rubric and challenge or override a score.
- Generate the rubric with the question (from the page or file), and let the user edit it like any other field.

Essay grading needs the AI at test time, so it costs money per answer and needs a network connection; multiple choice and identification do not.

## Text vs voice delivery

Start voice with the browser's built-in speech features, which are free and need no server work, then move to a paid speech service only if accuracy or browser support becomes a problem.

| Part | Option A: browser built-in (start here) | Option B: cloud service (later) |
| --- | --- | --- |
| Reading questions aloud (text-to-speech) | Web Speech API `speechSynthesis`; works in all major browsers; voice quality varies by device | A cloud TTS voice (e.g. OpenAI, ElevenLabs, Google); natural voices, small cost per character, can be cached per question |
| Hearing answers (speech-to-text) | Web Speech API `SpeechRecognition`; good in Chrome and Edge, limited or missing in Firefox and some Safari setups | Record audio in the browser, send to Whisper, Deepgram or Google STT; works everywhere, small cost per minute |

How a voice test runs: the app reads the question (and for multiple choice, the options as A to D), listens, shows the transcript, and lets the user confirm or re-record before it counts. For multiple choice the user can just say "B" or the option text. The transcript then goes through the same checking as a typed answer.

Always show the text on screen as well, so a user can switch to typing mid-test if recognition fails.

## Tech stack

Use React for the frontend and ASP.NET Core for the backend: a single-page React app calling an ASP.NET Core Web API. Serve the built React files from the same ASP.NET Core app, so login cookies, hosting and deployment stay in one place. Visual Studio's "React and ASP.NET Core" template sets up both projects this way.

| Layer | Choice | Why |
| --- | --- | --- |
| Backend | ASP.NET Core Web API on .NET 10 (long-term support), controllers or minimal APIs | Fast, typed C#; long support window |
| Auth | ASP.NET Core Identity with cookie login | Built in; no tokens to keep in the browser, since the API and React app share one site |
| Frontend | React + TypeScript with Vite, React Router, TanStack Query for API calls, Tailwind CSS | Common, well-documented setup |
| Database | Entity Framework Core with PostgreSQL (decided 1 December 2026) | Migrations and LINQ queries; PostgreSQL's JSON columns are handy for rubrics and settings |
| Background jobs | Hangfire (keeps jobs in the same database, has a dashboard), or a hosted `BackgroundService` with a queue to start | Generation and essay grading run off the request |
| Web page reading | `HttpClient` to fetch, SmartReader (a C# port of Mozilla's Readability) to pull the main text; Microsoft.Playwright later for JavaScript-heavy pages | Clean text in, better questions out |
| File reading | Plain read for .txt/.md, PdfPig for PDF, the Open XML SDK (DocumentFormat.OpenXml) for .docx | All .NET libraries, no extra service |
| Photo reading (OCR) | Tesseract.js (English and Tagalog) and pdf.js, in the browser, for Import a test | Free, and photos never leave the device |
| Basic mode generator | Plain C# with `System.Text.RegularExpressions` (source-generated regex for speed) | No AI, no cost |
| AI (Smart Mock) | Claude API through the official Anthropic C# SDK, Haiku 5.5 to start | Ask for structured JSON so questions save straight into tables |
| Voice | Web Speech API in the browser first; a cloud speech service later | Free to start, no backend work |
| Tests | xUnit for the backend, Vitest for React | Standard for each side |
| Hosting | Azure App Service, or any Linux VPS running the app in Docker | Runs the background jobs alongside the app |

Put question generation behind one interface, `IQuestionGenerator`, with two implementations: `RuleBasedQuestionGenerator` (basic mode) and `ClaudeQuestionGenerator` (Smart Mock), both registered with dependency injection. The Smart Mock toggle then only picks which one runs, and essay grading gets the same treatment with `IEssayGrader`. Changing the AI provider or model later touches one class.

## Data model

Replaced for version 1 by the tables in `06-v1-api-and-data.md`. Nine tables, including users, cover the MVP and essay. A bank holds questions; a source records where generated questions came from; an attempt records one test run.

| Table | Key columns | Notes |
| --- | --- | --- |
| users | id, name, email, password, birthdate, language (en, tl) | ASP.NET Core Identity's user table |
| banks | id, user\_id, title, description, subject | A user's question set ("Biology finals") |
| sources | id, bank\_id, type (manual, url, file), url, file\_path, extracted\_text, status (pending, processing, done, failed), error | One row per page or upload; keeps the text questions were made from |
| questions | id, bank\_id, source\_id (nullable), kind (objective, essay), prompt, answer, explanation, difficulty, source\_excerpt, status (draft, ready), origin (manual, generated), edited\_at | "Objective" questions can run as multiple choice or identification |
| question\_options | id, question\_id, text | Wrong options for multiple choice; the correct one is `questions.answer` |
| accepted\_answers | id, question\_id, text | Alternates for identification ("WW2", "World War II") |
| rubric\_criteria | id, question\_id, label, description, points | Essay only; the model answer lives in `questions.answer` |
| attempts | id, user\_id, bank\_id, mode (mc, identification, essay, mixed), delivery (text, voice), feedback (practice, exam), settings (json: count, timer, shuffle), started\_at, finished\_at, score, max\_score, best\_run (longest run of right answers in Practice mode) | One test run |
| attempt\_answers | id, attempt\_id, question\_id, response\_text, chosen\_option, is\_correct, points, feedback (json), graded\_by (rule, ai, user) | One row per question in the run; `feedback` holds per-criterion essay results |

Store audio only if you later want playback; the transcript in `response_text` is enough to grade.

## MVP and later phases

Version 1 is everything you described except AI generation and essay. To keep focus, AI generation arrives in two steps after it (Gab, 1 December 2026): Smart Mock Lite in version 2 and the paid Smart Mock in version 3. Voice ships in version 1 because it needs no AI, and essay comes in version 4 because AI grading builds on the paid plan.

1. **Version 1, basic mode and voice** (decided 1 December 2026)
   - Sign up and log in, with a birthdate at sign-up (students under 18 can join)
   - Preferences (decided 1 December 2026): each user picks the app language, English or Tagalog, on a Preferences page. It changes the interface only; questions, answers and bank names stay in the language they were written in
   - Create banks; draft, edit, delete questions by hand
   - Generate questions with basic mode (rules, no AI) from pasted text, a URL, and .txt, .md, .pdf, .docx uploads, as editable drafts
   - Import a test paper (Gab, 4 December 2026): copy numbered questions, choices and the answer key from pasted text, a .txt, .md, .pdf or .docx file, photos or a scanned PDF, as editable drafts. Rules only; photos are read in the browser
   - Question types: multiple choice, identification, enumeration, true or false
   - Take a test by text or by voice, with count, shuffle and optional timer, in Practice mode or Exam mode
   - Voice: read questions aloud and take spoken answers with the browser's speech features
   - Results page: score, each answer marked right or wrong, the correct answer, the explanation if there is one, and the source excerpt
   - Progress (decided 1 December 2026): a day streak and a chart of questions answered on each of the last 7 days on the home page, and an "in a row" counter of correct answers in Practice mode. All of it is worked out from the user's own tests, with no leaderboards, badges or reminders
   - Share a bank by code (decided 1 December 2026; by a short code instead of a full link since 2 December): the owner turns on sharing and gets a code; anyone who has it can preview the questions without answers and take a test from the bank, and people who are signed in can also save their own copy. Only Ready questions are shared, the owner can turn sharing off or make a new code, sharing turns off by itself after 30 days unless the owner keeps it on (2 December), and there is no shared editing
   - Guests (decided 1 December 2026): signing in is optional only for taking a test from a share code. A guest answers by typing or tapping (no voice), isn't asked their age, and their result isn't saved. Making banks, questions and tests needs an account
2. **Version 2, Smart Mock Lite** (free)
   - AI generation on Cloudflare Workers AI (gpt-oss-20b), up to 30 questions per user a day, switched off for everyone when the daily allowance runs out
   - AI-written explanations, editable like everything else
3. **Version 3, Smart Mock** (₱50 a month)
   - AI generation on Claude Haiku 5.5, up to 100 questions a day per subscriber
   - Payment with GCash and Maya through PayMongo, as a 30-day pass
   - Anthropic's safeguards for users under 18
4. **Version 4, essay** (decided 1 December 2026)
   - Essay questions with editable rubrics: self-graded for everyone, AI-graded with per-criterion feedback for subscribers
5. **Later (not yet decided)**
   - Mixed-mode tests
   - Cloud speech, AI reading of messy photos for Import a test (v2 Smart Mock Lite or v3 Smart Mock), a review mode that repeats missed questions, progress charts beyond the 7-day chart, export to PDF or print, shared editing of one bank

Each phase is usable on its own, so you can stop after Phase 1 and still have a working app.

## AI usage and cost

With Claude Haiku 5.5, the cheapest current model, each AI job costs a fraction of a US cent, so a small student app would spend a few dollars a month. Prices are Anthropic's list prices as of November 2026; token counts are estimates for a typical page or answer.

| AI call | When it runs | Typical size | Haiku 5.5 ($0.10 in / $0.50 out per 1M tokens) | Sonnet 5.5 ($2 / $10) |
| --- | --- | --- | --- | --- |
| Generate 10 questions from a page or file chunk | Once per page or chunk | \~4,500 tokens in, \~3,000 out | \~$0.002 | \~$0.04 |
| Grade one essay answer | Once per submitted essay | \~1,500 in, \~1,300 out | \~$0.001 | \~$0.016 |
| Check one borderline identification answer | Only when the rule-based check is unsure | \~300 in, \~50 out | \~$0.0001 | \~$0.001 |

Example month: 100 students, each generating from 20 pages and writing 10 essays, comes to about $5 on Haiku 5.5 or about $95 on Sonnet 5.5. Start on Haiku and switch a job to Sonnet only if its questions or grades are not good enough.

### Ways to keep cost down

- **Generate once, reuse.** Save generated questions and hash the page or file text, so the same source is never sent twice.
- **Set limits.** Cap text length per upload (e.g. 20 pages) and give each user a daily or monthly generation quota.
- **Batch non-urgent jobs.** Anthropic's Batch API is 50% cheaper if the user can wait a few minutes for questions.
- **Let users bring their own API key.** Users who want unlimited generation pay for it themselves. Not planned for the first versions (Gab, 1 December 2026).
- **Keep AI off the hot path.** Multiple choice and most identification answers are graded by plain code, so taking tests costs nothing.

### Free or no-AI alternatives

| Option | Cost | Trade-off |
| --- | --- | --- |
| Rule-based fill-in-the-blank: pick key terms from each sentence, blank them out, use other key terms as wrong options | Free | Works for definitions and facts; questions read mechanically and need more editing |
| Self-graded essays: show the rubric and model answer after submission, the user ticks what they covered | Free | No automatic score, but still useful for review |
| Open-source model run locally with Ollama (e.g. Llama, Qwen, Gemma) | Free on your own computer | Needs a decent GPU, slower and weaker than hosted models; renting a GPU server costs more than the API at this scale |
| Free tiers from AI providers | Free within limits | Rate limits, and terms may allow your data to be used for training; check before using with student content |

A practical path: ship the free rule-based generator and self-graded essays first, then turn on Haiku 5.5 behind a quota when you are ready to spend a few dollars a month.

## Open questions

- [ ] Is this for your own study, a class project or thesis, or a public product? It changes how much to spend on hosting and AI.
- [x] What monthly budget is OK for AI calls? Settled by the plans: version 2 stays inside Cloudflare's free daily allowance, and version 3 is paid for by the ₱50 subscription with a cap of 100 questions per user a day (1 December 2026).
- [x] Which languages must questions and voice support? English first, then Filipino and Taglish later in version 1 (30 November 2026).
- [x] Which file types matter most? .txt, .md, .pdf and .docx from version 1, up to 10 MB (1 December 2026).
- [x] Should users be able to share banks with classmates? Yes, by a short share code: others preview, take a test, and save their own copy (1 and 2 December 2026).
- [ ] Is a phone-friendly web app enough, or do you need a mobile app later?
- [ ] Where should the code live? Planned: a private GitHub repository, set up in step 2 of the build guide.
