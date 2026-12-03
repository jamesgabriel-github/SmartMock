namespace SmartMock.Api.Config;

/// <summary>The Sharing section of appsettings.json (docs/06 section 2).</summary>
public sealed class SharingOptions
{
    public const string Section = "Sharing";

    public int CodeLength { get; set; } = 8;

    /// <summary>No 0, O, 1 or I, so a code is easy to read aloud and type.</summary>
    public string CodeAlphabet { get; set; } = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    /// <summary>How long a new code works, and how long Keep sharing makes it last from today.</summary>
    public int DaysOn { get; set; } = 30;

    /// <summary>How many wrong codes within the window start a block.</summary>
    public int WrongCodeLimit { get; set; } = 20;

    public int WrongCodeWindowMinutes { get; set; } = 60;

    public int WrongCodeBlockMinutes { get; set; } = 60;
}
