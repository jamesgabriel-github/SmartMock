# SmartMock version 1: importing a test paper

A user often already has a test paper: a quiz from class, a reviewer with questions and an answer key, or a mock exam. **Import a test** copies those questions into a bank as editable drafts instead of asking the user to type them again.

**The text box is the heart of it** (Gab, 4 December 2026). The tab is one big text box: the user types or pastes the test into it, or fills it from a .txt, .md, .pdf or .docx file, photos, or a scanned PDF. Whatever the source, the text lands in the box first, the user checks and fixes it there, and only then presses **Find questions**. The parser only ever reads the text in the box.

Gab decided on 4 December 2026 that this is part of version 1, files and photos both. Everything here works without AI:

- A rule-based parser in C# finds the numbered questions, their choices and the answer key.
- Files are turned into text by the server, which sends the text back and keeps nothing.
- Photos and scanned PDFs are turned into text **in the user's browser** with Tesseract.js, so the pictures never leave the device.

The screen is in `docs/05` section 5.6a, and the tables, endpoints and error codes are in `docs/06` section 5.3a. This doc covers how the parser works.

**The prototype has these rules in JavaScript:** `parseTestPaper` in `docs/prototypes/v1-ui/app.jsx`, with `IMPORT_RULES`, `splitChoices`, `readKey` and `entriesOf`. It made the expected results in `docs/data/import/`. When a rule here can be read two ways, run the sample through it to see what was meant. This doc and the expected files still win, and the C# parser must not copy the prototype's shortcuts:

- it doesn't read key ranges (`1-5. B C A D B`) or key tables
- it guesses the language by counting a few Filipino words; use `LanguageDetector`
- its word lists are regexes inside the code; put them in `import-rules.json` `CLAUDE.md` wins over this doc, and `docs/05` and `docs/06` win over it for anything they both cover.

## 1. What it handles

| In the paper | What SmartMock makes |
| --- | --- |
| A numbered question with lettered choices (a to h) | `objective`: the keyed choice becomes the answer and the others become wrong options |
| A numbered statement in a True or false part, or with the choices True/False or Tama/Mali | `trueFalse` |
| A numbered question with a blank (`_____`) or in an identification part, without choices | `objective` with no wrong options, so it runs as identification |
| A numbered item in an enumeration part whose key lists several answers | `enumeration` |
| Matching type, essay, and anything that isn't a numbered item | Skipped, and listed with a reason |

**Not in version 1:**

- handwriting (Tesseract reads print, not handwriting)
- questions inside pictures (a diagram or chart in the paper is not read; the question is flagged instead)
- images pasted inside a .docx
- matching type (it comes with the matching format, later)
- AI reading of messy photos (AI vision can be added later: Llama 3.2 Vision on Cloudflare for Smart Mock Lite in v2, or Claude Haiku for Smart Mock in v3)

## 2. The pipeline

**Filling the box** (optional; the user can just type or paste). Files and photos are added in the upload popup, or dropped on the box, which opens the popup with them (`docs/05` section 5.6a). The popup shows a preview, and **Add to the box** puts the text in:

- **.txt and .md:** the browser reads the file itself and puts its text in the box.
- **.docx and text PDFs:** as soon as the file is added to the popup, the browser sends it to `POST /api/imports/file-text` (`docs/06` section 5.3a), which reads it in memory and returns its text. The popup previews that text (for a PDF, page thumbnails drawn by pdf.js). Nothing is stored. The reader keeps what a plain text copy would lose:
  - **Lines:** one line per paragraph or table row, in reading order (two columns are read left, then right).
  - **Word's automatic numbering**, which isn't part of the text, is written back in: "1.", "a.", "A)" and so on (section 8.4).
  - **Marked answers:** a choice line whose whole text is bold, underlined or highlighted gets `*` put before its letter (`*b. Carbohydrates`), the same mark the tab suggests for typing, so it survives as text the user can see and change. Only lines that start like a choice (`a.`, `b)`, `(c)`) get it; a bold heading or prompt doesn't.
