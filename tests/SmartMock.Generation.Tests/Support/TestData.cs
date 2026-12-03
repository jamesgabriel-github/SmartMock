using SmartMock.Generation.Answers;
using SmartMock.Generation.Detection;
using SmartMock.Generation.Rules;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Tests.Support;

internal static class TestData
{
    public static BasicModeRules Rules { get; } = BasicModeRules.Load();

    public static SentenceSplitter Splitter { get; } = new(Rules.Languages.En, Rules.Languages.Fil);

    public static SentenceFilter Filter { get; } = new(Rules.Filters, Rules.Languages.En);

    public static SentenceFilter FilipinoFilter { get; } = new(Rules.Filters, Rules.Languages.Fil);

    public static ReferenceRepairer FilipinoRepairer { get; } = new(Rules.Languages.Fil, Rules.Scoring.Penalties);

    public static LanguageDetector Detector { get; } = new(Rules);

    public static TextAnalyzer Analyzer { get; } = new(Rules);

    public static TextAnalysis Analyze(string text) => Analyzer.Analyze(text);

    public static AnswerCompleter Completer { get; } = new(Rules, new FixedTime(2026));

    public static RuleBasedQuestionGenerator Generator { get; } = new(Rules, new FixedTime(2026));

    /// <summary>The text's candidates, with their accepted answers and wrong options.</summary>
    public static IReadOnlyList<Candidate> Complete(string text) => Completer.Complete(Analyze(text));

    /// <summary>A file from docs/data/basic-mode.</summary>
    public static string Docs(string fileName) =>
        File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "docs", fileName));
}
