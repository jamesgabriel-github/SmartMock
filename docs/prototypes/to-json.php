<?php
define('NO_RUN', true);
require __DIR__ . '/basic-generator-prototype.php';
$samples = require __DIR__ . '/samples.php';
$ruleMap = ['definition'=>'definition','called'=>'called','appositive'=>'alsoKnownAs','acronym'=>'acronym','who'=>'who','year question'=>'yearQuestion','enumeration'=>'enumeration','date'=>'date','year'=>'year','list item'=>'listItem','name'=>'name','title'=>'title','number'=>'number','key term'=>'keyTerm'];
$out = [];
foreach ($samples as $name => $text) {
    $t0 = microtime(true); $r = generate($text); $ms = round((microtime(true) - $t0) * 1000, 2);
    $qs = [];
    foreach ($r['questions'] as $q) {
        $rule = $ruleMap[$q['rule']] ?? $q['rule'];
        if ($rule === 'name' && $q['kind'] === 'person') $rule = 'person';
        $isList = $q['kind'] === 'list';
        $item = [
            'format' => $isList ? 'enumeration' : 'objective',
            'language' => 'en',
            'prompt' => $q['prompt'],
            'answer' => $q['answer'],
            'acceptedAnswers' => $q['accepted'],
            'options' => $q['options'],
            'canBeMultipleChoice' => count($q['options']) === 3,
        ];
        if ($isList) $item['items'] = $q['items'];
        $item += [
            'source' => ['sentenceIndex' => $q['sentence'], 'sentence' => $q['source'], 'rewritten' => $q['rewritten']],
            'rule' => $rule, 'score' => $q['score'], 'notes' => $q['notes'], 'origin' => 'basic',
            'explanation' => null, 'difficulty' => null,
        ];
        $qs[] = $item;
        // true/false made from a fill-in-the-blank question that has wrong options (spec: "Extra question types")
        if (!$isList && str_contains($q['prompt'], '_____') && count($q['options']) === 3 && count($qs) % 3 === 0) {
            $qs[] = ['format' => 'trueFalse', 'language' => 'en',
                'prompt' => str_replace('_____', $q['options'][0], $q['prompt']), 'answer' => 'False',
                'acceptedAnswers' => ['False'], 'options' => [], 'canBeMultipleChoice' => false,
                'source' => $item['source'], 'rule' => 'trueFalse', 'score' => round($q['score'] * 0.9, 2),
                'notes' => ["made from the $rule question; '{$q['answer']}' swapped for '{$q['options'][0]}'"], 'origin' => 'basic',
                'explanation' => null, 'difficulty' => null];
        }
    }
    $reasonMap = ['question' => 'isQuestion'];
    $skipped = [];
    foreach ($r['skipped'] as [$sent, $why]) {
        $reason = str_contains($why, 'pointing back') || str_contains($why, 'pronoun') ? 'pointsBack' : (str_contains($why, 'too short') ? (str_word_count($sent) < 5 ? 'tooShort' : 'tooLong') : ($reasonMap[$why] ?? 'noFact'));
        $skipped[] = ['sentenceIndex' => array_search($sent, splitSentences(clean($text))), 'sentence' => $sent, 'reason' => $reason];
    }
    // sentences that produced candidates but none survived the score cut
    $used = array_column(array_column($r['questions'], null), 'sentence');
    $sentences = splitSentences(clean($text));
    foreach ($sentences as $i => $sent) {
        if (in_array($i, $used, true) || in_array($i, array_column($skipped, 'sentenceIndex'), true)) continue;
        $hasCand = array_filter($r['allCands'], fn($c) => $c['sentence'] === $i);
        $skipped[] = ['sentenceIndex' => $i, 'sentence' => $sent, 'reason' => $hasCand ? (max(array_column($hasCand, 'score')) < 0.4 ? 'lowScore' : 'duplicateAnswer') : 'noFact'];
    }
    usort($skipped, fn($a, $b) => $a['sentenceIndex'] <=> $b['sentenceIndex']);
    $out[$name] = ['request' => ['text' => $text, 'mode' => 'basic', 'language' => 'en', 'count' => 10, 'formats' => ['objective', 'enumeration', 'trueFalse'], 'sourceId' => null],
                   'result' => ['mode' => 'basic', 'questions' => $qs, 'skipped' => $skipped, 'stats' => ['sentences' => count($sentences), 'candidates' => $r['all'], 'milliseconds' => $ms]]];
}
echo json_encode($out, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), "\n";
