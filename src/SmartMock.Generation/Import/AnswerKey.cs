using System.Globalization;
using System.Text.RegularExpressions;

namespace SmartMock.Generation.Import;

/// <summary>One entry of the key: its number, what's beside it, and any lines under it.</summary>
internal sealed class KeyEntry(int number, string value)
{
    private readonly List<string> _more = [];

    public int Number { get; } = number;

    public void Add(string line) => _more.Add(line);

    /// <summary>The answer. It may sit on the line under its number.</summary>
    public string Answer => value.Length > 0 ? value : _more.FirstOrDefault() ?? "";

    /// <summary>Every line of it, which an enumeration takes its items from.</summary>
    public string AllLines => string.Join('\n', _more.Prepend(value).Where(line => line.Length > 0));
}

/// <summary>Entries whose numbers run on. A restart or a part header starts another.</summary>
internal sealed record KeyGroup(string? PartId, List<KeyEntry> Entries);

/// <summary>The answer key (docs/07 section 3.3).</summary>
internal sealed partial class AnswerKey(PaperWords words)
{
    private const int LongestRange = 100;

    /// <param name="Body">The lines of the paper without its key.</param>
    /// <param name="Groups">Empty without a key.</param>
    public sealed record Found(IReadOnlyList<PaperLine> Body, IReadOnlyList<KeyGroup> Groups);

    public Found Take(IReadOnlyList<PaperLine> lines)
    {
        var split = UnderHeading(lines) ?? AtTheEnd(lines);
        if (split is not var (end, keyLines)) return new Found(lines, []);

        var groups = Read(keyLines);
        return groups.Count == 0 ? new Found(lines, []) : new Found([.. lines.Take(end)], groups);
    }

    // Everything after the last heading that has entries under it.
    private (int End, IEnumerable<string> Lines)? UnderHeading(IReadOnlyList<PaperLine> lines)
    {
        // Gathered on the way up, so no line is read twice however many look like headings.
        var entriesBelow = false;
        string? next = null;
        for (var i = lines.Count - 1; i >= 0; i--)
        {
            var text = lines[i].Text;
            if (words.KeyHeading(text) is var (rest, couldBeAnswerLine)
                && (rest.Length == 0 ? entriesBelow : Entries(rest).Count > 0)
                // "Sagot:" left empty under a question is that question's, unless a key follows.
                && !(rest.Length == 0 && couldBeAnswerLine && !(next is not null && (IsPairs(next) || IsKeyHeader(next)))))
            {
                return (i, lines.Skip(i + 1).Select(line => line.Text).Prepend(rest));
            }

            entriesBelow = entriesBelow || Entries(text).Count > 0;
            if (text.Length > 0) next = text;
        }

        return null;
    }

    // Without a heading: lines of short number-and-answer pairs at the end, starting from a number 1.
    private (int End, IEnumerable<string> Lines)? AtTheEnd(IReadOnlyList<PaperLine> lines)
    {
        var first = lines.Count;
        while (first > 0 && lines[first - 1].Text is var line && (line.Length == 0 || IsPairs(line) || IsKeyHeader(line)))
        {
            first--;
        }

        var starts = new List<int>();
        for (var i = first; i < lines.Count; i++)
        {
            if (!IsPairs(lines[i].Text) || Entries(lines[i].Text)[0].Number != 1) continue;

            var start = i;
            while (start > first && (lines[start - 1].Text.Length == 0 || IsKeyHeader(lines[start - 1].Text))) start--;
            starts.Add(start);
        }

        // The entries from each line to the end.
        var entriesFrom = new int[lines.Count + 1];
        for (var i = lines.Count - 1; i >= first; i--) entriesFrom[i] = entriesFrom[i + 1] + Entries(lines[i].Text).Count;

        // A key answers questions, so some must come before it. One set apart by a blank line is the likelier.
        var question = 0;
        while (question < lines.Count && !QuestionStart().IsMatch(lines[question].Text)) question++;
        var possible = starts.Where(start => start > question && entriesFrom[start] >= words.Limits.MinKeyPairs).ToList();
        if (possible.Count == 0) return null;

        var chosen = possible.FirstOrDefault(start => lines[start].Text.Length == 0, possible[0]);
        return (chosen, lines.Skip(chosen).Select(line => line.Text));
    }

    private List<KeyGroup> Read(IEnumerable<string> lines)
    {
        var groups = new List<KeyGroup>();
        KeyGroup? current = null;
        KeyEntry? last = null;
        string? partId = null;

        foreach (var written in lines)
        {
            var line = written;
            if (line.Length == 0) continue;

            if (KeyHeader(line) is { } header)
            {
                partId = header.Id;
                current = null;
                last = null;
                line = header.Rest;
            }

            var entries = Entries(line);
            if (entries.Count == 0)
            {
                if (line.Length > 0) last?.Add(line);
                continue;
            }

            foreach (var entry in entries)
            {
                if (current is null || entry.Number <= current.Entries[^1].Number)
                {
                    current = new KeyGroup(partId, [entry]);
                    groups.Add(current);
                }
                else
                {
                    current.Entries.Add(entry);
                }

                last = entry;
            }
        }

        foreach (var group in groups) group.Entries.RemoveAll(entry => entry.Answer.Length == 0);
        groups.RemoveAll(group => group.Entries.Count == 0);
        return groups;
    }

