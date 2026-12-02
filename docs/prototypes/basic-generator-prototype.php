<?php
// Throwaway prototype to check the basic-mode rules on sample text. Not app code.
mb_internal_encoding('UTF-8');

const STOP = ['a','an','the','and','or','but','of','in','on','at','to','for','from','by','with','as','is','are','was','were','be','been','being','it','its','this','that','these','those','they','them','their','he','she','his','her','we','our','you','your','not','no','do','does','did','has','have','had','which','who','whom','what','when','where','why','how','also','than','then','there','here','into','out','up','down','over','under','after','before','during','between','through','about','can','could','will','would','should','may','might','must','such','each','every','some','any','all','most','more','many','much','other','only','very','so','if','however','while','because','mainly','first','main','one','two','three','four','five','used','known','called','makes','make','made','take','takes','process','way','part','parts','type','types','kind','new','same','different','each','row','use'];
const STARTERS = ['The','A','An','Under','During','In','On','At','However','After','Before','Since','When','While','This','These','That','Those','It','Its','Their','Many','Most','Some','For','From','By','With','As','Although','Because','If','Also','Then','Today'];
const MONTHS = 'January|February|March|April|May|June|July|August|September|October|November|December';
const CONNECTIVES = ['However','In addition','Also','Therefore','For example','Moreover','Furthermore','In fact','Thus','As a result','Meanwhile','Finally'];
// stand-in for a real list of the ~5,000 most common English words
const COMMON = ['plants','plant','energy','light','cells','cell','data','people','water','world','country','time','year','years','life','work','money'];
const TITLE_NOUNS = 'novel|book|poem|song|film|movie|painting|play|album|law|newspaper';
const NUMWORDS =['two'=>2,'three'=>3,'four'=>4,'five'=>5,'six'=>6,'seven'=>7];
const ORG_WORDS = ['Treaty','War','Republic','University','Department','Act','Church','Party','Kingdom','Empire','States','Union','Society','Company','Language','Revolution','Philippines'];

function clean(string $t): string {
    $t = str_replace(["\u{201C}","\u{201D}","\u{2018}","\u{2019}"], ['"','"',"'","'"], $t);
    $t = preg_replace('/-\s*\n\s*/u', '', $t);          // re-join words hyphenated across lines
    $t = preg_replace('/\s+/u', ' ', $t);
    return trim($t);
}

function splitSentences(string $t): array {
    $abbr = ['Mr.','Mrs.','Ms.','Dr.','St.','Jr.','Sr.','e.g.','i.e.','etc.','vs.','U.S.','Inc.','Gen.','Sen.','Pres.'];
    foreach ($abbr as $i => $a) $t = str_replace($a, '§' . $i . '§', $t);
    $parts = preg_split('/(?<=[.!?])\s+(?=["\p{Lu}0-9])/u', $t);
    return array_map(fn($p) => preg_replace_callback('/§(\d+)§/', fn($m) => $abbr[(int)$m[1]], $p), $parts);
}

function lcfirstThe(string $s): string { return preg_match('/^(The|A|An) /', $s) ? lcfirst($s) : $s; }
function stripArticle(string $s): string { return preg_replace('/^(the|a|an)\s+/i', '', $s); }
function words(string $s): int { return count(preg_split('/\s+/u', trim($s))); }
function blank(string $sentence, string $answer): string {
    $pos = mb_stripos($sentence, $answer);
    if ($pos === false) return $sentence;
    return mb_substr($sentence, 0, $pos) . '_____' . mb_substr($sentence, $pos + mb_strlen($answer));
}

