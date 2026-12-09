/* SmartMock v1 prototype. Frontend only, mock data, no backend. */
const { useState, useEffect, useMemo, useRef, useCallback } = React;

const CONFIG = { minAge: 13, maxUploadMb: 10, uploadTypes: [".txt", ".md", ".pdf", ".docx"], minWords: 5, maxWords: 40 };
const STORE_KEY = "smartmock-v1-play-1";
const SHARE_HOST = "smartmock.app/s/";
/* Banks are shared by a short code (Gab, 2 December 2026): 8 characters with no 0, O, 1 or I, shown as XXXX-XXXX.
   The share box takes the code in any case, with or without the dash or spaces. A pasted link that ends in a code also works. */
const newCode = () => Array.from({ length: 8 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join("");
const codeFrom = (t) => { const s = String(t || "").trim().toUpperCase(), m = s.match(/\/S\/([A-Z0-9-]+)\/?$/), c = (m ? m[1] : s).replace(/[\s-]/g, ""); return /^[A-HJ-NP-Z2-9]{8}$/.test(c) ? c : null; };
const fmtCode = (c) => c.slice(0, 4) + "-" + c.slice(4);
/* While typing: capitals, no spaces, a dash after the 4th character, 8 characters at most. A pasted link is left as is. */
const typedCode = (raw) => { if (/[\/.]/.test(raw)) return raw; const c = raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8); return c.length > 4 ? fmtCode(c) : c; };
const DEMO_CODE = "K7QX-4M2P";
/* Sharing ends by itself 30 days after the code was made, or after the owner last pressed Keep sharing (Gab, 2 December 2026).
   In the real app this is banks.share_expires_at, checked on every share call. Older saved demo data has no "until", so fall back to since + 30 days. */
const SHARE_DAYS = 30, DAY_MS = 864e5;
const shareEnd = (sh) => sh.until || sh.since + SHARE_DAYS * DAY_MS;
const liveShare = (b) => (b.share && shareEnd(b.share) > Date.now() ? b.share : null);
const manilaDay = (ms) => Math.floor((ms + 8 * 36e5) / DAY_MS);
const shortDate = (ms) => new Date(ms).toLocaleDateString("en-PH", { month: "short", day: "numeric", timeZone: "Asia/Manila" });

/* ---------- app language: English or Tagalog (a user preference). In the real app each language has its own dictionary file. ---------- */
let LANG = "en";
const TL = {
  "Home": "Simula", "Banks": "Mga Bangko", "Results": "Mga Resulta", "Start test": "Magsimula", "Account": "Account", "Account menu": "Menu ng account",
  "Preferences": "Mga Kagustuhan", "Reset demo data": "I-reset ang demo data", "Log out": "Mag-log out", "Age {n}": "Edad {n}", " drafts to review": " burador na susuriin",
  "Reset all demo banks and results?": "I-reset ang lahat ng demo na bangko at resulta?", "Reset": "I-reset", "Demo data reset": "Na-reset ang demo data",
  "Delete": "Burahin", "Cancel": "Kanselahin", "Save": "I-save", "Open": "Buksan", "Edit": "I-edit",
  "Settings that follow your account on every device.": "Mga setting na sumusunod sa account mo sa bawat device.",
  "Language": "Wika", "Language of buttons, menus and messages. Your questions stay in the language you wrote them in.": "Wika ng mga button, menu at mensahe. Mananatili ang mga tanong mo sa wikang ginamit mo sa pagsulat ng mga ito.",
  "Prototype: Home, the bank list and page, taking a test and results are in Tagalog so far. The question editor, the generator and sharing are still in English here. In the real app every screen follows this setting.": "Prototype: ang Simula, ang listahan at pahina ng bangko, ang pagkuha ng pagsusulit at ang mga resulta pa lang ang naka-Tagalog. Naka-English pa rito ang editor ng tanong, ang paggawa ng burador at ang pagbabahagi. Sa totoong app, susunod ang bawat screen sa setting na ito.",
  "You've studied today. Keep the streak alive tomorrow.": "Nakapag-aral ka na ngayon. Ituloy ang sunod-sunod bukas.",
  "Take one test today to make it a {n}-day streak.": "Kumuha ng isang pagsusulit ngayon para maging {n} araw na sunod-sunod.",
  "Take a quick test to start a streak.": "Kumuha ng mabilis na pagsusulit para magsimula ng sunod-sunod.",
  "Start a test": "Magsimula ng pagsusulit", "Pick a bank, Practice or Exam, and how many questions": "Pumili ng bangko, Pagsasanay o Eksamen, at ilang tanong",
  "First add a few Ready questions to a bank": "Magdagdag muna ng ilang Handang tanong sa isang bangko",
  "day streak": "araw na sunod-sunod", "questions answered in the last 7 days": "tanong na nasagot sa huling 7 araw", "average of your last {n} tests": "average ng huling {n} pagsusulit mo",
  "drafts waiting for review →": "burador na naghihintay ng pagsusuri →", "drafts to review": "burador na susuriin",
  "Pick up where you left off": "Ituloy kung saan ka huminto", "Start here": "Dito magsimula",
  "Last test {ago}: {p}%. Best so far: {b}%.": "Huling pagsusulit {ago}: {p}%. Pinakamataas: {b}%.", "{n} questions ready.": "{n} tanong ang handa.",
  "Quick practice · up to 10": "Mabilis na pagsasanay · hanggang 10", "Choose settings": "Pumili ng setting",
  "Make your first bank": "Gawin ang una mong bangko", "Write a few questions or paste your notes, and SmartMock drafts them for you.": "Sumulat ng ilang tanong o i-paste ang notes mo, at gagawan sila ng burador ng SmartMock.",
  "Go to banks": "Pumunta sa mga bangko", "Last 7 days": "Huling 7 araw", "answered": "nasagot", "Today": "Ngayon", "Your banks": "Mga bangko mo", "Manage banks": "Ayusin ang mga bangko",
  "ready": "handa", "No tests yet": "Wala pang pagsusulit", "Best score {n}%": "Pinakamataas na iskor {n}%",
  "today": "ngayon", "yesterday": "kahapon", "{n} days ago": "{n} araw na ang nakalipas",
  "Question banks": "Mga bangko ng tanong", "One bank per subject or exam. Only questions marked Ready go into tests.": "Isang bangko bawat asignatura o eksamen. Ang mga tanong na Handa lang ang napupunta sa pagsusulit.",
  "New bank": "Bagong bangko", "e.g. Earth Science quarter 2": "hal. Earth Science quarter 2", "Create": "Gumawa", "Bank created": "Nagawa ang bangko", "Bank name": "Pangalan ng bangko",
  "Bank renamed": "Napalitan ang pangalan ng bangko", "draft": "burador", "drafts": "burador", "Shared by code": "Naibahagi gamit ang code", "Copy of {owner}'s bank": "Kopya ng bangko ni {owner}",
  "Delete “{name}” and its {n} questions?": "Burahin ang “{name}” at ang {n} tanong nito?", "Bank deleted": "Nabura ang bangko", "Take a test": "Kumuha ng pagsusulit",
  "Rename": "Palitan ang pangalan", "No banks yet. Name one above to start.": "Wala pang bangko. Pangalanan ang isa sa itaas para magsimula.",
  "Got a code from a classmate?": "May code ka mula sa kaklase?", "Try the demo code": "Subukan ang demo code", "Enter the 8-character code, like {code}.": "Ilagay ang code na may 8 titik at numero, gaya ng {code}.",
  "All banks": "Lahat ng bangko", "Question bank": "Bangko ng tanong", "Share": "Ibahagi", "Shared": "Naibahagi", "Questions": "Mga tanong", "Generate drafts": "Gumawa ng burador", "Generate": "Gumawa", "Import a test": "Mag-import ng test", "Import": "Mag-import", "Imported": "Na-import", "{n} still need an answer.": "{n} ang wala pang sagot.", "1 still needs an answer.": "1 ang wala pang sagot.",
  "All": "Lahat", "Drafts": "Burador", "Ready": "Handa", "Draft": "Burador", "Mark all drafts ready": "Gawing Handa lahat ng burador", "{n} drafts marked Ready": "{n} burador ang ginawang Handa",
  "Write a question": "Sumulat ng tanong", "Question added": "Naidagdag ang tanong", "Question saved": "Na-save ang tanong", "Generated": "Ginawa ng SmartMock", "Written by hand": "Mano-manong sinulat",
  "Check this explanation": "Suriin ang paliwanag na ito", "Answer": "Sagot", "also accepts": "tinatanggap din ang", "Wrong options": "Maling pagpipilian",
  "Delete this question?": "Burahin ang tanong na ito?", "Question deleted": "Nabura ang tanong", "Mark ready": "Gawing Handa", "Select": "Pumili", "Select all": "Piliin lahat", "selected": "napili", "Selected questions": "Mga napiling tanong", "Done": "Tapos na", "Delete {n}": "Burahin ang {n}", "Delete {n} questions?": "Burahin ang {n} na tanong?", "{n} questions deleted": "{n} tanong ang nabura", "1 question marked Ready": "1 tanong ang ginawang Handa", "{n} questions marked Ready": "{n} tanong ang ginawang Handa", "These are already Ready": "Handa na ang mga ito", "Add the answers first": "Ilagay muna ang mga sagot", "Save or cancel the question you're editing first": "I-save o i-cancel muna ang tanong na ine-edit mo", "Back to draft": "Ibalik sa burador",
  "Nothing in this filter.": "Walang laman sa filter na ito.", "No questions yet. Write one, open Generate drafts to make them from your notes, or Import a test you already have.": "Wala pang tanong. Sumulat ng isa, buksan ang Gumawa ng burador para gawin ang mga ito mula sa notes mo, o Mag-import ng test na mayroon ka na.",
  "{n} drafts added. Review them, then mark them Ready.": "{n} burador ang naidagdag. Suriin muna, saka gawing Handa.",
  "Enumeration": "Pag-iisa-isa", "True or false": "Tama o Mali", "Objective · MC or ID": "Obhetibo · Pagpipilian o Pagtukoy", "Objective · ID only": "Obhetibo · Pagtukoy lang",
  "Multiple choice": "Pagpipilian", "Identification": "Pagtukoy", "True": "Tama", "False": "Mali", "(blank)": "(walang sagot)",
  "Back": "Bumalik", "Set up a test": "Ihanda ang pagsusulit", "Pick a bank": "Pumili ng bangko", "ready questions": "handang tanong", "your best is": "pinakamataas mo ay", "no tests yet": "wala pang pagsusulit",
  "No bank has Ready questions yet. Mark some questions Ready first.": "Wala pang bangko na may Handang tanong. Gawing Handa muna ang ilang tanong.",
  "Bank": "Bangko", "Answer style": "Uri ng sagot",
  "{n} question without 3 wrong options will run as identification.": "{n} tanong na walang 3 maling pagpipilian ang gagawing Pagtukoy.",
  "{n} questions without 3 wrong options will run as identification.": "{n} tanong na walang 3 maling pagpipilian ang gagawing Pagtukoy.",
  "Enumeration and true-or-false keep their own format.": "Nananatili sa sariling format ang Pag-iisa-isa at Tama o Mali.",
  "Pick from four options": "Pumili sa apat na pagpipilian", "Type or say the answer": "I-type o sabihin ang sagot", "Mode": "Paraan",
  "Practice": "Pagsasanay", "Exam": "Eksamen", "See right or wrong after each question": "Makikita kung tama o mali pagkatapos ng bawat tanong", "See your score only after you submit": "Makikita ang iskor pagkatapos mong ipasa",
  "Number of questions (max {n})": "Bilang ng tanong (hanggang {n})", "Timer": "Timer", "No timer": "Walang timer", "{m} minutes": "{m} minuto", "Shuffle questions": "Haluin ang mga tanong",
  "Delivery": "Paraan ng pagsagot", "Text": "Teksto", "Voice": "Boses",
  "Questions are read aloud. Press the mic, say your answer, then confirm the words before they count.": "Babasahin nang malakas ang mga tanong. Pindutin ang mic, sabihin ang sagot, saka kumpirmahin ang mga salita bago ito bilangin.",
  "This browser can read questions aloud but can't take spoken answers here, so you'll type them. Voice answers work in Chrome and Edge.": "Kayang basahin nang malakas ng browser na ito ang mga tanong pero hindi ang sinasalitang sagot, kaya ita-type mo ang mga sagot. Gumagana ang sagot sa boses sa Chrome at Edge.",
  "Start practice · {n} questions": "Simulan ang pagsasanay · {n} tanong", "Start exam · {n} questions": "Simulan ang eksamen · {n} tanong",
  "in a row": "sunod-sunod", "Leave this test? Your answers won't be saved.": "Umalis sa pagsusulit? Hindi mase-save ang mga sagot mo.", "Leave": "Umalis", "Question {n}": "Tanong {n}",
  "Enumeration · {n} items, any order": "Pag-iisa-isa · {n} aytem, kahit anong ayos", "Choices": "Mga pagpipilian", "Your answer": "Sagot mo", "Type your answer": "I-type ang sagot mo", "Item {n}": "Aytem {n}",
  "Previous": "Nakaraan", "Keys: A–D to pick, Enter to check": "Keys: A–D para pumili, Enter para suriin", "Keys: A–D to pick, Enter to go on": "Keys: A–D para pumili, Enter para magpatuloy",
  "Keys: T or F, Enter to check": "Keys: T o M, Enter para suriin", "Keys: T or F, Enter to go on": "Keys: T o M, Enter para magpatuloy",
  "Skip": "Laktawan", "Check answer": "Suriin ang sagot", "Next question": "Susunod na tanong", "See results": "Tingnan ang resulta", "Next": "Susunod",
  "{n} unanswered. Submit anyway?": "{n} ang walang sagot. Ipasa pa rin?", "Submit your exam?": "Ipasa ang eksamen mo?", "Submit": "Ipasa", "Submit exam": "Ipasa ang eksamen",
  "{a} of {b} checked": "{a} sa {b} ang nasuri", "{a} of {b} answered": "{a} sa {b} ang nasagot",
  "Partly right · {hit} of {total} items": "Bahagyang tama · {hit} sa {total} aytem", "Not quite": "Hindi pa tama", "Correct answer": "Tamang sagot", "Counted as correct. Saved answer: {a}": "Binilang na tama. Naka-save na sagot: {a}",
  "Read aloud": "Basahin nang malakas", "Speak answer": "Sabihin ang sagot", "Listening… tap to stop": "Nakikinig… pindutin para huminto", "Heard": "Narinig", "Use this answer": "Gamitin ang sagot na ito", "Discard": "Itapon",
  "Microphone access is off. Type your answer instead.": "Naka-off ang mikropono. I-type na lang ang sagot mo.", "Couldn't start listening. Try again or type your answer.": "Hindi makapagsimulang makinig. Subukan ulit o i-type ang sagot mo.",
  "Excellent!": "Napakahusay!", "Passed!": "Pasado!", "Almost there": "Malapit na", "Keep reviewing": "Mag-review pa",
  "Exam results": "Resulta ng eksamen", "Practice results": "Resulta ng pagsasanay", "out of": "sa", "passing mark is": "pasadong marka:", " · time ran out": " · naubos ang oras",
  "New best for this bank": "Bagong pinakamataas sa bangkong ito", "fully correct": "buong tama", "taken": "ginugol", "best run": "pinakamahaba:",
  "Take another test": "Kumuha ulit ng pagsusulit", "Back to shared bank": "Bumalik sa naibahaging bangko", "Back to bank": "Bumalik sa bangko",
  "Your answers": "Mga sagot mo", "Show only mistakes": "Mga mali lang", "Correct": "Tama", "Partly correct": "Bahagyang tama", "Wrong": "Mali", "{hit} of {total} items": "{hit} sa {total} aytem",
  "Score {p}%": "Iskor {p}%", "Every test you've taken, newest first.": "Lahat ng pagsusulit na nakuha mo, pinakabago muna.", "{n} questions": "{n} tanong", "Passed": "Pasado", "Review": "I-review",
  "No tests taken yet. Your results will show up here.": "Wala ka pang nakuhang pagsusulit. Lalabas dito ang mga resulta mo.",
};
function t(s, vars) {
  let out = (LANG === "tl" && TL[s]) || s;
  if (vars) out = out.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
  return out;
}
const locale = () => (LANG === "tl" ? "fil-PH" : "en-PH");
const CHEERS_TL = ["Tama!", "Galing!", "Ayos!", "Tumpak!", "Husay!", "Sakto!"];

/* ---------- helpers ---------- */
let idSeq = Date.now();
const uid = (p) => p + "_" + (idSeq++).toString(36);
const shuffle = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const fmtTime = (s) => { s = Math.max(0, Math.floor(s)); return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); };
const ageOn = (birth) => { const b = new Date(birth + "T00:00:00"); const n = new Date(); let a = n.getFullYear() - b.getFullYear(); const m = n.getMonth() - b.getMonth(); if (m < 0 || (m === 0 && n.getDate() < b.getDate())) a--; return a; };
const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0);

/* ---------- grading (mirrors the CLAUDE.md rules; real grading runs on the server) ---------- */
function normalize(s) {
  return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
}
function lev(a, b) {
  const m = a.length, n = b.length; if (Math.abs(m - n) > 1) return 2;
  const d = Array.from({ length: m + 1 }, (_, i) => [i]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n];
}
function matchesText(given, candidates) {
  const g = normalize(given); if (!g) return false;
  return candidates.some((c) => { const n = normalize(c); if (!n) return false; if (n === g) return true; return n.replace(/ /g, "").length >= 6 && lev(n, g) <= 1; });
}
function gradeItem(item, response) {
  const q = item.q;
  if (item.runAs === "multipleChoice") return { score: response === q.answer ? 1 : 0, of: 1 };
  if (item.runAs === "trueFalse") return { score: response === q.answer ? 1 : 0, of: 1 };
  if (item.runAs === "enumeration") {
    const left = q.items.slice(); let hit = 0;
    (response || []).forEach((r) => { const k = left.findIndex((it) => matchesText(r, [it])); if (k >= 0) { left.splice(k, 1); hit++; } });
    return { score: hit / q.items.length, of: 1, hit, total: q.items.length };
  }
  return { score: matchesText(response, [q.answer, ...(q.acceptedAnswers || [])]) ? 1 : 0, of: 1 };
}
function responseText(item, r) {
  if (item.runAs === "enumeration") return (r || []).filter((x) => x && x.trim()).join("; ") || t("(blank)");
  if (item.runAs === "trueFalse" && r) return t(String(r));
  return r && String(r).trim() ? String(r) : t("(blank)");
}
const hasAnswer = (q) => (q.format === "enumeration" ? q.items.length >= 2 : !!String(q.answer || "").trim());
const correctText = (q) => (q.format === "enumeration" ? q.items.join("; ") : q.format === "trueFalse" ? t(q.answer) : q.answer);

/* ---------- simplified basic-mode generator for pasted text that is not a sample ---------- */
const NUMWORDS = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };
function splitSentences(text) {
  return text.replace(/\s+/g, " ").replace(/\b(Mr|Mrs|Ms|Dr|St|Jr|Sr|vs|etc|Inc|Gen|Sen|Prof|No|Fig)\./g, "$1\u0001")
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"“])/).map((s) => s.replace(/\u0001/g, ".").trim()).filter(Boolean);
}
function miniGenerate(text) {
  const sentences = splitSentences(text);
  const qs = [], skipped = [], seen = new Set();
  const terms = [], years = [];
  sentences.forEach((s, i) => {
    const words = s.split(/\s+/).length;
    const src = { sentenceIndex: i, sentence: s, rewritten: null };
    if (words < CONFIG.minWords) return skipped.push({ sentenceIndex: i, sentence: s, reason: "tooShort" });
    if (words > CONFIG.maxWords) return skipped.push({ sentenceIndex: i, sentence: s, reason: "tooLong" });
    if (/^(This|That|These|Those|It|They|He|She)\b/.test(s)) return skipped.push({ sentenceIndex: i, sentence: s, reason: "pointsBack" });
    if (/\b(not|never|no)\b/i.test(s) && /^However/.test(s)) return skipped.push({ sentenceIndex: i, sentence: s, reason: "lowScore" });
    let m, q = null;
    if ((m = s.match(/^(.+?)\s+\(([A-Z]{2,})\)/))) {
      q = { format: "objective", prompt: `What does ${m[2]} stand for?`, answer: m[1].replace(/^(The|A|An)\s+/, ""), rule: "acronym", score: 0.9, kind: "phrase" };
    } else if ((m = s.match(/^(?:The\s+)?(.+?)\s+(?:is|are)\s+called\s+([^,.;]+)\.$/i))) {
      q = { format: "objective", prompt: `What is the ${m[1].replace(/^the\s+/i, "")} called?`, answer: m[2].trim(), rule: "called", score: 0.95, kind: "term" };
    } else if ((m = s.match(/^(?:The\s+)?(.+?)\s+(?:is|was)\s+(?:also\s+)?known\s+as\s+([^,.;]+)\.$/i))) {
      q = { format: "objective", prompt: `What is the ${m[1].replace(/^the\s+/i, "")} known as?`, answer: m[2].trim(), rule: "called", score: 0.9, kind: "term" };
    } else if ((m = s.match(/^The\s+(two|three|four|five|six|seven)\s+(.+?)\s+(?:are|were)\s+(.+)\.$/i))) {
      const items = m[3].split(/,\s*(?:and\s+)?|\s+and\s+/).map((x) => x.replace(/^(the|a|an)\s+/i, "").trim()).filter(Boolean);
      if (items.length === NUMWORDS[m[1].toLowerCase()]) q = { format: "enumeration", prompt: `Enumerate the ${m[1].toLowerCase()} ${m[2]}.`, items, answer: items.join("; "), rule: "enumeration", score: 0.8 };
    } else if ((m = s.match(/^([A-Z][a-zé]+(?:\s[A-Z][a-zé]+)+)\s+(wrote|founded|became|discovered|invented|led|created|built|signed)\s+(.+)\.$/))) {
      q = { format: "objective", prompt: `Who ${m[2]} ${m[3]}?`, answer: m[1], rule: "who", score: 0.85, kind: "person" };
    } else if ((m = s.match(/^(?:An?\s+|The\s+)?([A-Za-z][\w\- ]{1,40}?)\s+(is|are|was|were)\s+(an?|the)\s+(.+)\.$/))) {
      q = { format: "objective", prompt: `What term refers to ${m[3]} ${m[4]}?`, answer: m[1].trim(), rule: "definition", score: 1, kind: "term" };
    } else if ((m = s.match(/\b(1[5-9]\d\d|20\d\d)\b/))) {
      q = { format: "objective", prompt: s.replace(m[1], "_____"), answer: m[1], rule: "year", score: 0.7, kind: "year" };
    }
    if (!q) return skipped.push({ sentenceIndex: i, sentence: s, reason: "noRuleMatched" });
    const key = normalize(q.answer);
    if (seen.has(key)) return skipped.push({ sentenceIndex: i, sentence: s, reason: "duplicateAnswer" });
    seen.add(key); q.source = src; q.acceptedAnswers = [q.answer];
    if (q.kind === "term") terms.push(q.answer); if (q.kind === "year") years.push(+q.answer);
    qs.push(q);
  });
  qs.forEach((q) => {
    q.options = [];
    if (q.kind === "term") q.options = terms.filter((t) => t !== q.answer).slice(0, 3);
    if (q.kind === "year") q.options = [-2, 3, -5, 6].map((o) => String(+q.answer + o)).slice(0, 3);
    q.canBeMultipleChoice = q.format === "objective" && q.options.length >= 3;
    if (q.format === "objective" && !q.canBeMultipleChoice) q.notes = ["fewer than 3 wrong options: runs as identification"];
    delete q.kind;
  });
  return { questions: qs, skipped };
}

