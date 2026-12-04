using Microsoft.EntityFrameworkCore;

namespace SmartMock.Api.Data;

/// <summary>The one place that says which rows are a user's (docs/06 section 1). Every query for banks,
/// questions, sources and attempts starts here, so another user's row is simply not found. The user id comes
/// from User.GetUserId(). The share endpoints are the exception: they find a bank by its code
/// (Sharing/SharedBanks).</summary>
public static class Ownership
{
    public static IQueryable<Bank> OwnedBy(this IQueryable<Bank> banks, Guid userId) =>
        banks.Where(bank => bank.UserId == userId);

    public static IQueryable<Question> OwnedBy(this IQueryable<Question> questions, Guid userId) =>
        questions.Where(question => question.Bank.UserId == userId);

    public static IQueryable<Source> OwnedBy(this IQueryable<Source> sources, Guid userId) =>
        sources.Where(source => source.UserId == userId);

    public static IQueryable<Attempt> OwnedBy(this IQueryable<Attempt> attempts, Guid userId) =>
        attempts.Where(attempt => attempt.UserId == userId);

    /// <summary>Whether the bank is the user's, before anything is read from it or added to it.</summary>
    public static Task<bool> OwnsAsync(
        this IQueryable<Bank> banks, Guid userId, long bankId, CancellationToken cancellationToken = default) =>
        banks.OwnedBy(userId).AnyAsync(bank => bank.Id == bankId, cancellationToken);
}