function names(string $s): array {
    $re = '/\p{Lu}[\p{L}\'-]*(?:\s+(?:of|de|del|y|the)\s+\p{Lu}[\p{L}\'-]*|\s+\p{Lu}[\p{L}\'-]*)*/u';
    preg_match_all($re, $s, $m, PREG_OFFSET_CAPTURE);
    $out = [];
    foreach ($m[0] as [$txt, $off]) {
        $toks = explode(' ', $txt);
        if ($off === 0) {
            while ($toks && in_array($toks[0], STARTERS, true)) array_shift($toks);
            if (count($toks) === 1 && $txt === $toks[0] && !preg_match('/\p{Lu}.*\p{Lu}/u', $toks[0])) continue; // lone capitalised first word
        }
        while ($toks && in_array(strtolower(end($toks)), ['of','the','de','y'], true)) array_pop($toks);
        $n = implode(' ', $toks);
        if ($n === '' || preg_match('/^(' . MONTHS . ')$/', $n)) continue;
        $out[] = $n;
    }
    return $out;
}
// A capitalised term is a real name only if it is capitalised somewhere other than the start of a sentence.
function isProper(string $t, string $text): bool {
    if (preg_match('/^\p{Lu}{2,}|\p{Ll}\p{Lu}/u', $t)) return true;               // SQL, MySQL
    if (!preg_match("/^\\p{Lu}/u", $t)) return false;                                  // lowercase = ordinary term
    $off = 0;
    while (($p = mb_strpos($text, $t, $off)) !== false) {
        if ($p > 0 && !preg_match('/[.!?]\s*$/u', mb_substr($text, max(0, $p - 3), min(3, $p)))) return true;
        $off = $p + 1;
    }
    return false;
}
function isPerson(string $n): bool {
    $t = explode(' ', $n);
    if (count($t) < 2 || count($t) > 4 || preg_match('/\b(of|the)\b/', $n)) return false;
    foreach ($t as $w) if (in_array($w, ORG_WORDS, true)) return false;
    return true;
}

function dates(string $s): array {
    preg_match_all('/\b(?:' . MONTHS . ')\s+\d{1,2},\s+\d{4}|\b(?:' . MONTHS . ')\s+\d{4}/u', $s, $m);
    return $m[0];
}
function years(string $s): array { preg_match_all('/\b(1[0-9]{3}|20[0-9]{2})\b/', $s, $m); return $m[0]; }
function numbers(string $s): array {
    $s = preg_replace('/\\b(?:' . MONTHS . ')\\s+\\d{1,2}(?:,\\s+\\d{4})?/u', '', $s);
    preg_match_all('/\b\d{1,3}(?:,\d{3})+(?:\.\d+)?(?:\s+(?:million|billion|thousand))?|\b\d+(?:\.\d+)?(?:\s+(?:million|billion|thousand|percent)|%)?/u', $s, $m);
    return array_values(array_filter($m[0], fn($n) => !preg_match('/^(1[0-9]{3}|20[0-9]{2})$/', $n)));
}
function keyterms(string $s, array $freq): array {
    preg_match_all('/\b(?:the|a|an|its|their)\s+([a-z][a-z-]{3,}(?:\s+[a-z][a-z-]{3,})?)/u', $s, $m);
    $out = [];
    foreach ($m[1] as $p) {
        $w = explode(' ', $p);
        $w = array_values(array_filter($w, fn($x) => !in_array($x, STOP, true)));
        // keep the phrase only up to the first stopword
        $phrase = [];
        foreach (explode(' ', $p) as $x) { if (in_array($x, STOP, true)) break; $phrase[] = $x; }
        if ($phrase) $out[] = implode(' ', $phrase);
    }
    // frequent content words (appear 2+ times in the text, written in lowercase there, so not names)
    foreach (preg_split('/[^\p{L}-]+/u', $s) as $w)
        if (mb_strlen($w) >= 6 && $w === mb_strtolower($w) && !in_array($w, STOP, true) && ($freq[$w] ?? 0) >= 2) $out[] = $w;
    return array_values(array_filter(array_unique($out), fn($k) => !in_array($k, COMMON, true)));
}