- **Photos and scanned PDFs:** read in the browser (section 4). pdf.js spots a scanned PDF before anything is uploaded: if no page has a text layer, the popup offers to read its pages on the device. If one slips through, `file-text` answers `no_text_found` and the popup offers the same.
- When the box already has text, the new text replaces it, and the user can **Undo** once.

**Finding the questions** (when the user presses Find questions, `POST /api/banks/{id}/imports` with the box's text):

1. **Split the text into lines**, and clean each line with the same cleaning as basic mode (spacing, quotes, invisible characters). Run `TextCleaner.Clean` on each line on its own, never on the whole text, because it joins the lines of a paragraph into one (section 8.3).
2. **Find the answer key** (section 3.3) and take it out of the lines.
3. **Split into parts** (section 3.1).
4. **Find the questions and their choices** (section 3.2).
5. **Match answers** (section 3.4) and classify each question (section 1).
6. **Flag** anything the user should check (section 3.5). When the box was filled from photos, every question also gets `fromPhoto`.
7. **Detect the language** of each question with the Milestone 13 detector, so voice and Filipino grading work.
8. **Return an `ImportResult`** (section 5). The user picks which questions to save as drafts, as with Generate drafts.

Parsing is plain rules over at most `Generation:MaxTextChars` of text, so it runs in the request: no background job and no polling.

The parser lives in `SmartMock.Generation/Import/` as `TestPaperParser`. It takes the text and a `fromPhoto` switch, so it can be tested without files, and its word lists come from an `import-rules.json` file next to `basic-mode-rules.json`, loaded the same way. Build that file from the word lists in section 3, in English and Filipino from the start, so they can be tuned without code changes.

## 3. Parsing rules

### 3.1 Parts and instructions

Test papers in the Philippines are usually split into parts ("Test I. Multiple choice", "Part II", "Pagsusulit 2"), each with its own directions and numbering that often starts again at 1.

- **A part header** is a line that starts with Test, Part, Pagsusulit, Bahagi or Section, followed by a Roman numeral, a number or a letter. A line that is only a Roman numeral and a title ("II. IDENTIFICATION") counts too.
- **Directions** are the lines after a header that start with Directions, Instructions, Panuto or Direksyon, or the lines before the first question.
- **The part's type comes from its header and directions**, from these word lists:

| Part type | Words (English, Filipino) |
| --- | --- |
| Multiple choice | multiple choice, choose, letter of the correct answer, encircle, shade; piliin, bilugan, titik ng tamang sagot |
| True or false | true or false, true if, false if; tama o mali, tama kung, mali kung |
| Identification | identification, identify, fill in the blank, supply; tukuyin, punan, isulat ang tamang sagot |
| Enumeration | enumerate, enumeration, list down, give the; isa-isahin, magbigay ng |
| Matching (skipped) | matching, match column, column a, column b; pagtambalin, hanay a, hanay b |
| Essay (skipped) | essay, explain, discuss, in your own words; sanaysay, ipaliwanag |

- **No header and no directions:** the whole paper is one part, and each question's type comes from its own shape (choices or not, a blank or not).

### 3.2 Questions and choices

- **A question starts** with a line like `1.`, `1)`, `(1)`, `Q1.` or `Q1:`, followed by text. A line that starts with a blank and then a number (`_____ 1. The sun is a star.`, common in true or false parts) counts too, and the blank is dropped.
- **The answer can be written before the number** (Gab, 4 December 2026), where the student would write it on the blank: `True 1. The Sun is a star.`, `cell 2. The basic unit of life is the _____.`, `B 3. Which planet is the largest?`. The text before the number is the question's answer (section 3.4), when all of these hold:
  - the number is the next one in order, as for any question
  - the text is 1 to 6 words, and may sit inside underscores, brackets or parentheses: `__True__ 1.`, `(cell) 2.`, `[B] 3.`
  - its last word isn't a heading word from `import-rules.json` (`notAnswerBefore`: No, Number, #, Quiz, Test, Exam, Lesson, Chapter, Unit, Module, Week, Grade, Part, Set, Item, Page; Blg, Bilang, Aralin, Yunit, Linggo, Baitang, Pagsusulit, Bahagi), so "Quiz No. 1. Computers" stays a title

  This is the format the tab suggests for typing a test (`docs/05` section 5.6a), because each answer sits next to its question and nothing has to be checked against a key at the bottom.
- **Numbers must run in order:** the next question is the previous number plus 1, or 1 again after a new part header. A number out of order is text, not a question, so "1990. That year..." or a list inside a question doesn't split it.
- **One misread number doesn't lose the rest** (Gab, 5 December 2026). A photo may turn "4." into "ts,". A line that starts with the number after the next one (5 when 4 is due, or 2 where 1 is due) starts a question too, unless the passed-over number starts a line further down, before the next part header or directions: then it's a list inside a question. The passed-over numbers are reported as `missingNumbers` in `stats`, and the results say to check them. This covers only a plain number at the start of the line, not one with its answer written before it. Two missing in a row end the numbering, and a misread last number isn't passed over.
- **Loose choices are pointed out** (Gab, 5 December 2026). When choices start over under a question that has its own, a question there has most likely lost its number: two in a row, or the last one. A set is an "a" and a "b" under the question, on one line or two, or two or more choices on a line after a sentence's end or a wide gap. The question's number is reported in `looseChoicesAfter` in `stats`, unless the number after it was passed over, which `missingNumbers` already says. Matching and essay parts don't count. Nothing is guessed, and no question changes. It can't help where the lost question has no choices, or its "a" was misread too.
- **Lines that follow** a question start belong to it, until the next question, part header, or choice.
- **Choices** start with `a.`, `a)`, `(a)`, `A.`, `A)` or `(A)`, beginning at a or A, with the letters running in order. Several choices can share one line (`a. Luzon   b. Visayas   c. Mindanao`): split before each next letter in sequence when it follows two or more spaces, a tab, or the end of the previous choice. A choice runs until the next choice, the next question or a blank line.
- **A blank** is two or more underscores. It becomes `_____` in the prompt.
- **Limits:** a prompt longer than 1,000 characters is skipped (`tooLong`); at most `Import:MaxQuestions` (default 200) questions per import, and the rest are cut with `truncated: true`.

### 3.3 The answer key

- **With a heading:** a line that is mostly one of Answer key, Answers, Key to correction, Key, Susi sa pagwawasto, Mga sagot, Sagot. Everything after the last such heading is the key. The key may have its own part headers ("Test I", "Test II") to tell restarted numbering apart.
- **Without a heading:** a run of lines at the end of the paper where at least 80% of the text is number-and-answer pairs.
- **Entries:** a number followed by `.`, `)`, `-` or `:` and an answer, several per line or one per line: `1. B`, `1) b`, `1-B`, `1. B  2. C  3. A`, `1. photosynthesis`. A table with a number column and an answer column works the same way. A range such as `1-5. B C A D B` is read as five entries.
- **Inline answers** count too: the answer written before the number (section 3.2), or a line under the question that starts with Answer, Ans, Correct answer or Sagot, then `:` or `-`. When a question has both, the line under it wins.
- **Marked answers:** a choice with `*` just before its letter (`*b. Jupiter`, `* b. Jupiter`, `*(b) Jupiter`), which is the form the tab suggests (Gab, 4 December 2026). Also accepted, since pasted papers use them: a choice whose text starts or ends with `*` (`b. *Jupiter`, `b. Jupiter *`), or ends with "(correct)" or "✓". Bold, underlined or highlighted answers in a .docx or text PDF arrive as a `*` before the letter (section 2). A `*` before a letter doesn't break the letter order, and works for choices that share a line (`a. Mouse   *b. Keyboard   c. Printer`). Only a **single** marked choice counts: when two or more choices of a question are marked, none of them is the answer (a paper that bolds every choice, or a student's two guesses, says nothing).

