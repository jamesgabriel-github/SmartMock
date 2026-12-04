namespace SmartMock.Api.Config;

/// <summary>The Uploads section of appsettings.json (docs/06 section 2).</summary>
public sealed class UploadsOptions
{
    public const string Section = "Uploads";

    public int MaxMb { get; set; } = 10;

    /// <summary>The extensions SmartMock accepts. appsettings.json lists them: a default here would be added
    /// to, not replaced.</summary>
    public string[] Types { get; set; } = [];

    /// <summary>Where an upload waits for its job. Without one, a folder under the system's temp folder.</summary>
    public string? TempDirectory { get; set; }

    public long MaxBytes => MaxMb * 1024L * 1024L;
}

/// <summary>The UrlImport section: what SmartMock allows when it downloads a web page.</summary>
public sealed class UrlImportOptions
{
    public const string Section = "UrlImport";

    public int MaxMb { get; set; } = 5;

    /// <summary>For the whole download, redirects included.</summary>
    public int TimeoutSeconds { get; set; } = 10;

    public int MaxRedirects { get; set; } = 5;

    public long MaxBytes => MaxMb * 1024L * 1024L;
}

/// <summary>The Generation section.</summary>
public sealed class GenerationOptions
{
    public const string Section = "Generation";

    public int QuestionsPerRun { get; set; } = 30;

    /// <summary>Longer text is cut, and the page says so.</summary>
    public int MaxTextChars { get; set; } = 100_000;

    public int UnsavedSourceDays { get; set; } = 7;
}

/// <summary>The Import section: importing a test paper. The last three are checked in the browser, which reads
/// the photos, so GET /api/me sends them.</summary>
public sealed class ImportOptions
{
    public const string Section = "Import";

    public int MaxQuestions { get; set; } = 200;

    public int MaxPhotos { get; set; } = 10;

    public int MaxOcrPages { get; set; } = 10;

    public int MaxPhotoMb { get; set; } = 10;
}

/// <summary>The RateLimits section (docs/06 section 9). Policies arrive with their endpoints.</summary>
public sealed class RateLimitOptions
{
    public const string Section = "RateLimits";

    public FixedWindow Generate { get; set; } = new() { Permits = 20, WindowMinutes = 60 };

    public FixedWindow ImportFile { get; set; } = new() { Permits = 30, WindowMinutes = 60 };

    public FixedWindow Import { get; set; } = new() { Permits = 30, WindowMinutes = 60 };

    public FixedWindow SharedRead { get; set; } = new() { Permits = 60, WindowMinutes = 1 };

    public FixedWindow SharedStart { get; set; } = new() { Permits = 10, WindowMinutes = 1 };

    public FixedWindow SharedAnswer { get; set; } = new() { Permits = 120, WindowMinutes = 1 };

    public FixedWindow Copy { get; set; } = new() { Permits = 10, WindowMinutes = 60 };

    public sealed class FixedWindow
    {
        public int Permits { get; set; }

        public int WindowMinutes { get; set; }
    }
}
