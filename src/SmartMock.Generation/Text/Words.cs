namespace SmartMock.Generation.Text;

public static class Words
{
    /// <summary>Words are whatever is separated by spaces, so "Spanish-American" is one.</summary>
    public static int Count(string text) => Split(text).Length;

    public static string[] Split(string text) =>
        text.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);

    public static string Capitalize(string text) =>
        text.Length == 0 ? text : char.ToUpperInvariant(text[0]) + text[1..];

    public static string LowercaseFirst(string text) =>
        text.Length == 0 ? text : char.ToLowerInvariant(text[0]) + text[1..];

    /// <summary>Where the sentence's first letter or digit is, after any opening quote or bracket.</summary>
    public static int FirstLetter(string sentence)
    {
        var index = 0;
        while (index < sentence.Length && !char.IsLetterOrDigit(sentence[index]))
        {
            index++;
        }

        return index;
    }

    /// <summary>
    /// Where <paramref name="word"/> next appears as whole words, never as part of a longer word
    /// such as "Spanish" in "Spanish-American". Returns -1 if it doesn't.
    /// </summary>
    public static int IndexOfWhole(
        string text, string word, int start = 0, StringComparison comparison = StringComparison.OrdinalIgnoreCase)
    {
        if (word.Length == 0)
        {
            return -1;
        }

        for (var at = text.IndexOf(word, start, comparison);
            at >= 0;
            at = text.IndexOf(word, at + 1, comparison))
        {
            if (!JoinsBefore(text, at) && !JoinsAfter(text, at + word.Length - 1))
            {
                return at;
            }
        }

        return -1;
    }

    // Whether the character at "first" continues a word to its left.
    private static bool JoinsBefore(string text, int first) =>
        first > 0
        && char.IsLetterOrDigit(text[first])
        && (char.IsLetterOrDigit(text[first - 1])
            || (text[first - 1] == '-' && first > 1 && char.IsLetter(text[first - 2]) && char.IsLetter(text[first])));

    private static bool JoinsAfter(string text, int last) =>
        last + 1 < text.Length
        && char.IsLetterOrDigit(text[last])
        && (char.IsLetterOrDigit(text[last + 1])
            || (text[last + 1] == '-' && last + 2 < text.Length && char.IsLetter(text[last + 2]) && char.IsLetter(text[last])));
}
