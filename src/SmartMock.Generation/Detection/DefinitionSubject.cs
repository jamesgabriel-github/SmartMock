using SmartMock.Generation.Rules;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Detection;

/// <summary>Whether the words before "is" or "refers to" can be a term being defined.</summary>
internal static class DefinitionSubject
{
    public static bool Fits(string term, SentenceContext sentence, EnglishRules rules)
    {
        if (term.Length == 0 || Words.Count(term) > rules.Limits.DefinitionSubjectMaxWords)
        {
            return false;
        }

        var words = Words.Split(term);

        // Not "There is a…", not "Two are the…", not a whole clause. A person is asked about with "Who".
        return !rules.NotSubjectStarts.Contains(words[0])
            && !rules.NumberWords.ContainsKey(words[0].ToLowerInvariant())
            && !words.Any(word => rules.ClauseWords.Contains(word.ToLowerInvariant()))
            && !sentence.IsPerson(term);
    }
}
