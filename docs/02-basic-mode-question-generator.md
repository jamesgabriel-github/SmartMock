# Basic mode question generator

Nov 29, 2026 · @Gab

## Summary

Basic mode turns each usable sentence into at most one question by finding a fact in it (a definition, a name, a date, a number, a list or a key term) and blanking it out. It runs in plain C# on the ASP.NET Core backend with no AI and no cost, in well under a second for a page of text.

Every question it makes comes with:

- the question text and the correct answer
- 3 wrong options, so it can run as multiple choice (or only as identification if 3 good ones can't be found)
- accepted alternate answers for identification
- the source sentence, the rule that made it, and a score used to rank it

Scope for the first version: English, Filipino and Taglish text, a paragraph up to a few pages long. The rules below are the English ones, with Filipino and Taglish in their own section.

## Pipeline

Eight steps, each a small C# class so it can be tested and improved on its own.

1. **Clean** the text: fix spacing, quotes and line breaks from PDFs and web pages.
2. **Split** it into sentences.
3. **Filter** out sentences that can't stand alone, and repair the ones that can be fixed.
4. **Collect terms** across the whole text: key words, names, dates, numbers, acronyms. Wrong options come from this pool later.
5. **Detect** facts in each sentence using the rules below. One sentence can match several rules.
6. **Build** a question for each match: the question text, the answer, accepted answers.
7. **Pick wrong options** for each question from the term pool.
8. **Score and select**: keep the best match per sentence, drop duplicates, return the top N.

Suggested classes: `TextCleaner`, `SentenceSplitter`, `SentenceFilter`, `TermExtractor`, one `Rule` class per detection rule, `QuestionBuilder`, `DistractorPicker`, `QuestionRanker`.

## Cleaning and sentence filters

A question is only fair if its sentence makes sense on its own, so this step decides what to keep, fix or skip.

**Cleaning**

- Turn curly quotes into straight ones and collapse extra spaces and line breaks.
- Re-join words split across lines in PDFs ("photo-\\nsynthesis" becomes "photosynthesis").

**Splitting**

- Split after `.`, `!` or `?` when the next word starts with a capital letter or a digit.
- Protect abbreviations first so they don't end a sentence: Mr., Mrs., Dr., St., Jr., e.g., i.e., etc., vs., U.S., Gen., Sen.
- An initial doesn't end a sentence ("Manuel L. Quezon"), unless the next word is a number or one that usually opens a sentence ("Vitamin C. It…").
- A blank line ends a sentence, even without a period.

**Filters**

| Case | Example | Action |
| --- | --- | --- |
| Too short or too long | under 5 or over 40 words | Skip |
| Already a question | ends with `?` | Skip |
| Starts with a linking word | "However, animal cells…" | Drop the linking word, keep the rest |
| Starts with "It" and an earlier sentence defined a term | "It takes place in the chloroplasts." after "Photosynthesis is…" | Replace "It" with the term (score × 0.9) |
| Starts with "He" or "She" after a sentence that started with a person's name | "He wrote…" after "José Rizal…" | Replace with the name (score × 0.9) |
| Has "this" or "that" plus a noun that matches a name in the previous sentence | "Under this treaty…" after "The Treaty of Paris…" | Replace with that name |
| Starts with This, These, That, Those, They, Its, Their otherwise | "This makes it the foundation of the web." | Skip: it can't stand alone |
| Negative | "…do not have a cell wall." | Keep, but score × 0.6, since many answers could fit |

The "this treaty" repair comes before the skip, so "This treaty ended the war." is kept when the sentence before names the treaty.

Linking words to drop: However, In addition, Also, Therefore, For example, Moreover, Furthermore, In fact, Thus, As a result, Meanwhile, Finally.

## Detection rules

Twelve rules, strongest first. The weight is the starting score for a question made by that rule; rules that turn a sentence into a real question ("What…?", "Who…?") rank above fill-in-the-blank ones.

| Rule | Pattern it looks for | Example sentence | Question made | Weight |
| --- | --- | --- | --- | --- |
| Definition | X is / are / was a, an, the Y (X up to 5 words, no list in Y) | A database is an organized collection of data stored electronically. | What term refers to an organized collection of data stored electronically? (database) | 1.0 |
| Definition, verb form | X refers to / means / is defined as / is a term for Y | HTTP refers to the protocol used to transfer web pages… | What term refers to the protocol used to transfer web pages…? (HTTP) | 1.0 |
| Called / known as | Y is called / known as / termed / named X (X up to 5 words) | The green pigment that absorbs light is called chlorophyll. | What is the green pigment that absorbs light called? (chlorophyll) | 0.95 |
| Also known as | X, also known as Y, … | The mitochondria, also known as the powerhouse of the cell, produce energy… | What is also known as the powerhouse of the cell? (mitochondria) | 0.9 |
| Acronym | Full Name (ABC), where the initials match | Structured Query Language (SQL) is used to… | What does SQL stand for? (Structured Query Language) | 0.9 |
| Who | A person's name starts the sentence, followed by a verb | Emilio Aguinaldo became the first President of the Philippines in 1899. | Who became the first President of the Philippines in 1899? | 0.85 |
| In what year | X was / were … in YEAR (no comma in X) | MySQL was first released in 1995. | In what year was MySQL first released? (1995) | 0.85 |
| Enumeration | The (three) Y are / include A, B, and C (2 to 6 short items) | The three main parts of a plant cell are the cell wall, the cell membrane, and the nucleus. | Enumerate the three main parts of a plant cell. | 0.8 |
| Date or year | Month Day, Year; Month Year; a 4-digit year from 1000 to 2099 | The Philippines declared independence from Spain on June 12, 1898. | The Philippines declared independence from Spain on \_\_\_\_\_. | 0.75 (year 0.7) |
| Name | Capitalised words in mid-sentence; titles after "the novel / book / film…" | The Treaty of Paris ended the Spanish-American War… | The Treaty of Paris ended the \_\_\_\_\_ in 1898. | 0.6 to 0.65 |
| Number | 206, 20 million, 3.5%, 1,200 (not part of a date) | …sold the Philippines to the United States for 20 million dollars. | …for \_\_\_\_\_ dollars. | 0.6 |
| Key term | A word or two after the/a/an that isn't a common word, or an uncommon word used 2+ times | It takes place mainly in the chloroplasts of leaf cells. | Photosynthesis takes place mainly in the \_\_\_\_\_ of leaf cells. | 0.4 to 0.6 |

**Limits on the patterns**

- **Definitions** (both forms): none from "There…", "Here…", "What…", "One … is…" or another number word, or from a subject holding "which", "that", "where", "because" and the like. A sentence about a person isn't asked as a definition ("What was a doctor?"), only with "Who…?".
- **Called:** no answer that starts like "named after…" or "called to…".
- **In what year:** only for "in {year}".
- **Enumeration:** the sentence has to start with "The". The comma before "and" may be left out, but the list needs at least one comma.
- **Key term:** at least 4 letters after the, a, an, its or their; a word repeated in the text needs at least 6. Words such as "consists", "refers", "includes" and "means" end a key term, so "a byte consists of" doesn't give "byte consists".
- **Brackets:** a bracket after a term is left out of the answer ("central processing unit (CPU)").

**How names are told apart.** A capitalised word counts as a name only if it is capitalised somewhere other than the start of a sentence (so "Photosynthesis" at the start is a normal term), or it is an acronym like SQL or MySQL. A name of 2 to 4 words with no "of" and no words like Treaty, War, Republic, University or Society is treated as a person. The long form of an acronym ("Random Access Memory (RAM)") isn't treated as a person. This guess is rough; it is what decides between "Who…?" and a blank, and which names are used as wrong options.

**Common words.** The key term rule needs a list of the \~5,000 most common English words, so that words like "plants", "energy" or "people" are never blanked. Free word-frequency lists are available online; ship one as a text file with the app.

## Building the question

Two question shapes, picked by the rule:

- **Real question** (definition, called, also known as, acronym, who, in what year): the rule rewrites the sentence around the answer. These read like a teacher wrote them, so they rank higher.
- **Fill in the blank** (date, name, number, key term, list item): the first appearance of the answer in the sentence becomes `_____` and the sentence ends with a period.

Rules for both:

1. Blank the whole answer, never part of a word or name: "Treaty of Paris", not "Paris" alone.
2. Keep articles outside the blank: "in the \_\_\_\_\_ of leaf cells", answer "chloroplasts".
3. Lowercase a leading The / A / An when the subject moves into the middle of a question: "What is the green pigment that absorbs light called?"
4. No giveaways: the answer must not appear anywhere else in the question, and no wrong option may appear in it either.
5. For "X is / was…" definitions, use "What term refers to…?" only when the subject starts with an article and isn't a name. Otherwise ask "What is / was…?": "What was a revolutionary society founded by Andres Bonifacio in 1892?" (Katipunan), and "What is the process by which…?" (Photosynthesis).
6. Capitalise the first letter of every option when showing them, so a sentence-start answer like "Photosynthesis" doesn't stand out next to "chlorophyll".
7. Keep the source sentence and the rule name with the question, so the user sees where it came from when editing.

## Wrong options for multiple choice

Wrong options come from the same text, so they belong to the same subject and look believable. Each question needs 3; if fewer than 3 good ones exist, the question stays identification only rather than showing a silly option.

**Where options come from, by answer type**

| Answer type | Pool | If the text has fewer than 3 |
| --- | --- | --- |
| Ordinary term | Terms found by the definition, called, also known as and list rules first, then key terms | Identification only |
| Name (place, group, event) | Other non-person names in the text | Identification only |
| Person | Other person names in the text | Identification only |
| Title (novel, book, film) | Other titles in the text | Identification only |
| Year | Other years in the text | Make nearby years: −2, +3, −5, +6, then +1 and −1 |
| Full date, or month and year | Other dates in the text of the same form | Same day and month, nearby years |
| Number | Other numbers in the text with the same unit | Make values × 0.5, × 1.5, × 2, × 3, then × 0.75 and × 0.25, keeping the unit ("10 million") |
| Acronym meaning | Other acronym meanings in the text | Identification only |

**Real ones first, then made-up ones** (Gab, 2 December 2026). Years, dates and numbers from the text are used first, and made-up ones only fill the gap. Made-up ones have to be believable:

- A made-up year is never in the future, unless the answer already is.
- A date gets dates of its own form: "June 12, 1898" gets only full dates, and "June 1898" only month and year. A made-up date is never a February 29 that doesn't exist.
- A whole number gets whole numbers.
- A percentage never passes 100, unless the answer already does.

**Filters on every option**

- Not the answer, however it's written: any letter case, with or without accents, singular or plural, or the other form of an acronym pair.
- Not already in the question text.
- Doesn't contain the answer and isn't contained in it ("cell wall" is not an option for "wall").
- No option sits inside another option ("primary" beside "primary key"), and two options aren't the singular and plural of each other.
- "Contains" and "in the question" mean whole words, so "MySQL" can be a wrong option for "SQL".
- A capitalised name gets capitalised options; a lowercase term gets lowercase ones. A word capitalised only because it starts a sentence counts as lowercase.
- Prefer options with about the same number of words as the answer.
- No duplicates; then shuffle the answer in with the 3 options.

**Later improvement:** when a text is too short for 3 options, borrow terms of the same type from the user's other questions in the same bank.

## Accepted answers for identification

The generator saves a few alternate spellings with each answer, so a typed answer that is right but written differently still counts. The user can add or remove them when editing.

| Answer type | Alternates saved | Example |
| --- | --- | --- |
| Any | Without a leading the / a / an | "the nucleus" and "nucleus" |
| Any with accents | Without accents | José Rizal, Jose Rizal |
| Ordinary term that's a plain lowercase noun (a capital only from opening a sentence still counts) | Singular / plural (skipped for words ending in -sis, -ia, -ion, -us, -ss, -y, where adding or removing "s" gives a wrong word) | chloroplasts, chloroplast |
| Acronym pair | Both forms | Structured Query Language, SQL |
| Full date | Other orders | June 12, 1898 · 12 June 1898 · June 12 1898 |
| Number with "million" / "billion" | Digits | 20 million, 20,000,000 |
| Enumeration | Each item, any order | cell wall; cell membrane; nucleus |

When grading, both the typed answer and the saved ones are lowercased, extra spaces and accents are removed (`string.Normalize(NormalizationForm.FormD)`, then drop the accent marks), curly quotes count as straight ones and one final period is ignored. Other punctuation counts, so other ways of writing an answer belong in the alternates (Gab, 2 December 2026). A 1-letter typo is allowed for answers of 6+ letters (Levenshtein distance 1), never in a digit or punctuation. Answers to Filipino questions also get a few spelling swaps (see Filipino and Taglish). The exact rules are in section 4.2 of `06-v1-api-and-data.md`.

## Scoring and picking the best questions

Every match becomes a candidate with a score; the generator then keeps the best ones.

```latex
\text{score} = \text{rule weight} \times \text{penalties}
```

| Penalty | Multiplier |
| --- | --- |
| Pronoun replaced ("It" → "Photosynthesis") | × 0.9 |
| Still points back ("this" or "these" + noun that couldn't be resolved) | × 0.7 |
| Negative sentence (not, never, no) | × 0.6 |
| No 3 good wrong options, so identification only | × 0.9 |
| Key term (not a penalty: how its starting score is worked out) | 0.4 plus 0.05 for every use in the text, the first included, up to 0.6. A two-word term counts the uses of its first word. |

Selection:

1. Drop candidates scoring under 0.4.
2. Go from the highest score down, keeping one candidate per sentence. On a tie the earlier sentence wins, then the rule that ran first.
3. Keep each answer once across the whole set (no two questions with the answer "photosynthesis"). A sentence whose best answer is taken gives its next best (Gab, 2 December 2026).
4. Take the top N by score (the user picks N: 1 to 50, default 10), then put them back in the order of the text, so the test follows the reading.
5. Make some of them true or false (see Extra question types).

**The same answer** (Gab, 2 December 2026): two answers that share a spelling, such as singular and plural, an acronym and its long form, with and without accents, or "20 million" and "20,000,000". An enumeration is compared as a whole list, so one containing "nucleus" doesn't stop a "nucleus" question.

Every sentence that didn't become a question is listed with a reason:

| Reason | When |
| --- | --- |
| `isQuestion`, `pointsBack`, `tooShort`, `tooLong` | The filters skipped it |
| `noFact` | No rule found anything |
| `lowScore` | Everything found scored under 0.4 |
| `duplicateAnswer` | Every good answer in it is already used |
| `overLimit` | It had a good, unused answer but didn't make the top N |

**Requests basic mode refuses** (Gab, 2 December 2026): a count below 1 or above 50, and mode `smart`. Language `auto` picks the rules sentence by sentence, and `en` or `fil` uses one language's for the whole text. The formats limit what is made; true or false is made from objective questions, so asking for `trueFalse` without `objective` gives none.

## Worked example

I built a throwaway PHP 8.3 prototype of these rules before the switch to ASP.NET Core (not app code; the rules and patterns carry over to C# as they are) and ran it on three sample paragraphs: biology, Philippine history and databases. From 20 sentences it made 17 questions. 15 were usable as they came out, 2 needed one wrong option changed, and each paragraph took 1 to 2 milliseconds. I wrote the samples myself in textbook style, which suits these rules, so expect lower numbers on real notes and web pages.

**Input (history sample)**

> The Philippines declared independence from Spain on June 12, 1898. Emilio Aguinaldo became the first President of the Philippines in 1899. The Treaty of Paris ended the Spanish-American War in 1898. Under this treaty, Spain sold the Philippines to the United States for 20 million dollars. José Rizal wrote the novel Noli Me Tangere, which was published in 1887. The Katipunan was a revolutionary society founded by Andres Bonifacio in 1892.

**Output, exactly as generated**

| Question | Answer | Wrong options | Rule | Verdict |
| --- | --- | --- | --- | --- |
| The Philippines declared independence from Spain on \_\_\_\_\_. | June 12, 1898 | June 12, 1896 · June 12, 1901 · June 12, 1893 | Date | Good |
| Who became the first President of the Philippines in 1899? | Emilio Aguinaldo | none (only 2 other people in the text) | Who | Good, identification only |
| The Treaty of Paris ended the Spanish-American War in \_\_\_\_\_. | 1898 | 1899 · 1887 · 1892 | Year | Good |
| Under the Treaty of Paris, Spain sold the Philippines to the United States for \_\_\_\_\_ dollars. | 20 million | 10 million · 30 million · 40 million | Number, "this treaty" resolved | Good |
| Who wrote the novel Noli Me Tangere, which was published in 1887? | José Rizal (also Jose Rizal) | none | Who | Good, identification only |
| What was a revolutionary society founded by Andres Bonifacio in 1892? | Katipunan | Philippines · Spain · President | Definition | Fix options: places offered for a group |

**Highlights from the other two samples**

| Question | Answer | Wrong options | Verdict |
| --- | --- | --- | --- |
| What is the green pigment that absorbs light called? | chlorophyll | photosynthesis · mitochondria · nucleus | Good |
| What is also known as the powerhouse of the cell? | mitochondria | photosynthesis · chlorophyll · nucleus | Good |
| Photosynthesis takes place mainly in the \_\_\_\_\_ of leaf cells. ("It" replaced) | chloroplasts | chlorophyll · mitochondria · nucleus | Good |
| What does SQL stand for? | Structured Query Language | none | Good, identification only |
| In what year was MySQL first released? | 1995 | 1993 · 1998 · 1990 | Good |
| What term refers to a column that uniquely identifies each row in a table? | primary key | database · normalization · organized collection | Fix one option: "organized collection" isn't a term |

Skipped on purpose: "This makes it the foundation of the web." (can't stand alone). Dropped for a low score: "However, animal cells do not have a cell wall." (negative, too many possible answers).

## Extra question types that fit basic mode

Three more types come almost free, because they reuse the facts and wrong options already found. All three are common in Philippine school exams.

| Type | How it is made | Example |
| --- | --- | --- |
| True or false | Take a fill-in-the-blank question. True: put the answer back. False: put a wrong option in the blank. | "MySQL was first released in 1998." (False) |
| Enumeration | Already made by the enumeration rule; the user lists every item, in any order | "Enumerate the three main parts of a plant cell." |
| Matching type | Take 4 to 8 definition and called questions from the same text; column A lists the terms, column B the meanings, shuffled | database ↔ an organized collection of data stored electronically |

These could be added in the test setup next to multiple choice and identification, or left for later.

**How true or false is made in version 1** (Gab, 2 December 2026). After the questions are picked and put in text order, every third one (the 3rd, 6th, 9th and so on) becomes true or false if it's a fill-in-the-blank with 3 wrong options. It **replaces** the fill-in-the-blank, so the number of questions stays the same and no fact is asked twice. They alternate, starting with False: a False statement has a wrong option in the blank, a True one has the answer put back. The score is the replaced question's score × 0.9. A False statement uses the first wrong option that keeps "a" or "an" before the blank correct, judged by whether it starts with a vowel; if none does, the question stays a fill-in-the-blank. A word that lands at the start of the statement gets a capital.

## Filipino and Taglish

Basic mode handles Filipino and Taglish with the same pipeline and no translation: each sentence is checked for language, then gets the English or the Filipino word lists and patterns, and its question is written in that language. English terms inside Filipino sentences (chlorophyll, database) stay as they are and can be answers.

### Language of each sentence

Count marker words in the sentence. If Filipino markers are at least as many as English ones, use the Filipino rules. A sentence with no marker words at all is English. A marker written with a capital counts only as the sentence's first word, so "Na" for sodium doesn't.

| Language | Marker words |
| --- | --- |
| Filipino | ang, ng, mga, sa, ay, na, si, ni, kay, nang, ito, noong |
| English | the, of, is, are, was, were, a, an, to, in, and |

A Taglish sentence like "Ang database ay isang organized collection ng data" counts as Filipino. That is the right call, because the Filipino grammar words decide how the sentence is built.

### Filipino word lists

| List | Words |
| --- | --- |
| Linking words to drop at the start | Gayunpaman, Ngunit, Subalit, Bukod dito, Bukod pa rito, Dagdag pa rito, Samakatuwid, Dahil dito, Kaya, Halimbawa, Sa madaling salita, Sa kabilang banda, Sa huli, Isa pa, Gayundin |
| Words pointing back | Ito, Iyon, Iyan, Siya, Sila, Ang mga ito, Dito, Doon, Diyan, Nito, Niya, Nila. "Ito" and "Siya" are replaced like "It" and "He / She"; the rest mean skip |
| Months | Enero, Pebrero, Marso, Abril, Mayo, Hunyo, Hulyo, Agosto, Setyembre, Oktubre, Nobyembre, Disyembre (English months are common too) |
| Date forms | Hunyo 12, 1898 · ika-12 ng Hunyo, 1898 · noong 1898 |
| Number words | isa, dalawa, tatlo, apat, lima, anim, pito, walo, siyam, sampu, and their linked forms (dalawang, tatlong, apat na, limang) |
| Number units | libo, milyon, bilyon, porsiyento |
| Connector words ignored in acronyms | sa, ng, ang, at, para sa (so Komisyon sa Wikang Filipino matches KWF) |
| Stop words | SmartMock's own list merged with spaCy's open-source Tagalog stop words (MIT license), kept in the rules file (Gab, 4 December 2026) |

### Filipino detection rules

| Rule | Pattern | Example sentence | Question made |
| --- | --- | --- | --- |
| Definition | Ang X ay isang / ang Y | Ang database ay isang organisadong koleksyon ng datos. | Ano ang tawag sa organisadong koleksyon ng datos? (database) |
| Tinatawag na | Tinatawag na X ang Y, or Ang Y ay tinatawag na X | Tinatawag na chlorophyll ang berdeng pigment na sumisipsip ng liwanag. | Ano ang tawag sa berdeng pigment na sumisipsip ng liwanag? (chlorophyll) |
| Ang tawag sa | X ang tawag sa Y | Normalisasyon ang tawag sa proseso ng pag-aayos ng datos upang mabawasan ang pag-uulit. | Ano ang tawag sa proseso ng pag-aayos ng datos upang mabawasan ang pag-uulit? (normalisasyon) |
| Kilala bilang | Ang X, na kilala rin bilang Y, … | Ang mitochondria, na kilala rin bilang powerhouse ng cell, ay gumagawa ng enerhiya. | Ano ang kilala rin bilang powerhouse ng cell? (mitochondria) |
| Ibig sabihin | Ang ibig sabihin ng X ay Y | Ang ibig sabihin ng HTTP ay HyperText Transfer Protocol. | Ano ang ibig sabihin ng HTTP? |
| Acronym | Full Name (ABC) | Itinatag ang Komisyon sa Wikang Filipino (KWF) noong 1991. | Ano ang ibig sabihin ng KWF? |
| Sino | Si X ang / ay ang Y | Si Emilio Aguinaldo ang naging unang Pangulo ng Pilipinas. | Sino ang naging unang Pangulo ng Pilipinas? |
| Kailan / Sa anong taon | Sentence starts with a verb (not Ang, Si, Sa, Noong, Ito) and ends with noong DATE or YEAR | Itinatag ni Andres Bonifacio ang Katipunan noong 1892. | Sa anong taon itinatag ni Andres Bonifacio ang Katipunan? (1892). For a full date, Kailan…? |
| Isa-isahin | Ang (tatlong) Y ay ang A, B, at C | Ang tatlong pangunahing bahagi ng plant cell ay ang cell wall, cell membrane, at nucleus. | Isa-isahin ang tatlong pangunahing bahagi ng plant cell. |
| Names | Si / ni / kay + name marks a person; other capitalised words as in English | Isinulat ni José Rizal ang Noli Me Tangere. | Isinulat ni \_\_\_\_\_ ang Noli Me Tangere. |
| Dates, numbers, key terms | As in English, with the Filipino months, units and stop words; key terms are words after ang, ng, sa, mga | Ipinahayag ang kalayaan ng Pilipinas noong Hunyo 12, 1898. | Ipinahayag ang kalayaan ng Pilipinas noong \_\_\_\_\_. |

"Ang X ay Y" is also used for plain descriptions ("Ang dahon ay berde"), so it counts as a definition only when Y starts with isang or ang, the same check the English rule makes with a / an / the. Filipino helps in one place: si, ni and kay mark people, so person names are easier to spot than in English.

**Limits on the Filipino patterns** (Gab, 4 December 2026)

- **People:** in a Filipino sentence, only a name after si, ni, kay, sina, nina or kina is a person.
- **Names:** they aren't joined across "ng" or "sa", so "Kasunduan sa Paris" reads as two names.
- **Sino:** only "Si", not "Sina", at the start of a sentence makes a "Sino" question, or says who a later "Siya" means.
- **Lists:** an "ay ang" definition with a comma and a later "at" or "o" is read as a list ("ang ugat, tangkay at dahon").
- **Pointing back:** "It" or "Ito" only takes a term defined by a sentence of the same language. When "Ito" stands for a plural, it keeps "mga" ("Ang mga …"). There's no Filipino "this treaty" repair; a sentence such as one with "ang prosesong ito" is kept with the × 0.7 penalty.
- **Ang ibig sabihin ng X ay Y:** Y is up to 5 words, and there are wrong options only when X is an acronym.
- **Kailan and Sa anong taon:** never from a sentence that contains "ay", starts with a name or one of the listed words (`verbFirstExcludes` in the rules file), or has a comma before "noong".
- **Ang tawag sa:** "Normalisasyon ang tawag sa…" gives the answer "normalisasyon", with a small letter unless it's a name.
- **Numbers:** a number keeps its linker ("20 milyong", as in "20 milyong dolyar"), and "20 milyon" and the digits are accepted.
- **Dates:** a wrong date has the answer's form and the language of its month, so "Hunyo 12, 1898" isn't offered "June 12, 1896" or an "ika-" date.
- **Shared with English:** the English months, units, stop words and title words count in Filipino sentences too.
- **Accepted answers:** no singular or plural is added for terms from Filipino sentences.
- **Wrong options:** they come from the whole text, both languages together.

### Question words

| English rules write | Filipino rules write |
| --- | --- |
| What term refers to Y? / What is Y called? | Ano ang tawag sa Y? |
| What does ABC stand for? | Ano ang ibig sabihin ng ABC? |
| Who…? | Sino ang…? |
| In what year…? / When…? | Sa anong taon…? / Kailan…? |
| Enumerate the… | Isa-isahin ang… |
| True or false | Tama o Mali |

### Spelling in identification answers

Borrowed words have several spellings (normalisasyon and normalization, potosintesis and photosynthesis), so an exact match is too strict. Both the typed answer and the saved answer are also compared after a few swaps, made in this order: -tion → -syon, ph → f, th → t, c → k, z → s, y → i. "normalization" and "normalisasyon" then match exactly, and "photosynthesis" and "potosintesis" end up 1 letter apart. So do computer and kompyuter. It won't catch every spelling: chlorophyll and kloropil stay 3 letters apart, so users can still add alternates by hand.

- **Which questions** (Gab, 4 December 2026): only those basic mode marked Filipino (`language` is `fil`). English and hand-written questions are graded without the swaps. The items of a Filipino enumeration get them too.
- **What a match counts as** (Gab, 4 December 2026): the answer after the swaps counts as the answer, an accepted answer after them as an accepted answer, and 1 letter apart as a typo.
- **Nothing gets stricter:** the unswapped comparison stays, since a swap can turn one wrong letter into two. In the swapped comparison, the 6 letters a typo needs are counted after the swaps.

### Optional later: calamanCy

[calamanCy](https://pypi.org/project/calamanCy/) is an open-source Tagalog language library (MIT license, version 0.2.3 from July 2026). It tags nouns and verbs and finds names of people, organisations and places. Its medium model, tl\_calamancy\_md, is 73.7 MB and runs on a CPU. It would sharpen key terms, the "Sino" rule and wrong options, but it is Python, so it would run as a small separate service the ASP.NET Core backend calls. Start without it and add it if names and key terms turn out weak.

The Filipino patterns above are written by hand and not yet tried on real notes. Add 10 or more real Filipino and Taglish paragraphs (Araling Panlipunan, Filipino, Science notes) to the test set before trusting them.

## Measuring quality

Build a small test set before tuning the rules, so every change can be checked instead of guessed.

1. Collect 20 to 30 real paragraphs that students would upload: textbook pages, lecture notes, a few web articles, across 5 or more subjects.
2. Run the generator and mark each question **good**, **needs an edit** or **bad** (wrong, unfair, or nonsense).
3. Track three numbers per run: good questions as a share of all questions, questions per 100 sentences, and the share that can run as multiple choice.
4. Save each paragraph and its expected questions as an xUnit test, so a rule change that breaks an old case fails the tests.

The app can also count this for free once it is live: every time a user deletes or edits a generated question, log the rule that made it. Rules with many deletions are the next ones to fix.

## Data files

Everything the generator needs is drafted as data, so rules can be tuned without recompiling. The files are in the project's Library under `smartmock/basic-mode/`.

| File | What it holds |
| --- | --- |
| `basic-mode-rules.json` | Every word list, pattern, question template, weight, penalty and limit in this spec, for English and Filipino. Load it at startup into a C# options class. |
| `generation.schema.json` | The request and result format for generating questions. Smart Mock returns the same result with `origin: "smart"` and `rule: "ai"`, so the rest of the app doesn't care which mode ran. |
| `sample-output.json` | The expected output for the 3 sample paragraphs in that format (17 questions, including 1 true or false). It's the prototype's output, minus the one question the true or false now replaces. It serves as xUnit test data. |
| `common-words-en.txt` | Not included yet. It needs a word-frequency list whose license allows shipping it; until then the rules file has a short stand-in list. |

## Decisions

**Release plan (Gab, 1 December 2026):** basic mode is the only question generator in version 1. Smart Mock Lite follows in version 2 and the paid Smart Mock in version 3, both returning the same result format as basic mode.

Agreed with Gab on 30 November 2026; samples and rules get refined later.

- **Question wording:** a real question wherever a rule can make one ("What is… called?"), fill in the blank otherwise.
- **Language:** English first; Filipino and Taglish right after.
- **Types in the first version:** multiple choice, identification, enumeration, true or false. Matching type later.
- **Fewer than 3 wrong options:** the question runs as identification only.
- **Questions per paragraph or page:** 10 by default; the user can change it.
- **Test set:** the 3 sample paragraphs for now; real student text later.

Still to do later: choose the common-words list, and test on real student paragraphs in English, Filipino and Taglish.