const SKIP_REASONS = {
  tooShort: "Too short to make a question", tooLong: "Too long (over 40 words)", pointsBack: "Points back to an earlier sentence",
  duplicateAnswer: "Same answer as another question", lowScore: "Scored too low", noRuleMatched: "No rule matched",
};
const RULE_LABEL = { definition: "Definition", keyTerm: "Key term", called: "“Called”", alsoKnownAs: "Also known as", enumeration: "List", date: "Date", who: "Who", year: "Year", yearQuestion: "Year", number: "Number", trueFalse: "True or false", acronym: "Acronym" };

/* ---------- seed data ---------- */
function fromGenerated(g, status) {
  return {
    id: uid("q"), format: g.format, prompt: g.prompt, answer: g.answer, acceptedAnswers: g.format === "objective" ? (g.acceptedAnswers || [g.answer]).filter((a) => a !== g.answer) : [],
    wrongOptions: (g.options || []).slice(0, 3), items: g.items || [], explanation: "", checkExplanation: false,
    status, origin: "basic", rule: g.rule, score: g.score, source: g.source ? g.source.sentence : "", createdAt: Date.now(),
  };
}
function manual(o) { return { id: uid("q"), acceptedAnswers: [], wrongOptions: [], items: [], explanation: "", checkExplanation: false, status: "ready", origin: "manual", rule: null, score: null, source: "", createdAt: Date.now(), ...o }; }
function seed() {
  const s = seedBase();
  const [hb, bb, ib] = s.banks;
  s.attempts = [fakeAttempt(hb, 1, 20, 6, "exam"), fakeAttempt(ib, 1, 18, 2, "practice"), fakeAttempt(bb, 2, 19, 3, "practice"), fakeAttempt(hb, 5, 17, 5, "practice")];
  return s;
}
function seedBase() {
  const bio = SAMPLES.biology.questions.map((g, i) => fromGenerated(g, i < 4 ? "ready" : "draft"));
  bio[0].explanation = "Photosynthesis happens in the chloroplasts and turns light energy into glucose.";
  const hist = SAMPLES.history.questions.map((g) => fromGenerated(g, "ready"));
  hist.push(manual({ format: "objective", prompt: "Who founded the Katipunan in 1892?", answer: "Andres Bonifacio", acceptedAnswers: ["Bonifacio", "Andrés Bonifacio"], wrongOptions: ["Emilio Aguinaldo", "José Rizal", "Apolinario Mabini"], explanation: "Bonifacio founded the Katipunan in Tondo, Manila, after Rizal's arrest." }));
  hist.push(manual({ format: "trueFalse", prompt: "Noli Me Tangere was published in 1887.", answer: "True" }));
  hist.push(manual({ format: "objective", prompt: "What is the capital of the Philippines?", answer: "Manila", wrongOptions: ["Quezon City", "Cebu City", "Davao City"] }));
  const it = SAMPLES.it.questions.map((g, i) => fromGenerated(g, i < 3 ? "ready" : "draft"));
  return {
    user: null,
    banks: [
      { id: "b_hist", hue: 0, name: "Philippine History", createdAt: Date.now() - 864e5 * 6, questions: hist, share: { code: "R8TN3WQD", since: Date.now() - 864e5 * 27, copies: 4 } },
      { id: "b_bio", hue: 2, name: "Biology: Cells and Plants", createdAt: Date.now() - 864e5 * 3, questions: bio },
      { id: "b_it", hue: 3, name: "IT Fundamentals", createdAt: Date.now() - 864e5, questions: it },
    ],
    attempts: [],
    /* Banks other users have shared. In the real app these live on the server and are looked up by code. */
    others: [{
      code: "K7QX4M2P", owner: "Marco", name: "Earth Science Quarter 2", sharedAt: Date.now() - 864e5 * 2,
      questions: [
        manual({ format: "objective", prompt: "What layer of the Earth lies directly beneath the crust?", answer: "mantle", wrongOptions: ["outer core", "inner core", "lithosphere"], explanation: "The mantle is about 2,900 km thick and lies between the crust and the outer core." }),
        manual({ format: "objective", prompt: "What scale measures the energy released by an earthquake?", answer: "moment magnitude scale", acceptedAnswers: ["magnitude scale", "Richter scale"], wrongOptions: ["Mercalli scale", "Beaufort scale", "Mohs scale"] }),
        manual({ format: "trueFalse", prompt: "PHIVOLCS monitors volcanoes and earthquakes in the Philippines.", answer: "True" }),
        manual({ format: "enumeration", prompt: "Enumerate the three types of plate boundaries.", items: ["convergent", "divergent", "transform"], answer: "convergent; divergent; transform" }),
        manual({ format: "objective", prompt: "What is the name of the long chain of volcanoes around the Pacific Ocean?", answer: "Ring of Fire", acceptedAnswers: ["Pacific Ring of Fire"], wrongOptions: ["Mid-Atlantic Ridge", "Great Rift Valley", "Andes Belt"] }),
      ],
    }],
  };
}
function loadState() { try { const s = JSON.parse(localStorage.getItem(STORE_KEY)); if (s && s.banks && s.others) return s; } catch (e) {} return seed(); }
function saveState(s) { try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch (e) {} }

/* ---------- voice (platform dictation + tts, browser speechSynthesis as fallback) ---------- */
const voice = { dictation: null, tts: null, ready: false, listeners: new Set() };
(async () => {
  try { if (window.claude && window.claude.use) { const [d, t] = await Promise.all([window.claude.use("dictation"), window.claude.use("tts")]); voice.dictation = d; voice.tts = t; } } catch (e) {}
  voice.ready = true; voice.listeners.forEach((f) => f());
})();
function useVoice() { const [, set] = useState(0); useEffect(() => { const f = () => set((x) => x + 1); voice.listeners.add(f); return () => voice.listeners.delete(f); }, []); return voice; }
const canSpeak = () => !!(voice.tts || window.speechSynthesis);
const canListen = () => !!voice.dictation;
function speakText(text) {
  if (voice.tts) return voice.tts.speak(text, { language: "en" }).catch(() => {});
  if (window.speechSynthesis) { window.speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = "en-PH"; window.speechSynthesis.speak(u); }
}
function stopSpeaking() { try { voice.tts && voice.tts.stop(); } catch (e) {} try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) {} }
function spokenQuestion(item) {
  const q = item.q; let t = q.prompt.replace(/_{3,}/g, "blank");
  if (item.runAs === "multipleChoice") t += ". " + item.choices.map((c, i) => `${"ABCD"[i]}: ${c}`).join(". ");
  if (item.runAs === "trueFalse") t += ". True or false?";
  if (item.runAs === "enumeration") t += `. Give ${q.items.length} answers.`;
  return t;
}

/* ---------- small UI pieces ---------- */
function Pill({ tone = "neutral", children }) { return <span className={"pill pill-" + tone}>{children}</span>; }
function formatLabel(q) {
  if (q.format === "enumeration") return t("Enumeration");
  if (q.format === "trueFalse") return t("True or false");
  return t(q.wrongOptions.filter(Boolean).length >= 3 ? "Objective · MC or ID" : "Objective · ID only");
}
function Field({ label, hint, children, id }) {
  return <div className="field"><label htmlFor={id}>{label}</label>{children}{hint && <div className="hint">{hint}</div>}</div>;
}
function Confirm({ text, confirmLabel, onYes, onNo }) {
  return <div className="confirm" role="alertdialog"><span>{text}</span><div className="row"><button className="btn danger sm" onClick={onYes}>{confirmLabel || t("Delete")}</button><button className="btn ghost sm" onClick={onNo}>{t("Cancel")}</button></div></div>;
}
function Toast({ msg }) { return msg ? <div className="toast" role="status">{msg}</div> : null; }

