namespace SmartMock.Api.Questions;

/// <summary>Every text input is trimmed (docs/06 section 1).</summary>
public static class InputText
{
    /// <summary>Trimmed, and without the NUL character, which PostgreSQL can't store.</summary>
    public static string Clean(string? text) => text?.Replace("\0", "").Trim() ?? "";

    /// <summary>Each one cleaned, with the blank ones dropped.</summary>
    public static List<string> CleanAll(IEnumerable<string?>? texts) =>
        texts?.Select(Clean).Where(text => text.Length > 0).ToList() ?? [];
}
