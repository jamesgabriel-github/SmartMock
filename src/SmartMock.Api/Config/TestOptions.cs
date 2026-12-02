namespace SmartMock.Api.Config;

/// <summary>The Tests section of appsettings.json (docs/06 section 2).</summary>
public sealed class TestOptions
{
    public const string Section = "Tests";

    public int PassMark { get; set; } = 75;

    public int DefaultCount { get; set; } = 10;

    /// <summary>How long after the deadline an answer can still be checked.</summary>
    public int TimerGraceSeconds { get; set; } = 30;

    public int UnfinishedMaxAgeHours { get; set; } = 24;
}