**Matching key entries to questions:** match by part and number. When the key has no part headers but the questions restart at 1 in each part, take the key's entries in order and start the next part each time the key's numbering restarts. If the key and the questions still don't line up (more entries than questions, or numbers missing), match only the numbers that exist and report the rest as `keyUnmatched` in `stats`.

### 3.4 Turning a key entry into an answer

- **A letter** (a to h, any case) picks that choice. A letter with no such choice leaves the answer empty and flags `answerNotInChoices`.
- **True or false:** T, True, Tama, ✓ mean True; F, False, Mali, ✗ mean False.
- **Text:** for a question with choices, the choice whose text matches (with the same normalizing as grading: case, accents, a final period). If nothing matches, the text becomes the answer and the choices become wrong options, with the flag `answerNotInChoices`. For a question without choices, the text is the answer. Alternates written with "/" or "or" (`Manila / Maynila`) become `acceptedAnswers`.
- **Enumeration:** the key entry split on commas, semicolons or line breaks becomes `items`. Fewer than 2 items is not enumeration.
- **The key wins** when the key and an inline or marked answer disagree, with the flag `keyConflict`.
- **No answer anywhere:** the question still comes in, with an empty answer and the flag `noAnswer`. It is saved as a draft that can't be marked Ready until the user adds the answer.

