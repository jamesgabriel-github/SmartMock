using System.Globalization;
using System.Text.RegularExpressions;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Import;

internal enum PartType
{
    Matching,
    Essay,
    TrueFalse,
    Enumeration,
    Identification,
    MultipleChoice,
}

/// <summary>A part's header: its number ("II" and "2" are the same one) and what follows it.</summary>
internal sealed record PartHeader(string Id, string Rest);

/// <summary>The patterns made from the words of import-rules.json.</summary>
internal sealed partial class PaperWords
{
    private readonly ImportRules _rules;
    private readonly Regex _partHeader;
    private readonly Regex _directions;
    private readonly Regex _answerLine;
    private readonly Regex _keyHeading;
    private readonly Regex _alternate;
    private readonly Regex _refersToChoices;
    private readonly Regex _picture;
    private readonly (PartType Type, Regex Words)[] _types;
    private readonly Dictionary<string, PartType> _titles = new(StringComparer.Ordinal);
    private readonly HashSet<string> _notAnswerBefore;
    private readonly HashSet<string> _answerLineWords;
    private readonly Dictionary<string, string> _truthWords = new(StringComparer.Ordinal);
    private readonly Dictionary<string, string> _truthMarks = new(StringComparer.Ordinal);

    public PaperWords(ImportRules rules)
    {
        _rules = rules;
        _partHeader = Patterns.Build(
            $@"^(?i:{Patterns.AnyOf(rules.PartWords)})\s+(?<id>(?i:[IVX]{{1,4}})|\d{{1,2}}|[A-H])(?![\p{{L}}\p{{Nd}}])\s*[.:\-–]?\s*(?<rest>.*)$");
        _directions = Patterns.Build($@"^(?i:{Patterns.AnyOf(rules.DirectionsWords)})\s*[:.\-–]");
        _answerLine = Patterns.Build($@"^(?i:{Patterns.AnyOf(rules.AnswerLineWords)})\s*[:\-–]\s*(?<value>.*)$");
        _keyHeading = Patterns.Build(
            $@"^(?<word>(?i:{Patterns.AnyOf(rules.KeyHeadings)}))(?!\p{{L}})\s*(?:\([^()]*\))?\s*[:.\-–]?\s*(?<rest>.*)$");
        _alternate = Patterns.Build($@"\s+(?i:{Patterns.AnyOf(rules.AlternateWords)})\s+");
        _refersToChoices = Phrases(rules.RefersToChoices.All);
        _picture = Phrases(rules.PictureWords.All);

        var types = rules.PartTypes;
        // In this order: "Explain whether each is true or false" is an essay.
        (PartType Type, PartTypeWords Words)[] lists =
        [
            (PartType.Matching, types.Matching),
            (PartType.Essay, types.Essay),
            (PartType.TrueFalse, types.TrueFalse),
            (PartType.Enumeration, types.Enumeration),
            (PartType.Identification, types.Identification),
            (PartType.MultipleChoice, types.MultipleChoice),
        ];
        _types = [.. lists.Select(list => (list.Type, Phrases(list.Words.En.Concat(list.Words.Fil))))];
        foreach (var (type, words) in lists)
        {
            foreach (var title in words.Titles)
            {
                _titles[title] = type;
                foreach (var suffix in rules.TitleSuffixes) _titles[$"{title} {suffix}"] = type;
            }
        }

        _notAnswerBefore = new(rules.NotAnswerBefore, StringComparer.OrdinalIgnoreCase);
        _answerLineWords = new(rules.AnswerLineWords, StringComparer.OrdinalIgnoreCase);
        foreach (var word in rules.TrueWords.All) _truthWords[AnswerFold.Fold(word)] = True;
        foreach (var word in rules.FalseWords.All) _truthWords[AnswerFold.Fold(word)] = False;
        foreach (var mark in rules.TrueMarks) _truthMarks[AnswerFold.Fold(mark)] = True;
        foreach (var mark in rules.FalseMarks) _truthMarks[AnswerFold.Fold(mark)] = False;
    }

