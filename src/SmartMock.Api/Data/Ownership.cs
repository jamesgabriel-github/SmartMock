namespace SmartMock.Api.Data;

/// <summary>The one place that says which rows are a user's (docs/06 section 1). Every query for banks,
/// questions and sources starts here, so another user's row is simply not found. The user id comes from
/// User.GetUserId().</summary>
public static class Ownership
{
    public static IQueryable<Bank> OwnedBy(this IQueryable<Bank> banks, Guid userId) =>
        banks.Where(bank => bank.UserId == userId);

    public static IQueryable<Question> OwnedBy(this IQueryable<Question> questions, Guid userId) =>
        questions.Where(question => question.Bank.UserId == userId);

    public static IQueryable<Source> OwnedBy(this IQueryable<Source> sources, Guid userId) =>
        sources.Where(source => source.UserId == userId);
}
