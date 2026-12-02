using SmartMock.Api.Data;

namespace SmartMock.Api.Questions;

/// <summary>The check_explanation rule (docs/06 section 3), applied on every save of an existing question.</summary>
public static class ExplanationCheck
{
    /// <summary>The flag after saving <paramref name="after"/> over <paramref name="before"/>.</summary>
    public static bool After(Question before, QuestionContent after)
    {
        // Writing the explanation again settles it.
        if (before.Explanation != after.Explanation) return false;

        var answerChanged = before.Answer != after.Answer || !before.Items.SequenceEqual(after.Items);
        if (answerChanged && !string.IsNullOrEmpty(after.Explanation)) return true;

        return before.CheckExplanation;
    }
}
