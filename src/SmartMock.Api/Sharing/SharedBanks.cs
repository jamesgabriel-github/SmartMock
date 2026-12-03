using SmartMock.Api.Data;

namespace SmartMock.Api.Sharing;

/// <summary>Which banks are shared right now. Sharing that has reached its end is off, whether or not the daily
/// clean-up has been round yet.</summary>
public static class SharedBanks
{
    /// <summary>The banks with a code that works at this moment. Only the share endpoints find a bank this way
    /// instead of by its owner.</summary>
    public static IQueryable<Bank> Shared(this IQueryable<Bank> banks, DateTimeOffset now) =>
        banks.Where(bank => bank.ShareCode != null && bank.ShareExpiresAt > now);

    public static bool IsShared(this Bank bank, DateTimeOffset now) =>
        bank.ShareCode is not null && bank.ShareExpiresAt > now;
}