**Wrong options:** the choices that aren't the answer, in their original order. If there are more than 3, keep the first 3 and put the rest in `droppedOptions`, so the card can list them and the user can swap them in. Flag `extraWrongOptions` only when the question has an answer. With no answer, every choice is a candidate, so the first 3 become wrong options, the rest are dropped, and the `noAnswer` message lists all of the choices for the user to pick from; `extraWrongOptions` would only repeat that.

### 3.5 Flags

Flags are stored on the question (`import_flags`, see `docs/06`) and shown as warning pills until the user saves the question in the editor.

| Flag | When | Pill text |
| --- | --- | --- |
| `noAnswer` | No answer was found | Add the answer |
| `answerNotInChoices` | The key's answer isn't one of the choices | The key's answer isn't a choice |
| `keyConflict` | The key and a marked answer disagree | Key and marked answer differ |
| `extraWrongOptions` | More than 3 wrong options | Had {n} wrong options, kept 3 |
| `refersToChoices` | A choice is "All of the above", "None of the above", "Both A and B", "Lahat ng nabanggit", "Wala sa nabanggit" or similar | Choices get shuffled; check this one |
| `mentionsPicture` | The prompt mentions a figure, picture, diagram, graph, map, table or "larawan" | Mentions a picture |
| `fromPhoto` | The text came from OCR | Read from a photo; check the spelling |

### 3.6 Skipped items

| Code | Label |
| --- | --- |
| `matching` | Matching type isn't supported yet |
| `essay` | Essay questions aren't supported yet |
| `tooLong` | Too long (over 1,000 characters) |
| `noPrompt` | No question text |
| `enumerationTooFew` | Enumeration with fewer than 2 items |

## 4. Photos and scanned PDFs (in the browser)

- **Where the text goes:** into the text box, like any other source, with a note above it: "Read from {n} photos. Photos can be misread: check the question numbers, the letters of the choices, the answer key and any math signs, such as ÷, √ and fractions." (math signs added by Gab, 6 December 2026: the reader misreads ÷, √ and ½ even in sharp print). The user fixes misread numbers, letters or answers there, then presses **Find questions**, which sends only the text (`from: "photos"`).
- **Library:** Tesseract.js, with the English (`eng`) and Tagalog (`tgl`) fast language data. The worker, the WebAssembly core and the language data are self-hosted under `public/ocr/`, like the fonts, never loaded from a CDN. Load all of it only when the user picks photos or a scanned PDF, so the main bundle doesn't grow.
- **Scanned PDFs:** pdfjs-dist renders each page to a canvas at about 2,000 pixels on the long edge, then Tesseract reads it. Up to `MaxOcrPages` (10) pages.
- **Photos:** .jpg, .png and .webp, up to `MaxPhotos` (10) per import and 10 MB each. iPhones convert HEIC to JPEG when a file input asks for images. Before the first reading, shrink each photo to at most 2,000 pixels on the long edge and turn it greyscale. The user can rotate a photo by 90 degrees and change the order.
- **Small print is read twice** (Gab, 5 December 2026). Tesseract misreads small letters, such as "14." as "1l,". The first reading measures the print: the middle height of its capitals, digits, b and d. Under 30 pixels, the photo or page is drawn again from the original, enlarged if need be, to make them about 32 pixels high, up to 3,500 pixels on the long edge, and read again. If that second drawing or reading fails, the first reading is used. With fewer than 10 such letters, the page is read once.
- **Order:** the text of every photo or page is joined in order with a blank line between.
- **Limits:** the joined text is cut at `Generation:MaxTextChars`, as the box is.
- **What's stored:** only the text, on the `sources` row, cleaned up by `CleanUpJob` like other sources. The photos are never uploaded.
- **Expect:** good results on a clean, flat, well-lit printed page; poor results on handwriting, tilted or curved pages, and very small print. The screen says so.
- **Licenses:** Tesseract.js, its language data and pdf.js are all Apache-2.0.

