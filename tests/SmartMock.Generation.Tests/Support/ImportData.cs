using SmartMock.Generation.Import;

namespace SmartMock.Generation.Tests.Support;

internal static class ImportData
{
    public const int MaxQuestions = 200;

    public static ImportRules Rules { get; } = ImportRules.Load();

    public static TestPaperParser Parser { get; } = new(Rules, TestData.Rules);

    /// <summary>A paper typed as one line per argument.</summary>
    public static ImportResult Parse(params string[] lines) =>
        Parser.Parse(string.Join('\n', lines), fromPhoto: false, MaxQuestions);

    /// <summary>A file from docs/data/import.</summary>
    public static string Docs(string fileName) =>
        File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "import", fileName));
}
