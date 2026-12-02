namespace SmartMock.Api.Config;

/// <summary>The App section of appsettings.json (docs/06 section 2).</summary>
public sealed class AppOptions
{
    public const string Section = "App";

    public int MinAge { get; set; } = 13;

    /// <summary>The time zone that decides what "today" is, for ages, streaks and charts.</summary>
    public string TimeZone { get; set; } = "Asia/Manila";

    public string PublicBaseUrl { get; set; } = "http://localhost:5173";
}
