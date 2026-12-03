using SmartMock.Api.Data;

namespace SmartMock.Api.Contracts;

/// <summary>How many shared questions there are of each format.</summary>
public sealed record SharedCountsResponse(int Objective, int Enumeration, int TrueFalse);

/// <summary>One question in a preview: what it asks, never anything about the answer.</summary>
public sealed record SharedQuestionResponse(
    int Position,
    string Format,
    bool CanBeMultipleChoice,
    int? ItemCount,
    string Prompt)
{
    public static SharedQuestionResponse From(Question question, int position) => new(
        position,
        EnumText.Of(question.Format),
        question.Format == QuestionFormat.Objective && question.WrongOptions.Count == Question.MaxWrongOptions,
        question.Format == QuestionFormat.Enumeration ? question.Items.Count : null,
        question.Prompt);
}

/// <summary>What anyone with the code can see (docs/06 section 5.5): exactly these fields. No answers, drafts,
/// explanations, excerpts, bank id or anything more about the owner than a first name.</summary>
/// <param name="IsOwner">The signed-in user is the owner.</param>
/// <param name="MyCopyBankId">The signed-in user's newest copy of this bank, if any.</param>
public sealed record SharedPreviewResponse(
    string Code,
    string Name,
    string OwnerFirstName,
    int Hue,
    int QuestionCount,
    SharedCountsResponse Counts,
    IReadOnlyList<SharedQuestionResponse> Questions,
    bool IsOwner,
    long? MyCopyBankId);

/// <summary>What starting a test gives a guest: the id its calls name it by, and the test itself.</summary>
public sealed record GuestStartResponse(string GuestTestId, TestResponse Test);

/// <summary>The new bank a copy made.</summary>
public sealed record CopyResponse(long BankId);
