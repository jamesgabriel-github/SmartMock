using System.Text;
using System.Text.RegularExpressions;

namespace SmartMock.Generation.Import;

/// <summary>A choice as written: its text, and whether a "*" stood before its letter.</summary>
internal sealed class Choice(string text, bool starred)
{
    private readonly StringBuilder _text = new(text);

    public string Text => _text.ToString();

    public bool Starred { get; } = starred;

    /// <summary>Adds a line the choice runs on to.</summary>
    public void Add(string line) => _text.AddLine(line);
}

internal static class GatheredText
{
    /// <summary>Adds a line to text gathered from several. A string rebuilt for each line would make pages
    /// of lines slow.</summary>
    public static void AddLine(this StringBuilder text, string line)
    {
        if (text.Length > 0) text.Append(' ');
        text.Append(line);
    }
}

/// <summary>Finds lettered choices, a to h or A to H, with the letters running in order (docs/07 section 3.2).</summary>
internal static partial class ChoiceSplitter
{
    private const int Letters = 8;

    /// <summary>The choices on a line that starts with the letter <paramref name="from"/>, or null. Each next
    /// letter in order starts another one.</summary>
    public static IReadOnlyList<Choice>? Split(string text, char from)
    {
        var markers = Markers(text);
        var current = markers.FirstOrDefault(marker => marker.Letter == from);
        if (current is null || text.AsSpan(0, current.Start).Trim().Length > 0) return null;

        var choices = new List<Choice>();
        var last = (char)((char.IsUpper(from) ? 'A' : 'a') + Letters - 1);
        while (current is not null)
        {
            var wanted = (char)(current.Letter + 1);
            // Only the first may be typed against its text ("a.Earth"): later on, "B.C." is a date.
            var next = wanted > last
                ? null
                : markers.FirstOrDefault(marker => marker.Letter == wanted && marker.Start >= current.End && marker.Spaced);
            choices.Add(new Choice(text[current.End..(next?.Start ?? text.Length)].Trim(), current.Starred));
            current = next;
        }

        return choices;
    }

    /// <summary>Where the choices begin on a question's own line, or -1. One "a." in a sentence isn't enough:
    /// it needs a wide gap before it, or a "b." after it.</summary>
    public static int StartInLine(string text)
    {
        var markers = Markers(text);
        var lastB = markers.FindLast(marker => marker.Letter == 'b')?.Start ?? -1;
        var lastCapitalB = markers.FindLast(marker => marker.Letter == 'B')?.Start ?? -1;
        foreach (var first in markers)
        {
            if (first.Letter is not ('a' or 'A') || first.Start == 0) continue;

            var wideGap = first.Start >= 2 && char.IsWhiteSpace(text[first.Start - 1]) && char.IsWhiteSpace(text[first.Start - 2]);
            var second = (first.Letter == 'a' ? lastB : lastCapitalB) >= first.End;
            if (wideGap || second) return first.Start;
        }

        return -1;
    }

    /// <summary>Whether two or more choices follow a sentence's end or a wide gap on the line, as when they're
    /// set beside their question. "Parts a) and b)" aren't.</summary>
    public static bool SetAfterSentence(string text)
    {
        var at = StartInLine(text);
        if (at <= 0) return false;

        var before = text[..at];
        var apart = before.EndsWith("  ", StringComparison.Ordinal) || before.EndsWith('\t')
            || before.TrimEnd() is [.., '.' or '?' or '!' or ':'];
        return apart && Split(text[at..], text[at..].TrimStart('*', ' ', '(')[0]) is { Count: >= 2 };
    }

    /// <summary>A line that is one choice with no "*" yet.</summary>
    public static bool IsOneUnmarkedChoice(string text)
    {
        var markers = Markers(text);
        if (markers.Count == 0 || markers[0].Start != 0 || markers[0].Starred) return false;

        var first = markers[0].Letter;
        return !markers.Skip(1).Any(marker => marker.Letter == first + 1);
    }

    /// <summary>The letter the line's first choice marker has, when it starts with one.</summary>
    public static char? LetterAtStart(string text)
    {
        var markers = Markers(text);
        return markers.Count > 0 && markers[0].Start == 0 ? markers[0].Letter : null;
    }

    private static List<Marker> Markers(string text) => Pattern().Matches(text)
        .Select(match =>
        {
            var end = match.Index + match.Length;
            var spaced = end == text.Length || char.IsWhiteSpace(text[end]) || text[end] == '*';
            return new Marker(match.Index, end, match.Groups["letter"].Value[0], match.Groups["star"].Success, spaced);
        })
        .ToList();

    // "a.", "a)" or "(a)", maybe after a "*". Without a space only a capital or a digit may follow, so "a.m."
    // and "e.g." aren't choices.
    [GeneratedRegex(
        @"(?<!\S)(?<star>\*\s*)?(?:\((?<letter>[a-hA-H])\)|(?<letter>[a-hA-H])[.)])(?=\s|$|\*|[\p{Lu}\p{Nd}])",
        RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 2000)]
    private static partial Regex Pattern();

    private sealed record Marker(int Start, int End, char Letter, bool Starred, bool Spaced);
}
