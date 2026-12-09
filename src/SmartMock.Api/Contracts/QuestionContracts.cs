using SmartMock.Api.Data;

namespace SmartMock.Api.Contracts;

/// <summary>The body of POST and PUT on questions. Status, origin and the generator's fields aren't here,
/// so a request can't set them.</summary>
public sealed class QuestionInput
{
    public string? Format { get; set; }
    public string? Prompt { get; set; }
    public string? Answer { get; set; }
    public List<string?>? Items { get; set; }
    public List<string?>? WrongOptions { get; set; }
    public List<string?>? AcceptedAnswers { get; set; }
    public string? Explanation { get; set; }
}

public sealed class QuestionStatusRequest
{
    /// <summary>draft or ready.</summary>
    public string? Status { get; set; }
}

/// <param name="NeedAnswer">The drafts that stayed drafts, because they have no answer.</param>
public sealed record MarkAllReadyResponse(int Updated, int NeedAnswer);

/// <summary>The body of the two select-mode calls: the questions picked on the Bank page.</summary>
public sealed class PickedQuestionsRequest
{
    /// <summary>Ids that aren't in the bank are ignored. At most 500, and a repeated id counts once.</summary>
    public List<long>? Ids { get; set; }
}

/// <param name="Deleted">How many were deleted. Less than asked when some ids weren't in the bank.</param>
public sealed record DeleteQuestionsResponse(int Deleted);

/// <summary>Where a question came from: its source's kind and label, and nothing else of it.</summary>
public sealed record QuestionSource(SourceKind Kind, string Label);

/// <summary>sourceKind and sourceLabel are null for a question without a source: a hand-written or copied one.
/// </summary>
public sealed record QuestionResponse(
    long Id,
    long BankId,
    string Format,
    string Prompt,
    string Answer,
    IReadOnlyList<string> Items,
    IReadOnlyList<string> WrongOptions,
    IReadOnlyList<string> AcceptedAnswers,
    string? Explanation,
    bool CheckExplanation,
    string Status,
    string Origin,
    string? Rule,
    decimal? Score,
    string? Language,
    string? SourceExcerpt,
    IReadOnlyList<string> ImportFlags,
    IReadOnlyList<string> DroppedOptions,
    string? SourceKind,
    string? SourceLabel,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    bool CanBeMultipleChoice)
{
    public static QuestionResponse From(Question question, QuestionSource? source) => new(
        question.Id,
        question.BankId,
        EnumText.Of(question.Format),
        question.Prompt,
        question.Answer,
        question.Items,
        question.WrongOptions,
        question.AcceptedAnswers,
        question.Explanation,
        question.CheckExplanation,
        EnumText.Of(question.Status),
        EnumText.Of(question.Origin),
        question.Rule,
        question.Score,
        question.Language,
        question.SourceExcerpt,
        question.ImportFlags,
        question.DroppedOptions,
        source is null ? null : EnumText.Of(source.Kind),
        source?.Label,
        question.CreatedAt.UtcDateTime,
        question.UpdatedAt.UtcDateTime,
        question.Format == QuestionFormat.Objective && question.WrongOptions.Count == Question.MaxWrongOptions);
}
