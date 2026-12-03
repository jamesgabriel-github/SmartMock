using SmartMock.Generation.Answers;
using SmartMock.Generation.Detection;
using SmartMock.Generation.Rules;
using SmartMock.Generation.Selection;

namespace SmartMock.Generation;

/// <summary>
/// Basic mode: draft questions from rules, with no AI, in English or Filipino sentence by sentence.
/// It keeps nothing between runs, so one instance serves every request.
/// </summary>
public sealed class RuleBasedQuestionGenerator : IQuestionGenerator
{
    private readonly ScoringRules _scoring;
    private readonly TimeProvider _time;
    private readonly TextAnalyzer _analyzer;
    private readonly AnswerCompleter _completer;
    private readonly QuestionRanker _ranker;
    private readonly TrueFalseMaker _trueFalse;

    public RuleBasedQuestionGenerator(BasicModeRules rules, TimeProvider time)
    {
        _scoring = rules.Scoring;
        _time = time;
        _analyzer = new TextAnalyzer(rules);
        _completer = new AnswerCompleter(rules, time);
        _ranker = new QuestionRanker(rules.Scoring);
        _trueFalse = new TrueFalseMaker(rules);
    }

    /// <exception cref="ArgumentException">The request asks for something basic mode can't do.</exception>
    public Task<GenerationResult> GenerateAsync(GenerationRequest request, CancellationToken cancellationToken = default) =>
        Task.FromResult(Generate(request, cancellationToken));

    private GenerationResult Generate(GenerationRequest request, CancellationToken cancellationToken)
    {
        var count = Check(request);
        var started = _time.GetTimestamp();

        var analysis = _analyzer.Analyze(request.Text, cancellationToken, request.Language);
        var candidates = _completer.Complete(analysis, cancellationToken);

        var formats = request.Formats ?? Enum.GetValues<QuestionFormat>();
        var wanted = candidates.Where(candidate => formats.Contains(FormatOf(candidate))).ToList();
        var ranking = _ranker.Rank(analysis.Sentences, wanted, count);

        var picked = ranking.Picked
            .Select(candidate => (candidate, Question(candidate, analysis.Sentences[candidate.SentenceIndex])))
            .ToList();
        var questions = formats.Contains(QuestionFormat.TrueFalse)
            ? _trueFalse.Apply(picked)
            : [.. picked.Select(pair => pair.Item2)];

        return new GenerationResult
        {
            Mode = GenerationModes.Basic,
            Questions = questions,
            Skipped = ranking.Skipped,
            Stats = new GenerationStats
            {
                Sentences = analysis.Sentences.Count,
                Candidates = candidates.Count,
                Milliseconds = Math.Round(_time.GetElapsedTime(started).TotalMilliseconds, 2),
            },
            Sentences = [.. analysis.Sentences.Select(sentence => sentence.Original)],
        };
    }

    // The number of questions to make, from a request basic mode can answer.
    private int Check(GenerationRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        ArgumentNullException.ThrowIfNull(request.Text, nameof(request));

        if (request.Mode != GenerationModes.Basic)
        {
            throw new ArgumentException($"Basic mode can't run a \"{request.Mode}\" request.", nameof(request));
        }

        if (request.Language is not (LanguageCodes.Auto or LanguageCodes.English or LanguageCodes.Filipino))
        {
            throw new ArgumentException($"Basic mode has no rules for \"{request.Language}\".", nameof(request));
        }

        var count = request.Count ?? _scoring.DefaultQuestionCount;
        if (count < 1 || count > _scoring.MaxQuestionCount)
        {
            throw new ArgumentOutOfRangeException(
                nameof(request), count, $"Ask for 1 to {_scoring.MaxQuestionCount} questions.");
        }

        return count;
    }

    // True or false is made later, from an objective question.
    private static QuestionFormat FormatOf(Candidate candidate) =>
        candidate.Items is null ? QuestionFormat.Objective : QuestionFormat.Enumeration;

    private static GeneratedQuestion Question(Candidate candidate, AnalyzedSentence sentence) => new()
    {
        Format = FormatOf(candidate),
        Language = candidate.Language,
        Prompt = candidate.Prompt,
        Answer = candidate.Answer,
        AcceptedAnswers = candidate.AcceptedAnswers,
        Options = candidate.Options,
        CanBeMultipleChoice = candidate.CanBeMultipleChoice,
        Items = candidate.Items,
        Source = new QuestionSource
        {
            SentenceIndex = sentence.Index,
            Sentence = sentence.Original,
            Rewritten = sentence.Rewritten,
        },
        Rule = candidate.Rule,
        Score = candidate.Score,
        Notes = sentence.Notes,
    };
}
