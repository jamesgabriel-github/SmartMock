using System.Text.RegularExpressions;
using SmartMock.Generation.Rules;

namespace SmartMock.Generation.Text;

/// <summary>
/// Splits cleaned text after ".", "!" or "?" when the next word starts with a capital letter or a digit,
/// and at blank lines. Abbreviations and initials don't end a sentence.
/// A text can mix languages, and it's split before any sentence's language is known, so the words of
/// every language count.
/// </summary>
public sealed partial class SentenceSplitter(params LanguageRules[] languages)
{
    private readonly string[] _abbreviations = [.. languages.SelectMany(rules => rules.Abbreviations).Distinct()];

    // Words that open a sentence. After a single capital letter and a period, one of these means
    // the sentence ended ("Vitamin C. It..."); anything else means an initial ("Manuel L. Quezon").
    private readonly HashSet<string> _openers = new(
        languages.SelectMany(rules => rules.SentenceStarters
            .Concat(rules.Pronouns.ReplaceWithTopic)
            .Concat(rules.Pronouns.ReplaceWithPerson)
            .Concat(rules.Pronouns.Skip)),
        StringComparer.Ordinal);

    public IReadOnlyList<string> Split(string cleanedText)
    {
        var sentences = new List<string>();

        foreach (var paragraph in cleanedText.Split(
            TextCleaner.ParagraphBreak, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            var start = 0;
            foreach (Match gap in Boundary().Matches(paragraph))
            {
                if (EndsWithAbbreviation(paragraph, gap.Index) || IsInitial(paragraph, gap))
                {
                    continue;
                }

                sentences.Add(paragraph[start..gap.Index]);
                start = gap.Index + gap.Length;
            }

            sentences.Add(paragraph[start..]);
        }

        return sentences;
    }

    private bool EndsWithAbbreviation(string text, int end)
    {
        var head = text.AsSpan(0, end);
        foreach (var abbreviation in _abbreviations)
        {
            if (head.EndsWith(abbreviation, StringComparison.Ordinal)
                && (head.Length == abbreviation.Length || !char.IsLetter(head[^(abbreviation.Length + 1)])))
            {
                return true;
            }
        }

        return false;
    }

    private bool IsInitial(string text, Match gap)
    {
        var end = gap.Index;
        if (end < 2 || text[end - 1] != '.' || !char.IsUpper(text[end - 2]))
        {
            return false;
        }

        if (end > 2 && text[end - 3] is not (' ' or '.' or '(' or '"'))
        {
            return false;
        }

        // A number can't follow an initial, so the sentence ended there.
        var next = NextWord().Match(text, gap.Index + gap.Length).Groups["word"].Value;
        return next.Length > 0 && !_openers.Contains(next);
    }

    [GeneratedRegex(@"(?<=[.!?][""')\]]?)\s+(?=[""'(]?[\p{Lu}\p{Nd}])")]
    private static partial Regex Boundary();

    [GeneratedRegex(@"\G[""'(]?(?<word>\p{L}*)")]
    private static partial Regex NextWord();
}
