using SmartMock.Generation.Rules;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Import;

/// <summary>
/// Copies the numbered questions, choices and answer key of a test paper's text (docs/07). Plain rules, no AI.
/// </summary>
public sealed class TestPaperParser(ImportRules rules, BasicModeRules basicRules)
{
    private readonly PaperWords _words = new(rules);
    private readonly LanguageDetector _languages = new(basicRules);

    /// <param name="text">The text in the box.</param>
    /// <param name="fromPhoto">The text was read from photos, so every question is to be checked.</param>
    /// <param name="maxQuestions">The rest are cut.</param>
    public ImportResult Parse(string text, bool fromPhoto, int maxQuestions)
    {
        var key = new AnswerKey(_words).Take(PaperLine.Of(text));
        var (items, parts, missing, loose) = new PaperReader(_words).Read(key.Body);
        var (answers, unmatched) = KeyMatcher.Match(items, key.Groups);

        var builder = new QuestionBuilder(_words, _languages);
        var built = items.Select(item => builder.Build(item, answers.GetValueOrDefault(item), fromPhoto)).ToList();
        var questions = built.Select(result => result.Question).OfType<PaperQuestion>().ToList();
        var truncated = questions.Count > maxQuestions;
        if (truncated) questions = questions[..maxQuestions];

        return new ImportResult
        {
            Questions = questions,
            Skipped = [.. built.Select(result => result.Skip).OfType<PaperSkip>()],
            Stats = new ImportStats
            {
                Found = questions.Count,
                WithAnswers = questions.Count(question => question.Answer.Length > 0),
                KeyFound = key.Groups.Count > 0,
                KeyEntries = key.Groups.Sum(group => group.Entries.Count),
                KeyUnmatched = unmatched,
                MissingNumbers = missing,
                LooseChoicesAfter = loose,
                Parts = parts,
                Truncated = truncated,
            },
        };
    }
}
