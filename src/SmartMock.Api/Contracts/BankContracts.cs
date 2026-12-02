namespace SmartMock.Api.Contracts;

/// <summary>The body of POST and PATCH on banks.</summary>
public sealed class BankNameRequest
{
    public string? Name { get; set; }
}

public sealed record CopiedFromResponse(string OwnerName);

public sealed record ShareResponse(string Code, string Url, DateTime Since, DateTime ExpiresAt, int CopiesCount);

public record BankSummaryResponse(
    long Id,
    string Name,
    int Hue,
    int ReadyCount,
    int DraftCount,
    int? BestPercent,
    bool IsShared,
    CopiedFromResponse? CopiedFrom,
    DateTime CreatedAt);

/// <summary>A bank on its own page: the summary plus its share code.</summary>
public sealed record BankDetailResponse(
    long Id,
    string Name,
    int Hue,
    int ReadyCount,
    int DraftCount,
    int? BestPercent,
    bool IsShared,
    CopiedFromResponse? CopiedFrom,
    DateTime CreatedAt,
    ShareResponse? Share)
    : BankSummaryResponse(Id, Name, Hue, ReadyCount, DraftCount, BestPercent, IsShared, CopiedFrom, CreatedAt);