    private PartHeader? KeyHeader(string line) =>
        words.WordedHeader(line) ?? words.BareNumeral(line) ?? words.HeaderOf(line);

    private bool IsKeyHeader(string line) =>
        KeyHeader(line) is { } header && (header.Rest.Length == 0 || Entries(line).Count == 0);

    /// <summary>Whether a line is nearly all short number-and-answer pairs.</summary>
    private bool IsPairs(string line)
    {
        var entries = Entries(line);
        if (entries.Count == 0) return false;
        if (entries.Any(entry => entry.Answer.Length == 0
            || PaperWords.WordCount(entry.Answer) > words.Limits.MaxKeyAnswerWords
            || entry.Answer.IndexOfAny(['?', '_']) >= 0))
        {
            return false;
        }

        var first = Number().Match(line);
        var before = line[..first.Index].Count(c => !char.IsWhiteSpace(c));
        return 1 - (double)before / line.Count(c => !char.IsWhiteSpace(c)) >= words.Limits.MinKeyShare;
    }

    /// <summary>The entries on a line: "1. B  2-C", a range such as "1-5. B C A D B", or a table's row.</summary>
    private static List<KeyEntry> Entries(string line) => Ranges(line) ?? Numbered(line) ?? Cells(line);

    private static List<KeyEntry>? Ranges(string line)
    {
        var ranges = Range().Matches(line);
        if (ranges.Count == 0 || ranges[0].Index != 0) return null;

        var entries = new List<KeyEntry>();
        for (var i = 0; i < ranges.Count; i++)
        {
            var from = Parse(ranges[i].Groups["from"].Value);
            var to = Parse(ranges[i].Groups["to"].Value);
            var count = to - from + 1;
            if (count < 2 || count > LongestRange) return null;

            var end = i + 1 < ranges.Count ? ranges[i + 1].Index : line.Length;
            var written = line[(ranges[i].Index + ranges[i].Length)..end];
            var answers = written.Split([' ', ',', ';'], StringSplitOptions.RemoveEmptyEntries);
            // "BCADB" is five letters.
            if (answers.Length == 1 && answers[0].Length == count && LetterRun().IsMatch(answers[0]))
            {
                answers = [.. answers[0].Select(letter => letter.ToString())];
            }

            if (answers.Length != count) return null;
            entries.AddRange(answers.Select((answer, index) => new KeyEntry(from + index, answer)));
        }

        return entries;
    }

    private static List<KeyEntry>? Numbered(string line)
    {
        // Inside an answer, "0.75" and "8-10" aren't a new entry.
        var starts = Number().Matches(line)
            .Where(match => match.Index == 0
                || match.Groups["mark"].Value == ")"
                || match.Index + match.Length >= line.Length
                || !char.IsDigit(line[match.Index + match.Length]))
            .ToList();
        if (starts.Count == 0) return null;

        return starts.Select((match, i) =>
        {
            var from = match.Index + match.Length;
            var to = i + 1 < starts.Count ? starts[i + 1].Index : line.Length;
            return new KeyEntry(Parse(match.Groups["number"].Value), line[from..to].Trim());
        }).ToList();
    }

    // A table with a number column and an answer column, perhaps twice across.
    private static List<KeyEntry> Cells(string line)
    {
        var cells = line.Split("  ", StringSplitOptions.RemoveEmptyEntries);
        if (cells.Length < 2 || cells.Length % 2 != 0) return [];

        var entries = new List<KeyEntry>();
        for (var i = 0; i < cells.Length; i += 2)
        {
            if (!BareNumber().IsMatch(cells[i])) return [];
            entries.Add(new KeyEntry(Parse(cells[i]), cells[i + 1].Trim()));
        }

        return entries;
    }

    private static int Parse(string digits) => int.Parse(digits, NumberStyles.None, CultureInfo.InvariantCulture);

    [GeneratedRegex(@"(?<!\S)\(?(?<number>\d{1,3})\s*(?<mark>[.)\-:])", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 2000)]
    private static partial Regex Number();

    [GeneratedRegex(@"(?<!\S)(?<from>\d{1,3})\s*[-–]\s*(?<to>\d{1,3})(?!\d)\s*[.):]?\s+", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 2000)]
    private static partial Regex Range();

    [GeneratedRegex("^[a-hA-HtTfF]+$", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 2000)]
    private static partial Regex LetterRun();

    [GeneratedRegex(@"^\d{1,3}$", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 2000)]
    private static partial Regex BareNumber();

    [GeneratedRegex(@"^(?:_{2,}\s*)?(?:Q\s*)?\(?\d{1,3}\s*[.):]", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 2000)]
    private static partial Regex QuestionStart();
}
