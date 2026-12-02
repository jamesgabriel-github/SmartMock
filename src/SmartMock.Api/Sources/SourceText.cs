using SmartMock.Generation.Text;

namespace SmartMock.Api.Sources;

/// <summary>Cleans a source's text and cuts it to the limit, at the end of a word.</summary>
public static class SourceText
{
    public static (string Text, bool Cut) Prepare(string raw, int limit)
    {
        var text = TextCleaner.Clean(raw);
        if (text.Length <= limit) return (text, false);

        var end = text.LastIndexOfAny([' ', '\n'], limit);
        // One enormous "word": cut inside it, though not between the two halves of a character.
        if (end < limit / 2) end = char.IsHighSurrogate(text[limit - 1]) ? limit - 1 : limit;

        return (text[..end].TrimEnd(), true);
    }
}
