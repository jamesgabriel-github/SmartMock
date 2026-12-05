# Fixes: small print in photos and misread numbers

5 December 2026 · Milestone 14 (Import a test)

A photo of a printed math paper that gave only 3 of 14 questions gave 13 of 14 after these fixes, and the missing one was reported. Small print is now read a second time at a bigger size, and one misread question number no longer ends the import.

Commit `2578720`: "Read small print in photos and survive a misread number (Milestone 14)".

## The problems

The test photo was 768 × 1024 pixels, with capital letters about 10 pixels high. Import a test found only 3 of its 14 questions, for two reasons that added up.

- **Small print was misread.** The photo reader (Tesseract) read "4." as "ts," and "14." as "1l,".
- **One misread number ended the numbering.** The parser accepted only the previous number plus 1, or 1 again after a new part header. Once "4." was lost, no later number was due, so the later questions weren't picked up.

## The fixes

### Small print is read twice

The first reading is as before: the page is greyscale, at most 2,000 pixels on its long edge for a photo. It now also measures the print, as the middle height of the capitals, digits, "b" and "d".

```mermaid
flowchart LR
    A[First reading] --> B[Measure the print]
    B --> C{Under 30 px?}
    C -- no --> D[Use first reading]
    C -- yes --> E["Draw bigger from the original<br>(3,500 px max), read again"]
    E -- it works --> F[Use second reading]
    E -- it fails --> D
```

- Under 30 pixels, the page is drawn again from the original to make those letters about 32 pixels high, up to 3,500 pixels on the long edge. It is smoothed at high quality and read again.
- With fewer than 10 such letters, or when the page is already as big as allowed, the page is read once.
- If the second drawing or reading fails, the first reading is used. Cancel still stops the work.
- On the progress bar, each of the two readings fills half of the page's share.

Typeface detection was set aside, because the reader can't use it.

Code, in [`src/SmartMock.Web/src/pages/Bank/Import/`](../src/SmartMock.Web/src/pages/Bank/Import/):

- `reading/layout.ts`: `letterHeight` measures the print.
- `reading/images.ts`: `biggerEdge` and `resized` pick the size of the second drawing.
- `reading/ocr.ts`: a reading returns the text and the letter height.
- `reading/readPages.ts`: reads each page once or twice.
- `UploadDialog.tsx`: pages can be drawn at a chosen long edge.

### One misread number no longer ends the numbering

A line that starts with the number after the next one now starts a question too: 5 when 4 is due, or 2 where 1 is due.

- The exception: the passed-over number starts a line further down, before the next part header or directions. The line is then treated as part of a list inside a question.
- This applies only to a plain number at the start of a line, not one with its answer written before it.
- The parser collects the numbered lines once, so looking ahead doesn't reread a long paper.

Code: [`PaperReader.cs`](../src/SmartMock.Generation/Import/PaperReader.cs).

### The results name the missing numbers

The import result now lists passed-over numbers in `stats.missingNumbers`. A warning under the answer key line asks the user to check them in the text box. Results stored earlier have no list, so it defaults to empty.

| App language | One number | Several numbers |
| --- | --- | --- |
| English | Number {numbers} wasn’t found. Check it in your text. | Numbers {numbers} weren’t found. Check them in your text. |
| Tagalog (draft) | Hindi nahanap ang numerong {numbers}. Tingnan ito sa teksto mo. | Hindi nahanap ang mga numerong {numbers}. Tingnan ang mga ito sa teksto mo. |

[`05-v1-screens-and-design.md`](05-v1-screens-and-design.md) section 5.6a, [`07-import-a-test.md`](07-import-a-test.md) and the sample results in [`data/import/`](data/import/) describe the new behaviour.

## Follow-up: saying where to look

5 December 2026, not yet committed.

"4." on the test photo is still read as "L.". Drawing the page at another size reads it, but not dependably, and the parser doesn't guess the number. Instead the results say where to look.

- **Missing numbers** now name the place, in place of the wording above.
- **Loose choices** are new. When another set of choices starts under a question that has its own, a question there has most likely lost its number. This catches two misread numbers in a row and a misread last number. It's left out where a missing number already says so. The result lists the questions in `stats.looseChoicesAfter`.

| App language | Warning |
| --- | --- |
| English | Number {n} wasn’t found. Look in your text just before number {next}. |
| English | Some choices after number {n} aren’t linked to a question. A question number there may have been misread. Check your text. |
| Tagalog (draft) | Hindi nahanap ang numerong {n}. Tingnan sa teksto mo bago ang numerong {next}. |
| Tagalog (draft) | May mga pagpipilian pagkatapos ng numerong {n} na hindi nakakabit sa tanong. Baka mali ang basa sa numero ng isang tanong doon. Tingnan ang teksto mo. |

On the reader's text of the test photo:

| Misread numbers | Questions found (of 14) | Warning |
| --- | --- | --- |
| 4, as it is read | 13 | Number 4 wasn't found |
| 4 and 5 (5 changed by hand) | 3 | Loose choices after number 3 |
| 14 only (changed by hand) | 13 | Loose choices after number 13 |

Tests after the follow-up: 550 generator, 628 API and 1,292 React tests passing (.NET in Release), lint clean, and the React build passing with its chunk-size warning (598 kB). The new warnings weren't looked at in a real browser.

## Testing

[`HISTORY.md`](../HISTORY.md) records 539 generator, 628 API and 1,288 React tests passing, with the .NET tests run in Release. Lint was clean, and the React build passed with its chunk-size warning (597 kB).

| Where | What the new tests cover |
| --- | --- |
| `QuestionRuleTests.cs` | One misread number; a misread first number, in the paper or a part; a list inside a question; a gap before the next part; two misread numbers in a row |
| `LongTextTests.cs` | Long input made of repeated out-of-order numbers |
| `images.test.ts`, `layout.test.ts` | When to read a page again and how big to draw it; measuring the print height |
| `PhotoImport.test.tsx` | Reading small print again; reading big print once; keeping the first reading if redrawing fails; a scanned page with small print |
| `ImportTab.test.tsx` | The warning for one and for two missing numbers |

The fixes were also checked in headless Edge through the Vite dev server, running the photo reader and then the parser. Each run took about 5 to 6 seconds, including starting the reader. The upload popup itself wasn't clicked through.

| Input | Questions found (of 14) |
| --- | --- |
| The test photo, before the fixes | 3 |
| The test photo, after | 13 ("4." read as "L." and reported missing) |
| The same page, small inside a 3,000 × 4,000 picture | 14 |
| An image-only PDF of the page | 14 |

## Known limits and follow-ups

Users still need to check the text in the box before saving questions.

- **No single size reads everything.** In the browser, "4." was read correctly on the test photo at long edges of 2,400 to 3,000 and 3,400 to 3,500 pixels, but as "L." at 3,200 to 3,277.
- **Some misreads give no warning.** Digits and fractions in choices can come out wrong, such as "4242" as "5242".
- **Two missing numbers in a row still end the numbering.** Since the follow-up, they and a misread last number are pointed out when the lost questions have choices. Without choices, or with "a)" misread too, there's no sign.
- **Photos of part of a page.** On a crop of four questions, the reader moved the "d)" choices to the end, as if they were another column. This is listed in [`PROGRESS.md`](../PROGRESS.md) with no milestone yet.

Still to do:

- [ ] Try it on a real phone
- [ ] Try another real test paper
- [ ] Try a real scanned PDF
- [ ] Click through the upload popup with the test photo
- [ ] Review the four new Tagalog strings before launch
