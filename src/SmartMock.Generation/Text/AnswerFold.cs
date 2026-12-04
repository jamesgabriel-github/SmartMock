using System.Globalization;
using System.Text;

namespace SmartMock.Generation.Text;

/// <summary>An answer with what doesn't tell two of them apart taken out: capitals, accents and extra
/// spaces. Symbols stay, so "-5" isn't "5".</summary>
public static class AnswerFold
{
    public static string Fold(string text)
    {
        var folded = new StringBuilder(text.Length);
        var space = false;
        foreach (var character in text.Normalize(NormalizationForm.FormD))
        {
            if (CharUnicodeInfo.GetUnicodeCategory(character) == UnicodeCategory.NonSpacingMark) continue;

            if (char.IsWhiteSpace(character))
            {
                space = folded.Length > 0;
                continue;
            }

            if (space) folded.Append(' ');
            space = false;
            folded.Append(char.ToLowerInvariant(character));
        }

        return folded.ToString();
    }
}
