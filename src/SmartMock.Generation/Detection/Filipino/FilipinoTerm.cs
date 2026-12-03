using System.Text.RegularExpressions;
using SmartMock.Generation.Rules;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Detection.Filipino;

/// <summary>What the Filipino defining rules share.</summary>
internal static class FilipinoTerm
{
    /// <summary>The rule's sentence shape as a pattern for a whole sentence.</summary>
    public static Regex Sentence(string shape, params (string Name, string Pattern)[] parts) =>
        Patterns.Build("^" + Patterns.FromShape(shape, parts.ToDictionary(part => part.Name, part => part.Pattern)) + "$");

    /// <summary>Whether the words can be a term being defined: not a whole clause, a count or a person.</summary>
    public static bool Fits(string term, SentenceContext sentence, FilipinoRules rules)
    {
        if (term.Length == 0 || Words.Count(term) > rules.Limits.DefinitionSubjectMaxWords)
        {
            return false;
        }

        var words = Words.Split(term.ToLowerInvariant());

        return !rules.NotSubjectStarts.Contains(words[0])
            && !rules.NumberWords.ContainsKey(words[0])
            && !rules.NumberWordsLinked.ContainsKey(words[0])
            && !words.Any(rules.ClauseWords.Contains)
            && !sentence.IsPerson(term);
    }

    /// <summary>A defined term as a later "Ito" should say it: "mga" stays with a plural.</summary>
    public static string WithPlural(string written, string term) =>
        written.StartsWith("mga ", StringComparison.OrdinalIgnoreCase) ? "mga " + term : term;
}
