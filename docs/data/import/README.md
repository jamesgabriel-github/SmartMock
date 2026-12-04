# Import a test: sample papers

Test papers for `TestPaperParser` (`docs/07-import-a-test.md`), each with the `ImportResult` it should give. They were written for Milestone 14, run through the prototype's `parseTestPaper` (`docs/prototypes/v1-ui/app.jsx`), and checked by hand on 4 December 2026.

| File | What it tests |
| --- | --- |
| `01-key-heading.txt` | One choice per line; key on one line after "Answer key:" |
| `02-inline-choices-dash-key.txt` | `1)` numbering, all choices on one line, a key of `1-B` lines with no heading |
| `03-three-parts-key-by-part.txt` | Three parts that restart at 1 (multiple choice, true or false with `_____ 1.`, identification); key split by part; `Manila / Maynila` gives an accepted answer |
| `04-three-parts-key-no-headers.txt` | The same paper, with a key that has no part headers and T/F letters |
| `05-filipino.txt` | Panuto, Roman numeral part headers, Tama/Mali, "Susi sa Pagwawasto", "Wala sa nabanggit" |
| `06-word-numbering-bold.docx` | Word's automatic numbering (no numbers in the text), answers marked in bold, underline and highlight, a question with two bold choices (no answer), a second list that restarts at 1, and "Answer:" lines |
| `06-word-numbering-bold.txt` | The text that .docx puts in the text box: numbers written back in, and `*` before the letter of each bold, underlined or highlighted choice |
| `07-tricky-choices.txt` | "All of the above", 5 choices, a key letter with no such choice, "the figure below", a `*` mark the key disagrees with |
| `08-matching-essay-enumeration.txt` | Enumeration (one good, one with a single item), matching and essay parts, all skipped but the first |
| `09-ocr-misreads.txt` | Text as Tesseract gives it: `l.` for `1.`, `0nes`, double spaces. Parse it with `fromPhoto: true` |
| `10-answers-marked-no-key.txt` | No key: a `*` mark, `Answer: b`, `Answer: antivirus`, and a question with 5 choices and no answer |
| `11-answers-written-in.txt` | The format the tab suggests: `*` before the right choice (`*a.`, and `* c.` on a shared line), and answers written before the number (`True 1.`, `__T__ 3.`, `(keyboard) 3.`, `Wi-Fi / WiFi 2.`, `6 4.`, and `B 3.` for a multiple-choice question). A blank `_____ 4.` has no answer, and the "Quiz No. 1." title stays a title |

## The files

- `*.txt`: the text in the box when the user presses Find questions. For 01 to 05 and 07 to 11 that's the paper as typed or pasted (09 as read from photos); for 06 it's what the .docx turns into.
- `06-word-numbering-bold.docx`: the Word file a user would upload.
- `*.expected.json`: the `ImportResult` for it, without `excerpt` (it depends on line cleaning) and without `mode`. `source` names the paper and `fromPhoto` says how to parse it.
- `06-word-numbering-bold.lines.json`: the `ImportLine` list that `DocxLines` should read from the .docx, numbers rebuilt. A line is bold, underlined or highlighted only when all of its text is. `BoxText.Write` turns it into `06-word-numbering-bold.txt`.

## How the tests use them

- **Parser:** for each `.txt`, parse it (with `fromPhoto` as the expected file says) and compare with its `.expected.json`. Compare `wrongOptions` and `droppedOptions` in order (the order is the paper's), and `flags` as a set.
- **Word reader:** `DocxLines.Read` on the .docx gives exactly the lines in `06-word-numbering-bold.lines.json`, and `BoxText.Write` on those gives exactly `06-word-numbering-bold.txt`.
- **Whole path:** in an API test, send the .docx to `POST /api/imports/file-text`, check the returned text is `06-word-numbering-bold.txt`, send that text to `POST /api/banks/{id}/imports`, and check the result has the same questions as `06-word-numbering-bold.expected.json`.

If the parser and an expected file disagree, check the rule in `docs/07` first. Change an expected file only when the rule says it's wrong, and say so in the commit message.
