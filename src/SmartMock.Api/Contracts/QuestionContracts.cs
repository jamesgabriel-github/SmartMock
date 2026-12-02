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

public sealed record MarkAllReadyResponse(int Updated);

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
    DateTime CreatedAt,
    DateTime UpdatedAt,
    bool CanBeMultipleChoice)
{
    public static QuestionResponse From(Question question) => new(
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
        question.CreatedAt.UtcDateTime,
        question.UpdatedAt.UtcDateTime,
        question.Format == QuestionFormat.Objective && question.WrongOptions.Count == Question.MaxWrongOptions);
}