    public const string True = "True";
    public const string False = "False";

    public ImportLimitRules Limits => _rules.Limits;

    public IReadOnlyList<string> MarkedSuffixes => _rules.MarkedSuffixes;

    /// <summary>"Test I. Multiple Choice", "Part 2", or null.</summary>
    public PartHeader? WordedHeader(string line)
    {
        if (line.Length == 0 || !char.IsUpper(line[0])) return null;

        var match = _partHeader.Match(line);
        return match.Success ? new PartHeader(IdOf(match.Groups["id"].Value), match.Groups["rest"].Value.Trim()) : null;
    }

    /// <summary>A header in the paper itself: "Test II. True or False" or "II. IDENTIFICATION".</summary>
    public PartHeader? HeaderOf(string line)
    {
        if (line.EndsWith('?')) return null;

        if (WordedHeader(line) is { } worded)
        {
            var isSentence = WordCount(line) > Limits.MaxHeaderWords && TypeOf(worded.Rest) is null;
            return StartsWithNumber().IsMatch(worded.Rest) || isSentence ? null : worded;
        }

        var roman = RomanTitle().Match(line);
        if (!roman.Success) return null;

        var title = roman.Groups["title"].Value;
        var isTitle = TypeOf(title) is not null
            || (WordCount(title) <= Limits.MaxRomanTitleWords && !title.EndsWith('.') && !title.EndsWith(','));
        return isTitle ? new PartHeader(IdOf(roman.Groups["id"].Value), title) : null;
    }

    /// <summary>A Roman numeral alone on its line, as a key's part header may be.</summary>
    public PartHeader? BareNumeral(string line)
    {
        var match = Numeral().Match(line);
        return match.Success ? new PartHeader(IdOf(match.Groups["id"].Value), "") : null;
    }

    /// <summary>The type a line names when it's nothing but that name, such as "IDENTIFICATION".</summary>
    public PartType? TitleType(string line)
    {
        if (line.Length == 0 || !char.IsUpper(line[0])) return null;

        var name = AnswerFold.Fold(line.TrimEnd(':', '.', '-', ' '));
        return _titles.TryGetValue(name, out var type) ? type : null;
    }

    public PartType? TypeOf(string text)
    {
        foreach (var (type, words) in _types)
        {
            if (words.IsMatch(text)) return type;
        }

        return null;
    }

    public bool IsDirections(string line) => _directions.IsMatch(line);

    /// <summary>What a line such as "Answer: heart" gives, or null for another line. The value is empty when
    /// it's only a blank left for the student.</summary>
    public string? AnswerOnLine(string line)
    {
        var match = _answerLine.Match(line);
        if (!match.Success) return null;

        var value = match.Groups["value"].Value.Trim();
        return value.Trim('_', ' ', '.').Length == 0 ? "" : value;
    }

    /// <summary>A line that may head the answer key: what follows the heading on it, and whether the word is
    /// also one that starts an answer line ("Sagot").</summary>
    public (string After, bool CouldBeAnswerLine)? KeyHeading(string line)
    {
        var match = _keyHeading.Match(line.Trim('*', '=', '-', '~', '#', '_', ' '));
        return match.Success
            ? (match.Groups["rest"].Value.Trim(), _answerLineWords.Contains(match.Groups["word"].Value))
            : null;
    }

    /// <summary>Whether an answer written before a number may end with this word.</summary>
    public bool MayEndAnAnswer(string word) => !_notAnswerBefore.Contains(word.TrimEnd('.', ':', ','));