## 5. `ImportResult`

Returned by `POST /api/banks/{id}/imports`, stored in `sources.result`, and returned again in `SourceStatus.result`.

```json
{
  "mode": "import",
  "questions": [
    {
      "number": 3,
      "part": "Test I. Multiple choice",
      "format": "objective",
      "prompt": "Which island group is the largest?",
      "answer": "Luzon",
      "acceptedAnswers": [],
      "wrongOptions": ["Visayas", "Mindanao", "Palawan"],
      "droppedOptions": [],
      "items": [],
      "language": "en",
      "answerFrom": "key",
      "flags": [],
      "excerpt": "3. Which island group is the largest?\na. Luzon  b. Visayas  c. Mindanao  d. Palawan"
    }
  ],
  "skipped": [ { "number": 1, "part": "Test III. Matching type", "reason": "matching", "excerpt": "1. Rizal ..." } ],
  "stats": { "found": 40, "withAnswers": 35, "keyFound": true, "keyEntries": 38, "keyUnmatched": [41, 42], "missingNumbers": [], "looseChoicesAfter": [], "parts": 3, "truncated": false }
}
```

- `answerFrom` is `key`, `inline`, `marked` or null.
- `excerpt` is the original lines of the item, kept as `source_excerpt` when saved.

## 6. Privacy and fairness

- Photos stay on the device; only text reaches the server, and it's never sent to an outside service.
- An uploaded .docx or PDF is read in memory to fill the box and is never written to disk or kept. Only the text the user finally sends with Find questions is stored, on the `sources` row.
- Logs carry the source id and text hash, never the text, as for Generate drafts.
- The tab says "Only import tests you're allowed to use." A teacher's exam can travel through a share code, so this line is the user's reminder; SmartMock doesn't check it.

## 7. Test papers to test with

The sample papers and the results they should give are in `docs/data/import/` (see its `README.md`): ten text papers and one .docx with Word's own numbering and bold answers (plus the text it should put in the box), each with an `*.expected.json`. They cover every case in sections 3.1 to 3.6, including the ones that are easy to get wrong:

- answers written before the number (`True 1.`, `__T__ 3.`, `(keyboard) 3.`, `B 3.`, `6 4.`) and a "Quiz No. 1." title that must stay a title

- numbering that restarts at 1 in each part, with a key that does or doesn't have part headers
- a key letter with no such choice, and the key disagreeing with a `*` mark
- 5 choices with and without an answer
- a .docx question with two bold choices
- OCR's `l.` for `1.`

Write the parser tests against them first (section 8), then the parser. Also try a real test paper from school, a photo of it from a phone, and a scanned PDF before calling the milestone done.

## 8. Code notes

How this fits the code from Milestones 1 to 13. Reuse what's there; don't change how Generate drafts works.

### 8.1 Where things go

