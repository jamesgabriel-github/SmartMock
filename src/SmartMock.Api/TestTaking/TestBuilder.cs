using SmartMock.Api.Data;

namespace SmartMock.Api.TestTaking;

/// <summary>Starting a test (docs/06 section 4.1): picks the questions, decides how each one runs and copies it.</summary>
public static class TestBuilder
{
    /// <summary>A new test from a bank, with its own copy of the questions picked. Whose it is, and the share
    /// code it came through, are for the caller to fill in.</summary>
    /// <param name="ready">The bank's Ready questions, at least <see cref="TestSettings.Count"/> of them.</param>
    public static Attempt Start(
        Bank bank, IReadOnlyList<Question> ready, TestSettings settings, DateTimeOffset now, Random random) => new()
        {
            BankId = bank.Id,
            BankName = bank.Name,
            Hue = bank.Hue,
            Style = settings.Style,
            Mode = settings.Mode,
            Delivery = settings.Delivery,
            QuestionCount = settings.Count,
            Shuffle = settings.Shuffle,
            TimerMinutes = settings.TimerMinutes,
            StartedAt = now,
            DeadlineAt = settings.TimerMinutes is { } minutes ? now.AddMinutes(minutes) : null,
            Answers = Build(ready, settings, random),
        };

    /// <summary>The order of an unshuffled test: oldest first. Drafts saved from one run share their time, and
    /// the later id came earlier in the text.</summary>
    public static IEnumerable<Question> InTextOrder(IEnumerable<Question> questions) =>
        questions.OrderBy(q => q.CreatedAt).ThenByDescending(q => q.Id);

    /// <param name="ready">The bank's Ready questions, at least <see cref="TestSettings.Count"/> of them.</param>
    public static List<AttemptAnswer> Build(IReadOnlyList<Question> ready, TestSettings settings, Random random)
    {
        Question[] ordered = [.. InTextOrder(ready)];
        if (settings.Shuffle) random.Shuffle(ordered);

        return ordered.Take(settings.Count)
            .Select((question, index) => Copy(question, index + 1, settings.Style, random))
            .ToList();
    }

    /// <summary>Enumeration and true or false keep their format. An objective question runs as multiple choice
    /// only in a multiple-choice test and only with 3 wrong options.</summary>
    public static RunAs RunAsFor(Question question, TestStyle style) => question.Format switch
    {
        QuestionFormat.Enumeration => RunAs.Enumeration,
        QuestionFormat.TrueFalse => RunAs.TrueFalse,
        _ => style == TestStyle.MultipleChoice && question.WrongOptions.Count == Question.MaxWrongOptions
            ? RunAs.MultipleChoice
            : RunAs.Identification,
    };

    private static AttemptAnswer Copy(Question question, int position, TestStyle style, Random random)
    {
        var runAs = RunAsFor(question, style);

        string[] choices = runAs == RunAs.MultipleChoice ? [question.Answer, .. question.WrongOptions] : [];
        random.Shuffle(choices);

        return new AttemptAnswer
        {
            Position = position,
            QuestionId = question.Id,
            RunAs = runAs,
            Prompt = question.Prompt,
            Answer = question.Answer,
            Items = [.. question.Items],
            AcceptedAnswers = [.. question.AcceptedAnswers],
            Explanation = question.Explanation,
            SourceExcerpt = question.SourceExcerpt,
            Language = question.Language,
            Choices = [.. choices],
        };
    }
}