function acronymPairs(string $s): array {
    $out = [];
    if (!preg_match_all('/\(([A-Z][A-Za-z]{1,9})\)/', $s, $m, PREG_OFFSET_CAPTURE)) return $out;
    foreach ($m[1] as [$ac, $off]) {
        $before = preg_split('/\s+/u', trim(mb_substr($s, 0, $off - 1)));
        $caps = preg_replace('/[^A-Z]/', '', $ac);
        $take = []; $initials = '';
        for ($i = count($before) - 1; $i >= 0 && strlen($initials) < strlen($caps); $i--) {
            $w = $before[$i]; array_unshift($take, $w);
            if (!in_array(strtolower($w), ['of','and','for','the'], true)) $initials = strtoupper($w[0]) . $initials;
        }
        if ($initials === $caps) $out[] = ['short' => $ac, 'long' => implode(' ', $take)];
    }
    return $out;
}

function accepted(string $ans, string $kind, array $acr): array {
    $a = [$ans, stripArticle($ans)];
    $a[] = iconv('UTF-8', 'ASCII//TRANSLIT', $ans);                      // José -> Jose
    $plain = $kind === 'term' && preg_match('/^[a-z ]+$/', $ans) && !preg_match('/(sis|ia|ss|us|ion|y)$/', $ans);
    if ($plain && !str_ends_with($ans, 's')) $a[] = $ans . 's';
    if ($plain && str_ends_with($ans, 's')) $a[] = substr($ans, 0, -1);
    if ($kind === 'date' && preg_match('/^(\w+) (\d+), (\d{4})$/', $ans, $m)) { $a[] = "$m[2] $m[1] $m[3]"; $a[] = "$m[1] $m[2] $m[3]"; }
    if ($kind === 'number' && preg_match('/^([\d.]+) million$/', $ans, $m)) $a[] = number_format((float)$m[1] * 1e6);
    foreach ($acr as $p) { if (strcasecmp($p['long'], $ans) === 0) $a[] = $p['short']; if ($p['short'] === $ans) $a[] = $p['long']; }
    return array_values(array_unique(array_filter($a)));
}

function distractors(string $ans, string $kind, array $pool, string $question): array {
    // a capitalised answer gets capitalised options; a lowercase term gets lowercase ones
    if ($kind === 'term' && isProper($ans, $GLOBALS['TEXT'])) $kind = 'name';
    $seen = []; $list = [];
    foreach (array_merge($pool['strong'][$kind] ?? [], $pool[$kind] ?? []) as $c) { $k = mb_strtolower($c); if (!isset($seen[$k])) { $seen[$k] = 1; $list[] = $c; } }
    $cands = array_values(array_filter($list, function ($c) use ($ans, $question) {
        return mb_strtolower($c) !== mb_strtolower($ans)
            && mb_stripos($question, $c) === false
            && mb_stripos($c, $ans) === false && mb_stripos($ans, $c) === false;
    }));
    $strong = array_map('mb_strtolower', $pool['strong'][$kind] ?? []);
    usort($cands, fn($x, $y) => [!in_array(mb_strtolower($x), $strong, true), abs(words($x) - words($ans))] <=> [!in_array(mb_strtolower($y), $strong, true), abs(words($y) - words($ans))]);
    $out = array_slice($cands, 0, 3);
    if (count($out) < 3 && in_array($kind, ['year', 'date'], true)) {
        preg_match('/(\d{4})$/', $ans, $m); $y = (int)$m[1];
        foreach ([-2, 3, -5, 6, 1, -1] as $d) { if (count($out) >= 3) break; $c = preg_replace('/\d{4}$/', (string)($y + $d), $ans); if (!in_array($c, $out) && $c !== $ans) $out[] = $c; }
    }
    if (count($out) < 3 && $kind === 'number' && preg_match('/^([\d.,]+)(.*)$/', $ans, $m)) {
        $n = (float)str_replace(',', '', $m[1]);
        foreach ([0.5, 1.5, 2, 3] as $f) { if (count($out) >= 3) break; $out[] = rtrim(rtrim(number_format($n * $f, 2, '.', ','), '0'), '.') . $m[2]; }
    }
    return count($out) >= 3 ? $out : [];   // fewer than 3 good options -> identification only
}

