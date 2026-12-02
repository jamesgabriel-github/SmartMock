using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using SmartMock.Generation.Rules;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Answers;

/// <summary>Other ways of writing the same words: without accents or an article, or in the singular or plural.</summary>
public sealed class WordForms(EnglishRules rules)
{
    private readonly Regex _leadingArticle =
        Patterns.Build($@"^(?i:{Patterns.AnyOf(rules.Articles)})\s+");

    public static string WithoutAccents(string text)
    {
        var letters = new StringBuilder(text.Length);
        foreach (var character in text.Normalize(NormalizationForm.FormD))
        {
            if (CharUnicodeInfo.GetUnicodeCategory(character) != UnicodeCategory.NonSpacingMark)
            {
                letters.Append(character);
            }
        }

        return letters.ToString().Normalize(NormalizationForm.FormC);
    }

    /// <summary>For comparing: capitals and accents don't count.</summary>
    public static string Fold(string text) => WithoutAccents(text).ToLowerInvariant();

    public string WithoutArticle(string text) => _leadingArticle.Replace(text, "");

    /// <summary>
    /// The singular of a plural noun, or the plural of a singular one, for a plain noun that's lowercase
    /// apart from perhaps its first letter. Null where adding or removing "s" would give a wrong word.
    /// </summary>
    public string? OtherNumber(string noun)
    {
        var isPlain = noun.Length > 1
            && char.IsLetter(noun[0])
            && noun.Skip(1).All(character => char.IsLower(character) || character is ' ' or '-');

        if (!isPlain || rules.NoPluralEndings.Any(ending => noun.EndsWith(ending, StringComparison.Ordinal)))
        {
            return null;
        }

        return noun.EndsWith('s') ? noun[..^1] : noun + "s";
    }

    /// <summary>Whether two nouns are one word, in the singular or the plural.</summary>
    public bool SameNoun(string first, string second)
    {
        var (one, other) = (Fold(first), Fold(second));
        return one == other
            || (OtherNumber(first) is { } turned && Fold(turned) == other)
            || (OtherNumber(second) is { } turnedBack && Fold(turnedBack) == one);
    }
}