| New | Where | Notes |
| --- | --- | --- |
| `TestPaperParser`, `ImportResult` and its records, `ImportRules` | `src/SmartMock.Generation/Import/` | No OpenXml, PdfPig or ASP.NET here, so the parser is tested with plain text. |
| `ImportLine { Text, Bold, Underline, Highlight }` and `BoxText.Write(lines)` | `src/SmartMock.Generation/Import/` | What the file readers return, and the step that turns those lines into the box's text: lines joined with `\n`, and `*` put before the letter of a choice line that is wholly bold, underlined or highlighted (section 2). Kept here so it's tested without files. |
| `import-rules.json` | `src/SmartMock.Generation/Rules/` | An `EmbeddedResource` with `LogicalName="import-rules.json"`, loaded by `ImportRules.Load()` the same way `BasicModeRules.Load()` works (required properties, so a missing key fails at load). Registered as a singleton next to `BasicModeRules` in `SourceServices`. |
| `DocxLines`, `PdfLines` | `src/SmartMock.Api/Sources/Reading/` | New readers that return `IReadOnlyList<ImportLine>`. Leave `DocxText` and `PdfText` as they are: Generate drafts still uses them. Reuse `DocxText`'s zip-size check (move it into a shared helper). |
| `ImportsController` | `src/SmartMock.Api/Controllers/` | Two actions: `[HttpPost("imports/file-text")]` (multipart `file`, rate limit `ImportFile`) and `[HttpPost("banks/{bankId:long}/imports")]` (JSON, rate limit `Import`). Both run in the request; there is no import job. Reuse `SourcesController`'s bank check (`OwnsBankAsync`; move it to a shared place) and its upload checks (`FileTypes.FromName`, `FileTypes.Matches`, the 10 MB limit). Don't use `UploadStore`: the file is read from the request into memory and dropped. `GET sources/{id}` and `POST sources/{id}/drafts` serve imports too, with the changes in 8.2. |
| `ImportedQuestion.From(...)` | `src/SmartMock.Api/Sources/` | Like `DraftQuestion.From`, for one `ImportResult` question: origin `imported`, `Rule` and `Score` null, `ImportFlags` and `DroppedOptions` set, `SourceExcerpt` the item's `excerpt`, prompt cut the same way (move `DraftQuestion`'s private `Fit` somewhere both can use). |

### 8.2 The result

