namespace SmartMock.Api.Data;

/// <summary>The banks table (docs/06 section 3). Read a user's banks through <see cref="Ownership"/>.</summary>
public class Bank
{
    public const int NameMaxLength = 100;
    public const int HueCount = 5;

    public long Id { get; set; }

    public Guid UserId { get; set; }

    public AppUser User { get; set; } = null!;

    public string Name { get; set; } = "";

    /// <summary>The bank's highlighter, 0 to 4. Set when created and never changed.</summary>
    public short Hue { get; set; }

    // Sharing (docs/06 section 4.4). The code and both times are set and cleared together.

    /// <summary>8 characters, without the dash. Null when sharing is off.</summary>
    public string? ShareCode { get; set; }

    public DateTimeOffset? ShareSince { get; set; }

    public DateTimeOffset? ShareExpiresAt { get; set; }

    public int CopiesCount { get; set; }

    /// <summary>The original bank's id for a copy. Not a foreign key, so deleting the original never touches copies.</summary>
    public long? CopiedFromBankId { get; set; }

    public string? CopiedFromOwnerName { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset UpdatedAt { get; set; }

    public List<Question> Questions { get; set; } = [];
}
