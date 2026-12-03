using System.Text.RegularExpressions;
using SmartMock.Generation.Detection.Filipino;
using SmartMock.Generation.Rules;
using SmartMock.Generation.Terms;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Detection;

/// <summary>
/// Reads the whole text: cleans and splits it, then repairs or skips each sentence and runs the rules of
/// its language on it. What's known across the text, such as the pool of terms, is shared by both.
/// </summary>
public sealed partial class TextAnalyzer
{
    private readonly SentenceSplitter _splitter;
    private readonly LanguageDetector _detector;
    private readonly ScorePenalties _penalties;
    private readonly LanguageReader _english;
    private readonly LanguageReader _filipino;

    public TextAnalyzer(BasicModeRules rules)
    {
        _penalties = rules.Scoring.Penalties;
        _splitter = new SentenceSplitter(rules.Languages.En, rules.Languages.Fil);
        _detector = new LanguageDetector(rules);
        _english = new EnglishReader(rules);
        _filipino = new FilipinoReader(rules);
    }

    /// <param name="language">
    /// One of <see cref="LanguageCodes"/>: detected sentence by sentence, or one language for them all.
    /// </param>
    public TextAnalysis Analyze(
        string text, CancellationToken cancellationToken = default, string language = LanguageCodes.Auto)
    {
        var originals = _splitter.Split(TextCleaner.Clean(text));
        var readers = originals
            .Select(sentence => language == LanguageCodes.Auto ? _detector.Detect(sentence) : language)
            .Select(code => code == LanguageCodes.Filipino ? _filipino : _english)
            .ToList();
        var profile = new TextProfile(originals)
        {
            Acronyms = [.. originals.SelectMany((sentence, index) => readers[index].Terms.Acronyms(sentence))
                .DistinctBy(pair => pair.Short)],
        };

        var findings = new Findings();
        var memory = new ReferenceMemory();
        var sentences = new List<AnalyzedSentence>(originals.Count);

        for (var index = 0; index < originals.Count; index++)
        {
            cancellationToken.ThrowIfCancellationRequested();
            sentences.Add(Analyze(index, originals[index], readers[index], profile, memory, findings));
        }

        return new TextAnalysis(sentences, findings.Candidates, findings.Pool, profile);
    }

    private AnalyzedSentence Analyze(
        int index, string original, LanguageReader reader, TextProfile profile, ReferenceMemory memory,
        Findings findings)
    {
        var stopless = FinalStop().Replace(original, "");

        AnalyzedSentence Skip(SkipReason reason)
        {
            memory.PreviousNames = [.. reader.Terms.Names(stopless, profile).Select(name => name.Text)];
            return new AnalyzedSentence(index, original, null, [], reason);
        }

        if (reader.Filter.IsQuestion(original))
        {
            return Skip(SkipReason.IsQuestion);
        }

        var linked = reader.Filter.DropLinkingWords(stopless);

        // "It" or "Ito" takes only a term that was defined in its own language.
        memory.Topic = findings.TopicIn(reader.Language);
        var repair = reader.Repairer.Repair(linked.Sentence, memory);
        if (repair.PointsBack)
        {
            return Skip(SkipReason.PointsBack);
        }

        if (reader.Filter.CheckLength(repair.Sentence) is { } wrongLength)
        {
            return Skip(wrongLength);
        }

        var working = repair.Sentence;
        var notes = new List<string>([.. linked.Notes, .. repair.Notes]);
        var penalty = repair.Penalty;

        if (reader.Filter.StillPointsBack(working))
        {
            penalty *= _penalties.RefersBack;
            notes.Add("refers back (this/these)");
        }

        if (reader.Filter.IsNegative(working))
        {
            penalty *= _penalties.Negative;
            notes.Add("negative sentence");
        }

        var mentions = reader.Mentions(working, profile);
        var context = new SentenceContext(index, working, penalty, profile, mentions, reader.Language, reader.Builder);

        foreach (var rule in reader.Rules)
        {
            rule.Detect(context, findings);
        }

        memory.PreviousNames = [.. mentions.Select(mention => mention.Span.Text)];
        if (mentions.FirstOrDefault(mention => mention.Kind == AnswerKind.Person && mention.Opens) is { } opener)
        {
            memory.Person = opener.Span.Text;
        }

        var rewritten = working == stopless ? null : working + ".";
        return new AnalyzedSentence(index, original, rewritten, notes, null);
    }

    // The period or "!" at the end, also inside a closing quote.
    [GeneratedRegex(@"[.!]+(?=[""')\]]*$)")]
    private static partial Regex FinalStop();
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