function generate(string $text, int $limit = 10): array {
    $text = clean($text);
    $sentences = splitSentences($text);
    $freq = array_count_values(preg_split('/[^\p{L}-]+/u', mb_strtolower($text)));
    $acr = acronymPairs($text);

    // term pool for wrong options, collected across the whole text
    $pool = ['term' => [], 'person' => [], 'name' => [], 'title' => [], 'date' => [], 'year' => [], 'number' => [], 'long' => [], 'strong' => ['term' => [], 'name' => []]];
    $strongAdd = function ($t) use (&$pool, $text) { $pool['strong'][isProper($t, $text) ? 'name' : 'term'][] = isProper($t, $text) ? $t : mb_strtolower($t); };
    $GLOBALS['TEXT'] = $text;
    $cands = []; $topic = null; $lastPerson = null; $skipped = []; $prevNames = [];

    foreach ($sentences as $idx => $raw) {
        $s = rtrim($raw, '.!');
        $penalty = 1.0; $note = [];
        if (str_ends_with($raw, '?')) { $skipped[] = [$raw, 'question']; continue; }
        foreach (CONNECTIVES as $c) if (str_starts_with($s, "$c, ")) { $s = ucfirst(mb_substr($s, mb_strlen($c) + 2)); $note[] = "dropped '$c,'"; }
        if (preg_match('/^(It|He|She) /', $s, $m)) {
            $ref = $m[1] === 'It' ? $topic : $lastPerson;
            if (!$ref) { $skipped[] = [$raw, 'starts with a pronoun that can\'t be resolved']; continue; }
            $s = $ref . mb_substr($s, mb_strlen($m[1])); $penalty *= 0.9; $note[] = "'{$m[1]}' -> '$ref'";
        } elseif (preg_match('/^(This|These|That|Those|They|Its|Their)\b/', $s)) { $skipped[] = [$raw, 'starts with a word pointing back to an earlier sentence']; continue; }
        // "this treaty" -> "the Treaty of Paris" when the previous sentence named it
        if (preg_match('/\b(this|that)\s+([a-z]+)\b/u', $s, $m)) foreach ($prevNames as $pn) if (str_contains($pn, ucfirst($m[2]))) { $s = str_replace($m[0], "the $pn", $s); $note[] = "'$m[0]' -> 'the $pn'"; break; }
        $prevNames = names($s);
        $wc = words($s);
        if ($wc < 5 || $wc > 40) { $skipped[] = [$raw, "too short or long ($wc words)"]; continue; }
        if (preg_match('/\b(this|these|that|those)\s+[a-z]+/u', $s) && !preg_match('/\bthat\s+(is|are|was|were|uniquely|absorbs|\w+s)\b/u', $s)) { $penalty *= 0.7; $note[] = 'refers back (this/these)'; }
        if (preg_match('/\b(not|never|no)\b/u', $s)) { $penalty *= 0.6; $note[] = 'negative sentence'; }

        $add = function ($rule, $weight, $prompt, $answer, $kind, $extra = []) use (&$cands, $idx, $raw, &$penalty, &$note, &$s) {
            $cands[] = ['sentence' => $idx, 'source' => $raw, 'rewritten' => ($s !== rtrim($raw, '.!') ? $s . '.' : null), 'rule' => $rule, 'score' => round($weight * $penalty, 2),
                        'prompt' => $prompt, 'answer' => $answer, 'kind' => $kind, 'notes' => $note] + $extra;
        };

        // R1 acronym
        foreach ($acronymsHere = array_filter($acr, fn($p) => str_contains($s, "({$p['short']})")) as $p) {
            $add('acronym', 0.9, "What does {$p['short']} stand for?", $p['long'], 'long');
            $pool['long'][] = $p['long'];
        }
        // R2 "X, also known as Y, ..."
        if (preg_match('/^(?:(The|A|An)\s+)?([^,]{2,50}),\s+(?:also\s+)?(?:known as|called)\s+([^,]+),\s+(.+)$/u', $s, $m)) {
            $add('appositive', 0.9, "What is also known as $m[3]?", $m[2], 'term'); $strongAdd($m[2]); $topic = $m[2];
        }
        // R3 "Y is called X"
        elseif (preg_match('/^(.+?)\s+(is|are|was|were)\s+(?:also\s+)?(called|known as|termed|referred to as|named)\s+(?:(?:the|a|an)\s+)?(.+)$/u', $s, $m) && words($m[4]) <= 5) {
            $add('called', 0.95, "What " . $m[2] . " " . lcfirstThe($m[1]) . " $m[3]?", $m[4], 'term'); $strongAdd($m[4]); $topic = $m[4];
        }
        // R4 "X is a/an/the Y" definition
        elseif (preg_match('/^(?:(?:The|A|An)\s+)?([^,]{2,60}?)\s+(is|are|was|were)\s+((?:a|an|the)\s+.+)$/u', $s, $m)
                && words($m[1]) <= 5 && !isset(NUMWORDS[strtolower(explode(' ', $m[1])[0])]) && !preg_match('/,\s*(and|or)\s/', $m[3])) {
            $proper = (bool)preg_match('/^\p{Lu}/u', $m[1]) && !preg_match('/^(The|A|An)\s/', $s) || preg_match('/^The\s+\p{Lu}/u', $s);
            $prompt = $proper ? "What $m[2] $m[3]?" : "What term refers to $m[3]?";
            $add('definition', 1.0, $prompt, $m[1], 'term'); $strongAdd($m[1]); $topic = $m[1];
        }
        // R5 "X refers to / means / is defined as Y"
        elseif (preg_match('/^(?:(?:The|A|An)\s+)?([^,]{2,60}?)\s+(refers to|is defined as|means|is a term for)\s+(.+)$/u', $s, $m) && words($m[1]) <= 5) {
            $add('definition', 1.0, "What term $m[2] $m[3]?", $m[1], 'term'); $strongAdd($m[1]); $topic = $m[1];
        }
        // R6 enumeration "The three parts of X are A, B, and C"
        if (preg_match('/^(?:The\s+)?(.+?)\s+(are|include|includes|were)\s+(.+,\s*(?:and|or)\s+.+)$/u', $s, $m)) {
            $items = array_map(fn($x) => stripArticle(trim($x)), preg_split('/,\s*(?:and\s+|or\s+)?|\s+and\s+/u', $m[3]));
            $items = array_values(array_filter($items));
            if (count($items) >= 2 && count($items) <= 6 && max(array_map('words', $items)) <= 5) {
                $add('enumeration', 0.8, "Enumerate the " . $m[1] . ".", implode('; ', $items), 'list', ['items' => $items]);
                $last = end($items);
                $add('list item', 0.7, blank($s, $last) . '.', $last, 'term');
                foreach ($items as $it) $strongAdd($it);
            }
        }
        // R7 "In what year was X ...?"
        if (preg_match('/^([^,]+?)\s+(was|were)\s+([^,]+?)\s+in\s+(1[0-9]{3}|20[0-9]{2})$/u', $s, $m)) {
            $add('year question', 0.85, "In what year $m[2] " . lcfirstThe($m[1]) . " $m[3]?", $m[4], 'year');
        }
        // R8 dates and years (cloze)
        foreach (dates($s) as $d) { $add('date', 0.75, blank($s, $d) . '.', $d, 'date'); $pool['date'][] = $d; }
        foreach (years($s) as $y) { if (!array_filter(dates($s), fn($d) => str_contains($d, $y))) $add('year', 0.7, blank($s, $y) . '.', $y, 'year'); $pool['year'][] = $y; }
        // R9 numbers
        foreach (numbers($s) as $n) { $add('number', 0.6, blank($s, $n) . '.', $n, 'number'); $pool['number'][] = $n; }
        // R10 names: "Who ...?" for a person at the start, cloze otherwise
        foreach (names($s) as $n) {
            if (preg_match('/\b(?:' . TITLE_NOUNS . ')\s+' . preg_quote($n, '/') . '/u', $s)) { $pool['title'][] = $n; $add('title', 0.6, blank($s, $n) . '.', $n, 'title'); continue; }
            if (isPerson($n)) {
                $pool['person'][] = $n;
                if (str_starts_with($s, $n) && preg_match('/^' . preg_quote($n, '/') . '\s+[a-z]/u', $s)) { $add('who', 0.85, 'Who' . mb_substr($s, mb_strlen($n)) . '?', $n, 'person'); $lastPerson = $n; }
                else $add('name', 0.65, blank($s, $n) . '.', $n, 'person');
            } else { $pool['name'][] = $n; $add('name', 0.6, blank($s, $n) . '.', $n, 'name'); }
        }
        // R11 key terms (weakest)
        foreach (keyterms($s, $freq) as $k) { $add('key term', 0.4 + 0.05 * min(4, $freq[explode(' ', $k)[0]] ?? 1), blank($s, $k) . '.', $k, 'term'); $pool['term'][] = $k; }
    }

    // wrong options + accepted answers
    foreach ($cands as &$c) {
        $c['options'] = $c['kind'] === 'list' ? [] : distractors($c['answer'], $c['kind'], $pool, $c['prompt']);
        $c['accepted'] = $c['kind'] === 'list' ? $c['items'] : accepted($c['answer'], $c['kind'], $acr);
        if (!$c['options'] && $c['kind'] !== 'list') $c['score'] = round($c['score'] * 0.9, 2);   // identification only
    }
    unset($c);

    // best per sentence, no repeated answers, top N
    usort($cands, fn($a, $b) => $b['score'] <=> $a['score']);
    $seenSentence = []; $seenAnswer = []; $out = [];
    foreach ($cands as $c) {
        $key = mb_strtolower(stripArticle($c['answer']));
        if ($c['score'] < 0.4 || isset($seenSentence[$c['sentence']]) || isset($seenAnswer[$key])) continue;
        $seenSentence[$c['sentence']] = true; $seenAnswer[$key] = true; $out[] = $c;
        if (count($out) >= $limit) break;
    }
    usort($out, fn($a, $b) => $a['sentence'] <=> $b['sentence']);
    return ['questions' => $out, 'skipped' => $skipped, 'all' => count($cands), 'sentences' => count($sentences), 'allCands' => $cands];
}

if (defined('NO_RUN')) return;
$samples = require __DIR__ . '/samples.php';
$only = $argv[1] ?? null;
foreach ($samples as $name => $text) {
    if ($only && $only !== $name) continue;
    $t0 = microtime(true);
    $r = generate($text);
    $ms = round((microtime(true) - $t0) * 1000, 1);
    echo "=== $name: " . count($r['questions']) . " questions from {$r['all']} candidates, {$ms} ms\n";
    foreach ($r['questions'] as $q) {
        echo "- [{$q['rule']} {$q['score']}] {$q['prompt']}\n    answer: {$q['answer']}\n";
        echo '    options: ' . ($q['options'] ? implode(' | ', $q['options']) : '(identification only)') . "\n";
        echo '    accepted: ' . implode(' | ', $q['accepted']) . ($q['notes'] ? '   notes: ' . implode(', ', $q['notes']) : '') . "\n";
    }
    foreach ($r['skipped'] as [$s, $why]) echo "  skipped: \"$s\" ($why)\n";
}
