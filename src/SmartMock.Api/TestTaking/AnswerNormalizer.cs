using System.Globalization;
using System.Text;

namespace SmartMock.Api.TestTaking;

/// <summary>Puts a typed answer and a saved one in the same form before they're compared (docs/06 section 4.2).
/// Capitals, accents, extra spaces, one final period and curly quotes don't count. Other punctuation does
/// (Gab, 2026-12-02): other ways of writing an answer belong in its accepted answers.</summary>
public static class AnswerNormalizer
{
    public static string Normalize(string? text)
    {
        var folded = new StringBuilder(text?.Length ?? 0);
        var space = false;
        foreach (var character in (text ?? "").Normalize(NormalizationForm.FormD))
        {
            if (CharUnicodeInfo.GetUnicodeCategory(character) == UnicodeCategory.NonSpacingMark) continue;

            if (char.IsWhiteSpace(character))
            {
                space = folded.Length > 0;
                continue;
            }

            if (space) folded.Append(' ');
            space = false;
            folded.Append(char.ToLowerInvariant(Straight(character)));
        }

        // A lone period stays, so it isn't turned into no answer at all.
        if (folded.Length > 1 && folded[^1] == '.')
        {
            folded.Length--;
            if (folded[^1] == ' ') folded.Length--;
        }

        return folded.ToString().Normalize(NormalizationForm.FormC);
    }

    /// <summary>Phones type curly apostrophes and quotes by themselves.</summary>
    private static char Straight(char character) => character switch
    {
        '‘' or '’' => '\'',
        '“' or '”' => '"',
        _ => character,
    };
}
