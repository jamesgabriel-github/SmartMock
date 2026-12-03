using SmartMock.Generation.Detection;
using SmartMock.Generation.Rules;

namespace SmartMock.Generation.Answers;

/// <summary>
/// Gives every candidate its accepted answers and wrong options. One that can't be multiple choice scores less.
/// </summary>
public sealed class AnswerCompleter
{
    private readonly AcceptedAnswerBuilder _english;
    private readonly AcceptedAnswerBuilder _filipino;
    private readonly DistractorPicker _picker;
    private readonly decimal _identificationOnly;

    /// <param name="time">So that no made-up year is in the future.</param>
    public AnswerCompleter(BasicModeRules rules, TimeProvider time)
    {
        var forms = new WordForms(rules.Languages.En);
        _english = new AcceptedAnswerBuilder(rules.Languages.En, forms);
        _filipino = new AcceptedAnswerBuilder(rules.Languages.Fil, rules.Languages.En, forms);
        _picker = new DistractorPicker(rules, forms, new MadeUpValues(rules, time));
        _identificationOnly = rules.Scoring.Penalties.IdentificationOnly;
    }

    public IReadOnlyList<Candidate> Complete(TextAnalysis analysis, CancellationToken cancellationToken = default) =>
    [
        .. analysis.Candidates.Select(candidate =>
        {
            cancellationToken.ThrowIfCancellationRequested();
            return Complete(candidate, analysis);
        }),
    ];

    private Candidate Complete(Candidate candidate, TextAnalysis analysis)
    {
        var builder = candidate.Language == LanguageCodes.Filipino ? _filipino : _english;
        var accepted = builder.Build(candidate, analysis.Profile.Acronyms);
        var options = _picker.Pick(candidate, accepted, analysis.Pool);

        // An enumeration was never going to be multiple choice, so it loses nothing.
        var identificationOnly = options.Count == 0 && candidate.Items is null;

        return candidate with
        {
            AcceptedAnswers = accepted,
            Options = options,
            Score = identificationOnly ? Score.Round(candidate.Score * _identificationOnly) : candidate.Score,
        };
    }
}
