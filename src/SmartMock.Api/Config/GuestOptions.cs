namespace SmartMock.Api.Config;

/// <summary>The Guests section of appsettings.json (docs/06 section 2).</summary>
public sealed class GuestOptions
{
    public const string Section = "Guests";

    /// <summary>How long after it starts a guest test is kept.</summary>
    public int TestLifetimeHours { get; set; } = 2;

    /// <summary>The most guest tests open at once, since each one is held in memory.</summary>
    public int MaxOpenTests { get; set; } = 5000;
}