- **No queue:** imports don't touch `IGenerationQueue` or Hangfire. `POST /api/banks/{id}/imports` makes the `sources` row with `status = done` and the result in one save, and returns it.
- **Logging:** as `GenerateFromSourceJob` does, the source id and text hash only, never the text.
- **The result:** store `ImportResult` in `sources.result` with its own small `StoredImport.Write` and `Questions` (it has no `sentences`, so don't go through `StoredResult`). `SourceStatusResponse.From` sends `result` as it's stored when `purpose` is `import`.
- **Saving drafts:** `SaveDrafts` picks questions by index from the stored result. Branch on `source.Purpose`: generated questions go through `DraftQuestion.From`, imported ones through `ImportedQuestion.From`.
- **Language:** call the existing `LanguageDetector.Detect` on each prompt (it's public, and takes the `BasicModeRules` singleton).
- **Answers:** compare a key's text with a choice using the same normalizing as grading, so "carbon dioxide." matches "Carbon dioxide". That's `AnswerText.Same` in `SmartMock.Api/Questions/`, which the parser can't reference, so move its folding into `SmartMock.Generation/Text/` and have `AnswerText` call it. Grading must not change: its tests must still pass.

### 8.3 Cleaning and cutting the text

`SourceText.Prepare` and `TextCleaner.Clean` turn the text into one line per paragraph, which would glue a question to its choices. For imports:

- in the parser, split the box's text on line breaks and clean each line with `TextCleaner.Clean` on its own (it's safe on a single line); an empty line stays empty, since blank lines end a choice
- in `file-text`, cut at `Generation:MaxTextChars` by counting line lengths, stop at a whole line, and return `truncated: true`; pass that limit to the readers as `enough` so a huge file stops early, as `SourceReader` does

### 8.4 Reading a .docx (`DocxLines`)

Word stores automatic numbers outside the text, so `DocxText` loses "1." and "a.", and the parser then finds no questions. Rebuild them:

1. **Lines.** Walk `w:body` in order. Each `w:p` is a line; a `w:br` inside it starts a new line. Each table row (`w:tr`) is one line, its cells' text joined with two spaces. Skip headers, footers and notes, as `DocxText` does.
2. **Is it numbered?** Take the paragraph's `w:pPr/w:numPr` (`w:numId`, `w:ilvl`, default level 0). If it has none, look at its paragraph style (`w:pStyle`) in the styles part, and that style's `basedOn` chain, for one ("List Number" styles carry it there). A `numId` of 0 means no numbering.
3. **Find the level.** In `NumberingDefinitionsPart`, the `w:num` with that `numId` points to a `w:abstractNum`. Its `w:lvl` with that `ilvl` gives `w:start` (default 1), `w:numFmt` and `w:lvlText`. A `w:lvlOverride` for that level in the `w:num` wins: its own `w:lvl`, or a `w:startOverride`.
4. **Count.** Keep one counter per (abstractNum, level). A `w:num` with a `startOverride` gets its own counters, starting again from that value the first time it's used. Each numbered paragraph adds 1 to its level and resets every deeper level of the same list (so a, b, c starts again under each question).
5. **Write the number.** Format the counter by `numFmt`: `decimal` → 1, `lowerLetter` → a, `upperLetter` → A, `lowerRoman` / `upperRoman` → i / I. In `lvlText` replace `%1`, `%2`, ... with the formatted counter of that level, and put the result and a space before the line's text ("%1." → "1. ", "%2)" → "b) "). A `bullet` level adds nothing.
6. **Formatting.** For each run (`w:r`), read `w:rPr`: `w:b` (on unless `w:val` is `0` or `false`), `w:u` (on unless `w:val` is `none`) and `w:highlight` (on unless `none`), and the same from its character style (`w:rStyle`, such as "Strong"). A line is `Bold` when every run with visible text in it is bold, and the same for `Underline` and `Highlight`. One bold word in a prompt doesn't make the prompt bold.

`docs/data/import/06-word-numbering-bold.docx` has a two-level list, a second list with a `startOverride`, and bold, underlined and highlighted answers. `DocxLines` must turn it into exactly `06-word-numbering-bold.lines.json`, and `BoxText.Write` must turn those lines into exactly `06-word-numbering-bold.txt`, the text the user sees in the box.

### 8.5 Reading a text PDF (`PdfLines`)

`ContentOrderTextExtractor` (used by `PdfText`) runs choices on one line together and loses the gaps between them. PdfPig's block segmenters (`DocstrumBoundingBoxes` with `UnsupervisedReadingOrderDetector`) take choices set side by side for columns and put them out of order, so the app reads each page with its own row reader (`PdfPage`; Gab, 2026-12-05). Per page:

1. `page.GetWords(NearestNeighbourWordExtractor.Instance)`, leaving out blank words and slanted text (watermarks).
2. Words on the same baseline are a row, read from the top of the page down. Join a row's words with one space, or two spaces when the gap before a word is wider than about two average letter widths, so `a. Luzon    b. Visayas` stays splittable. A number, letter or blank set well before its text stays with it.
3. The page is read as two columns, left then right, only where an empty strip has numbered questions (a number and at least three words) on both sides of it. Headings above the columns are read across, and so is an answer key set in rows.
4. `Bold` when every word's letters use a font whose name contains "Bold" (or `Letter.FontDetails.IsBold`); a plain number or letter before bold text doesn't count against it. When choices share a row and only some are bold, each becomes a line of its own, so the bold one gets `*`. Underlines and highlights in a PDF are drawings, not text, so they aren't seen.
5. A page with no letters adds nothing. When no page has any, `file-text` returns `no_text_found`, and the screen offers **Read the pages**.

Headers, footers and page numbers come through as lines of their own; the user removes them in the box.

### 8.6 Tests to write

- **Parser** (`tests/SmartMock.Generation.Tests/Import/`): one test per `.txt` sample in `docs/data/import/`, as `SampleResultsTests` does for basic mode. Link the folder in the test project the same way the basic-mode samples are linked:
  `<None Include="..\..\docs\data\import\*" Link="import\%(Filename)%(Extension)" CopyToOutputDirectory="PreserveNewest" />`
  Plus small tests for each rule in section 3 (a "1990." line inside a question, `1-5. B C A D B`, a key with more entries than questions, `Q1:` numbering, `(a)` choices).
- **`import-rules.json`:** loads, and every word list in section 3.1 is there in both languages (like `RulesFileTests`).
- **Box text:** `BoxText.Write` on `06-word-numbering-bold.lines.json` gives `06-word-numbering-bold.txt`; a bold prompt or heading gets no `*`.
- **Readers** (API tests): `DocxLines` on the sample .docx, and `PdfLines` on a two-column PDF made in the test.
- **Endpoints:** as listed in `docs/06` section 10.
