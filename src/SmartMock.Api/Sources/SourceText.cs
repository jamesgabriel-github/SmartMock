using System.Security.Cryptography;
using System.Text;
using SmartMock.Api.Data;
using SmartMock.Generation.Text;

namespace SmartMock.Api.Sources;

/// <summary>What sources do with their text, whichever tab they come from.</summary>
public static class SourceText
{
    private const int MinWords = 10;

    /// <summary>Cleans a source's text and cuts it to the limit, at the end of a word.</summary>
    public static (string Text, bool Cut) Prepare(string raw, int limit)
    {
        var text = TextCleaner.Clean(raw);
        if (text.Length <= limit) return (text, false);

        return (text[..CutAt(text, limit)].TrimEnd(), true);
    }

    /// <summary>Where to cut a text longer than the limit: at the end of a word.</summary>
    public static int CutAt(string text, int limit)
    {
        var end = text.LastIndexOfAny([' ', '\n'], limit);
        // One enormous "word": cut inside it, though not between the two halves of a character.
        if (end < limit / 2) end = char.IsHighSurrogate(text[limit - 1]) ? limit - 1 : limit;

        return end;
    }

    /// <summary>Whether there's enough to make questions from, or to find them in.</summary>
    public static bool HasEnoughWords(string text) =>
        text.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries).Length >= MinWords;

    /// <summary>SHA-256 in hex. Logs use this and the source's id, never the text.</summary>
    public static string Hash(string text) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(text)));

    /// <summary>A prompt cut to what a question holds.</summary>
    public static string FitPrompt(string prompt) =>
        prompt.Length <= Question.PromptMaxLength ? prompt : prompt[..(Question.PromptMaxLength - 1)] + "…";
}
