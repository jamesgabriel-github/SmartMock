using SmartMock.Generation.Text;

namespace SmartMock.Api.Questions;

/// <summary>Whether two answers a user wrote are the same one: capitals, accents and extra spaces don't
/// count, but symbols do, so "-5" isn't "5" and "C++" isn't "C" (Gab, 2026-12-02). This is for checking
/// what was written in the editor, not for grading a test.</summary>
public static class AnswerText
{
    public static bool Same(string first, string second) => AnswerFold.Fold(first) == AnswerFold.Fold(second);
}
