# SmartMock version 1: API and data model

This doc is the contract between the React app and the ASP.NET Core API for version 1, and the PostgreSQL tables behind it. The screens that use each call are in `docs/05-v1-screens-and-design.md`, and the rules are in `CLAUDE.md`.

**Precedence.**

- `CLAUDE.md` wins over this doc.
- This doc wins over the Data model section of `docs/01-smartmock-plan.md`. That section is older and also plans for essay. For example, wrong options and accepted answers are PostgreSQL arrays here instead of separate tables, and `attempts.mode` now means Practice or Exam.

**Defaults.** Values marked "default" are Claude's suggestions, not Gab's decisions. They live in config so they're easy to change.

## 1. Conventions

- **JSON.** All endpoints are under `/api` and use camelCase JSON. Enums are strings, written exactly as in this doc: `objective`, `trueFalse`, `multipleChoice`, `practice`.
- **Ids.**
  - Banks, questions, sources and attempts use `bigint` identity ids (C# `long`).
  - Users use Identity with `Guid` keys (`IdentityUser<Guid>`).
  - Guest tests use a random string id, and shares use the share code.
- **Times.** Stored as `timestamptz` in UTC and sent as ISO 8601 with `Z`. "Days" for streaks and the 7-day chart are calendar days in `App:TimeZone` (`Asia/Manila`). Use `TimeZoneInfo.FindSystemTimeZoneById("Asia/Manila")`, which works on Windows and Linux in .NET 10.
- **Auth.** Most endpoints need a signed-in user. Without one they return 401, never a redirect. Configure the Identity cookie's `OnRedirectToLogin` and `OnRedirectToAccessDenied` events to return 401 and 403 for `/api` paths.
- **Who the user is** (Gab, 2026-12-02). The signed-in user's id comes only from the login cookie, through one helper (for example `User.GetUserId()`), never from the route, the query string or the body.
- **Request bodies.** Each body binds to its own input class with only the fields this doc lists for that endpoint. Never bind a request to an EF entity, so an extra `userId`, `id`, `status`, `shareCode` or `copiesCount` in the JSON is ignored.
- **Ownership.** Every query filters by the signed-in user's id. Another user's bank, question, source or attempt returns 404, the same as one that doesn't exist.
  - Ids are plain numbers, so one missing filter would let a signed-in user step through other people's banks. Read a user's rows through one helper per table instead of writing the filter in each endpoint: for example `db.Banks.OwnedBy(userId)`, questions through `q.Bank.UserId`, and sources and attempts through their own `user_id`.
  - Only the share endpoints (5.5) look a bank up by its share code instead, and they never return the bank's id.
- **Queries** (Gab, 2026-12-02). Use EF Core LINQ, which sends every value as a parameter. If raw SQL is ever needed, use `FromSql` or `ExecuteSql` with an interpolated string (EF turns each `{value}` into a parameter). Never build SQL by joining or formatting strings, and never pass anything a user typed to `FromSqlRaw` or `ExecuteSqlRaw`.
- **Antiforgery (SPA pattern).**
  - `GET /api/auth/antiforgery` sets a readable `XSRF-TOKEN` cookie.
  - The React app sends its value in an `X-XSRF-TOKEN` header on every POST, PUT, PATCH and DELETE.
  - Controllers validate it automatically (`AutoValidateAntiforgeryToken`).
  - Call the endpoint once at startup and again after log in and log out, because the token is tied to the user.
- **Errors.**
  - Every error is an RFC 7807 problem details body with an extra `code` (for example `bank_name_required`).
  - Validation errors return 400 with `code: "validation_failed"` and `errors`, a map of field name to a list of codes.
  - The React app turns codes into text with `t("errors.<code>")`. The server never sends display text. Section 8 lists every code with its English text.
- **Lists.** Lists return newest first unless stated otherwise. Paged lists take `?before=<id>&limit=20` and return `{ items, nextBefore }`. `nextBefore` is null on the last page.
- **Text inputs.** Trim every text input. Reject an empty value after trimming wherever a value is required.

## 2. Config

`appsettings.json` holds these defaults. Secrets (the connection string) go in `dotnet user-secrets` locally and environment variables in production. The connection string's name is `ConnectionStrings:Default` (the environment variable `ConnectionStrings__Default`), as in the root `README.md`.

```json
{
  "App": { "MinAge": 13, "TimeZone": "Asia/Manila", "PublicBaseUrl": "http://localhost:5173" },
  "Tests": { "PassMark": 75, "DefaultCount": 10, "TimerGraceSeconds": 30, "UnfinishedMaxAgeHours": 24 },
  "Uploads": { "MaxMb": 10, "Types": [".txt", ".md", ".pdf", ".docx"] },
  "UrlImport": { "MaxMb": 5, "TimeoutSeconds": 10, "MaxRedirects": 5 },
  "Generation": { "QuestionsPerRun": 30, "MaxTextChars": 100000, "UnsavedSourceDays": 7 },
  "Import": { "MaxQuestions": 200, "MaxPhotos": 10, "MaxOcrPages": 10, "MaxPhotoMb": 10 },
  "Sharing": { "CodeLength": 8, "CodeAlphabet": "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", "DaysOn": 30, "WrongCodeLimit": 20, "WrongCodeWindowMinutes": 60, "WrongCodeBlockMinutes": 60 },
  "Guests": { "TestLifetimeHours": 2, "MaxOpenTests": 5000 }
}
```

- **Gab's decisions:** `MinAge`, `TimeZone`, the 10 MB upload limit and the file types, and (2026-12-02) sharing that ends after 30 days and the wrong-code limit of 20 an hour.
- **The 75% pass mark** comes from the prototype.
- **Everything else is a default.** `QuestionsPerRun` is 30 because the prototype shows every generated question with a tick box instead of asking how many; the generator's own `defaultQuestionCount` (10) is only used when no count is passed. `MaxTextChars` is about 40 pages of text; longer text is cut, and the page says so.
- **Basic mode rules** are bound separately from `basic-mode-rules.json`, and the import word lists from `import-rules.json` (`docs/07`).
- **`Import`** values are defaults. `MaxPhotos`, `MaxOcrPages` and `MaxPhotoMb` are checked in the browser, which reads the photos; send them to the client in `GET /api/me` as `importLimits` so there's one place to change them.
- **Rate limits** are in section 9.

## 3. Tables

Names below are snake_case. Use the `EFCore.NamingConventions` package (`UseSnakeCaseNamingConvention()`) so EF maps C# names to them. Store enums as text with `HasConversion<string>()` and a check constraint. Map `List<string>` to PostgreSQL `text[]`, which Npgsql supports directly.

### users (ASP.NET Core Identity)

`AppUser : IdentityUser<Guid>` adds:

| Column | Type | Notes |
| --- | --- | --- |
| `display_name` | text, 1 to 60 chars | Shown in the menu. The first word is the "first name" used in shares and the Home greeting. |
| `birthdate` | date | Required. Age = whole years in `App:TimeZone` today. Must be at least `App:MinAge` at sign-up. |
| `language` | text, `en` or `tl`, default `en` | The app language |
| `created_at` | timestamptz | |

**Password rules:**

- At least 8 characters, with no other composition rules (turn off Identity's digit, upper, lower and symbol requirements).
- Lockout after 5 failed log ins, for 5 minutes (Identity's defaults).
- Emails are unique.

### banks

| Column | Type | Notes |
| --- | --- | --- |
| `id` | bigint identity | |
| `user_id` | uuid, FK users, cascade delete | Indexed |
| `name` | text, 1 to 100 chars | |
| `hue` | smallint, 0 to 4 | Set when created, as the user's bank count modulo 5. Never changes. |
| `share_code` | text, null | 8 characters from the code alphabet, stored in capitals without the dash (shown as `XXXX-XXXX`). Unique where not null. Null when sharing is off. |
| `share_since` | timestamptz, null | When the current code was made |
| `share_expires_at` | timestamptz, null | When the current code stops working: `share_since` plus `Sharing:DaysOn` (30 days), or 30 days after the owner last pressed Keep sharing. Null when sharing is off. |
| `copies_count` | int, default 0 | Times saved as a copy since sharing was last turned on. Making a new code keeps it; turning sharing on again starts from 0. |
| `copied_from_bank_id` | bigint, null | The original bank's id for a copy. Deliberately **not** a foreign key, so deleting the original never touches copies. |
| `copied_from_owner_name` | text, null | The original owner's first name, for "Copy of {name}'s bank" |
| `created_at`, `updated_at` | timestamptz | |

### questions

| Column | Type | Notes |
| --- | --- | --- |
| `id` | bigint identity | |
| `bank_id` | bigint, FK banks, cascade delete | Index on (`bank_id`, `status`) |
| `source_id` | bigint, null, FK sources, set null on delete | Set for generated questions |
| `format` | text: `objective`, `enumeration`, `trueFalse` | |
| `prompt` | text, 1 to 1000 chars | For `trueFalse`, the statement. Blanks are `_____`. |
| `answer` | text | May be empty only on an imported draft whose answer wasn't found; such a question can't be marked Ready, and the editor still requires an answer to save. `objective`: the correct answer. `trueFalse`: `True` or `False`. `enumeration`: the items joined with `; `, for display only. |
| `items` | text[], default `{}` | `enumeration` only: at least 2 items |
| `wrong_options` | text[], default `{}` | `objective` only: 0 to 3. It runs as multiple choice only with exactly 3. |
| `accepted_answers` | text[], default `{}` | `objective` only: alternates, **not** including the answer itself. Remove the answer from the generator's `acceptedAnswers` when saving drafts. |
| `explanation` | text, null | |
| `check_explanation` | bool, default false | See the rule below |
| `status` | text: `draft`, `ready` | Only `ready` questions appear in tests and shares |
| `origin` | text: `manual`, `basic`, `imported` | `smart` arrives in version 2 |
| `import_flags` | text[], default `{}` | Imported questions only: the flags in `docs/07` section 3.5. Cleared on every save through `PUT /api/questions/{id}`. |
| `dropped_options` | text[], default `{}` | Imported questions only: choices beyond 3 wrong options, shown in the editor so the user can swap one in. Cleared on save. |
| `rule` | text, null | The basic mode rule, such as `definition` |
| `score` | numeric(3,2), null | Basic mode score, 0 to 1 |
| `language` | text, null: `en`, `fil` | From the generator. Used to pick the voice, and `fil` gets the spelling swaps in grading (4.2). |
| `source_excerpt` | text, null | The source sentence, or the rewritten one when basic mode changed it. For an imported question, the item's original lines. |
| `created_at`, `updated_at` | timestamptz | |

**The `check_explanation` rule, on every save:**

- If the explanation changed in this save, set it to false.
- Otherwise, if the answer (or the items for enumeration) changed and the explanation isn't empty, set it to true.
- Otherwise, keep it as it was.

### sources

| Column | Type | Notes |
| --- | --- | --- |
| `id` | bigint identity | |
| `bank_id` | bigint, FK banks, cascade delete | |
| `user_id` | uuid, FK users, cascade delete | The owner. Every query filters on it. |
| `purpose` | text: `generate`, `import`, default `generate` | Which tab made it |
| `kind` | text: `text`, `url`, `file`, `photos` | For an import, where the text in the box came from: `text` (typed or pasted), `file` or `photos` (photos or a scanned PDF, read in the browser). An import always stores text, never a file. |
| `label` | text | "Pasted text", the page's host name, the file name, or for an import "Typed or pasted text", the file name, "{n} photos" or "{file name} (scanned)" |
| `url` | text, null | For `url` |
| `file_name` | text, null | For `file`. The file itself is never kept (see the job below). |
| `extracted_text` | text, null | The cleaned text the generator read |
| `text_truncated` | bool | True when the text was cut at `Generation:MaxTextChars` |
| `text_hash` | text, null | SHA-256 of `extracted_text`, in hex. Logs use this and the id, never the text. |
| `status` | text: `queued`, `extracting`, `generating`, `done`, `failed` | An import is saved as `done` straight away |
| `error_code` | text, null | One of the generation codes in section 8 |
| `result` | jsonb, null | For `generate`: the `GenerationResult` from `generation.schema.json`, plus `sentences`: the list of sentences, so the screen can replay the scan. For `import`: the `ImportResult` from `docs/07` section 5. |
| `drafts_saved_at` | timestamptz, null | Set when the user saves the picked drafts. It can only happen once. |
| `created_at`, `finished_at` | timestamptz | |

### attempts

One row per test a signed-in user starts. Guest tests are never stored.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | bigint identity | |
| `user_id` | uuid, FK users, cascade delete | Index on (`user_id`, `finished_at`) |
| `bank_id` | bigint, null, FK banks, set null on delete | For a test from a shared bank, the owner's bank. The user still can't open that bank. |
| `share_code` | text, null | The code used, when the test came from a shared bank |
| `bank_name` | text | A copy taken at start, so results still read well after a rename or delete |
| `hue` | smallint | A copy taken at start |
| `style` | text: `multipleChoice`, `identification` | |
| `mode` | text: `practice`, `exam` | |
| `delivery` | text: `text`, `voice` | |
| `question_count` | int | |
| `shuffle` | bool | |
| `timer_minutes` | int, null | 5, 10, 15, 30 or 60 |
| `started_at` | timestamptz | |
| `deadline_at` | timestamptz, null | `started_at` plus the timer |
| `finished_at` | timestamptz, null | Null while unfinished. Unfinished attempts never appear in Results or progress. |
| `timed_out` | bool | |
| `score` | numeric(6,2), null | The sum of the item scores |
| `percent` | int, null | |
| `best_run` | int, null | Practice only |

### attempt_answers

One row per question in the attempt, created when the test starts. Each row is a copy of the question at that moment, so grading and results never change when the bank is edited, deleted or unshared.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | bigint identity | |
| `attempt_id` | bigint, FK attempts, cascade delete | Unique (`attempt_id`, `position`) |
| `position` | int | 1, 2, 3 and so on, in the order shown |
| `question_id` | bigint, null, FK questions, set null on delete | For reference only. Never read the live question to grade. |
| `run_as` | text: `multipleChoice`, `identification`, `enumeration`, `trueFalse` | Decided at start (see 4.1) |
| `prompt`, `answer`, `items`, `accepted_answers`, `explanation`, `source_excerpt`, `language` | copies | |
| `choices` | text[] | Multiple choice only: the 4 options in the shuffled order shown |
| `response_text` | text, null | Identification and true-or-false answers (`True` or `False`) |
| `response_choice` | smallint, null | Multiple choice: the index 0 to 3 in `choices` |
| `response_items` | text[], null | Enumeration answers |
| `checked_at` | timestamptz, null | Practice: when it was checked |
| `score` | numeric(4,2), null | 0 to 1 |
| `hit`, `total` | int, null | Enumeration: items right and items expected |
| `matched_by` | text, null: `exact`, `alternate`, `typo` | Identification answers marked right |

**No other tables.** There are no tables for streaks, progress, guests, share visits or who copied a bank.

## 4. Rules the API applies

### 4.1 Starting a test

1. **Choose the questions.** Take the bank's `ready` questions. Shuffle them if `shuffle` is on, otherwise use `created_at` order, oldest first. Keep the first `count` (1 up to the Ready count).
2. **Decide how each runs (`run_as`):**
   - `enumeration` and `trueFalse` always keep their own format.
   - `objective` runs as `multipleChoice` when the style is multiple choice and it has exactly 3 wrong options.
   - Otherwise it runs as `identification`.
3. **Build the choices.** For multiple choice, `choices` is the answer plus the 3 wrong options, shuffled.
4. **Save.** Create the attempt and its `attempt_answers` copies in one transaction.

### 4.2 Grading (the same code for signed-in users and guests)

- **Normalize** (`AnswerNormalizer`), on both the typed and the saved answer:
  - lowercase
  - trim
  - collapse spaces
  - strip accents (`Normalize(FormD)`, then drop non-spacing marks)
  - count curly apostrophes and double quotes as straight ones
  - ignore one final period

  Other punctuation stays and counts (Gab, 2 December 2026).
- **Filipino spelling swaps** (`SpellingSwaps`, only when the question's `language` is `fil`; Gab, 4 December 2026): the normalized answers are also compared after the pairs in `grading.spellingSwaps` of the rules file, applied in order: tion → syon, ph → f, th → t, c → k, z → s, y → i.
- **Multiple choice:** 1 if `choices[response_choice] == answer`, else 0.
- **True or false:** 1 if the response equals `answer`, else 0.
- **Identification:**
  1. Equal to the normalized answer: 1, `exact`.
  2. Equal to a normalized alternate: 1, `alternate`.
  3. Otherwise, when the normalized answer (or alternate) has 6 or more letters and the Levenshtein distance is 1: 1, `typo`. The wrong, missing or extra character must be a letter or a space, never a digit or punctuation, and only letters count toward the 6 (Gab, 2 December 2026).
  4. Else 0.

  For a `fil` question, steps 1 and 2 count a match after the swaps too, and step 3 accepts a distance of 1 either before the swaps or after them, counting the 6 letters in whichever is being compared.
- **Enumeration:** each expected item counts once, in any order.
  - A response item matches an expected item by the identification rules. Each response item can match only one expected item, and as many expected items as possible are matched.
  - `hit` is the number matched, `total` is the number of expected items, and the score is `hit / total`, rounded to 2 decimals.
  - Extra response items are ignored: only as many are read as there are expected items.
- **Empty or missing answers** score 0. So does anything that isn't an answer for the way the question runs: a choice outside 0 to 3, a true-or-false text other than `True` or `False`, or only blank items. A check of one returns 400 `answer_empty`.
- **Attempt totals:**
  - `score` is the sum of the item scores.
  - `percent` is `round(score / question_count * 100)`, with halves rounding up.
  - "Fully correct" is the number of items with a score of 1.
- **Verdict:**

  | Percent | Verdict |
  | --- | --- |
  | 90 and up | `excellent` |
  | `Tests:PassMark` (75) and up | `passed` |
  | 50 and up | `almost` |
  | Below 50 | `keepReviewing` |

  `passed` in lists means the percent is at least the pass mark.
- **`best_run` (Practice only):**
  1. Walk the checked items in `checked_at` order.
  2. A score of 1 adds one to the run. Anything else, including a partly right enumeration, resets it to 0.
  3. `best_run` is the longest run.

  Items that were never checked don't count. In Exam mode it's null. The live "in a row" counter returned by each check is the current run.
- **`isNewBest`:** true when the user has at least one earlier finished attempt with the same non-null `bank_id`, and this percent is higher than all of them.
- **Timer:**
  - A check after `deadline_at` plus `Tests:TimerGraceSeconds` returns 409 `time_up`, and the client then submits.
  - A submit is always accepted. It sets `timed_out` when the client says the timer ran out or the server's clock is past the deadline plus the grace period. A test without a timer never times out.
  - This is a self-study app, so version 1 doesn't enforce time more strictly.

### 4.3 Progress (`GET /api/me/progress`)

Worked out from the user's own finished attempts each time it's asked for. Nothing is stored.

| Field | How |
| --- | --- |
| `today` | Today's date in `App:TimeZone` |
| `streak.days` | Count back day by day while each day has at least one finished attempt. Start from today if today has one, otherwise from yesterday. |
| `streak.studiedToday` | Today has a finished attempt |
| `last7Days` | 7 entries, oldest first and ending today: `{ date, answered }`, where `answered` is the sum of `question_count` of attempts finished that day. Days with none are 0. |
| `answeredLast7Days` | The sum of the 7 |
| `recentAverage` | `{ percent, tests }`: the rounded average percent of the last 5 finished attempts, and how many there were. The percent is null with none. |
| `lastAttempt` | The latest finished attempt: `{ attemptId, bankId, bankName, hue, finishedAt, percent }`, or null. `bankId` is null if the bank is gone or the user doesn't own it. |

Home works out the "Pick up where you left off" card from `lastAttempt` and `GET /api/banks` (the bank still exists and has Ready questions). If that doesn't fit, it uses the first bank with Ready questions.

### 4.4 Sharing

- **The code.** 8 characters from `Sharing:CodeAlphabet` (`ABCDEFGHJKLMNPQRSTUVWXYZ23456789`), made with `RandomNumberGenerator.GetInt32`, and retried on the rare clash with the unique index. People share and type the code itself (Gab, 2026-12-02); the link `/s/{code}` is a shortcut to the same preview.
- **Normalizing.** Every `{code}` route value goes through one helper before the lookup: trim, uppercase, remove spaces and dashes, and if it holds `/s/`, take what follows, without anything from `?` or `#` on, which chat apps add to links (Gab, 2026-12-03). If the result isn't 8 characters from the alphabet, return 404 `share_not_found` without touching the database. The React share box does the same before navigating, so URLs always carry the plain 8 characters.
- **Every share call** reads the bank by `share_code` with `share_expires_at` later than now (from `TimeProvider`), and returns 404 `share_not_found` when there's no match. So turning sharing off (`share_code` set to null), making a new code, or reaching the end date stops the old code at once, including for guest tests already started, because each guest call looks the code up again.
- **Sharing ends by itself** (Gab, 2026-12-02).
  - Turning sharing on and making a new code both set `share_expires_at` to now plus `Sharing:DaysOn` (30 days).
  - **Keep sharing** (`POST /api/banks/{id}/share/extend`) sets it to now plus 30 days and keeps the same code.
  - Once the time is up, the lookup above already ignores the code. `BankDetail.share` is null and `isShared` is false, so the owner sees sharing as off, and turning it on again makes a new code with `copies_count` back to 0.
  - `CleanUpJob` sets `share_code`, `share_since` and `share_expires_at` to null on banks whose time is up, so the code is freed. Never rely on the job to stop a code; the lookup does that.
- **Wrong-code limit** (Gab, 2026-12-02). Codes are typed by hand, so on top of the rate limits in section 9, guessing gets blocked:
  - A **wrong code** is one that passes normalizing but matches no live share, on any share endpoint. A badly formed code doesn't count, since it never reaches the database and can't match a bank.
  - Count wrong codes by user id when signed in and by IP address when signed out. Keep the count in `IMemoryCache` as `{ count, windowStart, blockedUntil }`, never in the database, and compare the times with `TimeProvider` so tests can fake the clock. The cache's own expiry only clears old entries.
  - After `Sharing:WrongCodeLimit` (20) wrong codes within `Sharing:WrongCodeWindowMinutes` (60), block for `Sharing:WrongCodeBlockMinutes` (60). While blocked, every share endpoint returns 429 `share_tries_used` with a `Retry-After` header, even for a right code, so a guesser can't keep probing.
  - The one exception: check and submit for a guest test that's already open with that code still work. The guest test id is random, so those calls can't be used to guess codes.
  - Phones on the same mobile network, and a whole school on one Wi-Fi, can share an IP address, so a guest block can catch classmates too. That's why only wrong codes count and signed-in users are counted by account. If real users hit 429s, raise `WrongCodeLimit`.
  - Log that a block started, without the IP address or the user id.
- **A copy:**
  1. Create a new bank for the signed-in user. Its `name` is the original name, its `hue` is the user's bank count modulo 5, and it gets `copied_from_bank_id` and `copied_from_owner_name`.
  2. Copy every `ready` question with all its fields, as `status = ready`, `origin` unchanged, `source_id = null` and `check_explanation = false`.
  3. Add 1 to the original's `copies_count`.

  All in one transaction.
- **Owners can't copy their own bank** (409 `copy_own_bank`). They can still take a test from their own shared bank.
- **With no Ready questions** (the owner put them all back to draft), a shared bank can't be tested or copied: both answer 409 `no_ready_questions` (Gab, 2026-12-03).

### 4.5 Guest tests

- **Storage.** Kept in `IMemoryCache` with an absolute expiry of `Guests:TestLifetimeHours`, under a 22-character random id (16 bytes from `RandomNumberGenerator`, base64url).
- **What a guest test holds:** the share code, the bank id, the settings, the started time, the deadline, the same per-question copies as `attempt_answers`, the checked items, and the best run.
- **Capacity.** Keep a count of open guest tests. Above `Guests:MaxOpenTests`, return 503 `guests_busy`.
- **Delivery.** Must be `text`. A guest asking for `voice` gets 400 `voice_needs_account`.
- **Nothing is written to the database**, and nothing identifies the guest. IP addresses stay in the rate limiter's memory only.
- **The test a guest gets back** has `attemptId` and `bankId` null, and `shareCode` set (Gab, 3 December 2026).
- **Check and submit** reach only the test with that id, started with that code. A code that has stopped working drops the test and returns 404 `share_not_found`, and counts as a wrong code. Under any other id or code, it's a share call like any other: the block applies, a dead code is 404 `share_not_found`, and a live one is 404 `guest_test_not_found`.
- **A repeated check** of a question already checked returns its stored grade again, without regrading, with `inARow` and `bestRun` as they stand now. A guest has no other way to get back a reply that was lost (Gab, 3 December 2026).
- **Leaving** a guest test calls nothing: the browser forgets it, and the server's copy expires by itself (Gab, 3 December 2026).
- **Small bodies.** A guest test's start and check take at most 16 KB, and its submit 256 KB, since anyone can send them and checked answers stay in memory. A bigger body gets the same 400 as one that can't be read.

## 5. Endpoints

Auth column: **User** = signed in, **Anyone** = works signed out too. All POST, PUT, PATCH and DELETE calls need the antiforgery header.

### 5.1 Health, auth and the current user

| Method and path | Auth | Body | Returns |
| --- | --- | --- | --- |
| `GET /api/health` | Anyone | | `{ "status": "ok" }` |
| `GET /api/auth/antiforgery` | Anyone | | 204, sets the `XSRF-TOKEN` cookie |
| `POST /api/auth/register` | Anyone | `{ displayName, email, password, birthdate }` (`yyyy-MM-dd`) | 201 `Me`, and signs in. Errors: `email_invalid`, `email_taken`, `password_too_short`, `name_required`, `name_too_long`, `birthdate_required`, `birthdate_invalid`, `too_young` |
| `POST /api/auth/login` | Anyone | `{ email, password, keepLoggedIn }` | 200 `Me`. Errors: 401 `login_failed`, 423 `locked_out`. With `keepLoggedIn` true the cookie lasts 14 days, renewing with use; otherwise, and after register, it's a session cookie (Gab, 2026-12-02). |
| `POST /api/auth/logout` | User | | 204 |
| `GET /api/me` | User | | `Me` |
| `GET /api/me/preferences` | User | | `{ language }` |
| `PUT /api/me/preferences` | User | `{ language }` | 200 `{ language }`. Error: `language_invalid` |
| `GET /api/me/progress` | User | | `Progress` (4.3) |

`Me` is `{ id, displayName, firstName, email, age, language, importLimits }`, where `importLimits` is `{ maxPhotos, maxOcrPages, maxPhotoMb }` from config. The birthdate itself isn't sent back; the menu shows the age.

### 5.2 Banks and questions

| Method and path | Auth | Body | Returns |
| --- | --- | --- | --- |
| `GET /api/banks` | User | | `BankSummary[]`, newest first |
| `POST /api/banks` | User | `{ name }` | 201 `BankSummary`. Errors: `bank_name_required`, `bank_name_too_long` |
| `GET /api/banks/{id}` | User | | `BankDetail` |
| `PATCH /api/banks/{id}` | User | `{ name }` | 200 `BankSummary` |
| `DELETE /api/banks/{id}` | User | | 204. Deletes its questions and sources. Attempts keep their copies, with `bank_id` set to null. |
| `GET /api/banks/{id}/questions?status=draft\|ready` | User | | `Question[]`, newest first. No status means all. |
| `POST /api/banks/{id}/questions` | User | `QuestionInput` | 201 `Question`, with `origin: manual` and `status: ready` |
| `PUT /api/questions/{id}` | User | `QuestionInput` | 200 `Question`. Applies the `check_explanation` rule and keeps the status. |
| `PATCH /api/questions/{id}/status` | User | `{ status }` | 200 `Question`. Errors: `status_invalid`, 409 `answer_needed` (marking Ready a question with an empty answer) |
| `POST /api/banks/{id}/questions/mark-all-ready` | User | | 200 `{ updated, needAnswer }`. Drafts with an empty answer stay drafts and are counted in `needAnswer`. |
| `DELETE /api/questions/{id}` | User | | 204 |
| `POST /api/banks/{id}/questions/mark-ready` | User | `{ ids: [12, 13] }` | 200 `{ updated, needAnswer }`. Marks Ready the drafts among those ids in one statement. Drafts with an empty answer stay drafts and are counted in `needAnswer`; ids that are already Ready are left alone and not counted. Errors: `no_questions_picked` (no ids), `too_many_questions_picked` (more than 500 ids). |
| `POST /api/banks/{id}/questions/delete` | User | `{ ids: [12, 13] }` | 200 `{ deleted }`. Deletes those questions in one statement. Errors: `no_questions_picked`, `too_many_questions_picked`. It's a POST because some proxies drop the body of a DELETE. |

- **Picked ids** (select mode on the Bank page, Gab 2026-12-07). Both select-mode endpoints only touch questions where `bank_id` is the bank in the path and the bank belongs to the signed-in user (`WHERE bank_id = @bankId AND id = ANY(@ids)`, after the bank's owner check). An id from another bank or user is ignored, never an error, so `updated` or `deleted` can be less than asked. The bank itself returns 404 as usual. Duplicate ids count once. At most 500 ids per call; the client sends a bigger pick in batches of 500 and adds up the counts for the toast.

- **`BankSummary`:** `{ id, name, hue, readyCount, draftCount, bestPercent, isShared, copiedFrom: { ownerName } | null, createdAt }`. `bestPercent` is the user's best finished percent for this bank, or null.
- **`BankDetail`:** `BankSummary` plus `share: { code, url, since, expiresAt, copiesCount } | null`. `share` is null, and `isShared` false, when sharing is off or its time is up. `code` is the 8 characters without the dash; the client shows it as `XXXX-XXXX`. `url` is built from `App:PublicBaseUrl` + `/s/` + code, for the share panel's Copy link.
- **`QuestionInput`:** `{ format, prompt, answer, items, wrongOptions, acceptedAnswers, explanation }`. The server checks:
  - `prompt_required`
  - `prompt_too_long` (over 1,000 characters)
  - `answer_required` (objective)
  - `items_too_few` (enumeration, fewer than 2 after dropping blanks)
  - `true_false_required`
  - `too_many_wrong_options` (more than 3)
  - `wrong_option_matches_answer` (the same apart from capitals, accents and extra spaces; symbols count, so `-5` may be a wrong option for `5`. Gab, 2026-12-02)
  - `format_invalid`

  Blank wrong options, items and alternates are dropped. Fields that don't belong to the format are cleared.
- **`Question`:** every column from section 3 in camelCase, plus `canBeMultipleChoice` (objective with exactly 3 wrong options), `sourceKind` and `sourceLabel` (its source's `kind` and `label`; both null for a hand-written or copied question, or when the source is gone).

### 5.3 Generating drafts

| Method and path | Auth | Body | Returns |
| --- | --- | --- | --- |
| `POST /api/banks/{id}/sources` | User | JSON `{ kind: "text", text }` or `{ kind: "url", url }`, or `multipart/form-data` with `file` | 202 `{ sourceId }`. Starts the job. Checked before queueing: `text_too_short` (under 10 words), `url_invalid`, `url_scheme`, `url_private`, `file_missing`, `file_type`, `file_too_large`. |
| `GET /api/sources/{id}` | User | | `SourceStatus` |
| `POST /api/sources/{id}/drafts` | User | `{ indexes: [0, 2, 5] }` (positions in `result.questions`) | 201 `{ created }`. Saves those questions as drafts with `origin: basic`, `rule`, `score`, `language`, `source_excerpt` and `source_id`. Errors: `no_drafts_picked`, 409 `drafts_already_saved`, 409 `source_not_done` |

`SourceStatus`:

```json
{
  "id": 41, "kind": "url", "label": "en.wikipedia.org", "status": "done", "errorCode": null,
  "textTruncated": false,
  "text": "A database is an organized collection of data …",
  "sentences": ["A database is an organized collection of data …", "…"],
  "result": { "mode": "basic", "questions": [ /* GeneratedQuestion, see generation.schema.json */ ], "skipped": [ /* … */ ], "stats": { /* … */ } },
  "draftsSavedAt": null
}
```

Poll every second while `status` is `queued`, `extracting` or `generating`. `text`, `sentences` and `result` are present only when `done`.

**The job, `GenerateFromSourceJob(sourceId)`, on Hangfire:**

1. **Get the text.**
   - **Text:** use it as given.
   - **URL:** download with the URL import rules in `CLAUDE.md`.
     - An HTML page goes through SmartReader.
     - A link that returns a PDF or .docx is read like an upload of that file, within the 5 MB download limit.
     - Anything else fails with `url_unsupported_type`.
   - **File:** the upload was saved to a temporary file outside `wwwroot` (under `Path.GetTempPath()`). The job reads it with PdfPig, OpenXml or a plain read, and deletes it in a `finally` block.
2. **Clean the text, then cut it.** Cut it at `Generation:MaxTextChars` and set `text_truncated` if needed. Store `extracted_text` and `text_hash`.
3. **Check there's text.** No text gives `no_text_found` (for example, a scanned PDF).
4. **Run the generator.** Run `RuleBasedQuestionGenerator` with `count = Generation:QuestionsPerRun`. No questions gives `no_questions`. Otherwise store `result`, with `sentences` added, and set the status to `done`.
5. **On failure.** Any other failure gives `failed` with `generation_failed`. Log the source id and the exception, never the text.

**The daily job, `CleanUpJob`:**

- Delete unfinished attempts older than `Tests:UnfinishedMaxAgeHours`.
- Delete sources older than `Generation:UnsavedSourceDays` whose drafts were never saved.
- Turn off sharing on banks whose `share_expires_at` has passed: set `share_code`, `share_since` and `share_expires_at` to null.

Show the Hangfire dashboard only in Development.

### 5.3a Importing a test

Added by Gab on 4 December 2026. The parser is in `docs/07-import-a-test.md`.

The Import a test tab is one text box (`docs/05` section 5.6a). Files and photos only fill the box; the questions are always found from the text the user checked. So there are two calls, and both run in the request: no Hangfire job and no polling.

| Method and path | Auth | Body | Returns |
| --- | --- | --- | --- |
| `POST /api/imports/file-text` | User | `multipart/form-data` with `file` (.txt, .md, .pdf or .docx, up to 10 MB) | 200 `{ text, truncated, fileName }`: called as soon as a .docx or text PDF is added to the upload popup, so the popup can preview the text. The file's text for the box, read as in `docs/07` section 2 (lines, Word's numbering, `*` before marked choices), cut at `Generation:MaxTextChars`. The file is read in memory and never stored; nothing is saved. Errors: `file_missing`, `file_type`, `file_too_large` (400); `file_unreadable`, `no_text_found` (422). |
| `POST /api/banks/{id}/imports` | User | JSON `{ text, from, label }`. `from` is `typed`, `file` or `photos`; `label` is the file name, "{n} photos" or "{file name} (scanned)" (up to 200 characters, ignored for `typed`) | 201 `{ sourceId, result }` with the `ImportResult`. Makes a `sources` row with `purpose = import`, `kind` from `from`, `status = done` and the result. Errors: `text_too_short` (400, under 10 words), `text_too_long` (400, over `Generation:MaxTextChars`), `no_questions_found` (422, and no row is kept). |
| `GET /api/sources/{id}` | User | | `SourceStatus`, now with `purpose`. For an import, `result` is the `ImportResult` and there are no `sentences`. |
| `POST /api/sources/{id}/drafts` | User | `{ indexes }` | The same endpoint as 5.3. For an import it saves drafts with `origin: imported`, `answer` (possibly empty), `items`, `wrong_options`, `accepted_answers`, `import_flags`, `dropped_options`, `language`, `source_excerpt` and `source_id`. `rule` and `score` stay null. |

**`POST /api/banks/{id}/imports`, step by step:**

1. **Check.** The bank is the caller's (404 otherwise), the text has 10 words or more and fits `Generation:MaxTextChars`.
2. **Parse.** Run `TestPaperParser` with `Import:MaxQuestions`, and `fromPhoto` when `from` is `photos`. No questions gives 422 `no_questions_found`.
3. **Save.** One `sources` row with `extracted_text` (the text as sent), `text_hash`, `result` and `finished_at`, then return it.
4. **Log** the source id, the text hash and the counts, never the text.

`CleanUpJob` treats import sources like the others. Imports don't count toward any AI quota, since there's no AI in version 1.


### 5.4 Tests and results (signed in)

| Method and path | Auth | Body | Returns |
| --- | --- | --- | --- |
| `POST /api/attempts` | User | `TestSettings` plus `{ bankId }` | 201 `Test`. Errors: `no_ready_questions`, `count_invalid`, `timer_invalid`, `style_invalid`, `mode_invalid`, `delivery_invalid` |
| `GET /api/attempts/{id}/test` | User | | `Test`, for an unfinished attempt, so a refresh can carry on. Items already checked include their `Check`. Finished: 409 `already_finished`. |
| `POST /api/attempts/{id}/check` | User | `AnswerInput` | 200 `Check`. Errors: 409 `not_practice`, 409 `already_checked`, 409 `time_up`, 409 `already_finished`, 400 `answer_empty`, 400 `position_invalid` |
| `POST /api/attempts/{id}/submit` | User | `{ answers: AnswerInput[], timedOut }` | 200 `Result`. Answers for items already checked are ignored. Missing answers score 0. |
| `DELETE /api/attempts/{id}` | User | | 204 for an unfinished attempt (Leave). Finished: 409 `already_finished`. |
| `GET /api/attempts?before=&limit=20` | User | | `{ items: AttemptRow[], nextBefore }`, finished only, newest first |
| `GET /api/attempts/{id}` | User | | `Result`. Unfinished: 409 `not_finished`. |

- **`TestSettings`:** `{ style, mode, count, shuffle, timerMinutes, delivery }`. `timerMinutes` is null, 5, 10, 15, 30 or 60.
- **`AnswerInput`:** `{ position, choice }` for multiple choice, `{ position, text }` for identification and true or false, `{ position, items }` for enumeration.
- **`AttemptRow`:** `{ id, bankName, hue, mode, questionCount, percent, passed, finishedAt }`.
- **One at a time.** Check, submit and Leave on one test never overlap, so a double tap, or the timer firing during a submit, grades once: the second call gets 409 `already_checked` or `already_finished`.

`Test` never contains answers, apart from those in the `check` of an item already checked. `attemptId` is null for a guest's test. `bankId` is the bank to go back to, null once it's deleted (or isn't the user's own). `shareCode` is the code a test from a shared bank came through, otherwise null, so Leave can go back to its preview (Gab, 2026-12-03). `secondsLeft` is counted by the server's clock, so a device with a wrong clock can't end a test early; it's null without a timer.

```json
{
  "attemptId": 88, "bankId": 12, "shareCode": null, "bankName": "Philippine History", "hue": 0,
  "style": "multipleChoice", "mode": "practice", "delivery": "text",
  "startedAt": "2026-12-01T07:10:00Z", "deadlineAt": null, "secondsLeft": null,
  "items": [
    { "position": 1, "runAs": "multipleChoice", "prompt": "Who became the first President of the Philippines in 1899?",
      "choices": ["José Rizal", "Emilio Aguinaldo", "Andres Bonifacio", "Apolinario Mabini"], "itemCount": null, "language": "en", "check": null },
    { "position": 2, "runAs": "enumeration", "prompt": "Name the three branches of the Philippine government.",
      "choices": null, "itemCount": 3, "language": "en", "check": null }
  ],
  "inARow": 0
}
```

`Check` is returned only after an answer is checked. `response` is what the student answered (`choice`, `text` or `items`), so a refreshed Practice test can show checked questions again:

```json
{
  "position": 1, "score": 1, "hit": null, "total": null, "matchedBy": null,
  "correctAnswer": "Emilio Aguinaldo", "correctItems": null,
  "explanation": null, "sourceExcerpt": "Emilio Aguinaldo became the first President …",
  "inARow": 3, "bestRun": 3,
  "response": { "choice": 1, "text": null, "items": null }
}
```

`inARow` and `bestRun` are the run as it stood right after that check, also in the `check` of an item inside a `Test`. The `Test`'s own `inARow` is the current run, which the screen's counter shows (Gab, 3 December 2026).

`Result`:

```json
{
  "id": 88, "bankId": 12, "bankExists": true, "shareCode": null,
  "bankName": "Philippine History", "hue": 0, "style": "multipleChoice", "mode": "practice", "delivery": "text",
  "startedAt": "…", "finishedAt": "…", "durationSeconds": 412, "timedOut": false,
  "questionCount": 10, "score": 8.67, "percent": 87, "passMark": 75, "verdict": "passed",
  "fullyCorrect": 8, "bestRun": 5, "isNewBest": true,
  "byType": [ { "runAs": "multipleChoice", "got": 6, "of": 7 }, { "runAs": "enumeration", "got": 0.67, "of": 1 } ],
  "items": [
    { "position": 1, "runAs": "multipleChoice", "prompt": "…", "yourAnswer": "Emilio Aguinaldo", "yourItems": null,
      "correctAnswer": "Emilio Aguinaldo", "correctItems": null, "score": 1, "hit": null, "total": null,
      "matchedBy": null, "explanation": null, "sourceExcerpt": "…" }
  ]
}
```

`durationSeconds` is the whole seconds from `startedAt` to `finishedAt`, and never more than the timer (Gab, 2026-12-03). `yourAnswer` and `yourItems` are null for a question left blank. `bankId` is null when there's no bank of the user's to go back to.

`bankExists` is true only when the bank still exists and belongs to this user. The results page uses it to choose between "Back to bank" and Results. For a test from a shared bank, `shareCode` is set, and the page offers "Back to shared bank".

### 5.5 Sharing by code

| Method and path | Auth | Body | Returns |
| --- | --- | --- | --- |
| `POST /api/banks/{id}/share` | User (owner) | | 200 `{ code, url, since, expiresAt, copiesCount }`. Turns sharing on for 30 days, or returns the current code if it's already on. Error: 409 `share_no_ready` |
| `POST /api/banks/{id}/share/renew` | User (owner) | | 200, the same shape, with a new code that works for 30 days. The old code stops at once. Error: 409 `share_off` |
| `POST /api/banks/{id}/share/extend` | User (owner) | | 200, the same shape and the same code, with `expiresAt` set to 30 days from now (Keep sharing). Error: 409 `share_off` |
| `DELETE /api/banks/{id}/share` | User (owner) | | 204. Sets `share_code`, `share_since` and `share_expires_at` to null. |
| `GET /api/shared/{code}` | Anyone | | `SharedPreview`, or 404 `share_not_found`. Every share call can also return 429 `share_tries_used` (4.4). |
| `POST /api/shared/{code}/tests` | Anyone | `TestSettings` | Signed in: 201 `Test` (a normal attempt with `share_code` set). Guest: 201 `{ guestTestId, test: Test }`. Errors as for `POST /api/attempts`, plus `voice_needs_account` and 503 `guests_busy` |
| `POST /api/shared/{code}/guest-tests/{guestTestId}/check` | Anyone | `AnswerInput` | 200 `Check`, also for a question already checked (4.5). Unknown or expired test: 404 `guest_test_not_found`. Otherwise errors as for `POST /api/attempts/{id}/check` |
| `POST /api/shared/{code}/guest-tests/{guestTestId}/submit` | Anyone | `{ answers, timedOut }` | 200 `Result` with `id: null`, `isNewBest: false` and `bankExists: false`. Removes the guest test from memory. |
| `POST /api/shared/{code}/copy` | User | | 201 `{ bankId }`. Errors: 409 `copy_own_bank`, 409 `no_ready_questions` |

`SharedPreview` holds exactly these fields and nothing else:

```json
{
  "code": "K7QX4M2P", "name": "Philippine History", "ownerFirstName": "Ana", "hue": 0,
  "questionCount": 12, "counts": { "objective": 9, "enumeration": 1, "trueFalse": 2 },
  "questions": [ { "position": 1, "format": "objective", "canBeMultipleChoice": true, "itemCount": null, "prompt": "Who became …?" } ],
  "isOwner": false, "myCopyBankId": null
}
```

- **`isOwner` and `myCopyBankId`** are filled only for a signed-in user. `myCopyBankId` is that user's newest bank whose `copied_from_bank_id` is this bank.
- **The preview never includes** answers, wrong options, alternates, explanations, excerpts, drafts, the owner's email or birthdate, the bank id, sources or attempts. Use a dedicated DTO, never the entity.

## 6. Background and time

- **Hangfire.** Hangfire with PostgreSQL storage (`Hangfire.PostgreSql`) runs `GenerateFromSourceJob` and the daily `CleanUpJob`, at 03:00 `Asia/Manila`.
- **Clock.** Inject `TimeProvider` (built into .NET) everywhere the code needs "now", so tests can fake the clock for streaks, timers and expiry.

## 7. React side

- **API calls.**
  - One `api.ts` wraps `fetch`: it adds the antiforgery header, parses problem details into an `ApiError { status, code, errors }`, and sends 401s to `/login`.
  - TanStack Query holds server data. Query keys: `["me"]`, `["progress"]`, `["banks"]`, `["bank", id]`, `["questions", bankId, filter]`, `["source", id]`, `["attempts"]`, `["result", id]`, `["shared", code]`.
  - Invalidate `["banks"]` and `["progress"]` after anything that changes counts or finishes a test.
- **Test runner.** One component serves signed-in users and guests through a small adapter with `check(answer)` and `submit(answers, timedOut)`. The runner keeps the current answers in React state and sends them all with submit.
- **Translations.** `t(key, vars)` reads from `en.ts` or `tl.ts`. Error codes are keys under `errors`.

## 8. Error codes

English text for `en.ts`. `{n}` and similar are variables. Every code also needs Tagalog in `tl.ts`.

| Code | Status | English text |
| --- | --- | --- |
| `validation_failed` | 400 | (Show the field codes below.) |
| `not_found` | 404 | We couldn't find that page. |
| `antiforgery_failed` | 400 | Your session expired. Refresh the page and try again. |
| `rate_limited` | 429 | Too many tries. Wait a while and try again. |
| `server_error` | 500 | Something went wrong. Try again. |
| `email_invalid` | 400 | Enter a valid email address. |
| `email_taken` | 409 | An account with this email already exists. Log in instead. |
| `password_too_short` | 400 | Use a password with at least 8 characters. |
| `name_required` | 400 | Enter your name. |
| `name_too_long` | 400 | Use a name under 60 characters. |
| `birthdate_required` | 400 | Enter your birthdate. |
| `birthdate_invalid` | 400 | Enter a real birthdate. |
| `too_young` | 400 | You need to be at least {minAge} years old to use SmartMock. |
| `login_failed` | 401 | That email and password don't match. |
| `locked_out` | 423 | Too many tries. Wait 5 minutes and try again. |
| `language_invalid` | 400 | Pick English or Tagalog. |
| `bank_name_required` | 400 | Name the bank. |
| `bank_name_too_long` | 400 | Use a name under 100 characters. |
| `format_invalid` | 400 | Pick a question format. |
| `prompt_required` | 400 | Write the question. |
| `prompt_too_long` | 400 | Keep the question under 1,000 characters. |
| `answer_required` | 400 | Write the correct answer. |
| `items_too_few` | 400 | Add at least 2 items. |
| `true_false_required` | 400 | Pick True or False. |
| `too_many_wrong_options` | 400 | Use at most 3 wrong options. |
| `wrong_option_matches_answer` | 400 | A wrong option matches the answer. |
| `status_invalid` | 400 | Pick Draft or Ready. |
| `no_questions_picked` | 400 | Pick at least one question. |
| `too_many_questions_picked` | 400 | Pick at most 500 questions at once. |
| `text_too_short` | 400 | Paste at least a few sentences. |
| `text_too_long` | 400 | That's more text than SmartMock reads at once. Import the test in parts. |
| `url_invalid` | 400 | Enter a full web address that starts with http:// or https://. |
| `url_scheme` | 400 | Only http and https addresses work. |
| `url_private` | 400 | That address is on a private network. Use a public web page. |
| `url_unreachable` | (job) | We couldn't download that page. Check the address, or paste the text instead. |
| `url_too_large` | (job) | That page is over 5 MB. Paste the part you need instead. |
| `url_unsupported_type` | (job) | SmartMock can read web pages, PDF and Word files from a link. This link is something else. |
| `file_missing` | 400 | Choose a file first. |
| `file_type` | 400 | SmartMock reads .txt, .md, .pdf and .docx files. |
| `file_too_large` | 400 | That file is over 10 MB. |
| `file_unreadable` | (job), 422 for `imports/file-text` | We couldn't open that file. It may be damaged or password-protected. |
| `no_text_found` | (job), 422 for `imports/file-text` | We couldn't find any text. If it's a scanned test paper, Import a test can read it on this device. |
| `no_questions` | (job) | No questions came out of this text. Basic mode works best on textbook-style sentences. |
| `generation_failed` | (job) | Something went wrong while making questions. Try again. |
| `no_questions_found` | 422 | We couldn't find numbered questions. Check that each question starts with a number, like 1. or 1). |
| `answer_needed` | 409 | Add the answer before marking this Ready. |
| `source_not_done` | 409 | The questions aren't ready yet. |
| `no_drafts_picked` | 400 | Tick at least one question. |
| `drafts_already_saved` | 409 | These drafts are already saved. |
| `no_ready_questions` | 409 | This bank has no Ready questions yet. |
| `count_invalid` | 400 | Pick between 1 and {max} questions. |
| `timer_invalid` | 400 | Pick a timer from the list. |
| `style_invalid`, `mode_invalid`, `delivery_invalid` | 400 | Pick one of the options. |
| `position_invalid` | 400 | That question isn't in this test. |
| `answer_empty` | 400 | Answer first, then check. |
| `not_practice` | 409 | Answers are checked one by one only in Practice mode. |
| `already_checked` | 409 | You already checked this answer. |
| `time_up` | 409 | Time's up. Your answers are being submitted. |
| `already_finished` | 409 | This test is already finished. |
| `not_finished` | 409 | This test isn't finished yet. |
| `share_no_ready` | 409 | Mark some questions Ready first. |
| `share_not_found` | 404 | This code doesn't work. Sharing may be off or may have ended, or the owner made a new code. Ask them for the current one. |
| `share_off` | 409 | Sharing is off for this bank. Turn it on to get a code. |
| `share_tries_used` | 429 | Too many codes didn't work. Wait {minutes} minutes before trying another code. ({minutes} comes from the `Retry-After` header, rounded up.) |
| `copy_own_bank` | 409 | This is your own bank. |
| `voice_needs_account` | 400 | Voice answers need an account. |
| `guests_busy` | 503 | Too many people are taking tests right now. Try again in a few minutes. |
| `guest_test_not_found` | 404 | This test has ended. Start it again with the share code. |

"(job)" codes come back in `SourceStatus.errorCode` with `status: failed`.

## 9. Rate limits

Use ASP.NET Core's built-in rate limiter (`Microsoft.AspNetCore.RateLimiting`, no extra package). Use fixed windows, partitioned by user id when signed in and by IP address otherwise. All of these are defaults, kept in config under `RateLimits`.

| Policy | Endpoints | Limit |
| --- | --- | --- |
| `register` | `POST /api/auth/register` | 5 an hour per IP |
| `login` | `POST /api/auth/login` | 10 a minute per IP, plus Identity's lockout |
| `generate` | `POST /api/banks/{id}/sources` | 20 an hour per user |
| `import-file` | `POST /api/imports/file-text` | 30 an hour per user |
| `import` | `POST /api/banks/{id}/imports` | 30 an hour per user |
| `shared-read` | `GET /api/shared/{code}` | 60 a minute |
| `shared-start` | `POST /api/shared/{code}/tests` | 10 a minute |
| `shared-answer` | guest `check` and `submit` | 120 a minute |
| `copy` | `POST /api/shared/{code}/copy` | 10 an hour per user |

Codes are typed by hand, so guessing is kept impractical in three ways: there are 32^8 (about a trillion) possible codes, the wrong-code limit in 4.4 allows only 20 wrong codes an hour per IP address or account (about 480 a day), and codes stop working after 30 days. With 10,000 banks shared at once, one address guessing all day has about a 1 in 230,000 chance of finding any of them.

A rejected call returns 429 with `code: "rate_limited"` and a `Retry-After` header. Behind a proxy in production, read the client IP with the forwarded headers middleware, set to trust only the host's proxy.

## 10. Tests to write

These come on top of the ones listed in each milestone of the build guide.

- **Ownership and sign-in:**
  - Every endpoint returns 404 for another user's bank, question, source or attempt.
  - A body with an extra `userId`, `id`, `shareCode` or `copiesCount` doesn't change those values (try it on create bank, rename bank and save question).
  - Every non-share endpoint returns 401 when signed out.
- **Antiforgery:** a POST without the header fails.
- **Grading:**
  - letter case, accents, one final period and curly quotes don't count; other punctuation does
  - a 1-letter typo on answers of 6 or more letters, but not on shorter ones, and never in a digit or punctuation
  - alternates
  - enumeration in any order, partly right, and a response item that can't match twice
  - true or false
  - multiple-choice index out of range
- **`run_as`:** an objective question with fewer than 3 wrong options runs as identification in a multiple-choice test.
- **`best_run`:** follows check order and resets on a partly right enumeration.
- **`isNewBest`:** false on the first attempt for a bank.
- **Progress, with a fake `TimeProvider`:**
  - a streak across midnight in Manila (an attempt at 23:30 and one at 00:30 the next day)
  - a gap day resets it
  - no test yet today keeps yesterday's streak
  - unfinished attempts never count
  - the chart always has 7 entries
- **Sharing:**
  - code normalizing: `k7qx-4m2p`, ` K7QX 4M2P `, `K7QX4M2P` and `https://host/s/K7QX4M2P` all find the bank; a code with `0`, `O`, `1` or `I`, or the wrong length, returns 404 without a database query
  - the preview has none of the hidden fields (serialize it and check the property names)
  - a turned-off or renewed code returns 404 for the preview, a new test, a guest check and a guest submit
  - with a fake clock: a code works 1 minute before `share_expires_at` and returns 404 at it, for the preview, a new test, a guest check and a guest submit; `BankDetail.share` is then null
  - Keep sharing keeps the code and moves `expiresAt` to 30 days from now; a new code also gets 30 days; both return 409 `share_off` when sharing is off
  - `CleanUpJob` clears ended shares and leaves live ones alone
  - wrong-code limit: 20 wrong codes are answered with 404, then the next call returns 429 `share_tries_used` with `Retry-After`, even with a right code; badly formed codes don't count; the block lifts after 60 minutes (fake clock); a signed-in user is counted by account, not by IP address; wrong codes on the guest check endpoint count too; an open guest test's check and submit still work during a block
  - a copy is independent of the original
  - `copies_count` goes up by 1
- **Guests:**
  - no rows are written in any table
  - a check returns the answer only for that position
  - voice is refused
  - the test expires after 2 hours (fake clock)
- **Generation:**
  - text under 10 words is refused
  - private and loopback URLs are refused, including through a redirect
  - a file over 10 MB is refused
  - the wrong type is refused even with a renamed extension
  - saving drafts twice returns 409
- **Import:**
  - the parser fixtures in `docs/07` section 7
  - `imports/file-text` with the sample .docx returns exactly `06-word-numbering-bold.txt`, stores nothing (no `sources` row, no file on disk), and answers `no_text_found` for a PDF with no text
  - `POST /api/banks/{id}/imports` returns the result at once; `from: "photos"` adds the `fromPhoto` flag; text with no questions returns 422 and keeps no row
  - an import draft with no answer: `PATCH .../status` to Ready returns 409 `answer_needed`, and mark-all-ready leaves it a draft and counts it in `needAnswer`
  - saving a question clears `import_flags` and `dropped_options`
- **Select mode:**
  - `mark-ready` with a mix of drafts, Ready questions and an answerless draft returns the right `updated` and `needAnswer` and changes nothing else
  - `delete` removes only the picked questions; attempts keep their copies
  - ids from another bank of the same user, or from another user's bank, are ignored by both and left unchanged
  - no ids returns `no_questions_picked`; 501 ids returns `too_many_questions_picked`
  - `kind: "photos"` is refused on `POST /api/banks/{id}/sources` (photo text is only for imports)
  - another user's import source returns 404

## 11. Database access in production

Decided by Gab on 2 December 2026. Locally, one login is fine.

- **Not on the internet.** The database accepts connections only from the app's server. Run it on the same machine or on the host's private network. If the host gives the database a public address, turn on its firewall or allowlist so only the app server's address can connect. Never open port 5432 to everyone. When the database is on another machine, connect with TLS (`SSL Mode=VerifyFull` in the Npgsql connection string).
- **Two logins, neither of them the `postgres` superuser or the host's admin login:**
  - `smartmock_owner` owns the database and its tables. Only the deploy step uses it, to run migrations.
  - `smartmock_app` is the login the running app uses. It can connect to the SmartMock database and read and write rows in its tables, and nothing else: it can't create, change or drop tables, create roles or databases, or reach other databases on the server.
- **Migrations** run in the deploy step as `smartmock_owner`, for example with a bundle from `dotnet ef migrations bundle`. The app never calls `Database.Migrate()` when it starts in production, because its login can't change tables.
- **Hangfire** keeps its own tables in a `hangfire` schema. Create the schema in the setup below and let `smartmock_app` create tables in it, so Hangfire can install and upgrade them. That schema is the only place the app login can create anything.
- **Passwords** for both logins live in the host's secret settings or environment variables, never in Git. Use a different password for each.

A starting point for the one-time setup. Exact steps differ a little between hosts, and on PostgreSQL 16 and later the admin login may first need `GRANT smartmock_owner TO <admin login>;` before it can make the database.

```sql
-- 1. As the host's admin login, connected to the default database
CREATE ROLE smartmock_owner LOGIN PASSWORD '<from your password manager>';
CREATE ROLE smartmock_app LOGIN PASSWORD '<a different one>';
CREATE DATABASE smartmock OWNER smartmock_owner;
REVOKE ALL ON DATABASE smartmock FROM PUBLIC;
GRANT CONNECT ON DATABASE smartmock TO smartmock_app;

-- 2. As smartmock_owner, connected to the smartmock database
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO smartmock_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO smartmock_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO smartmock_app;
CREATE SCHEMA hangfire;
GRANT USAGE, CREATE ON SCHEMA hangfire TO smartmock_app;
```

Check after the first deploy: logged in as `smartmock_app`, `CREATE TABLE public.x (id int);` and `DROP TABLE banks;` both fail, while the app signs up a user, saves a bank and runs the daily job.