/* ---------- shared visual helpers ---------- */
const HUE_NAMES = ["yellow", "pink", "green", "blue", "orange"];
const hueOf = (b) => (b && b.hue != null ? b.hue : 0);
const DAY = 864e5;
const dayKey = (t) => { const d = new Date(t); return d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate(); };
const reduceMotion = () => { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };
function streakOf(attempts) {
  const days = new Set(attempts.map((a) => dayKey(a.finishedAt)));
  let n = 0, t = Date.now(); const today = days.has(dayKey(t));
  if (!today) t -= DAY;
  while (days.has(dayKey(t))) { n++; t -= DAY; }
  return { n, today };
}
function bestPct(attempts, bankId) { const xs = attempts.filter((a) => a.bankId === bankId).map((a) => pct(a.score, a.items.length)); return xs.length ? Math.max(...xs) : null; }
function ago(when) { const d = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(when).setHours(0, 0, 0, 0)) / DAY); return d <= 0 ? t("today") : d === 1 ? t("yesterday") : t("{n} days ago", { n: d }); }
function Ring({ value, size = 56, stroke = 6, label, children }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, v = value == null ? 0 : Math.max(0, Math.min(100, value));
  return (
    <svg className="ring" width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" className="ring-track" strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} transform={`rotate(-90 ${size / 2} ${size / 2})`} className="ring-val" />
      {children || <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" className="ring-text">{value == null ? "–" : value + "%"}</text>}
    </svg>
  );
}
const Flame = ({ lit }) => <svg viewBox="0 0 24 24" className={"flame" + (lit ? " lit" : "")} aria-hidden="true"><path d="M12 2c1 3.5-1.5 5-1.5 7.5 0 1.4 1 2.5 2.2 2.5 1.5 0 2.3-1.2 2.3-2.8 2 1.6 3.5 4 3.5 6.6C18.5 19.6 15.6 22 12 22s-6.5-2.4-6.5-6.2C5.5 10.5 10.5 8 12 2z" fill="currentColor" /></svg>;
const Check = () => <svg viewBox="0 0 24 24" className="ico check-draw" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const Cross = () => <svg viewBox="0 0 24 24" className="ico" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>;

/* ---------- auth ---------- */
/* Desktop (wider than 720px): two columns with the log in / sign up form on the page.
   Phones: a start page with one "Log in or sign up" button stuck to the bottom of the screen (none in the header); it opens the same form, on the Log in tab, in a panel that slides up from the bottom. The form's tabs switch to Sign up (Gab, 2 December 2026).
   The share-code box is on the page in both, so guests never need the form. */
const PHONE = "(max-width: 720px)";
function useMedia(q) {
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => { const mq = window.matchMedia(q), f = () => setM(mq.matches); f(); mq.addEventListener("change", f); return () => mq.removeEventListener("change", f); }, [q]);
  return m;
}
const PROTO_NOTE = "Prototype: nothing leaves your browser. Any email and an 8+ character password will log you in.";
function Auth({ onAuth, onGuest, start }) {
  const phone = useMedia(PHONE);
  const [mode, setMode] = useState(start || "login");
  const [sheet, setSheet] = useState(!!start); /* phones only: is the panel open */
  useEffect(() => { if (!phone) setSheet(false); }, [phone]);
  const openAs = (m) => { setMode(m); setSheet(true); };
  if (!phone) return (
    <div className="auth">
      <div className="auth-side">
        <div className="brand big"><Logo /> SmartMock</div>
        <h1 className="hero-title">Turn your notes into a <mark className="hl hue-0">mock exam</mark>.</h1>
        <p className="lede">Write questions or let SmartMock draft them from your notes, a web page or a file. Then test yourself by typing or by voice, and see exactly what to review.</p>
        <CardStack />
      </div>
      <div className="auth-col">
        <AuthForm mode={mode} setMode={setMode} onAuth={onAuth} head={<h2 className="auth-title">{mode === "login" ? "Welcome back" : "Make your account"}</h2>} />
        <GuestBox onGuest={onGuest} />
        <div className="proto-note">{PROTO_NOTE}</div>
      </div>
    </div>
  );
  return (
    <div className="landing">
      <header className="top land-top"><div className="top-in">
        <span className="brand"><Logo /> <span className="brand-word">SmartMock</span></span>
      </div></header>
      <main className="auth auth-phone">
        <div className="auth-main">
          <h1 className="hero-title">Turn your notes into a <mark className="hl hue-0">mock exam</mark>.</h1>
          <p className="lede">Write questions or let SmartMock draft them from your notes, a web page or a file. Then test yourself by typing or by voice, and see exactly what to review.</p>
        </div>
        <FitStack />
        <GuestBox onGuest={onGuest} />
      </main>
      {/* Sticks to the bottom of the screen; hidden while a share code is being typed or is in the field, so it never covers the field or Open test. */}
      <div className="land-foot">
        <button className="btn primary big wide hero-cta" onClick={() => openAs("login")} aria-haspopup="dialog">Log in or sign up</button>
      </div>
      {sheet && <AuthSheet mode={mode} setMode={setMode} onClose={() => setSheet(false)} onAuth={onAuth} />}
    </div>
  );
}
/* The log in / sign up form, used on the desktop page and inside the phone panel. */
function AuthForm({ mode, setMode, onAuth, head, children }) {
  const demo = { name: "", email: "student@example.com", password: "demo1234", birthdate: "" };
  const blank = { name: "", email: "", password: "", birthdate: "" };
  const [f, setF] = useState(mode === "login" ? demo : blank);
  const [err, setErr] = useState("");
  const switchTo = (m) => { if (m === mode) return; setMode(m); setErr(""); setF(m === "login" ? demo : blank); };
  const up = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = (e) => {
    e.preventDefault(); setErr("");
    if (mode === "signup" && !f.name.trim()) return setErr("Enter your name."); /* checks run in the order of the fields */
    if (!/^\S+@\S+\.\S+$/.test(f.email)) return setErr("Enter a valid email address.");
    if (f.password.length < 8) return setErr("Use a password with at least 8 characters.");
    if (mode === "signup") {
      if (!f.birthdate) return setErr("Enter your birthdate.");
      const a = ageOn(f.birthdate);
      if (isNaN(a) || a > 120 || new Date(f.birthdate) > new Date()) return setErr("Enter a real birthdate.");
      if (a < CONFIG.minAge) return setErr(`You need to be at least ${CONFIG.minAge} years old to use SmartMock.`);
      return onAuth({ name: f.name.trim(), email: f.email, birthdate: f.birthdate });
    }
    onAuth({ name: "Ana Reyes", email: f.email, birthdate: "2008-06-12" });
  };
  return (
    <form className="auth-card" onSubmit={submit} noValidate>
      {head}
      <div className="seg" role="tablist" aria-label="Log in or sign up">
        <button type="button" role="tab" aria-selected={mode === "login"} className={mode === "login" ? "on" : ""} onClick={() => switchTo("login")}>Log in</button>
        <button type="button" role="tab" aria-selected={mode === "signup"} className={mode === "signup" ? "on" : ""} onClick={() => switchTo("signup")}>Sign up</button>
      </div>
      {mode === "signup" && <Field label="Name" id="su-name"><input id="su-name" value={f.name} onChange={up("name")} autoComplete="name" /></Field>}
      <Field label="Email" id="au-email"><input id="au-email" type="email" value={f.email} onChange={up("email")} autoComplete="email" /></Field>
      <Field label="Password" id="au-pass" hint={mode === "signup" ? "At least 8 characters." : null}><input id="au-pass" type="password" value={f.password} onChange={up("password")} autoComplete={mode === "signup" ? "new-password" : "current-password"} /></Field>
      {mode === "signup" && <Field label="Birthdate" id="su-birth" hint={`You must be ${CONFIG.minAge} or older. Students under 18 are welcome.`}><input id="su-birth" type="date" value={f.birthdate} onChange={up("birthdate")} max={new Date().toISOString().slice(0, 10)} /></Field>}
      {err && <div className="error" role="alert">{err}</div>}
      <button className="btn primary wide big" type="submit">{mode === "login" ? "Log in" : "Create account"}</button>
      {children}
    </form>
  );
}
/* Phones: the form in a native modal dialog that slides up from the bottom. */
function AuthSheet({ mode, setMode, onClose, onAuth }) {
  const ref = useRef(null), downOnBackdrop = useRef(false);
  useEffect(() => {
    const d = ref.current, back = document.activeElement, html = document.documentElement, overflow = html.style.overflow;
    html.style.overflow = "hidden"; /* the page behind doesn't scroll while the panel is open */
    d.showModal();
    /* Focus the title, not a field, so the on-screen keyboard doesn't pop up and cover the panel as it opens. */
    d.querySelector(".dlg-title").focus();
    return () => { if (d.open) d.close(); html.style.overflow = overflow; if (back && back.isConnected) back.focus(); };
  }, []);
  return (
    /* Escape fires the dialog's close event. A tap outside the panel closes it, but only if the press also started outside, so dragging out of a field doesn't. */
    <dialog ref={ref} className="auth-dialog" aria-labelledby="dlg-title" onClose={onClose}
      onPointerDown={(e) => { downOnBackdrop.current = e.target === ref.current; }}
      onClick={(e) => { if (downOnBackdrop.current && e.target === ref.current) onClose(); }}>
      <AuthForm mode={mode} setMode={setMode} onAuth={onAuth} head={<>
        <div className="dlg-grab" aria-hidden="true" />
        <div className="dlg-head">
          <h2 id="dlg-title" className="dlg-title" tabIndex={-1}>{mode === "login" ? "Welcome back" : "Make your account"}</h2>
          <button type="button" className="dlg-x" onClick={onClose} aria-label="Close"><Cross /></button>
        </div>
      </>}>
        <div className="proto-note">{mode === "login" ? "Prototype: nothing leaves your browser. The demo login is filled in, or use any email and an 8+ character password." : "Prototype: nothing leaves your browser. Any email and an 8+ character password will do."}</div>
      </AuthForm>
    </dialog>
  );
}
/* Phones: the demo cards sit between the title and the share-code box and take whatever height is left, scaled down to fit, so the whole start page shows without scrolling. */
function FitStack() {
  const ref = useRef(null);
  const [s, setS] = useState(1);
  useEffect(() => {
    const el = ref.current, W = 430, H = 320; /* the stack is 400 x 300; these leave room for the tilted back cards */
    const fit = () => { const r = el.getBoundingClientRect(); setS(Math.min(1, r.height / H, r.width / W)); };
    fit(); const ro = new ResizeObserver(fit); ro.observe(el); return () => ro.disconnect();
  }, []);
  return <div className="stack-fit" ref={ref} style={{ "--s": s }}><CardStack /></div>;
}
function CardStack() {
  const [pick, setPick] = useState(reduceMotion() ? 1 : -1);
  useEffect(() => {
    if (reduceMotion()) return;
    const seq = [-1, 2, 1, 1, 1]; let k = 0;
    const t = setInterval(() => { k = (k + 1) % seq.length; setPick(seq[k]); }, 1000);
    return () => clearInterval(t);
  }, []);
  const opts = ["Andres Bonifacio", "Emilio Aguinaldo", "José Rizal", "Apolinario Mabini"];
  return (
    <div className="stack-demo" aria-hidden="true">
      <div className="demo-card back2 hue-2"><span className="demo-tag">Biology</span></div>
      <div className="demo-card back1 hue-3"><span className="demo-tag">Databases</span></div>
      <div className="demo-card front">
        <div className="demo-head"><span className="demo-tag hue-0">Philippine History</span><span className="num muted small">3 / 10</span></div>
        <div className="demo-q">Who became the first President of the Philippines in 1899?</div>
        <div className="demo-opts">{opts.map((o, i) => <div key={i} className={"demo-opt" + (pick === i ? (i === 1 ? " right" : " sel") : "")}><span className="bubble">{"ABCD"[i]}</span>{o}</div>)}</div>
        <div className={"demo-cheer" + (pick === 1 ? " on" : "")}>Tama! +1</div>
      </div>
    </div>
  );
}
function NavIcon({ name }) {
  const paths = {
    home: <><path d="M3.5 11 12 4l8.5 7" /><path d="M6 9.5V20h12V9.5" /><path d="M10 20v-5.5h4V20" /></>,
    banks: <><path d="M12 3.5 3 8l9 4.5L21 8z" /><path d="m3 12 9 4.5 9-4.5" /><path d="m3 16 9 4.5 9-4.5" /></>,
    results: <><path d="M4 20h16" /><path d="M7 16.5V11" /><path d="M12 16.5V6" /><path d="M17 16.5v-3.5" /></>,
    play: <path d="M8 5.2v13.6a.6.6 0 0 0 .9.5l10.6-6.8a.6.6 0 0 0 0-1L8.9 4.7a.6.6 0 0 0-.9.5z" fill="currentColor" />,
  };
  return <svg className="nav-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
function DraftBadge({ n }) { return n > 0 ? <span className="nav-badge">{n}<span className="sr">{t(" drafts to review")}</span></span> : null; }
function Logo() {
  return <svg className="logo" viewBox="0 0 32 32" aria-hidden="true"><rect x="2" y="2" width="28" height="28" rx="9" fill="var(--ink)" /><circle cx="11" cy="12" r="3.2" fill="var(--hl-0)" /><circle cx="21" cy="12" r="3" fill="none" stroke="var(--bg)" strokeWidth="2" /><circle cx="11" cy="21" r="3" fill="none" stroke="var(--bg)" strokeWidth="2" /><circle cx="21" cy="21" r="3.2" fill="var(--hl-1)" /></svg>;
}

/* ---------- home ---------- */
function Home({ state, go, startQuick, startTest }) {
  const first = state.user.name.split(" ")[0];
  const h = new Date().getHours();
  const greet = h < 12 ? "Magandang umaga" : h < 18 ? "Magandang hapon" : "Magandang gabi";
  const st = streakOf(state.attempts);
  const week = state.attempts.filter((a) => a.finishedAt >= Date.now() - 7 * DAY);
  const answered = week.reduce((s, a) => s + a.items.length, 0);
  const recent = state.attempts.slice(0, 5);
  const avg = recent.length ? Math.round(recent.reduce((s, a) => s + pct(a.score, a.items.length), 0) / recent.length) : null;
  const drafts = state.banks.reduce((s, b) => s + b.questions.filter((q) => q.status === "draft").length, 0);
  const anyReady = state.banks.some((b) => b.questions.some((q) => q.status === "ready"));
  const draftBank = state.banks.find((b) => b.questions.some((q) => q.status === "draft"));
  const last = state.attempts[0];
  const lastBank = (last && state.banks.find((b) => b.id === last.bankId && b.questions.some((q) => q.status === "ready"))) || state.banks.find((b) => b.questions.some((q) => q.status === "ready"));
  const days = Array.from({ length: 7 }, (_, i) => {
    const t = Date.now() - (6 - i) * DAY, k = dayKey(t);
    const n = state.attempts.filter((a) => dayKey(a.finishedAt) === k).reduce((s, a) => s + a.items.length, 0);
    return { n, label: new Date(t).toLocaleDateString(locale(), { weekday: "short" }) };
  });
  const maxN = Math.max(10, ...days.map((d) => d.n));
  return (
    <div className="page home">
      <section className="hello">
        <div className="hello-text">
          <div className="eyebrow">{new Date().toLocaleDateString(locale(), { weekday: "long", month: "long", day: "numeric" })}</div>
          <h1>{greet}, {first}.</h1>
          <p className="sub">{st.today ? t("You've studied today. Keep the streak alive tomorrow.") : st.n ? t("Take one test today to make it a {n}-day streak.", { n: st.n + 1 }) : t("Take a quick test to start a streak.")}</p>
        </div>
        {anyReady ? (
          <button className={"start-cta" + (st.today ? "" : " nudge")} onClick={startTest}>
            <span className="start-cta-ico"><NavIcon name="play" /></span>
            <span className="start-cta-text"><b>{t("Start a test")}</b><span>{t("Pick a bank, Practice or Exam, and how many questions")}</span></span>
          </button>
        ) : (
          <button className="start-cta" onClick={() => go({ view: "banks" })}>
            <span className="start-cta-ico"><NavIcon name="banks" /></span>
            <span className="start-cta-text"><b>{t("Start a test")}</b><span>{t("First add a few Ready questions to a bank")}</span></span>
          </button>
        )}
      </section>
      <section className="tiles">
        <div className={"tile tile-streak" + (st.today ? " lit" : "")}><Flame lit={st.today} /><div><div className="tile-num num">{st.n}</div><div className="tile-label">{t("day streak")}</div></div></div>
        <div className="tile"><div className="tile-num num">{answered}</div><div className="tile-label">{t("questions answered in the last 7 days")}</div></div>
        <div className="tile"><div className="tile-num num">{avg == null ? "–" : avg + "%"}</div><div className="tile-label">{t("average of your last {n} tests", { n: recent.length || 5 })}</div></div>
        <button className="tile tile-btn" disabled={!drafts} onClick={() => draftBank && go({ view: "bank", bankId: draftBank.id, filter: "draft" })}>
          <div className="tile-num num">{drafts}</div><div className="tile-label">{t(drafts ? "drafts waiting for review →" : "drafts to review")}</div>
        </button>
      </section>
      <div className="home-grid">
        {lastBank ? (
          <section className={"continue hue-" + hueOf(lastBank)}>
            <div className="eyebrow">{t(last && last.bankId === lastBank.id ? "Pick up where you left off" : "Start here")}</div>
            <h2>{lastBank.name}</h2>
            <p>{last && last.bankId === lastBank.id ? t("Last test {ago}: {p}%. Best so far: {b}%.", { ago: ago(last.finishedAt), p: pct(last.score, last.items.length), b: bestPct(state.attempts, lastBank.id) }) : t("{n} questions ready.", { n: lastBank.questions.filter((q) => q.status === "ready").length })}</p>
            <div className="row wrap">
              <button className="btn ink big" onClick={() => startQuick(lastBank)}>{t("Quick practice · up to 10")}</button>
              <button className="btn ghost-ink" onClick={() => go({ view: "setup", bankId: lastBank.id })}>{t("Choose settings")}</button>
            </div>
          </section>
        ) : (
          <section className="continue hue-0"><div className="eyebrow">{t("Start here")}</div><h2>{t("Make your first bank")}</h2><p>{t("Write a few questions or paste your notes, and SmartMock drafts them for you.")}</p><div><button className="btn ink big" onClick={() => go({ view: "banks" })}>{t("Go to banks")}</button></div></section>
        )}
        <section className="activity">
          <div className="section-head"><h3>{t("Last 7 days")}</h3><span className="muted small"><span className="num">{answered}</span> {t("answered")}</span></div>
          <div className="bars">
            {days.map((d, i) => (
              <div className={"bar-col" + (i === 6 ? " today" : "")} key={i}>
                <span className="bar-n num">{d.n || ""}</span>
                <div className="bar-track"><div className="bar" style={{ height: Math.max(d.n ? 6 : 0, (d.n / maxN) * 100) + "%" }} /></div>
                <span className="bar-day">{i === 6 ? t("Today") : d.label}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
      <section className="home-banks">
        <div className="section-head"><h2>{t("Your banks")}</h2><button className="btn sm" onClick={() => go({ view: "banks" })}>{t("Manage banks")}</button></div>
        <div className="mini-banks">
          {state.banks.map((b) => {
            const ready = b.questions.filter((q) => q.status === "ready").length, best = bestPct(state.attempts, b.id);
            return (
              <button className={"mini-bank hue-" + hueOf(b)} key={b.id} onClick={() => go({ view: "bank", bankId: b.id })}>
                <span className="mini-name">{b.name}</span>
                <span className="mini-foot"><span className="small"><span className="num">{ready}</span> {t("ready")}</span><Ring value={best} size={44} stroke={5} label={best == null ? t("No tests yet") : t("Best score {n}%", { n: best })} /></span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

/* ---------- banks list ---------- */
function Banks({ state, update, go, toast }) {
  const [name, setName] = useState("");
  const [renaming, setRenaming] = useState(null);
  const [renameVal, setRenameVal] = useState("");
  const [deleting, setDeleting] = useState(null);
  const create = (e) => { e.preventDefault(); const n = name.trim(); if (!n) return; const b = { id: uid("b"), hue: state.banks.length % 5, name: n, createdAt: Date.now(), questions: [] }; update((s) => ({ ...s, banks: [b, ...s.banks] })); setName(""); toast(t("Bank created")); go({ view: "bank", bankId: b.id }); };
  return (
    <div className="page">
      <div className="page-head"><div><h1>{t("Question banks")}</h1><p className="sub">{t("One bank per subject or exam. Only questions marked Ready go into tests.")}</p></div></div>
      <div className="bank-tools">
        <form className="new-bank" onSubmit={create}>
          <label htmlFor="nb-name">{t("New bank")}</label>
          <div className="row"><input id="nb-name" placeholder={t("e.g. Earth Science quarter 2")} value={name} onChange={(e) => setName(e.target.value)} />
            <button className="btn primary" disabled={!name.trim()}>{t("Create")}</button></div>
        </form>
        <OpenShared go={go} />
      </div>
      <div className="bank-grid">
        {state.banks.map((b, idx) => {
          const ready = b.questions.filter((q) => q.status === "ready").length, drafts = b.questions.length - ready, best = bestPct(state.attempts, b.id);
          return (
            <div className={"bank-card hue-" + hueOf(b)} key={b.id} style={{ "--i": idx }}>
              <div className="bank-tab">
                {renaming === b.id ? (
                  <form className="row rename" onSubmit={(e) => { e.preventDefault(); if (!renameVal.trim()) return; update((s) => ({ ...s, banks: s.banks.map((x) => (x.id === b.id ? { ...x, name: renameVal.trim() } : x)) })); setRenaming(null); toast(t("Bank renamed")); }}>
                    <input id={"rn-" + b.id} aria-label={t("Bank name")} value={renameVal} onChange={(e) => setRenameVal(e.target.value)} autoFocus />
                    <button className="btn ink sm">{t("Save")}</button><button type="button" className="btn ghost-ink sm" onClick={() => setRenaming(null)}>{t("Cancel")}</button>
                  </form>
                ) : (
                  <button className="bank-title" onClick={() => go({ view: "bank", bankId: b.id })}>{b.name}</button>
                )}
                <Ring value={best} size={52} stroke={5} label={best == null ? t("No tests yet") : t("Best score {n}%", { n: best })} />
              </div>
              <div className="bank-body">
                <div className="bank-stats">
                  <span><b className="num">{ready}</b> {t("ready")}</span>
                  <span className={drafts ? "warn-text" : "muted"}><b className="num">{drafts}</b> {t(drafts === 1 ? "draft" : "drafts")}</span>
                  {liveShare(b) && <Pill tone="accent">{t("Shared by code")}</Pill>}
                  {b.copiedFrom && <Pill tone="quiet">{t("Copy of {owner}'s bank", { owner: b.copiedFrom.owner })}</Pill>}
                </div>
                {deleting === b.id ? (
                  <Confirm text={t("Delete “{name}” and its {n} questions?", { name: b.name, n: b.questions.length })} onYes={() => { update((s) => ({ ...s, banks: s.banks.filter((x) => x.id !== b.id) })); setDeleting(null); toast(t("Bank deleted")); }} onNo={() => setDeleting(null)} />
                ) : (
                  <div className="row card-actions">
                    <button className="btn primary sm" disabled={!ready} onClick={() => go({ view: "setup", bankId: b.id })}>{t("Take a test")}</button>
                    <button className="btn sm" onClick={() => go({ view: "bank", bankId: b.id })}>{t("Open")}</button>
                    <span className="spacer" />
                    <button className="btn ghost sm" onClick={() => { setRenaming(b.id); setRenameVal(b.name); }}>{t("Rename")}</button>
                    <button className="btn ghost sm danger-text" onClick={() => setDeleting(b.id)}>{t("Delete")}</button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
        {!state.banks.length && <div className="empty">{t("No banks yet. Name one above to start.")}</div>}
      </div>
    </div>
  );
}

/* ---------- bank detail ---------- */
function BankView({ bank, update, go, toast, initialTab, initialFilter }) {
  const [tab, setTab] = useState(initialTab || "questions");
  const [sharing, setSharing] = useState(false);
  const [filter, setFilter] = useState(initialFilter || "all");
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState(() => new Set());
  const [bulkDel, setBulkDel] = useState(false);
  const selectBtn = useRef(null), allBox = useRef(null);
  const setQs = (fn) => update((s) => ({ ...s, banks: s.banks.map((b) => (b.id === bank.id ? { ...b, questions: fn(b.questions) } : b)) }));
  const ready = bank.questions.filter((q) => q.status === "ready").length, drafts = bank.questions.length - ready;
  const shown = bank.questions.filter((q) => filter === "all" || q.status === filter);
  /* bulk select (Gab, 7 December 2026): picks only ever come from the cards on screen */
  const pickedQs = shown.filter((q) => picked.has(q.id));
  const nPicked = pickedQs.length, allPicked = shown.length > 0 && nPicked === shown.length;
  const pickedDrafts = pickedQs.filter((q) => q.status === "draft"), pickedCanReady = pickedDrafts.filter(hasAnswer).length;
  const togglePick = (id) => { setBulkDel(false); setPicked((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; }); };
  const pickAll = () => { setBulkDel(false); setPicked(allPicked ? new Set() : new Set(shown.map((q) => q.id))); };
  const startSelect = () => { setSelecting(true); setPicked(new Set()); setBulkDel(false); setDeleting(null); };
  const endSelect = () => { setSelecting(false); setPicked(new Set()); setBulkDel(false); setTimeout(() => selectBtn.current && selectBtn.current.focus(), 0); };
  const changeFilter = (k) => { setFilter(k); setPicked(new Set()); setBulkDel(false); };
  useEffect(() => { if (allBox.current) allBox.current.indeterminate = nPicked > 0 && !allPicked; }, [nPicked, allPicked, selecting]);
  useEffect(() => {
    if (!selecting) return;
    const onKey = (e) => { if (e.key === "Escape" && !e.defaultPrevented) { e.preventDefault(); bulkDel ? setBulkDel(false) : endSelect(); } };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }, [selecting, bulkDel]);
  useEffect(() => { if (selecting && tab !== "questions") endSelect(); }, [tab]);
  const bulkReady = () => {
    const ids = new Set(pickedDrafts.filter(hasAnswer).map((q) => q.id)), need = pickedDrafts.length - ids.size;
    setQs((l) => l.map((q) => (ids.has(q.id) ? { ...q, status: "ready" } : q)));
    setPicked(new Set());
    toast(t(ids.size === 1 ? "1 question marked Ready" : "{n} questions marked Ready", { n: ids.size }) + (need ? ". " + t(need === 1 ? "1 still needs an answer." : "{n} still need an answer.", { n: need }) : ""));
  };
  const bulkDelete = () => {
    const ids = new Set(pickedQs.map((q) => q.id)), n = ids.size;
    setQs((l) => l.filter((q) => !ids.has(q.id)));
    setBulkDel(false); setPicked(new Set());
    toast(n === 1 ? t("Question deleted") : t("{n} questions deleted", { n }));
    if (n === bank.questions.length) endSelect();
  };
  const cardBody = (q, box) => (
    <>
      <div className="qmeta">
        {box}
        <Pill tone={q.status === "draft" ? "warn" : "good"}>{t(q.status === "draft" ? "Draft" : "Ready")}</Pill>
        <Pill>{formatLabel(q)}</Pill>
        <Pill tone="quiet">{q.origin === "basic" ? `${t("Generated")} · ${RULE_LABEL[q.rule] || q.rule} · ${q.score != null ? q.score.toFixed(2) : ""}` : q.origin === "imported" ? `${t("Imported")} · ${q.importLabel || ""}` : t("Written by hand")}</Pill>
        {q.checkExplanation && <Pill tone="bad">{t("Check this explanation")}</Pill>}
        {(q.importFlags || []).map((f) => <Pill key={f} tone={f === "noAnswer" ? "bad" : "warn"}>{IMPORT_FLAG_PILL[f]}</Pill>)}
      </div>
      <div className="qprompt">{q.prompt}</div>
      <div className="qanswer">{hasAnswer(q) ? <><span className="lbl">{t("Answer")}</span> {correctText(q)}{q.acceptedAnswers.length > 0 && <span className="muted"> &middot; {t("also accepts")} {q.acceptedAnswers.join(", ")}</span>}</> : <span className="warn-strong">No answer yet</span>}</div>
      {q.format === "objective" && q.wrongOptions.length > 0 && <div className="qwrong"><span className="lbl">{t("Wrong options")}</span> {q.wrongOptions.join(" · ")}</div>}
      {q.source && <div className="excerpt">{q.source}</div>}
    </>
  );
  return (
    <div className="page">
      <button className="crumb" onClick={() => go({ view: "banks" })}>&larr; {t("All banks")}</button>
      <div className={"page-head bank-band hue-" + hueOf(bank)}>
        <div><div className="eyebrow">{t("Question bank")}</div><h1>{bank.name}</h1><p className="sub"><span className="num">{ready}</span> {t("ready")} &middot; <span className="num">{drafts}</span> {t(drafts === 1 ? "draft" : "drafts")}</p></div>
        <div className="row"><button className={"btn" + (sharing ? " on" : "")} aria-expanded={sharing} onClick={() => setSharing(!sharing)}><ShareIcon /> {t(liveShare(bank) ? "Shared" : "Share")}</button><button className="btn ink" disabled={!ready} onClick={() => go({ view: "setup", bankId: bank.id })}>{t("Take a test")}</button></div>
      </div>
      {sharing && <SharePanel bank={bank} ready={ready} update={update} toast={toast} onClose={() => setSharing(false)} />}
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === "questions"} className={tab === "questions" ? "on" : ""} onClick={() => setTab("questions")}>{t("Questions")}</button>
        <button role="tab" aria-selected={tab === "generate"} className={tab === "generate" ? "on" : ""} onClick={() => setTab("generate")}><span className="tab-long">{t("Generate drafts")}</span><span className="tab-short">{t("Generate")}</span></button>
        <button role="tab" aria-selected={tab === "import"} className={tab === "import" ? "on" : ""} onClick={() => setTab("import")}><span className="tab-long">{t("Import a test")}</span><span className="tab-short">{t("Import")}</span><span className="new-dot">New</span></button>
      </div>
      {tab === "generate" || tab === "import" ? (
        tab === "generate"
          ? <Generator onSave={(qs) => { setQs((list) => [...qs, ...list]); setTab("questions"); setFilter("draft"); toast(t("{n} drafts added. Review them, then mark them Ready.", { n: qs.length })); }} />
          : <Importer onSave={(qs) => { setQs((list) => [...qs, ...list]); setTab("questions"); setFilter("draft"); toast(t("{n} drafts added. Review them, then mark them Ready.", { n: qs.length })); }} />
      ) : (
        <>
          <div className="toolbar">
            <div className="seg small">
              {[["all", t("All"), bank.questions.length], ["draft", t("Drafts"), drafts], ["ready", t("Ready"), ready]].map(([k, l, n]) => (
                <button key={k} className={filter === k ? "on" : ""} aria-pressed={filter === k} onClick={() => changeFilter(k)}>{l} <span className="num muted">{n}</span></button>
              ))}
            </div>
            <span className="spacer" />
            {!selecting && drafts > 0 && <button className="btn sm" onClick={() => { const need = bank.questions.filter((q) => q.status === "draft" && !hasAnswer(q)).length; setQs((l) => l.map((q) => (hasAnswer(q) ? { ...q, status: "ready" } : q))); toast(t("{n} drafts marked Ready", { n: drafts - need }) + (need ? ". " + t(need === 1 ? "1 still needs an answer." : "{n} still need an answer.", { n: need }) : "")); }}>{t("Mark all drafts ready")}</button>}
            {!selecting && bank.questions.length > 0 && <button ref={selectBtn} className="btn sm" disabled={!!editing} title={editing ? t("Save or cancel the question you're editing first") : undefined} onClick={startSelect}><SelectIcon /> {t("Select")}</button>}
            {!selecting && <button className="btn primary sm" onClick={() => setEditing("new")}>{t("Write a question")}</button>}
          </div>
          {selecting && (
            <div className={"bulk-bar" + (nPicked ? " has-picks" : "")} role="toolbar" aria-label={t("Selected questions")}>
              <label className="bulk-all">
                <input ref={allBox} type="checkbox" checked={allPicked} disabled={!shown.length} onChange={pickAll} />
                <span>{t("Select all")}</span>
              </label>
              <span className="bulk-count" aria-live="polite"><b className="num" key={nPicked}>{nPicked}</b> {t("selected")}{nPicked > 0 && !pickedCanReady && <span className="bulk-hint"> &middot; {t(pickedDrafts.length ? "Add the answers first" : "These are already Ready")}</span>}</span>
              <span className="spacer" />
              {bulkDel ? (
                <Confirm text={t(nPicked === 1 ? "Delete this question?" : "Delete {n} questions?", { n: nPicked })} confirmLabel={nPicked === 1 ? t("Delete") : t("Delete {n}", { n: nPicked })} onYes={bulkDelete} onNo={() => setBulkDel(false)} />
              ) : (
                <div className="row bulk-actions">
                  <button className="btn primary sm" disabled={!pickedCanReady} onClick={bulkReady}><CheckIcon /> {t("Mark ready")}{pickedCanReady > 0 && <span className="num bulk-n">{pickedCanReady}</span>}</button>
                  <button className="btn sm danger-text" disabled={!nPicked} onClick={() => setBulkDel(true)}><TrashIcon /> {t("Delete")}</button>
                  <button className="btn ghost sm" onClick={endSelect}>{t("Done")}</button>
                </div>
              )}
            </div>
          )}
          {editing === "new" && <QuestionEditor onCancel={() => setEditing(null)} onSave={(q) => { setQs((l) => [q, ...l]); setEditing(null); toast(t("Question added")); }} />}
          <div className="qlist">
            {shown.map((q) => editing === q.id ? (
              <QuestionEditor key={q.id} question={q} onCancel={() => setEditing(null)} onSave={(nq) => { setQs((l) => l.map((x) => (x.id === q.id ? nq : x))); setEditing(null); toast(t("Question saved")); }} />
            ) : (
              selecting ? (
              <label className={"qcard selectable" + (q.status === "draft" ? " is-draft" : "") + (picked.has(q.id) ? " picked" : "")} key={q.id} htmlFor={"sel-" + q.id}>
                {cardBody(q, <input type="checkbox" className="qcheck" id={"sel-" + q.id} checked={picked.has(q.id)} onChange={() => togglePick(q.id)} aria-label={t("Select") + ": " + q.prompt} />)}
              </label>
            ) : (
              <div className={"qcard pop-in" + (q.status === "draft" ? " is-draft" : "")} style={{ "--d": Math.min(shown.indexOf(q), 10) * 30 + "ms" }} key={q.id}>
                {cardBody(q)}
                {deleting === q.id ? (
                  <Confirm text={t("Delete this question?")} onYes={() => { setQs((l) => l.filter((x) => x.id !== q.id)); setDeleting(null); toast(t("Question deleted")); }} onNo={() => setDeleting(null)} />
                ) : (
                  <div className="row card-actions">
                    {q.status === "draft" && <button className="btn sm primary" disabled={!hasAnswer(q)} title={hasAnswer(q) ? undefined : "Add the answer first"} onClick={() => setQs((l) => l.map((x) => (x.id === q.id ? { ...x, status: "ready" } : x)))}>{t("Mark ready")}</button>}
                    {q.status === "draft" && !hasAnswer(q) && <span className="small warn-strong">Add the answer first</span>}
                    {q.status === "ready" && <button className="btn ghost sm" onClick={() => setQs((l) => l.map((x) => (x.id === q.id ? { ...x, status: "draft" } : x)))}>{t("Back to draft")}</button>}
                    <button className="btn sm" onClick={() => setEditing(q.id)}>{t("Edit")}</button>
                    <span className="spacer" />
                    <button className="btn ghost sm danger-text" onClick={() => setDeleting(q.id)}>{t("Delete")}</button>
                  </div>
                )}
              </div>
            )))}
            {!shown.length && <div className="empty">{t(bank.questions.length ? "Nothing in this filter." : "No questions yet. Write one, open Generate drafts to make them from your notes, or Import a test you already have.")}</div>}
          </div>
        </>
      )}
    </div>
  );
}

function QuestionEditor({ question, onSave, onCancel }) {
  const blank = { format: "objective", prompt: "", answer: "", acceptedAnswers: [], wrongOptions: ["", "", ""], items: ["", "", ""], explanation: "" };
  const init = question ? { ...question, wrongOptions: [...question.wrongOptions, "", "", ""].slice(0, 3), items: question.items.length ? question.items : ["", "", ""] } : blank;
  const [f, setF] = useState({ ...init, alts: (init.acceptedAnswers || []).join(", ") });
  const [err, setErr] = useState("");
  const [explTouched, setExplTouched] = useState(false);
  const pre = question ? "ed-" + question.id : "ed-new";
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const answerChanged = question && question.explanation && (f.format === "enumeration" ? f.items.join("|") !== question.items.join("|") : f.answer !== question.answer);
  const save = (e) => {
    e.preventDefault();
    if (!f.prompt.trim()) return setErr("Write the question.");
    let answer = f.answer.trim(), items = [];
    if (f.format === "enumeration") { items = f.items.map((x) => x.trim()).filter(Boolean); if (items.length < 2) return setErr("Add at least 2 items."); answer = items.join("; "); }
    else if (f.format === "trueFalse") { if (answer !== "True" && answer !== "False") return setErr("Pick True or False."); }
    else if (!answer) return setErr("Write the correct answer.");
    const wrong = f.format === "objective" ? f.wrongOptions.map((x) => x.trim()).filter(Boolean) : [];
    if (wrong.some((w) => normalize(w) === normalize(answer))) return setErr("A wrong option matches the answer.");
    const flag = (question && question.checkExplanation && !explTouched) || (answerChanged && !explTouched);
    onSave({
      ...(question || manual({})), format: f.format, prompt: f.prompt.trim(), answer, items, wrongOptions: wrong,
      acceptedAnswers: f.format === "objective" ? f.alts.split(",").map((x) => x.trim()).filter(Boolean) : [],
      explanation: f.explanation.trim(), checkExplanation: !!(flag && f.explanation.trim()), importFlags: [], droppedOptions: [],
    });
  };
  const wrongCount = f.wrongOptions.filter((x) => x.trim()).length;
  return (
    <form className="editor" onSubmit={save}>
      <div className="editor-head"><b>{question ? "Edit question" : "New question"}</b>{question && question.origin === "basic" && <span className="muted"> &middot; generated, every field is editable</span>}{question && question.origin === "imported" && <span className="muted"> &middot; imported, every field is editable</span>}</div>
      {question && (question.importFlags || []).length > 0 && <div className="warnbox stack-sm">{question.importFlags.map((fl) => <div key={fl}>{IMPORT_FLAG_TEXT(question, fl)}</div>)}<div className="small">Saving the question clears these.</div></div>}
      <Field label="Format" id={pre + "-fmt"}>
        <div className="seg small" id={pre + "-fmt"}>
          {[["objective", "Objective"], ["enumeration", "Enumeration"], ["trueFalse", "True or false"]].map(([k, l]) => (
            <button type="button" key={k} className={f.format === k ? "on" : ""} aria-pressed={f.format === k} onClick={() => set("format", k)}>{l}</button>
          ))}
        </div>
      </Field>
      <Field label={f.format === "trueFalse" ? "Statement" : "Question"} id={pre + "-prompt"} hint={f.format === "objective" ? "Use _____ for a fill-in-the-blank." : null}>
        <textarea id={pre + "-prompt"} rows={2} value={f.prompt} onChange={(e) => set("prompt", e.target.value)} />
      </Field>
      {f.format === "objective" && (
        <>
          <div className="grid2">
            <Field label="Correct answer" id={pre + "-ans"}><input id={pre + "-ans"} value={f.answer} onChange={(e) => set("answer", e.target.value)} /></Field>
            <Field label="Also accept (comma separated)" id={pre + "-alts"} hint="For identification. Small typos are already forgiven."><input id={pre + "-alts"} value={f.alts} onChange={(e) => set("alts", e.target.value)} /></Field>
          </div>
          <Field label="Wrong options" id={pre + "-w0"} hint={wrongCount >= 3 ? "Has 3 wrong options, so it can run as multiple choice or identification." : `Needs ${3 - wrongCount} more to run as multiple choice. Until then it runs as identification.`}>
            <div className="grid3">{f.wrongOptions.map((w, i) => <input key={i} id={pre + "-w" + i} aria-label={"Wrong option " + (i + 1)} value={w} onChange={(e) => set("wrongOptions", f.wrongOptions.map((x, j) => (j === i ? e.target.value : x)))} />)}</div>
          </Field>
        </>
      )}
      {f.format === "enumeration" && (
        <Field label="Items (any order)" id={pre + "-i0"}>
          <div className="stack">
            {f.items.map((it, i) => (
              <div className="row" key={i}><input id={pre + "-i" + i} aria-label={"Item " + (i + 1)} value={it} onChange={(e) => set("items", f.items.map((x, j) => (j === i ? e.target.value : x)))} />
                {f.items.length > 2 && <button type="button" className="btn ghost sm" onClick={() => set("items", f.items.filter((_, j) => j !== i))}>Remove</button>}</div>
            ))}
            <div><button type="button" className="btn sm" onClick={() => set("items", [...f.items, ""])}>Add item</button></div>
          </div>
        </Field>
      )}
      {f.format === "trueFalse" && (
        <Field label="Answer" id={pre + "-tf"}>
          <div className="seg small" id={pre + "-tf"}>{["True", "False"].map((v) => <button type="button" key={v} className={f.answer === v ? "on" : ""} aria-pressed={f.answer === v} onClick={() => set("answer", v)}>{v}</button>)}</div>
        </Field>
      )}
      <Field label="Explanation (optional)" id={pre + "-expl"} hint="Shown after the question in Practice mode and on the results page.">
        <textarea id={pre + "-expl"} rows={2} value={f.explanation} onChange={(e) => { set("explanation", e.target.value); setExplTouched(true); }} />
      </Field>
      {(answerChanged || (question && question.checkExplanation)) && f.explanation && !explTouched && <div className="warnbox">The answer changed. Check this explanation still fits; editing it clears the warning.</div>}
      {question && question.source && <div className="excerpt"><span className="lbl">Source</span> {question.source}</div>}
      {err && <div className="error" role="alert">{err}</div>}
      <div className="row"><button className="btn primary">Save question</button><button type="button" className="btn ghost" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}

/* ---------- generator ---------- */
const SAMPLE_URLS = { "https://en.wikipedia.org/wiki/Database": "it", "https://example.edu/notes/photosynthesis": "biology", "https://example.edu/notes/philippine-revolution": "history" };
function Generator({ onSave }) {
  const [src, setSrc] = useState("text");
  const [text, setText] = useState(SAMPLES.biology.text);
  const [url, setUrl] = useState("https://en.wikipedia.org/wiki/Database");
  const [file, setFile] = useState(null);
  const [fileText, setFileText] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const [result, setResult] = useState(null);
  const [picked, setPicked] = useState({});
  const [scan, setScan] = useState(null);
  const timer = useRef(null);
  const scanRef = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const started = scan && scan.upto === 0;
  useEffect(() => { if (started && scanRef.current) { try { scanRef.current.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "center" }); } catch (e) {} } }, [started]);
  const run = (t, label) => {
    const key = Object.keys(SAMPLES).find((k) => normalize(SAMPLES[k].text) === normalize(t));
    const r = key ? { questions: SAMPLES[key].questions, skipped: SAMPLES[key].skipped } : miniGenerate(t);
    const sentences = splitSentences(t);
    r.sentences = sentences.length; r.label = label;
    const hit = new Set(r.questions.map((q) => q.source.sentenceIndex));
    const marks = sentences.map((x, i) => (hit.has(i) ? "q" : "skip"));
    const finish = () => { setScan((sc) => sc && { ...sc, upto: sentences.length, done: true }); setResult(r); setPicked(Object.fromEntries(r.questions.map((_, i) => [i, true]))); };
    if (reduceMotion()) { setScan({ sentences, marks, upto: sentences.length, done: true }); finish(); return; }
    setScan({ sentences, marks, upto: 0, done: false });
    let k = 0;
    const tick = () => { k++; setScan((sc) => sc && { ...sc, upto: k }); timer.current = setTimeout(k < sentences.length ? tick : finish, k < sentences.length ? 260 : 350); };
    timer.current = setTimeout(tick, 200);
  };
  const go = () => {
    setErr(""); setResult(null); setScan(null); clearTimeout(timer.current);
    if (src === "text") { if (text.trim().split(/\s+/).length < 10) return setErr("Paste at least a few sentences."); run(text, "Pasted text"); }
    if (src === "url") {
      let u; try { u = new URL(url); } catch (e) { return setErr("Enter a full web address that starts with http:// or https://."); }
      if (!/^https?:$/.test(u.protocol)) return setErr("Only http and https addresses work.");
      if (/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|\[?::1)/.test(u.hostname)) return setErr("That address is on a private network. Use a public web page.");
      setBusy("Downloading the page and pulling out the article text…");
      setTimeout(() => { setBusy(""); const k = SAMPLE_URLS[url.trim()] || "it"; run(SAMPLES[k].text, u.hostname); }, 900);
    }
    if (src === "file") {
      if (!file) return setErr("Choose a file first.");
      setBusy("Reading " + file.name + "…");
      setTimeout(() => { setBusy(""); run(fileText || SAMPLES.history.text, file.name); }, 700);
    }
  };
  const onFile = (e) => {
    setErr(""); setResult(null); const fl = e.target.files[0]; if (!fl) return;
    const ext = (fl.name.match(/\.[^.]+$/) || [""])[0].toLowerCase();
    if (!CONFIG.uploadTypes.includes(ext)) { setFile(null); return setErr(`SmartMock reads ${CONFIG.uploadTypes.join(", ")} files. ${ext || "This file"} isn't one of them.`); }
    if (fl.size > CONFIG.maxUploadMb * 1048576) { setFile(null); return setErr(`That file is ${(fl.size / 1048576).toFixed(1)} MB. The limit is ${CONFIG.maxUploadMb} MB.`); }
    setFile(fl); setFileText("");
    if (ext === ".txt" || ext === ".md") { const r = new FileReader(); r.onload = () => setFileText(String(r.result).replace(/^#+\s.*$/gm, "").replace(/[*_`>]/g, "")); r.readAsText(fl); }
  };
  const save = () => { const qs = result.questions.filter((_, i) => picked[i]).map((g) => fromGenerated(g, "draft")); if (qs.length) onSave(qs); };
  const nPicked = Object.values(picked).filter(Boolean).length;
  return (
    <div className="gen">
      <div className="gen-input">
        <div className="seg small" role="tablist">
          {[["text", "Paste text"], ["url", "Web page"], ["file", "Upload a file"]].map(([k, l]) => <button key={k} role="tab" aria-selected={src === k} className={src === k ? "on" : ""} onClick={() => { setSrc(k); setErr(""); }}>{l}</button>)}
        </div>
        {src === "text" && (
          <>
            <label htmlFor="gen-text" className="sr">Text to generate from</label>
            <textarea id="gen-text" rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste a lesson, a reviewer or your notes" />
            <div className="row wrap"><span className="muted small">Try a sample:</span>{Object.keys(SAMPLES).map((k) => <button key={k} className="chip" onClick={() => { setText(SAMPLES[k].text); setResult(null); setScan(null); }}>{{ biology: "Biology", history: "Philippine history", it: "Databases" }[k]}</button>)}</div>
          </>
        )}
        {src === "url" && (
          <Field label="Address of a public web page" id="gen-url" hint="SmartMock downloads the page (up to 5 MB) and keeps only the article text. In this prototype the page is simulated.">
            <input id="gen-url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" />
          </Field>
        )}
        {src === "file" && (
          <Field label="File" id="gen-file" hint={`${CONFIG.uploadTypes.join(", ")} up to ${CONFIG.maxUploadMb} MB. In this prototype .txt and .md are read for real; .pdf and .docx use sample text.`}>
            <input id="gen-file" type="file" accept={CONFIG.uploadTypes.join(",")} onChange={onFile} />
          </Field>
        )}
        {err && <div className="error" role="alert">{err}</div>}
        <div className="row"><button className="btn primary big" onClick={go} disabled={!!busy || (scan && !scan.done)}>{busy ? "Working\u2026" : scan && !scan.done ? "Reading\u2026" : "Generate drafts"}</button>{busy && <span className="muted small" aria-live="polite">{busy}</span>}</div>
        <p className="muted small">Basic mode uses fixed rules, not AI. It reads each sentence, turns definitions, names, dates and lists into questions, and finds wrong options from the same text. Everything it makes is a draft you can edit.</p>
      </div>
      {scan && (
        <div className="scan" aria-live="polite" ref={scanRef}>
          <div className="scan-head">
            <span className="scan-title">{scan.done ? "Done reading" : "Reading your text\u2026"}</span>
            <span className="scan-count"><mark className="hl hue-0 num">{scan.marks.slice(0, scan.upto).filter((m) => m === "q").length}</mark> became questions &middot; <span className="num">{scan.marks.slice(0, scan.upto).filter((m) => m === "skip").length}</span> skipped</span>
          </div>
          <p className="scan-text">
            {scan.sentences.map((s, i) => (
              <React.Fragment key={i}><span className={"sent" + (i < scan.upto ? (scan.marks[i] === "q" ? " is-q" : " is-skip") : i === scan.upto && !scan.done ? " is-now" : "")}>{s}</span>{" "}</React.Fragment>
            ))}
          </p>
          <div className="scan-legend"><span><mark className="hl hue-0">Highlighted</mark> became a question</span><span><span className="is-skip-demo">Faded</span> was skipped; reasons are listed below</span></div>
        </div>
      )}
      {result && (
        <div className="gen-result">
          <div className="gen-summary">
            <div><b className="num">{result.questions.length}</b> questions from <b className="num">{result.sentences}</b> sentences <span className="muted">&middot; {result.label}</span></div>
            <div className="row"><button className="btn primary" disabled={!nPicked} onClick={save}>Save {nPicked} as drafts</button></div>
          </div>
          <div className="qlist">
            {result.questions.map((q, i) => (
              <label className={"qcard pick pop-in" + (picked[i] ? " picked" : "")} style={{ "--d": i * 60 + "ms" }} key={i} htmlFor={"pick-" + i}>
                <div className="qmeta">
                  <input type="checkbox" id={"pick-" + i} checked={!!picked[i]} onChange={(e) => setPicked({ ...picked, [i]: e.target.checked })} />
                  <Pill>{q.format === "enumeration" ? "Enumeration" : q.format === "trueFalse" ? "True or false" : q.canBeMultipleChoice ? "Objective · MC or ID" : "Objective · ID only"}</Pill>
                  <Pill tone="quiet">{RULE_LABEL[q.rule] || q.rule} &middot; score <span className="num">{q.score.toFixed(2)}</span></Pill>
                </div>
                <div className="qprompt">{q.prompt}</div>
                <div className="qanswer"><span className="lbl">Answer</span> {q.format === "enumeration" ? q.items.join("; ") : q.answer}{q.options && q.options.length > 0 && <span className="muted"> &middot; wrong: {q.options.join(", ")}</span>}</div>
                <div className="excerpt">{q.source.rewritten || q.source.sentence}</div>
              </label>
            ))}
          </div>
          {result.skipped.length > 0 && (
            <div className="skipped">
              <h3>Skipped sentences <span className="num muted">{result.skipped.length}</span></h3>
              {result.skipped.map((s, i) => <div className="skip-row" key={i}><span className="skip-reason">{SKIP_REASONS[s.reason] || s.reason}</span><span>{s.sentence}</span></div>)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}


/* ---------- import a test (Gab, 4 December 2026) ----------
   Copies the numbered questions, choices and answer key of an existing test paper into drafts. Rules only, no AI.
   The real parser is TestPaperParser in C# (docs/07-import-a-test.md); this is a smaller JavaScript version so the screen can be tried.
   The text box is the heart of it (Gab, 4 December 2026): the user types or pastes, or fills the box from a file or photos, checks the text, then finds the questions.
   Photos are read in the browser with Tesseract.js in the real app. Here the reading is simulated and always gives the sample in IMPORT_SAMPLES.photo;
   .pdf and .docx files are read by the server in the real app, and give IMPORT_SAMPLES.science and IMPORT_SAMPLES.docx here.
   The pieces, in order: IMPORT_SAMPLES (prototype only), IMPORT_RULES and parseTestPaper (the rules in JavaScript), IMPORT_FLAG_PILL,
   IMPORT_FLAG_TEXT, IMPORT_SKIP, ANSWER_FROM and IMPORT_LIMITS (wording and limits), UploadDialog (the upload popup) and Importer (the tab).
   docs/05 section 5.6a says which parts the real app takes, and section 10 what it leaves out. */
const IMPORT_SAMPLES = {
  science: { label: "Science quiz with answer key", text: `GRADE 7 SCIENCE - SECOND QUARTER QUIZ

Test I. Multiple Choice
Directions: Choose the letter of the correct answer.

1. Which part of the cell controls its activities?
a. Cell wall
b. Nucleus
c. Cytoplasm
d. Vacuole

2. What gas do plants take in during photosynthesis?
a. Oxygen   b. Nitrogen   c. Carbon dioxide   d. Hydrogen

3. Which organelle is known as the powerhouse of the cell?
A) Ribosome  B) Mitochondrion  C) Golgi body  D) Lysosome  E) Chloroplast

4. Which of the following are made of cells?
a. Plants
b. Animals
c. Fungi
d. All of the above

5. Look at the figure below. Which part is labeled X?
a. Stem   b. Root   c. Leaf   d. Flower

Test II. True or False
Directions: Write True if the statement is correct and False if it is not.

_____ 1. Plant cells have a cell wall.
_____ 2. Animal cells have chloroplasts.
_____ 3. The cell membrane controls what enters and leaves the cell.

Test III. Identification
Directions: Write the correct term on the blank.

1. The green pigment in leaves that absorbs light is called _____.
2. The basic unit of life is the _____.

Test IV. Matching Type
Directions: Match Column A with Column B.
1. Robert Hooke          a. Cell theory
2. Anton van Leeuwenhoek b. Named the cell

ANSWER KEY
Test I
1. B  2. C  3. B  4. D  5. A
Test II
1. True  2. False  3. True
Test III
1. chlorophyll
2. cell
Test IV
1. b  2. a` },
  ap: { label: "Araling Panlipunan (Filipino)", text: `ARALING PANLIPUNAN 5 - MAIKLING PAGSUSULIT

I. MARAMIHANG PAGPIPILIAN
Panuto: Bilugan ang titik ng tamang sagot.

1. Sino ang sumulat ng Noli Me Tangere?
a. Andres Bonifacio
b. Jose Rizal
c. Emilio Aguinaldo
d. Apolinario Mabini

2. Saang lungsod idineklara ang kalayaan ng Pilipinas noong 1898?
a. Maynila   b. Malolos   c. Kawit   d. Cebu

3. Ano ang tawag sa samahang itinatag ni Andres Bonifacio?
a. Katipunan  b. La Liga Filipina  c. Propaganda  d. Wala sa nabanggit

II. TAMA O MALI
Panuto: Isulat ang Tama kung wasto ang pahayag at Mali kung hindi.

_____ 1. Si Lapu-Lapu ay isang pinuno sa Mactan.
_____ 2. Ang Pilipinas ay may 7 rehiyon lamang.

Susi sa Pagwawasto
1. b  2. c  3. a
1. Tama  2. Mali` },
  nokey: { label: "Answers written in, no key", text: `Quiz: Basic Computer Concepts

Test I. Multiple Choice
1. What does CPU stand for?
*a. Central Processing Unit
b. Computer Personal Unit
c. Central Program Utility
d. Control Processing Unit

2. Which device is used to type text?
a. Monitor
*b. Keyboard
c. Printer
d. Speaker

3. Which of these is an output device?
a. Mouse   b. Scanner   *c. Printer   d. Microphone

Test II. True or False
True 1. A computer needs software to work.
False 2. RAM keeps its data when the computer is turned off.

Test III. Identification
antivirus 1. A program that finds and removes viruses is called _____.
Wi-Fi / WiFi 2. The wireless way to connect to a network is called _____.` },
  docx: { label: "health-quiz.docx", text: `HEALTH 7 - QUIZ
Test I. Multiple Choice
Directions: Choose the letter of the correct answer.
1. Which nutrient is the body's main source of energy?
a. Protein
*b. Carbohydrates
c. Vitamins
d. Water
2. How many hours of sleep do teenagers need each night?
a. 4 to 5
b. 6 to 7
*c. 8 to 10
d. 12 to 14
3. Which of these is a communicable disease?
a. Diabetes
b. Asthma
*c. Influenza
d. Cancer
4. Which food group should fill half your plate?
*a. Fruits and vegetables
*b. Rice and bread
c. Meat
d. Sweets
Test II. Identification
Directions: Write the correct term on the blank.
1. The organ that pumps blood through the body is the _____.
Answer: heart
2. Washing your hands removes _____ that cause disease.
Answer: germs` },
  photo: { label: "2 photos", text: `MATHEMATICS 6 - QUIZ NO. 3
Directions: Choose the letter of the correct answer.

l. What is 3/4 written as a decimal?
a. 0.34   b. 0.75   c. 0.43   d. 7.5

2. What is the place value of 5 in 2.153?
a. tenths   b. hundredths   c. thousandths   d. 0nes

3. How many sides does a hexagon have?
a. 5   b. 6   c. 7   d. 8

4. Which is the largest?
a. 0.6   b. 0.06   c. 0.66   d. 0.606

ANSWER KEY
1. b   2. b   3. b   4. c` },
};

const IMPORT_RULES = {
  keyHead: /^\s*(answer\s*key|answers|key\s+to\s+correction|key|susi\s+sa\s+pagwawasto|mga\s+sagot|sagot)\s*[:.\-]?\s*(.*)$/i,
  partHead: /^\s*(test|part|pagsusulit|bahagi|section)\s+([IVX]{1,4}|\d{1,2}|[A-H])\b\s*[.:\-]?\s*(.*)$/i,
  romanHead: /^\s*([IVX]{1,4})\.\s+([A-Z][A-Z ,\-]{3,})\s*$/,
  directions: /^\s*(directions|instructions?|panuto|direksyon)\s*[:.\-]/i,
  question: /^\s*(?:_{2,}\s*)?(?:Q\s*)?\(?(\d{1,3})\s*[.)]\s*(.*)$/i,
  ocrOne: /^\s*(?:_{2,}\s*)?[lI|]\s*[.)]\s+(.*)$/,
  // The answer written where the blank would be, before the number: "True 1.", "__cell__ 2.", "(B) 3.", "Manila / Maynila 4."
  // A heading such as "Quiz No. 1. Computers" isn't an answer: these words never end one.
  notAnswerBefore: /\b(no|number|#|quiz|test|exam|lesson|chapter|unit|module|week|grade|part|set|item|page|blg|bilang|aralin|yunit|linggo|baitang|pagsusulit|bahagi)\.?$/i,
  answerFirst: /^\s*[_(\[]*\s*([^\s_()\[\]][^_()\[\]]{0,58}?)\s*[_)\]]*\s+(?:Q\s*)?(\d{1,3})\s*[.)]\s+(\S.*)$/i,
  inlineAnswer: /^\s*(correct\s+answer|answer|ans|sagot)\s*[:\-]\s*(.+)$/i,
  refersToChoices: /\b(all of the above|none of the above|both a and b|a and b only|lahat ng nabanggit|wala sa nabanggit)\b/i,
  picture: /\b(figure|picture|diagram|graph|map|table|illustration|larawan)\b/i,
  types: [
    ["matching", ["matching", "match column", "column a", "column b", "pagtambalin", "hanay a", "hanay b"]],
    ["essay", ["essay", "explain", "discuss", "in your own words", "sanaysay", "ipaliwanag"]],
    ["trueFalse", ["true or false", "true if", "false if", "tama o mali", "tama kung", "mali kung"]],
    ["enumeration", ["enumerate", "enumeration", "list down", "isa-isahin"]],
    ["identification", ["identification", "identify", "fill in the blank", "write the correct term", "tukuyin", "punan"]],
    ["multipleChoice", ["multiple choice", "choose", "letter of the correct", "encircle", "shade", "piliin", "bilugan", "titik ng tamang", "maramihang pagpipilian"]],
  ],
};
const TF_VALUE = (s) => { const v = normalize(s).replace(/[.\s]/g, ""); return ["t", "true", "tama", "✓"].includes(v) ? "True" : ["f", "false", "mali", "✗", "x"].includes(v) ? "False" : null; };
const partTypeOf = (text) => { const s = text.toLowerCase(); const hit = IMPORT_RULES.types.find(([, words]) => words.some((w) => s.includes(w))); return hit ? hit[0] : null; };
const guessLanguage = (s) => ((s.toLowerCase().match(/\b(ang|ng|sa|mga|ay|si|na|ni|kung|ano|sino|saan)\b/g) || []).length >= 2 ? "fil" : "en");

/* Splits "a. Luzon   b. Visayas" into choices, letters in order from `from`. Returns null when the text doesn't start with that letter. */
function splitChoices(text, from) {
  const upper = from === from.toUpperCase();
  const out = [];
  let rest = text, code = from.charCodeAt(0);
  // A "*" just before the letter ("*b. Jupiter") marks that choice as the answer.
  const at = (s, ch, start) => { const m = new RegExp("(^|\\s)(\\*\\s*)?\\(?" + ch + "[.)]\\s+").exec(s.slice(start)); return m ? { i: start + m.index + m[1].length, len: m[0].length - m[1].length, star: !!m[2] } : null; };
  const first = at(rest, String.fromCharCode(code), 0);
  if (!first || rest.slice(0, first.i).trim()) return null;
  let cur = first;
  while (cur) {
    const nextCh = String.fromCharCode(code + 1);
    const nxt = code + 1 <= (upper ? 72 : 104) ? at(rest, nextCh, cur.i + cur.len) : null;
    out.push((cur.star ? "* " : "") + rest.slice(cur.i + cur.len, nxt ? nxt.i : undefined).trim());
    cur = nxt; code++;
  }
  return out;
}

/* The answer key: everything after the last key heading, or a run of short "1. B" lines at the end. Numbering restarts start a new group. */
function readKey(lines) {
  let start = -1, firstRest = "";
  lines.forEach((l, i) => { const m = l.match(IMPORT_RULES.keyHead); if (m && (!m[2] || /^\d/.test(m[2].trim()))) { start = i; firstRest = m[2] || ""; } });
  const keyish = (l) => { const es = entriesOf(l); return es.length > 0 && es.every((e) => e.value.split(/\s+/).length <= 3 && !/[?_]/.test(e.value)) && !l.replace(/(?:^|\s)\d{1,3}\s*[.)\-:]\s*\S+(?:\s\S+){0,2}/g, "").trim(); };
  if (start < 0) {
    let i = lines.length - 1;
    while (i >= 0 && (!lines[i].trim() || keyish(lines[i]) || IMPORT_RULES.partHead.test(lines[i]))) i--;
    const run = lines.slice(i + 1).filter((l) => l.trim());
    const count = run.reduce((n, l) => n + entriesOf(l).length, 0);
    if (count < 3 || !run.some(keyish)) return { body: lines, groups: [], found: false };
    start = i + 1; firstRest = null;
  }
  const keyLines = firstRest === null ? lines.slice(start) : [firstRest, ...lines.slice(start + 1)];
  const groups = []; let cur = null, last = Infinity;
  keyLines.forEach((l) => {
    const ph = l.match(IMPORT_RULES.partHead) || l.match(/^\s*([IVX]{1,4})\s*[.:\-]?\s*$/);
    if (ph) { cur = null; last = Infinity; l = ph[3] || ""; }
    entriesOf(l).forEach((e) => { if (!cur || e.n <= last) { cur = {}; groups.push(cur); } cur[e.n] = e.value; last = e.n; });
  });
  return { body: lines.slice(0, start), groups, found: groups.length > 0 };
}
function entriesOf(line) {
  const re = /(?:^|\s)(\d{1,3})\s*[.)\-:]\s*/g, hits = [];
  let m; while ((m = re.exec(line))) hits.push({ n: +m[1], from: m.index, to: re.lastIndex });
  return hits.map((h, k) => ({ n: h.n, value: line.slice(h.to, k + 1 < hits.length ? hits[k + 1].from : undefined).trim() })).filter((e) => e.value);
}

function parseTestPaper(raw, { fromPhoto = false, max = 200 } = {}) {
  const lines = raw.replace(/\r/g, "").replace(/[“”]/g, '"').replace(/[‘’]/g, "'").split("\n").map((l) => l.replace(/\t/g, "  ").replace(/\s+$/, ""));
  const key = readKey(lines);
  const parts = [{ name: "", type: null }];
  const items = [];
  let q = null, expected = 1, lastBlank = false;
  const newPart = (name, type) => { parts.push({ name, type }); q = null; expected = 1; };
  for (const line of key.body) {
    const s = line.trim();
    if (!s) { lastBlank = true; continue; }
    const ph = s.match(IMPORT_RULES.partHead), rh = s.match(IMPORT_RULES.romanHead);
    if ((ph && !/^\d/.test(ph[3] || "")) || rh) { newPart(s, partTypeOf(s)); lastBlank = false; continue; }
    if (IMPORT_RULES.directions.test(s)) { const p = parts[parts.length - 1]; p.type = p.type || partTypeOf(s); if (!items.length && !p.name) p.type = partTypeOf(s); q = null; lastBlank = false; continue; }
    let qm = s.match(IMPORT_RULES.question), before = null;
    if (!qm && expected === 1 && IMPORT_RULES.ocrOne.test(s)) qm = [s, "1", s.match(IMPORT_RULES.ocrOne)[1]];
    if (!qm) { const am = s.match(IMPORT_RULES.answerFirst); if (am && am[1].trim().split(/\s+/).length <= 6 && !IMPORT_RULES.notAnswerBefore.test(am[1].trim())) { qm = [s, am[2], am[3]]; before = am[1].trim(); } }
    if (qm && (+qm[1] === expected || (+qm[1] === 1 && items.length))) {
      if (+qm[1] === 1 && expected !== 1) newPart("", parts[parts.length - 1].type);
      const part = parts[parts.length - 1];
      q = { number: +qm[1], partIndex: parts.length - 1, prompt: "", choices: [], from: null, inline: before, marked: null, lines: [s] };
      items.push(q); expected = q.number + 1;
      let rest = qm[2];
      const inlineAt = rest.search(/\s{2,}\*?\s*\(?a[.)]\s|\s\*?\(?a[.)]\s.*\s\*?\(?b[.)]\s/);
      if (inlineAt > 0 && !part.type?.match(/matching/)) { const cs = splitChoices(rest.slice(inlineAt).trim(), rest.slice(inlineAt).trim().match(/[aA]/)[0]); if (cs && cs.length >= 2) { q.choices = cs; rest = rest.slice(0, inlineAt); } }
      q.prompt = rest.trim(); lastBlank = false; continue;
    }
    if (!q) { lastBlank = false; continue; }
    q.lines.push(s);
    const ia = s.match(IMPORT_RULES.inlineAnswer);
    if (ia) { q.inline = ia[2].trim(); lastBlank = false; continue; }
    const nextLetter = q.choices.length ? String.fromCharCode((q.firstUpper ? 65 : 97) + q.choices.length) : null;
    const cs = q.choices.length ? splitChoices(s, nextLetter) : splitChoices(s, "a") || splitChoices(s, "A");
    if (cs) { if (!q.choices.length) q.firstUpper = /^\(?[A-H]/.test(s); q.choices.push(...cs); lastBlank = false; continue; }
    if (q.choices.length && !lastBlank) q.choices[q.choices.length - 1] += " " + s;
    else if (!q.choices.length) q.prompt += " " + s;
    lastBlank = false;
  }

  // Match key groups to numbering groups (a restart at 1 starts a new group).
  const groupOf = []; let g = -1;
  items.forEach((it, i) => { if (i === 0 || it.number === 1) g++; groupOf.push(g); });
  const perGroup = key.groups.length > 1 && key.groups.length === g + 1;
  const flat = {}; key.groups.forEach((kg) => Object.entries(kg).forEach(([n, v]) => { if (!(n in flat)) flat[n] = v; }));
  const used = key.groups.map(() => new Set());

  const questions = [], skipped = [];
  items.forEach((it, i) => {
    const part = parts[it.partIndex], type = part.type;
    const excerpt = it.lines.join("\n");
    const base = { number: it.number, part: part.name, excerpt };
    if (type === "matching" || type === "essay") return skipped.push({ ...base, reason: type });
    // Marked choices: "*" at either end, "(correct)" or a check mark. Only a single marked choice counts.
    it.choices = it.choices.map((c, k) => { if (/^\*|\*$|\(correct\)\s*$|✓\s*$/i.test(c)) { it.marked = it.marked == null ? k : -1; return c.replace(/^\*\s*|\s*\*$|\s*\(correct\)\s*$|\s*✓\s*$/gi, "").trim(); } return c; });
    if (it.marked === -1) it.marked = null;
    const prompt = it.prompt.replace(/_{2,}/g, "_____").replace(/\s+/g, " ").trim();
    if (!prompt) return skipped.push({ ...base, reason: "noPrompt" });
    if (prompt.length > 1000) return skipped.push({ ...base, reason: "tooLong" });
    let keyVal = perGroup ? key.groups[groupOf[i]][it.number] : flat[it.number];
    if (keyVal != null) (perGroup ? used[groupOf[i]] : used[0])?.add(it.number);
    const flags = [];
    const pick = (v) => {
      if (v == null) return null;
      const letter = v.trim().match(/^\(?([a-hA-H])\)?\.?$/);
      if (letter && it.choices.length) { const k = letter[1].toLowerCase().charCodeAt(0) - 97; return k < it.choices.length ? { choice: k } : { missing: v }; }
      if (it.choices.length) { const k = it.choices.findIndex((c) => normalize(c) === normalize(v)); return k >= 0 ? { choice: k } : { text: v, notChoice: true }; }
      return { text: v };
    };
    const fromKey = pick(keyVal), fromInline = pick(it.inline), fromMark = it.marked != null ? { choice: it.marked } : null;
    let ans = fromKey || fromInline || fromMark, answerFrom = fromKey ? "key" : fromInline ? "inline" : fromMark ? "marked" : null;
    const other = fromKey && (fromInline || fromMark);
    if (other && JSON.stringify(other) !== JSON.stringify(fromKey)) flags.push("keyConflict");
    let format, answer = "", wrong = [], dropped = [], items2 = [], accepted = [];
    const tfChoices = it.choices.length === 2 && it.choices.every((c) => TF_VALUE(c));
    if (it.choices.length >= 2 && !tfChoices) {
      format = "objective";
      if (ans && ans.choice != null) { answer = it.choices[ans.choice]; wrong = it.choices.filter((_, k) => k !== ans.choice); }
      else if (ans && ans.text) { answer = ans.text; wrong = it.choices.slice(); flags.push("answerNotInChoices"); }
      else { wrong = it.choices.slice(); if (ans && ans.missing) flags.push("answerNotInChoices"); }
      if (wrong.length > 3) { dropped = wrong.slice(3); wrong = wrong.slice(0, 3); if (answer) flags.push("extraWrongOptions"); }
      if (it.choices.some((c) => IMPORT_RULES.refersToChoices.test(c))) flags.push("refersToChoices");
    } else if (tfChoices || type === "trueFalse" || (ans && ans.text && TF_VALUE(ans.text) && type !== "identification")) {
      format = "trueFalse";
      const v = ans ? TF_VALUE(ans.text || (ans.choice != null ? it.choices[ans.choice] : "")) : null;
      answer = v || "";
    } else if (type === "enumeration") {
      items2 = ans && ans.text ? ans.text.split(/\s*[,;]\s*|\n/).filter(Boolean) : [];
      if (ans && items2.length < 2) return skipped.push({ ...base, reason: "enumerationTooFew" });
      format = "enumeration"; answer = items2.join("; ");
    } else {
      format = "objective";
      if (ans && ans.text) { const alts = ans.text.split(/\s*\/\s*|\s+or\s+/i); answer = alts[0]; accepted = alts.slice(1); }
    }
    if (!answer) { flags.unshift("noAnswer"); answerFrom = null; }
    if (IMPORT_RULES.picture.test(prompt)) flags.push("mentionsPicture");
    if (fromPhoto) flags.push("fromPhoto");
    questions.push({ ...base, format, prompt, answer, acceptedAnswers: accepted, wrongOptions: wrong, droppedOptions: dropped, items: items2, language: guessLanguage(prompt), answerFrom, flags: [...new Set(flags)] });
  });
  const keyNumbers = key.groups.flatMap((kg, gi) => Object.keys(kg).map(Number).filter((n) => !(perGroup ? used[gi] : used[0])?.has(n) && !(perGroup ? false : questions.some((q) => q.number === n) || skipped.some((s) => s.number === n))));
  const truncated = questions.length > max;
  return {
    mode: "import", questions: questions.slice(0, max), skipped,
    stats: { found: questions.length, withAnswers: questions.filter((x) => x.answer).length, keyFound: key.found, keyEntries: key.groups.reduce((n, kg) => n + Object.keys(kg).length, 0), keyUnmatched: perGroup ? key.groups.flatMap((kg, gi) => Object.keys(kg).map(Number).filter((n) => !used[gi].has(n) && !skipped.some((s) => s.number === n))) : keyNumbers, parts: parts.filter((p) => p.name).length, truncated },
  };
}

const IMPORT_FLAG_PILL = {
  noAnswer: "Add the answer", answerNotInChoices: "The key's answer isn't a choice", keyConflict: "Key and marked answer differ",
  extraWrongOptions: "Had more than 3 wrong options, kept 3", refersToChoices: "Choices get shuffled; check this one", mentionsPicture: "Mentions a picture", fromPhoto: "Read from a photo; check the spelling",
};
const IMPORT_FLAG_TEXT = (q, f) => ({
  noAnswer: q.format === "objective" && q.wrongOptions.length ? `No answer was found. The choices were ${[...q.wrongOptions, ...(q.droppedOptions || [])].join(" · ")}. Put the right one in Correct answer and take it out of Wrong options.` : "No answer was found. Add the correct answer.",
  answerNotInChoices: "The answer key gave an answer that isn't one of the choices. Check the answer and the wrong options.",
  keyConflict: "The answer key and the answer marked in the paper were different. SmartMock used the key.",
  extraWrongOptions: `Had ${q.wrongOptions.length + (q.droppedOptions || []).length + 1} choices. Kept 3 wrong options; the others were ${(q.droppedOptions || []).join(" · ")}.`,
  refersToChoices: "A choice like \"All of the above\" stops making sense when the choices are shuffled. Rewrite it, or make this an identification question.",
  mentionsPicture: "The question mentions a picture, and pictures aren't copied. Rewrite it so it works without one.",
  fromPhoto: "This was read from a photo. Check the spelling.",
}[f]);
const IMPORT_SKIP = { matching: "Matching type isn't supported yet", essay: "Essay questions aren't supported yet", tooLong: "Too long (over 1,000 characters)", noPrompt: "No question text", enumerationTooFew: "Enumeration with fewer than 2 items" };
const ANSWER_FROM = { key: "from the answer key", inline: "written with the question", marked: "marked with * in the text" };
const IMPORT_LIMITS = { maxPhotos: 10, maxPhotoMb: 10, maxOcrPages: 10 };
/* A drawn page so the photo flow can be tried on a computer without a camera. */
const SAMPLE_PHOTO = (n) => "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400" viewBox="0 0 300 400"><rect width="300" height="400" fill="#f4efe3"/><g transform="rotate(${n % 2 ? 2 : -1.5} 150 200)"><rect x="22" y="20" width="256" height="360" fill="#fff" stroke="#ddd"/>${Array.from({ length: 16 }, (_, i) => `<rect x="${i % 5 === 0 ? 40 : 52}" y="${48 + i * 20}" width="${i % 5 === 0 ? 200 : 120 + ((i * 37) % 90)}" height="7" rx="3" fill="${i % 5 === 0 ? "#555" : "#999"}"/>`).join("")}<text x="150" y="40" font-family="sans-serif" font-size="11" text-anchor="middle" fill="#444">QUIZ — page ${n}</text></g></svg>`);

const UploadIco = () => <svg viewBox="0 0 24 24" className="ico" aria-hidden="true"><path d="M12 16V4m0 0l-5 5m5-5l5 5M4 15v3a2 2 0 002 2h12a2 2 0 002-2v-3" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const DOC_KIND = { ".txt": "Text file", ".md": "Markdown file", ".pdf": "PDF", ".docx": "Word document" };
const fmtSize = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB");
/* A drawn PDF page for the preview. The real app renders the real pages with pdf.js. */
const SAMPLE_PAGE = (n, scanned) => "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400" viewBox="0 0 300 400"><rect width="300" height="400" fill="${scanned ? "#efeadf" : "#fff"}"/>${scanned ? `<g transform="rotate(-1 150 200)">` : "<g>"}${Array.from({ length: 15 }, (_, i) => `<rect x="${i % 5 === 0 ? 28 : 40}" y="${50 + i * 21}" width="${i % 5 === 0 ? 190 : 110 + ((i * 41 + n * 13) % 120)}" height="7" rx="2" fill="${i % 5 === 0 ? "#444" : "#9a9a9a"}" opacity="${scanned ? 0.8 : 1}"/>`).join("")}<text x="150" y="34" font-family="sans-serif" font-size="12" text-anchor="middle" fill="#333">Page ${n}</text></g></svg>`);
const isDocName = (name) => Object.keys(DOC_KIND).includes((name.match(/\.[^.]+$/) || [""])[0].toLowerCase());
const isPhotoFile = (fl) => /^image\//.test(fl.type || "") || /\.(jpe?g|png|webp|heic)$/i.test(fl.name);

/* The upload popup: drop or choose one file or up to 10 photos, see a preview, then add the text to the box. */
function UploadDialog({ start, onAdd, onClose }) {
  const ref = useRef(null), downOnBackdrop = useRef(false), input = useRef(null), timers = useRef([]);
  const [doc, setDoc] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [err, setErr] = useState("");
  const [over, setOver] = useState(false);
  const [progress, setProgress] = useState(null);
  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));
  const stop = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => {
    const d = ref.current, back = document.activeElement, html = document.documentElement, overflow = html.style.overflow;
    html.style.overflow = "hidden";
    d.showModal(); d.querySelector(".dlg-title").focus();
    if (start && start.files) take(start.files);
    if (start && start.sample) sample(start.sample);
    return () => { stop(); if (d.open) d.close(); html.style.overflow = overflow; if (back && back.isConnected) back.focus(); };
  }, []);

  // A document is read as soon as it's added, so its preview shows what will go in the box.
  const readDoc = (name, size, ext, text, extra = {}) => {
    setPhotos([]); setErr("");
    if (ext === ".txt" || ext === ".md") return setDoc({ name, size, ext, status: "ready", text, ...extra });
    setDoc({ name, size, ext, status: "reading", text: "", ...extra });
    later(() => setDoc((d) => d && d.name === name ? { ...d, status: extra.scanned ? "scan" : "ready", text: extra.scanned ? "" : text } : d), 900);
  };
  const sample = (k) => {
    if (k === "docx") readDoc("health-quiz.docx", 48213, ".docx", IMPORT_SAMPLES.docx.text, { marked: true, simulated: true });
    if (k === "scan") readDoc("grade6-math-quiz-scan.pdf", 2311000, ".pdf", "", { pages: 2, scanned: true, simulated: true });
    if (k === "photos") { setDoc(null); setErr(""); setPhotos([1, 2].map((n) => ({ id: uid("ph"), name: `IMG_20261204_0${n}.jpg`, url: SAMPLE_PHOTO(n), rot: 0 }))); }
  };
  const take = (list) => {
    list = Array.from(list || []); if (!list.length) return;
    setErr("");
    const docs = list.filter((f) => isDocName(f.name)), pics = list.filter((f) => !isDocName(f.name) && isPhotoFile(f)), other = list.filter((f) => !isDocName(f.name) && !isPhotoFile(f));
    if (other.length) return setErr(`SmartMock reads ${CONFIG.uploadTypes.join(", ")} files and JPG, PNG or WebP photos. ${other[0].name} isn't one of them.`);
    if (docs.length && pics.length) return setErr("Add one file, or photos, not both at once.");
    if (docs.length > 1) return setErr("Add one file at a time.");
    if (docs.length) {
      const fl = docs[0], ext = fl.name.match(/\.[^.]+$/)[0].toLowerCase();
      if (fl.size > CONFIG.maxUploadMb * 1048576) return setErr(`${fl.name} is ${fmtSize(fl.size)}. The limit is ${CONFIG.maxUploadMb} MB.`);
      if (ext === ".txt" || ext === ".md") { const r = new FileReader(); r.onload = () => readDoc(fl.name, fl.size, ext, String(r.result)); r.readAsText(fl); return; }
      if (ext === ".docx") return readDoc(fl.name, fl.size, ext, IMPORT_SAMPLES.docx.text, { marked: true, simulated: true });
      return readDoc(fl.name, fl.size, ext, IMPORT_SAMPLES.science.text, { pages: 2, simulated: true });
    }
    for (const fl of pics) {
      if (!/^image\/(jpeg|png|webp)$/.test(fl.type)) return setErr(`${fl.name} isn't a JPG, PNG or WebP picture.`);
      if (fl.size > IMPORT_LIMITS.maxPhotoMb * 1048576) return setErr(`${fl.name} is ${fmtSize(fl.size)}. The limit is ${IMPORT_LIMITS.maxPhotoMb} MB per photo.`);
    }
    const kept = doc ? [] : photos;
    if (kept.length + pics.length > IMPORT_LIMITS.maxPhotos) return setErr(`Use up to ${IMPORT_LIMITS.maxPhotos} photos at a time.`);
    setDoc(null);
    setPhotos([...kept, ...pics.map((fl) => ({ id: uid("ph"), name: fl.name, url: URL.createObjectURL(fl), rot: 0 }))]);
  };
  const movePhoto = (i, d) => setPhotos((p) => { const a = p.slice(); [a[i], a[i + d]] = [a[i + d], a[i]]; return a; });
  const ocr = (count, label) => {
    setErr(""); setProgress({ n: 0, total: count, label, ready: false });
    later(() => setProgress({ n: 0, total: count, label, ready: true }), 800);
    for (let k = 1; k <= count; k++) later(() => setProgress({ n: k, total: count, label, ready: true }), 800 + k * 900);
    later(() => onAdd(IMPORT_SAMPLES.photo.text, { kind: "photos", label }, { tone: "warn", text: `Read from ${label}. Photos can be misread: check the question numbers, the letters of the choices and the answer key. (In this prototype any photo or scanned page gives this sample, with two misreads to fix: "l." for 1. and "0nes".)` }), 800 + count * 900 + 300);
  };
  const add = () => {
    if (photos.length) return ocr(photos.length, photos.length === 1 ? "1 photo" : photos.length + " photos");
    if (doc && doc.status === "scan") return ocr(doc.pages, doc.name + " (scanned)");
    if (doc && doc.status === "ready") onAdd(doc.text, { kind: "file", label: doc.name }, { tone: "info", text: doc.marked ? `Copied from ${doc.name}. Answers that were bold, underlined or highlighted start with *. Check the text, then find the questions.` : `Copied from ${doc.name}. Check the text, then find the questions.` });
  };
  const reading = !!progress;
  const empty = !doc && !photos.length;
  const primary = photos.length ? `Read ${photos.length === 1 ? "1 photo" : photos.length + " photos"}` : doc && doc.status === "scan" ? `Read ${doc.pages} pages` : "Add to the box";
  const dropProps = {
    onDragOver: (e) => { e.preventDefault(); if (!reading) setOver(true); },
    onDragLeave: (e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(false); },
    onDrop: (e) => { e.preventDefault(); setOver(false); if (!reading) take(e.dataTransfer.files); },
  };
  return (
    <dialog ref={ref} className="up-dialog" aria-labelledby="up-title" onClose={() => { stop(); onClose(); }}
      onPointerDown={(e) => { downOnBackdrop.current = e.target === ref.current; }}
      onClick={(e) => { if (downOnBackdrop.current && e.target === ref.current && !reading) onClose(); }}>
      <div className={"up-card" + (over ? " over" : "")} {...dropProps}>
        <div className="dlg-grab" aria-hidden="true" />
        <div className="dlg-head">
          <h2 id="up-title" className="dlg-title" tabIndex={-1}>Upload a file or photos</h2>
          <button type="button" className="dlg-x" onClick={onClose} aria-label="Close"><Cross /></button>
        </div>
        <input ref={input} type="file" className="sr" tabIndex={-1} aria-hidden="true" multiple accept={[...CONFIG.uploadTypes, "image/jpeg", "image/png", "image/webp"].join(",")} onChange={(e) => { take(e.target.files); e.target.value = ""; }} />

        {empty && (
          <div className={"drop-zone" + (over ? " over" : "")} onClick={() => input.current && input.current.click()} role="button" tabIndex={0}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.current && input.current.click(); } }}>
            <span className="drop-ico"><UploadIco /></span>
            <b>{over ? "Drop to add" : "Drag a file or photos here"}</b>
            <span className="muted small">or</span>
            <span className="btn sm">Choose files</span>
            <span className="small muted drop-hint">One .txt, .md, .pdf or .docx file up to {CONFIG.maxUploadMb} MB, or up to {IMPORT_LIMITS.maxPhotos} photos of printed pages (JPG, PNG, WebP).</span>
          </div>
        )}

        {doc && (
          <div className="up-preview stack-sm">
            <div className="file-row">
              <span className={"file-badge " + doc.ext.slice(1)}>{doc.ext.slice(1).toUpperCase()}</span>
              <div className="file-meta"><b className="file-name">{doc.name}</b><span className="small muted">{DOC_KIND[doc.ext]} &middot; {fmtSize(doc.size)}{doc.pages ? ` · ${doc.pages} pages` : ""}</span></div>
              {!reading && <button className="btn ghost xs" onClick={() => input.current && input.current.click()}>Change</button>}
              {!reading && <button className="btn ghost xs danger-text" onClick={() => setDoc(null)}>Remove</button>}
            </div>
            {doc.status === "reading" && <div className="small muted" aria-live="polite">Reading {doc.name}…</div>}
            {doc.ext === ".pdf" && doc.status !== "reading" && (
              <ol className="page-strip" aria-label="Pages">
                {Array.from({ length: doc.pages }, (_, i) => <li key={i}><img src={SAMPLE_PAGE(i + 1, doc.scanned)} alt={"Page " + (i + 1)} /><span className="photo-num num">{i + 1}</span></li>)}
              </ol>
            )}
            {doc.status === "scan" && <div className="warnbox small">This PDF is a scan, so it has no text to copy. SmartMock can read its pages on this device instead (up to {IMPORT_LIMITS.maxOcrPages} pages).</div>}
            {doc.status === "ready" && doc.ext !== ".pdf" && <pre className="doc-page" aria-label="Preview">{doc.text.split("\n").slice(0, 40).join("\n")}{doc.text.split("\n").length > 40 ? "\n…" : ""}</pre>}
            {doc.status === "ready" && doc.ext === ".pdf" && <p className="small muted">The text of these pages goes into the box, where you can check it.</p>}
            {doc.simulated && doc.status !== "reading" && <p className="small muted proto-line">Prototype: a sample {doc.ext === ".docx" ? "Word quiz" : "PDF"} stands in for your file.</p>}
          </div>
        )}

        {photos.length > 0 && (
          <div className="up-preview stack-sm">
            <ol className="photo-grid">
              {photos.map((p, i) => (
                <li key={p.id} className="photo-card">
                  <div className="photo-frame"><img src={p.url} alt={"Photo " + (i + 1)} style={{ transform: `rotate(${p.rot}deg)` }} /><span className="photo-num num">{i + 1}</span></div>
                  {!reading && (
                    <div className="photo-actions">
                      <button className="btn ghost xs" onClick={() => setPhotos((a) => a.map((x) => (x.id === p.id ? { ...x, rot: (x.rot + 90) % 360 } : x)))}>Rotate</button>
                      <button className="btn ghost xs" disabled={i === 0} aria-label={"Move photo " + (i + 1) + " up"} onClick={() => movePhoto(i, -1)}>&uarr;</button>
                      <button className="btn ghost xs" disabled={i === photos.length - 1} aria-label={"Move photo " + (i + 1) + " down"} onClick={() => movePhoto(i, 1)}>&darr;</button>
                      <button className="btn ghost xs danger-text" onClick={() => setPhotos((a) => a.filter((x) => x.id !== p.id))}>Remove</button>
                    </div>
                  )}
                </li>
              ))}
              {!reading && photos.length < IMPORT_LIMITS.maxPhotos && <li className="photo-card add"><button className="btn ghost" onClick={() => input.current && input.current.click()}>+ Add more</button></li>}
            </ol>
            <p className="small muted">One page per photo, in order. Flat, bright and straight works best. Handwriting can't be read.</p>
          </div>
        )}

        {(photos.length > 0 || (doc && doc.status === "scan")) && <p className="small privacy-note">🔒 Photos and scanned pages are read on this device and never uploaded.</p>}
        {err && <div className="error" role="alert">{err}</div>}
        {reading && (
          <div className="ocr-progress" aria-live="polite">
            <div className="row"><span className="small">{progress.ready ? `Reading ${progress.label.includes("scanned") ? "page" : "photo"} ${Math.min(progress.n + 1, progress.total)} of ${progress.total}…` : "Getting the reader ready…"}</span><span className="spacer" /><button className="btn ghost xs" onClick={() => { stop(); setProgress(null); }}>Cancel</button></div>
            <div className="bar"><span style={{ width: (progress.ready ? (progress.n / progress.total) * 100 : 4) + "%" }} /></div>
          </div>
        )}
        {!reading && (
          <div className="up-actions">
            <button className="btn ghost" onClick={onClose}>Cancel</button>
            <button className="btn primary" disabled={empty || (doc && doc.status === "reading")} onClick={add}>{primary}</button>
          </div>
        )}
      </div>
    </dialog>
  );
}

function Importer({ onSave }) {
  const [text, setText] = useState("");
  // Where the text in the box came from: typed, a file or photos. It decides the label and the "read from a photo" flag.
  const [from, setFrom] = useState({ kind: "typed", label: "Typed or pasted text" });
  const [note, setNote] = useState(null);
  const [undo, setUndo] = useState(null);
  const [upload, setUpload] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const [result, setResult] = useState(null);
  const [stale, setStale] = useState(false);
  const [picked, setPicked] = useState({});
  const timers = useRef([]);
  const boxRef = useRef(null);
  const resultRef = useRef(null);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));
  const smooth = () => (reduceMotion() ? "auto" : "smooth");

  // Puts text read from a file or photos into the box. What was there can be brought back once.
  const fill = (t2, src, n) => {
    if (text.trim() && text !== t2) setUndo({ text, from }); else setUndo(null);
    setText(t2); setFrom(src); setNote(n); setErr(""); setUpload(null);
    if (result) setStale(true);
    later(() => { try { const box = boxRef.current; if (!box) return; box.focus({ preventScroll: true }); box.setSelectionRange(0, 0); box.scrollTop = 0; box.scrollIntoView({ behavior: smooth(), block: "center" }); } catch (e) {} }, 60);
  };
  const doUndo = () => { setText(undo.text); setFrom(undo.from); setNote(null); setUndo(null); if (result) setStale(true); };

  const findQuestions = () => {
    setErr("");
    if (text.trim().split(/\s+/).length < 10) return setErr("Type or paste the test questions first, or upload a file or photos.");
    setBusy("Finding questions…");
    later(() => {
      setBusy("");
      const r = parseTestPaper(text, { fromPhoto: from.kind === "photos" });
      if (!r.questions.length) { setResult(null); return setErr("We couldn't find numbered questions. Check that each question starts with a number, like 1. or 1)."); }
      r.label = from.label; setResult(r); setStale(false); setPicked(Object.fromEntries(r.questions.map((_, i) => [i, true])));
      later(() => { try { resultRef.current && resultRef.current.scrollIntoView({ behavior: smooth(), block: "start" }); } catch (e) {} }, 50);
    }, 600);
  };
  const save = () => {
    const qs = result.questions.filter((_, i) => picked[i]).map((g) => ({
      id: uid("q"), format: g.format, prompt: g.prompt, answer: g.answer, acceptedAnswers: g.acceptedAnswers, wrongOptions: g.wrongOptions, items: g.items,
      explanation: "", checkExplanation: false, status: "draft", origin: "imported", rule: null, score: null, source: g.excerpt, importLabel: result.label,
      importFlags: g.flags, droppedOptions: g.droppedOptions, createdAt: Date.now(),
    }));
    if (qs.length) onSave(qs);
  };
  const nPicked = Object.values(picked).filter(Boolean).length;
  const groups = result ? result.questions.reduce((acc, q, i) => { const last = acc[acc.length - 1]; if (!last || last.part !== q.part) acc.push({ part: q.part, list: [] }); acc[acc.length - 1].list.push([q, i]); return acc; }, []) : [];
  const locked = !!busy;
  const hasFiles = (e) => Array.from((e.dataTransfer && e.dataTransfer.types) || []).includes("Files");
  return (
    <div className="gen">
      <div className="gen-input">
        <p className="lede-sm">Already have a test paper? Put its questions in the box, with the answers marked if you have them. SmartMock copies the numbered questions, the choices and the answers into this bank as drafts.</p>
        {note && (
          <div className={"fill-note " + note.tone} role="status">
            <span>{note.text}</span>
            {undo && <button className="linkish" onClick={doUndo}>Undo</button>}
          </div>
        )}
        <div className="box-head">
          <label htmlFor="imp-text" className="fill-label">Test questions</label>
          <button className="btn sm" disabled={locked} onClick={() => setUpload({})} aria-haspopup="dialog"><UploadIco /> Upload a file or photos</button>
        </div>
        <div className={"box-wrap" + (dragOver ? " over" : "")}
          onDragOver={(e) => { if (!hasFiles(e) || locked) return; e.preventDefault(); setDragOver(true); }}
          onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDragOver(false); }}
          onDrop={(e) => { if (!hasFiles(e) || locked) return; e.preventDefault(); setDragOver(false); setUpload({ files: Array.from(e.dataTransfer.files) }); }}>
          <textarea id="imp-text" ref={boxRef} rows={12} className="mono-ish" value={text} disabled={locked}
            onChange={(e) => { const v = e.target.value; setText(v); if (!v.trim()) { setFrom({ kind: "typed", label: "Typed or pasted text" }); setNote(null); setUndo(null); } if (result) setStale(true); }}
            placeholder={"Type or paste the test here, or drop a file or photos on this box. For example:\n\n1. What is the largest planet?\na. Earth\n*b. Jupiter\nc. Mars\n\nTrue 2. The Sun is a star.\ncell 3. The basic unit of life is the _____."} />
          {dragOver && <div className="box-drop" aria-hidden="true"><UploadIco /> Drop to upload</div>}
        </div>
        <p className="small muted box-help"><b>Marking the answers:</b> put <code>*</code> before the right choice, like <code>*b.</code> For true or false and identification, write the answer before the number, like <code>True 2.</code> or <code>cell 3.</code> An answer key at the bottom works too.</p>
        <div className="row wrap"><span className="muted small">Try a sample:</span>
          {["science", "ap", "nokey"].map((k) => <button key={k} className="chip" disabled={locked} onClick={() => fill(IMPORT_SAMPLES[k].text, { kind: "typed", label: "Typed or pasted text" }, null)}>{IMPORT_SAMPLES[k].label}</button>)}
          <button className="chip" disabled={locked} onClick={() => setUpload({ sample: "docx" })}>A Word file</button>
          <button className="chip" disabled={locked} onClick={() => setUpload({ sample: "scan" })}>A scanned PDF</button>
          <button className="chip" disabled={locked} onClick={() => setUpload({ sample: "photos" })}>2 photos</button>
        </div>
        <p className="small muted">Only import tests you're allowed to use.</p>
        {err && <div className="error" role="alert">{err}</div>}
        <div className="row">
          <button className="btn primary big" disabled={locked} onClick={findQuestions}>{busy ? "Working…" : result && stale ? "Find questions again" : "Find questions"}</button>
          {busy && <span className="muted small" aria-live="polite">{busy}</span>}
        </div>
      </div>
      {upload && <UploadDialog start={upload} onClose={() => setUpload(null)} onAdd={fill} />}
      {result && (
        <div className="gen-result" ref={resultRef}>
          {stale && <div className="warnbox">The text changed since these were found. Press Find questions again to update them.</div>}
          <div className="gen-summary">
            <div><b className="num">{result.stats.found}</b> questions found &middot; <b className="num">{result.stats.withAnswers}</b> with answers <span className="muted">&middot; {result.label}</span></div>
            <div className="row"><button className="btn primary" disabled={!nPicked} onClick={save}>Save {nPicked} as drafts</button></div>
          </div>
          <div className={"keyline " + (result.stats.keyFound ? "ok" : "none")}>
            {result.stats.keyFound
              ? <>Answer key found: <b className="num">{result.stats.keyEntries - result.stats.keyUnmatched.length}</b> answers matched.{result.stats.keyUnmatched.length > 0 && <> <span className="num">{result.stats.keyUnmatched.length}</span> answers in the key didn't match a question: {result.stats.keyUnmatched.join(", ")}.</>}</>
              : "No answer key found. Questions without an answer are saved as drafts marked Add the answer."}
          </div>
          {groups.map((grp, gi) => (
            <div key={gi} className="part-group">
              {grp.part && <h3 className="part-head">{grp.part}</h3>}
              <div className="qlist">
                {grp.list.map(([q, i]) => (
                  <label className={"qcard pick pop-in" + (picked[i] ? " picked" : "")} style={{ "--d": Math.min(i, 12) * 40 + "ms" }} key={i} htmlFor={"ipick-" + i}>
                    <div className="qmeta">
                      <input type="checkbox" id={"ipick-" + i} checked={!!picked[i]} onChange={(e) => setPicked({ ...picked, [i]: e.target.checked })} />
                      <span className="inum num">#{q.number}</span>
                      <Pill>{q.format === "enumeration" ? "Enumeration" : q.format === "trueFalse" ? "True or false" : q.wrongOptions.length >= 3 ? "Objective · MC or ID" : "Objective · ID only"}</Pill>
                      {q.flags.map((f) => <Pill key={f} tone={f === "noAnswer" ? "bad" : "warn"}>{IMPORT_FLAG_PILL[f]}</Pill>)}
                    </div>
                    <div className="qprompt">{q.prompt}</div>
                    <div className="qanswer">{q.answer ? <><span className="lbl">Answer</span> {q.format === "enumeration" ? q.items.join("; ") : q.answer} <span className="muted">&middot; {ANSWER_FROM[q.answerFrom]}</span></> : <span className="warn-strong">No answer yet</span>}</div>
                    {q.format === "objective" && q.wrongOptions.length > 0 && <div className="qwrong"><span className="lbl">Wrong options</span> {q.wrongOptions.join(" · ")}</div>}
                  </label>
                ))}
              </div>
            </div>
          ))}
          {result.skipped.length > 0 && (
            <div className="skipped">
              <h3>Skipped items <span className="num muted">{result.skipped.length}</span></h3>
              {result.skipped.map((s, i) => <div className="skip-row" key={i}><span className="skip-reason">{IMPORT_SKIP[s.reason] || s.reason}</span><span>#{s.number} &middot; {s.excerpt.split("\n")[0].replace(/^\s*\d+[.)]\s*/, "")}</span></div>)}
            </div>
          )}
          <div className="row"><button className="btn ghost sm" onClick={() => { try { boxRef.current.focus({ preventScroll: true }); boxRef.current.scrollIntoView({ behavior: smooth(), block: "center" }); } catch (e) {} }}>Fix the text and find again</button></div>
        </div>
      )}
    </div>
  );
}

/* ---------- test setup ---------- */
function buildTest(bank, o) {
  const ready = bank.questions.filter((q) => q.status === "ready");
  const count = Math.min(o.count, ready.length);
  const qs = (o.shuffle ? shuffle(ready) : ready.slice()).slice(0, count);
  const items = qs.map((q) => {
    const runAs = q.format === "enumeration" ? "enumeration" : q.format === "trueFalse" ? "trueFalse" : o.style === "multipleChoice" && q.wrongOptions.length >= 3 ? "multipleChoice" : "identification";
    return { q, runAs, choices: runAs === "multipleChoice" ? shuffle([q.answer, ...q.wrongOptions.slice(0, 3)]) : null };
  });
  return { id: uid("t"), bankId: bank.id, bankName: bank.name, hue: hueOf(bank), opts: { ...o, count }, items, startedAt: Date.now() };
}
/* Example past results so the home page has something to show. */
function fakeAttempt(bank, daysAgo, hour, hits, mode) {
  const t = buildTest(bank, { style: "multipleChoice", mode, count: 8, shuffle: true, timer: 0, delivery: "text" });
  const responses = t.items.map((it, k) => {
    const good = k < hits;
    if (it.runAs === "enumeration") return good ? it.q.items.slice() : it.q.items.map((x, j) => (j === 0 ? x : ""));
    if (it.runAs === "trueFalse") return good ? it.q.answer : it.q.answer === "True" ? "False" : "True";
    if (it.runAs === "multipleChoice") return good ? it.q.answer : it.choices.find((c) => c !== it.q.answer);
    return good ? it.q.answer : "";
  });
  const graded = t.items.map((it, k) => ({ ...gradeItem(it, responses[k]), response: responses[k] }));
  const d = new Date(Date.now() - daysAgo * DAY); d.setHours(hour, 10, 0, 0);
  return { ...t, startedAt: d.getTime() - 7 * 6e4, finishedAt: d.getTime(), responses, graded, score: graded.reduce((a, g) => a + g.score, 0), timedOut: false, bestCombo: Math.min(hits, 4) };
}
function Setup({ state, bankId, go, shared, guest }) {
  const v = useVoice();
  const sb = shared ? resolveShared(state, shared, guest) : null;
  const banksWithReady = sb ? [sharedAsBank(sb)] : state.banks.filter((b) => b.questions.some((q) => q.status === "ready"));
  const [bid, setBid] = useState(sb ? "shared:" + shared : bankId || (banksWithReady[0] && banksWithReady[0].id));
  const bank = banksWithReady.find((b) => b.id === bid) || state.banks.find((b) => b.id === bid);
  const ready = bank ? bank.questions.filter((q) => q.status === "ready") : [];
  const [o, setO] = useState({ style: "multipleChoice", mode: "practice", count: 10, shuffle: true, timer: 0, delivery: "text" });
  const count = Math.min(o.count, ready.length) || ready.length;
  const set = (k, val) => setO((x) => ({ ...x, [k]: val }));
  const idOnly = ready.filter((q) => q.format === "objective" && q.wrongOptions.length < 3).length;
  const start = () => go({ view: "test", test: { ...buildTest(bank, { ...o, count, delivery: guest ? "text" : o.delivery }), sharedCode: shared || null } });
  const best = bank ? bestPct(state.attempts, bank.id) : null;
  return (
    <div className="page narrow">
      <button className="crumb" onClick={() => go(shared ? { view: "shared", code: shared } : bankId ? { view: "bank", bankId } : { view: "banks" })}>&larr; {t("Back")}</button>
      <div className={"setup-head hue-" + hueOf(bank)}>
        <div><div className="eyebrow">{t("Set up a test")}</div><h1>{bank ? bank.name : t("Pick a bank")}</h1>
          {bank && <p className="sub"><span className="num">{ready.length}</span> {t("ready questions")}{best != null ? <> &middot; {t("your best is")} <b className="num">{best}%</b></> : " \u00B7 " + t("no tests yet")}</p>}</div>
      </div>
      {!banksWithReady.length ? <div className="empty">{t("No bank has Ready questions yet. Mark some questions Ready first.")}</div> : (
        <div className="setup">
          {!shared && <Field label={t("Bank")} id="st-bank">
            <select id="st-bank" value={bid} onChange={(e) => setBid(e.target.value)}>{banksWithReady.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.questions.filter((q) => q.status === "ready").length} {t("ready")})</option>)}</select>
          </Field>}
          <Field label={t("Answer style")} id="st-style" hint={(o.style === "multipleChoice" && idOnly ? t(idOnly > 1 ? "{n} questions without 3 wrong options will run as identification." : "{n} question without 3 wrong options will run as identification.", { n: idOnly }) + " " : "") + t("Enumeration and true-or-false keep their own format.")}>
            <div className="choice-cards" id="st-style">
              <button type="button" className={o.style === "multipleChoice" ? "on" : ""} aria-pressed={o.style === "multipleChoice"} onClick={() => set("style", "multipleChoice")}><b>{t("Multiple choice")}</b><span>{t("Pick from four options")}</span></button>
              <button type="button" className={o.style === "identification" ? "on" : ""} aria-pressed={o.style === "identification"} onClick={() => set("style", "identification")}><b>{t("Identification")}</b><span>{t("Type or say the answer")}</span></button>
            </div>
          </Field>
          <Field label={t("Mode")} id="st-mode">
            <div className="choice-cards" id="st-mode">
              <button type="button" className={o.mode === "practice" ? "on" : ""} aria-pressed={o.mode === "practice"} onClick={() => set("mode", "practice")}><b>{t("Practice")}</b><span>{t("See right or wrong after each question")}</span></button>
              <button type="button" className={o.mode === "exam" ? "on" : ""} aria-pressed={o.mode === "exam"} onClick={() => set("mode", "exam")}><b>{t("Exam")}</b><span>{t("See your score only after you submit")}</span></button>
            </div>
          </Field>
          <div className="grid2">
            <Field label={t("Number of questions (max {n})", { n: ready.length })} id="st-count"><input id="st-count" type="number" min={1} max={ready.length} value={count} onChange={(e) => set("count", Math.max(1, Math.min(ready.length, +e.target.value || 1)))} /></Field>
            <Field label={t("Timer")} id="st-timer"><select id="st-timer" value={o.timer} onChange={(e) => set("timer", +e.target.value)}><option value={0}>{t("No timer")}</option>{[5, 10, 15, 30, 60].map((m) => <option key={m} value={m}>{t("{m} minutes", { m })}</option>)}</select></Field>
          </div>
          <label className="check" htmlFor="st-shuffle"><input id="st-shuffle" type="checkbox" checked={o.shuffle} onChange={(e) => set("shuffle", e.target.checked)} /> {t("Shuffle questions")}</label>
          <Field label={t("Delivery")} id="st-delivery" hint={guest ? "Voice answers need an account. As a guest you answer by typing or tapping." : o.delivery === "voice" ? t(canListen() ? "Questions are read aloud. Press the mic, say your answer, then confirm the words before they count." : "This browser can read questions aloud but can't take spoken answers here, so you'll type them. Voice answers work in Chrome and Edge.") : null}>
            <div className="seg small" id="st-delivery">
              <button type="button" className={o.delivery === "text" ? "on" : ""} aria-pressed={o.delivery === "text"} onClick={() => set("delivery", "text")}>{t("Text")}</button>
              {canSpeak() && !guest && <button type="button" className={o.delivery === "voice" ? "on" : ""} aria-pressed={o.delivery === "voice"} onClick={() => set("delivery", "voice")}>{t("Voice")}</button>}
            </div>
          </Field>
          <div className="setup-go"><button className="btn primary big" onClick={start} disabled={!ready.length}>{t(o.mode === "exam" ? "Start exam · {n} questions" : "Start practice · {n} questions", { n: count })}</button></div>
        </div>
      )}
    </div>
  );
}


/* ---------- test runner ---------- */
function VoiceBar({ item, onTranscript }) {
  const v = useVoice();
  const [st, setSt] = useState("idle");
  const [partial, setPartial] = useState("");
  const [heard, setHeard] = useState("");
  const [vErr, setVErr] = useState("");
  const offs = useRef([]);
  useEffect(() => { setHeard(""); setPartial(""); setVErr(""); return () => stopSpeaking(); }, [item]);
  useEffect(() => () => { offs.current.forEach((f) => f && f()); try { voice.dictation && voice.dictation.stop(); } catch (e) {} }, []);
  const listen = () => {
    const d = voice.dictation; if (!d) return;
    if (st !== "idle") { d.stop().catch(() => {}); return; }
    setVErr(""); setPartial(""); stopSpeaking();
    offs.current.forEach((f) => f && f());
    let acc = "";
    offs.current = [d.onPartial(({ text }) => setPartial(text)), d.onFinal(({ text }) => { acc = (acc + " " + text).trim(); setHeard(acc); setPartial(""); }), d.onState(({ state }) => setSt(state))];
    d.start().catch((e) => { setSt("idle"); setVErr(e && e.code === "not_granted" ? t("Microphone access is off. Type your answer instead.") : t("Couldn't start listening. Try again or type your answer.")); });
  };
  return (
    <div className="voicebar">
      <button className="btn sm" onClick={() => speakText(spokenQuestion(item))}><SpeakerIcon /> {t("Read aloud")}</button>
      {canListen() && <button className={"btn sm mic" + (st !== "idle" ? " live" : "")} onClick={listen} aria-pressed={st !== "idle"}><MicIcon /> {t(st === "idle" ? "Speak answer" : "Listening… tap to stop")}</button>}
      {(partial || heard) && (
        <div className="heard"><span className="lbl">{t("Heard")}</span> <span>{heard}{partial && <i className="muted"> {partial}</i>}</span>
          {heard && st === "idle" && <><button className="btn primary sm" onClick={() => { onTranscript(heard); setHeard(""); }}>{t("Use this answer")}</button><button className="btn ghost sm" onClick={() => setHeard("")}>{t("Discard")}</button></>}
        </div>
      )}
      {vErr && <span className="error small">{vErr}</span>}
    </div>
  );
}
const SpeakerIcon = () => <svg viewBox="0 0 20 20" className="ico" aria-hidden="true"><path d="M3 8h3l4-3v10l-4-3H3z" fill="currentColor" /><path d="M13 7a4 4 0 010 6M15 5a7 7 0 010 10" stroke="currentColor" fill="none" strokeWidth="1.6" strokeLinecap="round" /></svg>;
const MicIcon = () => <svg viewBox="0 0 20 20" className="ico" aria-hidden="true"><rect x="7" y="2" width="6" height="10" rx="3" fill="currentColor" /><path d="M4.5 9.5a5.5 5.5 0 0011 0M10 15v3" stroke="currentColor" fill="none" strokeWidth="1.6" strokeLinecap="round" /></svg>;
const CHEERS = ["Tama!", "Nice!", "Got it!", "Correct!", "Ayos!", "Spot on!"];
const TYPE_LABEL = { multipleChoice: "Multiple choice", identification: "Identification", enumeration: "Enumeration", trueFalse: "True or false" };

function Runner({ test, finish, quit }) {
  const n = test.items.length, practice = test.opts.mode === "practice", isVoice = test.opts.delivery === "voice";
  const [i, setI] = useState(0);
  const [resp, setResp] = useState(() => test.items.map((it) => (it.runAs === "enumeration" ? it.q.items.map(() => "") : "")));
  const [checked, setChecked] = useState(() => test.items.map(() => null));
  const [order, setOrder] = useState([]);
  const [left, setLeft] = useState(test.opts.timer ? test.opts.timer * 60 : null);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [confirmQuit, setConfirmQuit] = useState(false);
  const respRef = useRef(resp); respRef.current = resp;
  const combos = useMemo(() => { let c = 0, best = 0; order.forEach((k) => { c = checked[k] && checked[k].score === 1 ? c + 1 : 0; best = Math.max(best, c); }); return { now: c, best }; }, [order, checked]);
  const doFinish = useCallback((timedOut) => {
    const r = respRef.current; const graded = test.items.map((it, k) => ({ ...gradeItem(it, r[k]), response: r[k] }));
    finish({ ...test, responses: r, graded, timedOut: !!timedOut, finishedAt: Date.now(), score: graded.reduce((a, g) => a + g.score, 0), bestCombo: practice ? combos.best : null });
  }, [test, combos]);
  useEffect(() => {
    if (left == null) return; if (left <= 0) { doFinish(true); return; }
    const t = setTimeout(() => setLeft((x) => x - 1), 1000); return () => clearTimeout(t);
  }, [left]);
  const item = test.items[i];
  const r = resp[i];
  const setR = (val) => setResp((a) => a.map((x, k) => (k === i ? val : x)));
  const fb = checked[i];
  const locked = practice && !!fb;
  const answered = (k) => { const x = resp[k]; return Array.isArray(x) ? x.some((s) => s.trim()) : !!String(x).trim(); };
  const check = () => { if (locked || !answered(i)) return; setChecked((c) => c.map((x, k) => (k === i ? gradeItem(item, r) : x))); setOrder((o) => [...o, i]); };
  const unanswered = test.items.filter((_, k) => !answered(k)).length;
  const doneCount = practice ? checked.filter(Boolean).length : test.items.filter((_, k) => answered(k)).length;
  const next = () => (i < n - 1 ? setI(i + 1) : practice ? doFinish(false) : setConfirmSubmit(true));
  const onVoice = (t) => {
    if (item.runAs === "enumeration") { const parts = t.split(/,|;|\band\b/).map((s) => s.trim()).filter(Boolean); setR(item.q.items.map((_, k) => parts[k] || r[k] || "")); }
    else if (item.runAs === "trueFalse") { const n2 = normalize(t); setR(/\b(true|tama|totoo)\b/.test(n2) ? "True" : /\b(false|mali)\b/.test(n2) ? "False" : r); }
    else if (item.runAs === "multipleChoice") {
      const n2 = normalize(t); const letter = n2.match(/^(?:letter\s+)?([abcd])$/);
      const pick = letter ? item.choices["abcd".indexOf(letter[1])] : item.choices.find((c) => matchesText(t, [c]));
      if (pick) setR(pick);
    } else setR(t);
  };
  useEffect(() => {
    const h = (e) => {
      const tag = e.target.tagName, onOpt = e.target.classList && e.target.classList.contains("opt");
      if (e.key === "Enter" && (tag === "BODY" || onOpt)) {
        e.preventDefault();
        if (practice && !locked) check(); else if (practice || answered(i)) next();
        return;
      }
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || locked || e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (item.runAs === "multipleChoice") { const k = "abcd".indexOf(key) >= 0 ? "abcd".indexOf(key) : "1234".indexOf(key); if (k >= 0 && item.choices[k]) setR(item.choices[k]); }
      if (item.runAs === "trueFalse") { if (key === "t" || key === "1") setR("True"); if (key === "f" || key === "m" || key === "2") setR("False"); }
    };
    window.addEventListener("keydown", h, true); return () => window.removeEventListener("keydown", h, true);
  });
  const segState = (k) => {
    if (practice && checked[k]) return checked[k].score === 1 ? "ok" : checked[k].score > 0 ? "part" : "no";
    if (!practice && answered(k)) return "done";
    return "";
  };
  const cardFx = locked ? (fb.score === 1 ? " fx-good" : fb.score > 0 ? " fx-part" : " fx-bad") : "";
  return (
    <div className={"runner hue-" + (test.hue || 0)}>
      <div className="run-head">
        <div className="run-title"><span className="demo-tag">{test.bankName}</span><span className="muted small">{t(practice ? "Practice" : "Exam")}{isVoice ? " · " + t("Voice") : ""}</span></div>
        <div className="row">
          {practice && combos.now >= 2 && <span className="combo" key={combos.now}><Flame lit /> <span className="num">{combos.now}</span> {t("in a row")}</span>}
          {left != null && <span className={"timer num" + (left < 60 ? " low" : "")} aria-live="off">{fmtTime(left)}</span>}
          {confirmQuit ? <Confirm text={t("Leave this test? Your answers won't be saved.")} confirmLabel={t("Leave")} onYes={quit} onNo={() => setConfirmQuit(false)} /> : <button className="btn ghost sm" onClick={() => setConfirmQuit(true)}>{t("Leave")}</button>}
        </div>
      </div>
      <nav className="segs" aria-label="Questions">
        {test.items.map((_, k) => <button key={k} className={"segm " + segState(k) + (k === i ? " cur" : "")} onClick={() => setI(k)} aria-label={t("Question {n}", { n: k + 1 })} aria-current={k === i} />)}
      </nav>
      <div className={"qsheet" + cardFx} key={i + (locked ? "-l" : "")}>
        <div className="qnum"><span className="qbig num">{String(i + 1).padStart(2, "0")}</span><span className="muted small"> / {n}</span> <span className="qtype">{item.runAs === "enumeration" ? t("Enumeration · {n} items, any order", { n: item.q.items.length }) : t(TYPE_LABEL[item.runAs])}</span></div>
        <div className="qtext">{item.q.prompt}</div>
        {isVoice && !locked && <VoiceBar item={item} onTranscript={onVoice} />}
        <div className="answer-area">
          {item.runAs === "multipleChoice" && (
            <div className="options" role="radiogroup" aria-label={t("Choices")}>
              {item.choices.map((c, k) => {
                let cls = "opt"; if (r === c) cls += " sel";
                if (locked) { if (c === item.q.answer) cls += " right"; else if (r === c) cls += " wrong"; }
                return <button key={k} role="radio" aria-checked={r === c} className={cls} disabled={locked} onClick={() => setR(c)} style={{ "--d": k * 50 + "ms" }}><span className="bubble">{"ABCD"[k]}</span><span>{c}</span></button>;
              })}
            </div>
          )}
          {item.runAs === "trueFalse" && (
            <div className="options tf" role="radiogroup" aria-label={t("True or false")}>
              {["True", "False"].map((c, k) => { let cls = "opt"; if (r === c) cls += " sel"; if (locked) { if (c === item.q.answer) cls += " right"; else if (r === c) cls += " wrong"; } return <button key={c} role="radio" aria-checked={r === c} className={cls} disabled={locked} onClick={() => setR(c)} style={{ "--d": k * 50 + "ms" }}><span className="bubble">{t(c)[0]}</span><span>{t(c)}</span></button>; })}
            </div>
          )}
          {item.runAs === "identification" && (
            <><label htmlFor={"ans-" + i} className="sr">{t("Your answer")}</label><input id={"ans-" + i} className="big-input" placeholder={t("Type your answer")} value={r} disabled={locked} onChange={(e) => setR(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (practice && !locked) check(); else if (r.trim()) next(); } }} autoComplete="off" autoFocus /></>
          )}
          {item.runAs === "enumeration" && (
            <div className="enum">{r.map((x, k) => <div className="enum-row" key={k}><span className="num muted">{k + 1}.</span><input id={`enum-${i}-${k}`} aria-label={t("Item {n}", { n: k + 1 })} value={x} disabled={locked} onChange={(e) => setR(r.map((y, j) => (j === k ? e.target.value : y)))} autoComplete="off" /></div>)}</div>
          )}
        </div>
        {locked && <Feedback item={item} g={fb} response={r} cheer={(LANG === "tl" ? CHEERS_TL : CHEERS)[(i + order.length) % CHEERS.length]} />}
      </div>
      <div className="run-foot">
        <button className="btn ghost" disabled={i === 0} onClick={() => setI(i - 1)}>{t("Previous")}</button>
        <span className="keys muted small">{item.runAs === "multipleChoice" && !locked ? t(practice ? "Keys: A–D to pick, Enter to check" : "Keys: A–D to pick, Enter to go on") : item.runAs === "trueFalse" && !locked ? t(practice ? "Keys: T or F, Enter to check" : "Keys: T or F, Enter to go on") : ""}</span>
        <span className="spacer" />
        {practice && !locked && <button className="btn ghost" onClick={() => setI(Math.min(n - 1, i + 1))} disabled={i === n - 1}>{t("Skip")}</button>}
        {practice && !locked && <button className="btn primary big" disabled={!answered(i)} onClick={check}>{t("Check answer")}</button>}
        {practice && locked && <button className="btn primary big" onClick={next}>{t(i < n - 1 ? "Next question" : "See results")}</button>}
        {!practice && i < n - 1 && <button className="btn primary big" onClick={() => setI(i + 1)}>{t("Next")}</button>}
        {!practice && (confirmSubmit ? <Confirm text={unanswered ? t("{n} unanswered. Submit anyway?", { n: unanswered }) : t("Submit your exam?")} confirmLabel={t("Submit")} onYes={() => doFinish(false)} onNo={() => setConfirmSubmit(false)} /> : <button className={"btn " + (i === n - 1 ? "primary big" : "")} onClick={() => setConfirmSubmit(true)}>{t("Submit exam")}</button>)}
      </div>
      <div className="run-progress muted small">{t(practice ? "{a} of {b} checked" : "{a} of {b} answered", { a: doneCount, b: n })}</div>
    </div>
  );
}
function Feedback({ item, g, response, cheer }) {
  const ok = g.score === 1, part = !ok && g.score > 0;
  return (
    <div className={"feedback " + (ok ? "ok" : part ? "part" : "no")} role="status">
      <div className="fb-head"><span className="fb-icon">{ok ? <Check /> : part ? "½" : <Cross />}</span>{ok ? cheer : part ? t("Partly right · {hit} of {total} items", { hit: g.hit, total: g.total }) : t("Not quite")}</div>
      {!ok && <div><span className="lbl">{t("Correct answer")}</span> <b>{correctText(item.q)}</b></div>}
      {item.runAs === "identification" && ok && normalize(response) !== normalize(item.q.answer) && <div className="muted small">{t("Counted as correct. Saved answer: {a}", { a: item.q.answer })}</div>}
      {item.q.explanation && <div className="expl">{item.q.explanation}</div>}
      {item.q.source && <div className="excerpt">{item.q.source}</div>}
    </div>
  );
}

/* ---------- results ---------- */
const PASS_MARK = 75;
function Confetti({ run }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!run || reduceMotion()) return;
    const cv = ref.current; if (!cv) return; const ctx = cv.getContext("2d");
    const W = (cv.width = window.innerWidth), H = (cv.height = window.innerHeight);
    const cs = getComputedStyle(document.documentElement);
    const cols = [0, 1, 2, 3, 4].map((k) => cs.getPropertyValue("--hl-" + k).trim() || "#ffd93d");
    const ps = Array.from({ length: 140 }, () => ({ x: W / 2 + (Math.random() - 0.5) * W * 0.3, y: H * 0.35, vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 14 - 4, s: 5 + Math.random() * 7, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, c: cols[Math.floor(Math.random() * cols.length)] }));
    let raf, t0 = performance.now();
    const step = (t) => {
      ctx.clearRect(0, 0, W, H);
      ps.forEach((p) => { p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); });
      if (t - t0 < 2600) raf = requestAnimationFrame(step); else ctx.clearRect(0, 0, W, H);
    };
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf);
  }, [run]);
  return <canvas ref={ref} className="confetti" aria-hidden="true" />;
}
function useCountUp(target, ms = 900) {
  const [v, setV] = useState(reduceMotion() ? target : 0);
  useEffect(() => {
    if (reduceMotion()) { setV(target); return; }
    let raf, t0; const step = (t) => { if (!t0) t0 = t; const k = Math.min(1, (t - t0) / ms); setV(Math.round(target * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf);
  }, [target]);
  return v;
}
function Results({ attempt, attempts, go, fresh, guest, onSignUp }) {
  const home = attempt.sharedCode ? { view: "shared", code: attempt.sharedCode } : { view: "bank", bankId: attempt.bankId };
  const again = attempt.sharedCode ? { view: "setup", shared: attempt.sharedCode } : { view: "setup", bankId: attempt.bankId };
  const n = attempt.items.length, score = attempt.score, p = pct(score, n);
  const shown = useCountUp(p);
  const [only, setOnly] = useState(false);
  const right = attempt.graded.filter((g) => g.score === 1).length;
  const prevBest = attempts.filter((a) => a.bankId === attempt.bankId && a.id !== attempt.id && a.finishedAt < attempt.finishedAt).reduce((m, a) => Math.max(m, pct(a.score, a.items.length)), -1);
  const newBest = fresh && prevBest >= 0 && p > prevBest;
  const verdict = t(p >= 90 ? "Excellent!" : p >= PASS_MARK ? "Passed!" : p >= 50 ? "Almost there" : "Keep reviewing");
  const byType = {};
  attempt.items.forEach((it, k) => { const b = (byType[it.runAs] = byType[it.runAs] || { got: 0, of: 0 }); b.got += attempt.graded[k].score; b.of += 1; });
  return (
    <div className="page">
      <Confetti run={fresh && p >= PASS_MARK} />
      <button className="crumb" onClick={() => go(home)}>&larr; {attempt.bankName}</button>
      <div className={"score-head hue-" + (attempt.hue || 0)}>
        <div className="score-ring-wrap"><Ring value={shown} size={148} stroke={14} label={t("Score {p}%", { p })}><text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" className="ring-big num">{shown}%</text></Ring></div>
        <div className="score-main">
          <div className="eyebrow">{t(attempt.opts.mode === "exam" ? "Exam results" : "Practice results")} &middot; {ago(attempt.finishedAt)}</div>
          <h1 className="verdict">{verdict}</h1>
          <p className="score-line"><b className="num">{Number.isInteger(score) ? score : score.toFixed(2)}</b> {t("out of")} <b className="num">{n}</b> &middot; {t("passing mark is")} <span className="num">{PASS_MARK}%</span>{attempt.timedOut ? t(" · time ran out") : ""}</p>
          <div className="chips">
            {newBest && <span className="chip-stat best">{t("New best for this bank")}</span>}
            <span className="chip-stat"><b className="num">{right}</b> {t("fully correct")}</span>
            <span className="chip-stat"><b className="num">{fmtTime((attempt.finishedAt - attempt.startedAt) / 1000)}</b> {t("taken")}</span>
            {attempt.bestCombo >= 2 && <span className="chip-stat"><Flame lit /> {t("best run")} <b className="num">{attempt.bestCombo}</b> {t("in a row")}</span>}
          </div>
          <div className="row wrap">
            <button className="btn ink big" onClick={() => go(again)}>{t("Take another test")}</button>
            <button className="btn ghost-ink" onClick={() => go(home)}>{t(attempt.sharedCode ? "Back to shared bank" : "Back to bank")}</button>
          </div>
        </div>
      </div>
      {guest && <div className="guest-note"><div><b>You took this test as a guest, so this result isn't saved.</b> Make a free account to keep your scores, build your own banks and answer by voice.</div><button className="btn primary" onClick={onSignUp}>Sign up or log in</button></div>}
      <div className="breakdown">
        {Object.entries(byType).map(([tp, v]) => (
          <div className="bd" key={tp}>
            <div className="bd-top"><span>{t(TYPE_LABEL[tp])}</span><span className="num">{Number.isInteger(v.got) ? v.got : v.got.toFixed(1)}/{v.of}</span></div>
            <div className="bd-track"><div className="bd-bar" style={{ width: pct(v.got, v.of) + "%" }} /></div>
          </div>
        ))}
      </div>
      <div className="section-head"><h2>{t("Your answers")}</h2><label className="check" htmlFor="rs-only"><input id="rs-only" type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} /> {t("Show only mistakes")}</label></div>
      <div className="results">
        {attempt.items.map((it, k) => {
          const g = attempt.graded[k]; if (only && g.score === 1) return null;
          const ok = g.score === 1, part = !ok && g.score > 0;
          return (
            <div className={"res-row pop-in " + (ok ? "ok" : part ? "part" : "no")} style={{ "--d": Math.min(k, 10) * 40 + "ms" }} key={k}>
              <div className="res-mark" aria-label={t(ok ? "Correct" : part ? "Partly correct" : "Wrong")}>{ok ? <Check /> : part ? "½" : <Cross />}</div>
              <div className="res-body">
                <div className="qnum"><span className="num">{k + 1}.</span> <span className="qtype">{t(TYPE_LABEL[it.runAs])}</span>{part && <span className="muted small"> {t("{hit} of {total} items", { hit: g.hit, total: g.total })}</span>}</div>
                <div className="qprompt">{it.q.prompt}</div>
                <div className="res-ans"><div><span className="lbl">{t("Your answer")}</span> <span className={g.score === 0 ? "strike" : ""}>{responseText(it, g.response)}</span></div>{!ok && <div><span className="lbl">{t("Correct")}</span> <b>{correctText(it.q)}</b></div>}</div>
                {it.q.explanation && <div className="expl">{it.q.explanation}</div>}
                {it.q.source && <div className="excerpt">{it.q.source}</div>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- sharing ---------- */
const SelectIcon = () => <svg viewBox="0 0 20 20" className="ico" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="2.5" y="2.5" width="6" height="6" rx="1.6" /><path d="M4 5.6l1.2 1.2L7.4 4.4" /><rect x="2.5" y="11.5" width="6" height="6" rx="1.6" /><path d="M11.5 5.5h6M11.5 14.5h6" /></svg>;
const CheckIcon = () => <svg viewBox="0 0 20 20" className="ico" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 10.5l4 4 8-9" /></svg>;
const TrashIcon = () => <svg viewBox="0 0 20 20" className="ico" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M3.5 5.5h13M8 5.5V3.8h4v1.7M5.2 5.5l.9 11h7.8l.9-11M8.5 8.5v5.5M11.5 8.5v5.5" /></svg>;
const ShareIcon = () => <svg viewBox="0 0 20 20" className="ico" aria-hidden="true"><circle cx="5" cy="10" r="2.4" fill="currentColor" /><circle cx="15" cy="4.5" r="2.4" fill="currentColor" /><circle cx="15" cy="15.5" r="2.4" fill="currentColor" /><path d="M7 9l6-3.4M7 11l6 3.4" stroke="currentColor" strokeWidth="1.6" /></svg>;
function SharePanel({ bank, ready, update, toast, onClose }) {
  const [confirmOff, setConfirmOff] = useState(false);
  const codeRef = useRef(null);
  const setShare = (share) => update((s) => ({ ...s, banks: s.banks.map((b) => (b.id === bank.id ? { ...b, share } : b)) }));
  const share = liveShare(bank);
  const code = share ? fmtCode(share.code) : "";
  const link = share ? "https://" + SHARE_HOST + share.code : "";
  const now = Date.now(), end = share ? shareEnd(share) : 0, left = share ? manilaDay(end) - manilaDay(now) : 0;
  const keepTo = now + SHARE_DAYS * DAY_MS, canKeep = share && manilaDay(keepTo) > manilaDay(end);
  /* If the browser blocks the clipboard, select the code so it can be copied by hand. */
  const copy = (text, done) => {
    const fallback = () => { const r = document.createRange(); r.selectNodeContents(codeRef.current); const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r); toast("Couldn't copy. The code is selected, so copy it yourself."); };
    try { navigator.clipboard.writeText(text).then(() => toast(done), fallback); } catch (err) { fallback(); }
  };
  return (
    <div className="share-panel">
      <div className="share-head"><b>Share this bank</b><button className="btn ghost sm" onClick={onClose}>Close</button></div>
      {!share ? (
        <>
          <p className="share-copy">Turn on sharing to get a short code for this bank, and give it to classmates. Anyone with the code can <b>take a test</b> from this bank, even without an account. People who are signed in can also <b>save their own copy</b>. Nobody else can change your bank, and you won't see their answers.</p>
          <ul className="share-facts">
            <li>Only your <b className="num">{ready}</b> Ready questions are shared. Drafts stay private.</li>
            <li>People see your first name and the bank name, nothing else about you.</li>
            <li>Sharing turns off by itself after 30 days unless you keep it on, and you can turn it off anytime. Copies people already saved stay theirs.</li>
          </ul>
          <div><button className="btn primary" disabled={!ready} onClick={() => { setShare({ code: newCode(), since: Date.now(), until: Date.now() + SHARE_DAYS * DAY_MS, copies: 0 }); toast("Sharing turned on"); }}>Turn on sharing</button>{!ready && <span className="muted small"> Mark some questions Ready first.</span>}</div>
        </>
      ) : (
        <>
          <div className="share-code-box">
            <span className="share-code-label" id="share-code-label">Share code</span>
            <span className="share-code" ref={codeRef} aria-labelledby="share-code-label share-code-value" id="share-code-value">{code}</span>
            <span className="small share-code-help">Classmates type it in the share box on the SmartMock start page, or under Banks if they're signed in.</span>
            <div className="row wrap">
              <button className="btn primary" onClick={() => copy(code, "Code copied")}>Copy code</button>
              <button className="btn" onClick={() => copy(link, "Link copied")} title={link}>Copy link</button>
            </div>
            <span className="muted small">The link has the same code in it and opens the bank straight away, handy in a group chat.</span>
          </div>
          <div className="muted small">Sharing on since {shortDate(share.since)} &middot; saved as a copy <span className="num">{share.copies}</span> {share.copies === 1 ? "time" : "times"} &middot; shares <span className="num">{ready}</span> Ready questions</div>
          <div className={"small share-ends" + (left <= 3 ? " warn-text" : " muted")}>{left <= 3 ? <>Sharing turns off by itself {left <= 0 ? "today" : left === 1 ? "tomorrow" : <>in <span className="num">{left}</span> days</>}, on <b>{shortDate(end)}</b>.</> : <>Sharing turns off by itself on <b>{shortDate(end)}</b>.</>}</div>
          <div className="row wrap">
            {confirmOff ? <Confirm text="Turn off sharing? The code stops working right away. Copies already saved are not affected." confirmLabel="Turn off" onYes={() => { setShare(null); setConfirmOff(false); toast("Sharing turned off"); }} onNo={() => setConfirmOff(false)} /> : (
              <>
                {canKeep && <button className="btn sm" onClick={() => { setShare({ ...share, until: keepTo }); toast("Sharing now stays on until " + shortDate(keepTo) + "."); }}>Keep sharing until {shortDate(keepTo)}</button>}
                <button className="btn sm" onClick={() => { setShare({ ...share, code: newCode(), since: Date.now(), until: Date.now() + SHARE_DAYS * DAY_MS }); toast("New code made. The old one no longer works."); }}>Make a new code</button>
                <button className="btn ghost sm danger-text" onClick={() => setConfirmOff(true)}>Turn off sharing</button>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
function OpenShared({ go, onOpen, label, id = "os-code", button }) {
  const [v, setV] = useState("");
  const [err, setErr] = useState("");
  const submit = (e) => { e.preventDefault(); const c = codeFrom(v); if (!c) return setErr(t("Enter the 8-character code, like {code}.", { code: DEMO_CODE })); setErr(""); if (onOpen) onOpen(c); else go({ view: "shared", code: c }); };
  return (
    <form className="open-shared" onSubmit={submit} noValidate>
      <div className="open-shared-row">
        <label htmlFor={id}>{label || t("Got a code from a classmate?")}</label>
        <input id={id} className="code-input" placeholder="XXXX-XXXX" value={v} onChange={(e) => { setV(typedCode(e.target.value)); setErr(""); }} autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="go" aria-describedby={id + "-hint"} aria-invalid={err ? true : undefined} />
        <button className={"btn" + (button ? " open-btn" : "")}>{button || t("Open")}</button>
      </div>
      {err ? <div className="error small" role="alert" id={id + "-hint"}>{err}</div> : <div className="muted small" id={id + "-hint"}>{t("Try the demo code")} <button type="button" className="linkish num" onClick={() => { setV(DEMO_CODE); setErr(""); }}>{DEMO_CODE}</button></div>}
    </form>
  );
}
function GuestBox({ onGuest }) {
  return (
    <section className="guest-box" aria-labelledby="guest-title">
      <div className="guest-head">
        <span className="guest-ico"><CodeIcon /></span>
        <div><b id="guest-title">Got a share code?</b><div className="small guest-sub">Take a classmate's test without an account.</div></div>
      </div>
      <OpenShared onOpen={onGuest} label="Share code" id="guest-code" button="Open test" />
      <div className="muted small guest-more">Guests answer by typing or tapping, and results aren't saved. Making banks, saving results and voice answers need an account.</div>
    </section>
  );
}
const CodeIcon = () => <svg viewBox="0 0 24 24" className="ico" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M10 4 8 20M16 4l-2 16M4.5 9h15M4 15h15" /></svg>;
/* Looks up a share code. In the real app this is GET /api/shared/{code}, which works without signing in. */
function resolveShared(state, code, guest) {
  const own = state.banks.find((b) => liveShare(b) && b.share.code === code);
  const me = (state.user || state.lastUser || { name: "Ana Reyes" }).name.split(" ")[0];
  if (own) return { mine: !guest, code, name: own.name, owner: me, hue: own.hue, questions: own.questions.filter((q) => q.status === "ready") };
  const o = state.others.find((x) => x.code === code);
  return o ? { mine: false, code, name: o.name, owner: o.owner, hue: 1, questions: o.questions.filter((q) => q.status === "ready") } : null;
}
const sharedAsBank = (sb) => ({ id: "shared:" + sb.code, name: sb.name, hue: sb.hue != null ? sb.hue : 1, questions: sb.questions });
function SharedPreview({ state, code, update, go, toast, guest, onLogin }) {
  const sb = resolveShared(state, code, guest);
  if (!sb) return (
    <div className="page narrow">{!guest && <button className="crumb" onClick={() => go({ view: "banks" })}>&larr; All banks</button>}
      <div className="empty"><b>This code doesn't work.</b><br />Sharing may be off or may have ended, or the owner made a new code. Ask them for the current one.{guest && <div style={{ marginTop: 14 }}><button className="btn" onClick={() => onLogin()}>Back to the start page</button></div>}</div></div>
  );
  const { name, owner, mine } = sb, qs = sb.questions;
  const already = !guest && state.banks.find((b) => b.copiedFrom && b.copiedFrom.code === code);
  const save = () => {
    const nb = { id: uid("b"), hue: (state.banks.length + 1) % 5, name: name, createdAt: Date.now(), copiedFrom: { code, owner, name },
      questions: qs.map((q) => ({ ...q, id: uid("q"), status: "ready", checkExplanation: false, createdAt: Date.now() })) };
    update((s) => ({ ...s, banks: [nb, ...s.banks] }));
    toast(`Saved ${qs.length} questions to your banks`); go({ view: "bank", bankId: nb.id });
  };
  const counts = qs.reduce((a, q) => ((a[q.format] = (a[q.format] || 0) + 1), a), {});
  return (
    <div className="page">
      {!guest && <button className="crumb" onClick={() => go({ view: "banks" })}>&larr; All banks</button>}
      <div className={"shared-hero hue-" + (sb.hue != null ? sb.hue : 1)}>
        <div className="eyebrow">Shared bank &middot; code <span className="num">{fmtCode(code)}</span></div>
        <h1>{name}</h1>
        <p className="sub">Shared by {owner} &middot; <span className="num">{qs.length}</span> questions{counts.objective ? ` \u00B7 ${counts.objective} objective` : ""}{counts.enumeration ? ` \u00B7 ${counts.enumeration} enumeration` : ""}{counts.trueFalse ? ` \u00B7 ${counts.trueFalse} true or false` : ""}</p>
        {mine && <div className="warnbox">This is your own bank. This is what people with the code see.</div>}
        <div className="row wrap">
          <button className="btn ink big" disabled={!qs.length} onClick={() => go({ view: "setup", shared: code })}>Take a test</button>
          {!mine && (guest
            ? <button className="btn ghost-ink" onClick={() => onLogin("login")}>Log in to save a copy</button>
            : <button className="btn ghost-ink" onClick={save}>{already ? "Save another copy" : "Save a copy to my banks"}</button>)}
          {already && <button className="btn ghost" onClick={() => go({ view: "bank", bankId: already.id })}>Open my copy</button>}
        </div>
        <div className="small share-note">{guest ? "You're a guest, so you can take this test without an account. Your score won't be saved, and voice answers need an account." : mine ? "" : `A saved copy is yours to edit. ${owner} won't see your answers or scores.`}</div>
      </div>
      <div className="qlist">
        {qs.map((q, k) => (
          <div className="qcard" key={q.id}>
            <div className="qmeta"><span className="num muted">{k + 1}.</span><Pill>{formatLabel(q)}</Pill></div>
            <div className="qprompt">{q.prompt}</div>
            <div className="muted small">Answers stay hidden until you take the test.</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- preferences ---------- */
const LANGS = [
  { code: "en", name: "English", desc: "Buttons, menus and messages in English" },
  { code: "tl", name: "Tagalog", desc: "Mga button, menu at mensahe sa Tagalog" },
];
function Preferences({ user, update, toast }) {
  const lang = (user.prefs && user.prefs.lang) || "en";
  const setLang = (code) => {
    if (code === lang) return;
    update((s) => ({ ...s, user: { ...s.user, prefs: { ...(s.user.prefs || {}), lang: code } } }));
    toast(code === "tl" ? "Na-save. Tagalog na ang wika ng app." : "Saved. The app is now in English.");
  };
  return (
    <div className="page narrow">
      <div className="page-head"><div><h1>{t("Preferences")}</h1><p className="sub">{t("Settings that follow your account on every device.")}</p></div></div>
      <section className="pref-card">
        <div className="pref-head"><h2 id="pref-lang">{t("Language")}</h2><p className="muted small">{t("Language of buttons, menus and messages. Your questions stay in the language you wrote them in.")}</p></div>
        <div className="lang-options" role="radiogroup" aria-labelledby="pref-lang">
          {LANGS.map((l) => (
            <button key={l.code} role="radio" aria-checked={lang === l.code} className={"lang-opt" + (lang === l.code ? " on" : "")} onClick={() => setLang(l.code)} lang={l.code === "tl" ? "fil" : "en"}>
              <span className="lang-code">{l.code.toUpperCase()}</span>
              <span className="lang-text"><b>{l.name}</b><span>{l.desc}</span></span>
              <span className="lang-check" aria-hidden="true">{lang === l.code && <Check />}</span>
            </button>
          ))}
        </div>
      </section>
      {lang === "tl" && <p className="muted small proto-note">{t("Prototype: Home, the bank list and page, taking a test and results are in Tagalog so far. The question editor, the generator and sharing are still in English here. In the real app every screen follows this setting.")}</p>}
    </div>
  );
}

/* ---------- tests hub ---------- */
function TestsHub({ state, go }) {
  return (
    <div className="page">
      <div className="page-head"><div><h1>{t("Results")}</h1><p className="sub">{t("Every test you've taken, newest first.")}</p></div><button className="btn primary big" onClick={() => go({ view: "setup" })}><NavIcon name="play" /> {t("Start a test")}</button></div>
      {state.attempts.length ? (
        <div className="hist">
          {state.attempts.map((a, k) => {
            const p = pct(a.score, a.items.length);
            return (
              <button className={"hist-row pop-in hue-" + (a.hue || 0)} style={{ "--d": Math.min(k, 8) * 40 + "ms" }} key={a.id} onClick={() => go({ view: "results", attemptId: a.id })}>
                <span className={"hist-ring" + (p >= PASS_MARK ? " pass" : "")}><Ring value={p} size={50} stroke={5} label={t("Score {p}%", { p })} /></span>
                <span className="hist-main"><b>{a.bankName}</b><span className="muted small">{t(a.opts.mode === "exam" ? "Exam" : "Practice")} &middot; {t("{n} questions", { n: a.items.length })} &middot; {ago(a.finishedAt)}, {new Date(a.finishedAt).toLocaleTimeString(locale(), { hour: "numeric", minute: "2-digit" })}</span></span>
                <span className={"hist-verdict" + (p >= PASS_MARK ? " pass" : "")}>{t(p >= PASS_MARK ? "Passed" : "Review")}</span>
              </button>
            );
          })}
        </div>
      ) : <div className="empty">{t("No tests taken yet. Your results will show up here.")}</div>}
    </div>
  );
}

/* ---------- app shell ---------- */
function App() {
  const [state, setState] = useState(loadState);
  const [route, setRoute] = useState({ view: "home" });
  const [toastMsg, setToastMsg] = useState("");
  const [menu, setMenu] = useState(false);
  const [resetAsk, setResetAsk] = useState(false);
  const [guest, setGuest] = useState(false);
  const [authStart, setAuthStart] = useState(null); /* opens the log in or sign up dialog when a guest asks for it */
  useEffect(() => saveState(state), [state]);
  useEffect(() => { if (!toastMsg) return; const t = setTimeout(() => setToastMsg(""), 2600); return () => clearTimeout(t); }, [toastMsg]);
  const update = (fn) => setState((s) => fn(s));
  const go = (r) => { setRoute(r); setMenu(false); window.scrollTo(0, 0); };
  LANG = (!guest && state.user && state.user.prefs && state.user.prefs.lang) || "en";
  useEffect(() => { document.documentElement.lang = LANG === "tl" ? "fil" : "en"; }, [LANG]);
  const startQuick = (bank) => go({ view: "test", test: buildTest(bank, { style: "multipleChoice", mode: "practice", count: 10, shuffle: true, timer: 0, delivery: "text" }) });
  if (!state.user && !guest) return <><Auth start={authStart} onAuth={(u) => { update((s) => ({ ...s, user: u })); setAuthStart(null); setRoute({ view: "home" }); window.scrollTo(0, 0); }} onGuest={(c) => { setGuest(true); setRoute({ view: "shared", code: c }); }} /><Toast msg={toastMsg} /></>;
  if (guest) {
    /* Guests: only a shared bank's test. Nothing is saved, and there is no voice. */
    const toStart = (as) => { setGuest(false); setAuthStart(typeof as === "string" ? as : null); setRoute({ view: "home" }); window.scrollTo(0, 0); };
    let gb;
    if (route.view === "test") gb = <Runner test={route.test} quit={() => go({ view: "shared", code: route.test.sharedCode })} finish={(a) => go({ view: "results", attempt: a, fresh: true })} />;
    else if (route.view === "results" && route.attempt) gb = <Results key={route.attempt.id} attempt={route.attempt} attempts={[]} go={go} fresh={!!route.fresh} guest onSignUp={() => toStart("signup")} />;
    else if (route.view === "setup" && route.shared) gb = <Setup key={"g" + route.shared} state={state} shared={route.shared} guest go={go} />;
    else gb = <SharedPreview state={state} code={route.code || ""} update={update} go={go} toast={setToastMsg} guest onLogin={toStart} />;
    return (
      <div className="shell">
        <header className="top guest-top"><div className="top-in">
          <span className="brand"><Logo /> <span className="brand-word">SmartMock</span></span><span className="pill pill-accent">Guest</span>
          <span className="spacer" />
          <button className="btn sm" onClick={() => toStart("login")}>Log in or sign up</button>
        </div></header>
        <main key={route.view} className="view-in">{gb}</main>
        <Toast msg={toastMsg} />
      </div>
    );
  }
  const bank = route.bankId && state.banks.find((b) => b.id === route.bankId);
  const lastBank = state.attempts[0] && state.banks.find((b) => b.id === state.attempts[0].bankId && b.questions.some((q) => q.status === "ready"));
  const startTest = () => go({ view: "setup", bankId: route.view === "bank" && bank && bank.questions.some((q) => q.status === "ready") ? bank.id : lastBank ? lastBank.id : undefined });
  let body;
  if (route.view === "test") body = <Runner test={route.test} quit={() => go(route.test.sharedCode ? { view: "shared", code: route.test.sharedCode } : { view: "bank", bankId: route.test.bankId })} finish={(a) => { update((s) => ({ ...s, attempts: [a, ...s.attempts].slice(0, 30) })); go({ view: "results", attemptId: a.id, fresh: true }); }} />;
  else if (route.view === "results") { const a = state.attempts.find((x) => x.id === route.attemptId); body = a ? <Results key={a.id} attempt={a} attempts={state.attempts} go={go} fresh={!!route.fresh} /> : <Home state={state} go={go} startQuick={startQuick} startTest={startTest} />; }
  else if (route.view === "setup") body = <Setup key={route.bankId || route.shared || "any"} state={state} bankId={route.bankId} shared={route.shared} go={go} />;
  else if (route.view === "shared") body = <SharedPreview state={state} code={route.code} update={update} go={go} toast={setToastMsg} />;
  else if (route.view === "tests") body = <TestsHub state={state} go={go} />;
  else if (route.view === "prefs") body = <Preferences user={state.user} update={update} toast={setToastMsg} />;
  else if (route.view === "banks") body = <Banks state={state} update={update} go={go} toast={setToastMsg} />;
  else if (route.view === "bank" && bank) body = <BankView key={bank.id} bank={bank} update={update} go={go} toast={setToastMsg} initialFilter={route.filter} />;
  else body = <Home state={state} go={go} startQuick={startQuick} startTest={startTest} />;
  const inTest = route.view === "test";
  const navOn = (v) => (route.view === v || (v === "banks" && (route.view === "bank" || route.view === "shared")) || (v === "tests" && route.view === "results") ? "on" : "");
  const drafts = state.banks.reduce((n, b) => n + b.questions.filter((q) => q.status === "draft").length, 0);
  const NAV = [{ v: "home", label: "Home", icon: "home" }, { v: "banks", label: "Banks", icon: "banks" }, { v: "tests", label: "Results", icon: "results" }];
  const tab = (n) => (
    <button key={n.v} className={"tab " + navOn(n.v)} aria-current={navOn(n.v) ? "page" : undefined} onClick={() => go({ view: n.v })}>
      <span className="tab-ico"><NavIcon name={n.icon} />{n.v === "banks" && <DraftBadge n={drafts} />}</span><span className="tab-label">{t(n.label)}</span>
    </button>
  );
  const menuEl = menu && (
    <div className="menu">
      <div className="menu-who"><b>{state.user.name}</b><span className="muted small">{state.user.email}</span><span className="muted small">{t("Age {n}", { n: ageOn(state.user.birthdate) })}</span></div>
      <button className="menu-item split" onClick={() => go({ view: "prefs" })}><span>{t("Preferences")}</span><span className="muted small">{LANG === "tl" ? "Tagalog" : "English"}</span></button>
      {resetAsk ? <Confirm text={t("Reset all demo banks and results?")} confirmLabel={t("Reset")} onYes={() => { const s = seed(); setState({ ...s, user: state.user }); setResetAsk(false); go({ view: "home" }); setToastMsg(t("Demo data reset")); }} onNo={() => setResetAsk(false)} /> :
        <button className="menu-item" onClick={() => setResetAsk(true)}>{t("Reset demo data")}</button>}
      <button className="menu-item" onClick={() => { update((s) => ({ ...s, user: null, lastUser: s.user })); setMenu(false); setAuthStart(null); setRoute({ view: "home" }); }}>{t("Log out")}</button>
    </div>
  );
  return (
    <div className={"shell" + (inTest ? " focus" : " has-tabbar")}>
      <header className="top main-top">
        <div className="top-in">
          <button className="brand" onClick={() => !inTest && go({ view: "home" })} aria-label="SmartMock home"><Logo /> <span className="brand-word">SmartMock</span></button>
          {!inTest && <nav className="mainnav" aria-label="Main">{NAV.map((n) => (
            <button key={n.v} className={navOn(n.v)} aria-current={navOn(n.v) ? "page" : undefined} onClick={() => go({ view: n.v })}><NavIcon name={n.icon} /><span>{t(n.label)}</span>{n.v === "banks" && <DraftBadge n={drafts} />}</button>
          ))}</nav>}
          <span className="spacer" />
          <span className="proto-tag">v1 prototype</span>
          <div className="usermenu">
            <button className="avatar" onClick={() => setMenu(!menu)} aria-expanded={menu} aria-label={t("Account menu")}>{state.user.name.slice(0, 1).toUpperCase()}</button>
            {menuEl}
          </div>
        </div>
      </header>
      <main key={route.view + (route.bankId || "") + (route.attemptId || "")} className="view-in">{body}</main>
      {!inTest && (
        <nav className="tabbar" aria-label="Main">
          {tab(NAV[0])}{tab(NAV[1])}
          {tab(NAV[2])}
          <div className="tab-acct">
            <button className={"tab" + (menu || route.view === "prefs" ? " on" : "")} onClick={() => setMenu(!menu)} aria-expanded={menu} aria-label={t("Account menu")}><span className="tab-ico"><span className="tab-avatar">{state.user.name.slice(0, 1).toUpperCase()}</span></span><span className="tab-label">{t("Account")}</span></button>
            {menuEl}
          </div>
        </nav>
      )}
      <Toast msg={toastMsg} />
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
