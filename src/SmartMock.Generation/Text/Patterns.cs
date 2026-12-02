using System.Text.RegularExpressions;

namespace SmartMock.Generation.Text;

/// <summary>Builds the patterns that take their words from the rules file.</summary>
internal static class Patterns
{
    // The text comes from users, so no pattern may run on without end.
    private static readonly TimeSpan Timeout = TimeSpan.FromSeconds(2);

    public static Regex Build(string pattern) => new(pattern, RegexOptions.CultureInvariant, Timeout);

    /// <summary>The words as alternatives, longest first so "consists of" wins over "consist".</summary>
    public static string AnyOf(IEnumerable<string> words) =>
        string.Join('|', words.OrderByDescending(word => word.Length).Select(Regex.Escape));
}