    /// <summary>"True" or "False" for the ways of writing them, else null.</summary>
    /// <param name="marksToo">Count "T", "F" and the check marks as well.</param>
    public string? Truth(string text, bool marksToo)
    {
        var folded = AnswerFold.Fold(text.Trim().TrimEnd('.', ' '));
        if (_truthWords.TryGetValue(folded, out var value)) return value;
        return marksToo && _truthMarks.TryGetValue(folded, out var marked) ? marked : null;
    }

    /// <summary>The ways of writing an answer in "Manila / Maynila" or "Manila or Maynila". A fraction and
    /// "km/h" stay whole.</summary>
    public IReadOnlyList<string> Alternates(string answer)
    {
        // Nothing that long is two ways of writing one answer.
        if (answer.Length > Limits.MaxPromptChars) return [answer];

        var pieces = _alternate.Split(answer).SelectMany(SplitAtSlashes)
            .Select(piece => piece.Trim())
            .Where(piece => piece.Length > 0)
            .ToList();
        return pieces.Count > 0 ? pieces : [answer];
    }

    public bool RefersToChoices(string choice) => _refersToChoices.IsMatch(choice);

    public bool MentionsPicture(string prompt) => _picture.IsMatch(prompt);

    public static int WordCount(string text) => text.Split(' ', StringSplitOptions.RemoveEmptyEntries).Length;

    private IEnumerable<string> SplitAtSlashes(string text)
    {
        var start = 0;
        foreach (Match slash in Slash().Matches(text))
        {
            var left = text[start..slash.Index];
            var right = text[(slash.Index + slash.Length)..];
            if (left.Length == 0 || right.Length == 0) continue;
            if (char.IsDigit(left[^1]) && char.IsDigit(right[0])) continue;

            var apart = slash.Length > 1;
            if (!apart && (LastWord().Match(left).Length < Limits.MinUnspacedAlternateChars
                || FirstWord().Match(right).Length < Limits.MinUnspacedAlternateChars))
            {
                continue;
            }

            yield return left;
            start = slash.Index + slash.Length;
        }

        yield return text[start..];
    }

    private static string IdOf(string written)
    {
        if (int.TryParse(written, NumberStyles.None, CultureInfo.InvariantCulture, out var number))
        {
            return number.ToString(CultureInfo.InvariantCulture);
        }

        var upper = written.ToUpperInvariant();
        if (upper.Any(letter => letter is not ('I' or 'V' or 'X'))) return upper;

        var total = 0;
        var largest = 0;
        for (var i = upper.Length - 1; i >= 0; i--)
        {
            var value = upper[i] switch { 'I' => 1, 'V' => 5, _ => 10 };
            total += value < largest ? -value : value;
            largest = Math.Max(largest, value);
        }

        return total.ToString(CultureInfo.InvariantCulture);
    }

    // Whole words only, with any run of spaces between them.
    private static Regex Phrases(IEnumerable<string> phrases)
    {
        var either = string.Join('|', phrases
            .OrderByDescending(phrase => phrase.Length)
            .Select(phrase => string.Join(@"\s+", phrase.Split(' ').Select(Regex.Escape))));
        return Patterns.Build($@"(?<![\p{{L}}\p{{Nd}}])(?i:{either})(?![\p{{L}}\p{{Nd}}])");
    }

    [GeneratedRegex(@"^(?<id>[IVX]{1,4})\.\s+(?<title>\p{Lu}.*)$", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 2000)]
    private static partial Regex RomanTitle();

    [GeneratedRegex(@"^(?<id>[IVX]{1,4})\s*[.:\-]?$", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 2000)]
    private static partial Regex Numeral();

    [GeneratedRegex(@"^\d{1,3}\s*[.)\-:]", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 2000)]
    private static partial Regex StartsWithNumber();

    [GeneratedRegex(@"\s*/\s*", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 2000)]
    private static partial Regex Slash();

    [GeneratedRegex(@"\S+$", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 2000)]
    private static partial Regex LastWord();

    [GeneratedRegex(@"^\S+", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 2000)]
    private static partial Regex FirstWord();
}
