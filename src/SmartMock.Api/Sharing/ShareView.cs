using SmartMock.Api.Contracts;
using SmartMock.Api.Data;

namespace SmartMock.Api.Sharing;

/// <summary>A bank's sharing as its owner sees it.</summary>
public static class ShareView
{
    /// <summary>Null when sharing is off or its time is up.</summary>
    /// <param name="publicBaseUrl">App:PublicBaseUrl, for the link.</param>
    public static ShareResponse? Of(Bank bank, DateTimeOffset now, string publicBaseUrl) =>
        bank.IsShared(now)
            ? new ShareResponse(
                bank.ShareCode!,
                $"{publicBaseUrl.TrimEnd('/')}/s/{bank.ShareCode}",
                bank.ShareSince!.Value.UtcDateTime,
                bank.ShareExpiresAt!.Value.UtcDateTime,
                bank.CopiesCount)
            : null;
}
