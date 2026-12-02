using SmartMock.Api.Contracts;
using SmartMock.Api.Data;
using SmartMock.Api.Errors;

namespace SmartMock.Api.Questions;

/// <summary>A question as the user wrote it, cleaned and checked, holding only what its format uses.</summary>
public sealed record QuestionContent(
    QuestionFormat Format,
    string Prompt,
    string Answer,
    List<string> Items,
    List<string> WrongOptions,
    List<string> AcceptedAnswers,
    string? Explanation);

public static class QuestionValidator
{
    public const string True = "True";
    public const string False = "False";

    private const int MinItems = 2;

    /// <summary>Returns the question, or the errors as field name to codes.</summary>
    public static (QuestionContent? Value, Dictionary<string, string[]> Errors) Check(QuestionInput input)
    {
        var errors = new Dictionary<string, string[]>();
        var format = EnumText.Parse<QuestionFormat>(InputText.Clean(input.Format));
        if (format is null) errors["format"] = [ErrorCodes.FormatInvalid];

        var prompt = InputText.Clean(input.Prompt);
        if (prompt.Length == 0) errors["prompt"] = [ErrorCodes.PromptRequired];
        else if (prompt.Length > Question.PromptMaxLength) errors["prompt"] = [ErrorCodes.PromptTooLong];

        var answer = "";
        List<string> items = [];
        List<string> wrongOptions = [];
        List<string> acceptedAnswers = [];

        switch (format)
        {
            case QuestionFormat.Objective:
                answer = InputText.Clean(input.Answer);
                wrongOptions = InputText.CleanAll(input.WrongOptions);
                if (answer.Length == 0) errors["answer"] = [ErrorCodes.AnswerRequired];
                if (wrongOptions.Count > Question.MaxWrongOptions)
                {
                    errors["wrongOptions"] = [ErrorCodes.TooManyWrongOptions];
                }
                else if (answer.Length > 0 && wrongOptions.Any(option => AnswerText.Same(option, answer)))
                {
                    errors["wrongOptions"] = [ErrorCodes.WrongOptionMatchesAnswer];
                }

                acceptedAnswers = InputText.CleanAll(input.AcceptedAnswers)
                    .Where(alternate => !AnswerText.Same(alternate, answer))
                    .ToList();
                break;

            case QuestionFormat.Enumeration:
                items = InputText.CleanAll(input.Items);
                if (items.Count < MinItems) errors["items"] = [ErrorCodes.ItemsTooFew];
                answer = string.Join("; ", items);
                break;

            case QuestionFormat.TrueFalse:
                answer = InputText.Clean(input.Answer);
                if (answer is not (True or False)) errors["answer"] = [ErrorCodes.TrueFalseRequired];
                break;
        }

        if (errors.Count > 0) return (null, errors);

        var explanation = InputText.Clean(input.Explanation);
        return (new QuestionContent(
            format!.Value, prompt, answer, items, wrongOptions, acceptedAnswers,
            explanation.Length > 0 ? explanation : null), errors);
    }
}
