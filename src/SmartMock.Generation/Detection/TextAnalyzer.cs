using System.Text.RegularExpressions;
using SmartMock.Generation.Rules;
using SmartMock.Generation.Terms;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Detection;

/// <summary>Reads the whole text: cleans and splits it, repairs or skips each sentence, and runs the rules.</summary>
public sealed partial class TextAnalyzer
{
    private readonly SentenceSplitter _splitter;
    private readonly SentenceFilter _filter;
    private readonly ReferenceRepairer _repairer;
    private readonly TermExtractor _terms;
    private readonly ScorePenalties _penalties;
    private readonly EnglishRules _english;
    private readonly QuestionBuilder _builder;
    private readonly IReadOnlyList<IDetectionRule> _rules;

    public TextAnalyzer(BasicModeRules rules)
    {
        _english = rules.Languages.En;
        _penalties = rules.Scoring.Penalties;
        _splitter = new SentenceSplitter(_english, rules.Languages.Fil);
        _filter = new SentenceFilter(rules.Filters, _english);
        _repairer = new ReferenceRepairer(_english, _penalties);
        _terms = new TermExtractor(_english);

        var builder = _builder = new QuestionBuilder(_english);

        // The order settles ties between equal scores: the rule that runs first wins.
        _rules =
        [
            new AcronymRule(rules, builder, _terms),

            // A sentence defines something in one way only.
            new FirstMatchingRule(
                new AlsoKnownAsRule(rules, builder),
                new CalledRule(rules, builder),
                new DefinitionVerbRule(rules, builder),
                new DefinitionRule(rules, builder)),

            new EnumerationRule(rules, builder),
            new YearQuestionRule(rules, builder),
            new DateRule(rules, _terms),
            new NumberRule(rules, _terms),
            new WhoRule(rules, builder),
            new NameRule(rules),
            new KeyTermRule(rules, _terms),
        ];
    }

    public TextAnalysis Analyze(string text, CancellationToken cancellationToken = default)
    {
        var originals = _splitter.Split(TextCleaner.Clean(text));
        var profile = new TextProfile(originals)
        {
            Acronyms = [.. originals.SelectMany(_terms.Acronyms).DistinctBy(pair => pair.Short)],
        };

        var findings = new Findings(_builder);
        var memory = new ReferenceMemory();
        var sentences = new List<AnalyzedSentence>(originals.Count);

        for (var index = 0; index < originals.Count; index++)
        {
            cancellationToken.ThrowIfCancellationRequested();
            sentences.Add(Analyze(index, originals[index], profile, memory, findings));
        }

        return new TextAnalysis(sentences, findings.Candidates, findings.Pool, profile);
    }

    private AnalyzedSentence Analyze(
        int index, string original, TextProfile profile, ReferenceMemory memory, Findings findings)
    {
        var stopless = FinalStop().Replace(original, "");

        AnalyzedSentence Skip(SkipReason reason)
        {
            memory.PreviousNames = [.. _terms.Names(stopless, profile).Select(name => name.Text)];
            return new AnalyzedSentence(index, original, null, [], reason);
        }

        if (_filter.IsQuestion(original))
        {
            return Skip(SkipReason.IsQuestion);
        }

        var linked = _filter.DropLinkingWords(stopless);
        var repair = _repairer.Repair(linked.Sentence, memory);
        if (repair.PointsBack)
        {
            return Skip(SkipReason.PointsBack);
        }

        if (_filter.CheckLength(repair.Sentence) is { } wrongLength)
        {
            return Skip(wrongLength);
        }

        var working = repair.Sentence;
        var notes = new List<string>([.. linked.Notes, .. repair.Notes]);
        var penalty = repair.Penalty;

        if (_filter.StillPointsBack(working))
        {
            penalty *= _penalties.RefersBack;
            notes.Add("refers back (this/these)");
        }

        if (_filter.IsNegative(working))
        {
            penalty *= _penalties.Negative;
            notes.Add("negative sentence");
        }

        var mentions = Mentions(working, profile);
        var context = new SentenceContext(index, working, penalty, profile, mentions);

        foreach (var rule in _rules)
        {
            rule.Detect(context, findings);
        }

        memory.Topic = findings.Topic;
        memory.PreviousNames = [.. mentions.Select(mention => mention.Span.Text)];
        if (mentions.FirstOrDefault(mention => mention.Kind == AnswerKind.Person && OpensSentence(working, mention.Span)) is { } opener)
        {
            memory.Person = opener.Span.Text;
        }

        var rewritten = working == stopless ? null : working + ".";
        return new AnalyzedSentence(index, original, rewritten, notes, null);
    }

    private List<NameMention> Mentions(string sentence, TextProfile profile) =>
    [
        .. _terms.Names(sentence, profile).Select(name =>
        {
            // "Random Access Memory (RAM)" is shaped like a person's name, but the acronym says otherwise.
            var kind = _terms.IsTitle(sentence, name) ? AnswerKind.Title
                : _terms.IsPerson(name.Text) && !profile.Acronyms.Any(pair => pair.Long == name.Text) ? AnswerKind.Person
                : AnswerKind.Name;
            var isWho = kind == AnswerKind.Person && OpensSentence(sentence, name) && IsFollowedByVerb(sentence, name);
            return new NameMention(name, kind, isWho);
        }),
    ];

    private static bool OpensSentence(string sentence, Span name) => name.Index == Words.FirstLetter(sentence);

    // Without a dictionary, a lowercase word after the name stands for a verb. "and" means more people follow.
    private bool IsFollowedByVerb(string sentence, Span name)
    {
        var match = LowercaseWord().Match(sentence, name.End);
        return match.Success && !_english.Conjunctions.Contains(match.Groups["word"].Value);
    }

    // The period or "!" at the end, also inside a closing quote.
    [GeneratedRegex(@"[.!]+(?=[""')\]]*$)")]
    private static partial Regex FinalStop();

    [GeneratedRegex(@"\G\s+(?<word>\p{Ll}+)")]
    private static partial Regex LowercaseWord();
}

/// <summary>What became of one sentence before any question is picked.</summary>
public sealed record AnalyzedSentence(
    int Index,
    string Original,
    string? Rewritten,
    IReadOnlyList<string> Notes,
    SkipReason? SkipReason);

public sealed record TextAnalysis(
    IReadOnlyList<AnalyzedSentence> Sentences,
    IReadOnlyList<Candidate> Candidates,
    TermPool Pool,
    TextProfile Profile);
