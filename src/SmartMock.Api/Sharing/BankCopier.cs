using SmartMock.Api.Data;

namespace SmartMock.Api.Sharing;

/// <summary>Saving a copy of a shared bank (docs/06 section 4.4).</summary>
public static class BankCopier
{
    /// <summary>A new bank for the user, holding the original's Ready questions. It's an ordinary bank from
    /// then on.</summary>
    /// <param name="ready">The original's Ready questions.</param>
    /// <param name="bankCount">How many banks the user has, which picks the highlighter.</param>
    public static Bank Copy(
        Bank original,
        string ownerFirstName,
        IReadOnlyList<Question> ready,
        Guid userId,
        int bankCount,
        DateTimeOffset now) => new()
        {
            UserId = userId,
            Name = original.Name,
            Hue = (short)(bankCount % Bank.HueCount),
            CopiedFromBankId = original.Id,
            CopiedFromOwnerName = ownerFirstName,
            CreatedAt = now,
            UpdatedAt = now,
            // Added oldest id first, and keeping their times, so the copy lists them in the original's order.
            Questions = ready.OrderBy(q => q.Id).Select(q => Copy(q, now)).ToList(),
        };

    private static Question Copy(Question question, DateTimeOffset now) => new()
    {
        Format = question.Format,
        Prompt = question.Prompt,
        Answer = question.Answer,
        Items = [.. question.Items],
        WrongOptions = [.. question.WrongOptions],
        AcceptedAnswers = [.. question.AcceptedAnswers],
        Explanation = question.Explanation,
        CheckExplanation = false,
        Status = QuestionStatus.Ready,
        Origin = question.Origin,
        Rule = question.Rule,
        Score = question.Score,
        Language = question.Language,
        SourceExcerpt = question.SourceExcerpt,
        ImportFlags = [.. question.ImportFlags],
        DroppedOptions = [.. question.DroppedOptions],
        // The source is the owner's, so the copy doesn't point at it.
        SourceId = null,
        CreatedAt = question.CreatedAt,
        UpdatedAt = now,
    };
}
