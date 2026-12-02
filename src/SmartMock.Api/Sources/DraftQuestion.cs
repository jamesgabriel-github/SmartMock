using SmartMock.Api.Data;
using SmartMock.Api.Questions;
using SmartMock.Generation;
using QuestionFormat = SmartMock.Api.Data.QuestionFormat;
using GeneratedFormat = SmartMock.Generation.QuestionFormat;

namespace SmartMock.Api.Sources;

/// <summary>A generated question as a row: a draft, with the source sentence, the rule and the score.</summary>
public static class DraftQuestion
{
    public static Question From(GeneratedQuestion generated, Source source, DateTimeOffset now)
    {
        var format = generated.Format switch
        {
            GeneratedFormat.Enumeration => QuestionFormat.Enumeration,
            GeneratedFormat.TrueFalse => QuestionFormat.TrueFalse,
            _ => QuestionFormat.Objective,
        };
        var objective = format == QuestionFormat.Objective;
        List<string> items = format == QuestionFormat.Enumeration ? [.. generated.Items ?? []] : [];

        return new Question
        {
            BankId = source.BankId,
            SourceId = source.Id,
            Format = format,
            Prompt = Fit(generated.Prompt),
            Answer = format == QuestionFormat.Enumeration ? string.Join("; ", items) : generated.Answer,
            Items = items,
            WrongOptions = objective ? [.. generated.Options] : [],
            // The generator lists the answer among the alternates; the column holds only the others.
            AcceptedAnswers = objective
                ? [.. generated.AcceptedAnswers.Where(alternate => !AnswerText.Same(alternate, generated.Answer))]
                : [],
            Status = QuestionStatus.Draft,
            Origin = QuestionOrigin.Basic,
            Rule = generated.Rule,
            Score = generated.Score,
            Language = generated.Language,
            SourceExcerpt = generated.Source.Rewritten ?? generated.Source.Sentence,
            CreatedAt = now,
            UpdatedAt = now,
        };
    }

    // A sentence is at most 40 words, but one of those words could be thousands of characters long.
    private static string Fit(string prompt) =>
        prompt.Length <= Question.PromptMaxLength ? prompt : prompt[..(Question.PromptMaxLength - 1)] + "…";
}
