using System.Globalization;
using System.Text;

namespace SmartMock.Api.Questions;

/// <summary>Whether two answers a user wrote are the same one: capitals, accents and extra spaces don't
/// count, but symbols do, so "-5" isn't "5" and "C++" isn't "C" (Gab, 2026-12-02). This is for checking
/// what was written in the editor, not for grading a test.</summary>
public static class AnswerText
{
    public static bool Same(string first, string second) => Fold(first) == Fold(second);

    private static string Fold(string text)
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
