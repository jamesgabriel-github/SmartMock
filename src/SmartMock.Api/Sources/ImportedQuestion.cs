using SmartMock.Api.Data;
using SmartMock.Api.Questions;
using SmartMock.Generation.Import;
using QuestionFormat = SmartMock.Api.Data.QuestionFormat;
using PaperFormat = SmartMock.Generation.QuestionFormat;

namespace SmartMock.Api.Sources;

/// <summary>A question copied from a test paper, as a row: a draft, with its flags and its original lines.</summary>
public static class ImportedQuestion
{
    public static Question From(PaperQuestion paper, Source source, DateTimeOffset now)
    {
        var format = paper.Format switch
        {
            PaperFormat.Enumeration => QuestionFormat.Enumeration,
            PaperFormat.TrueFalse => QuestionFormat.TrueFalse,
            _ => QuestionFormat.Objective,
        };
        var objective = format == QuestionFormat.Objective;
        List<string> items = format == QuestionFormat.Enumeration ? [.. paper.Items] : [];

        return new Question
        {
            BankId = source.BankId,
            SourceId = source.Id,
            Format = format,
            Prompt = SourceText.FitPrompt(paper.Prompt),
            // Empty when the paper gave none. Such a draft can't be marked Ready.
            Answer = format == QuestionFormat.Enumeration ? string.Join("; ", items) : paper.Answer,
            Items = items,
            // A paper may list a choice twice. The editor wouldn't take the answer among the wrong options.
            WrongOptions = objective
                ? [.. paper.WrongOptions.Where(option => !AnswerText.Same(option, paper.Answer))]
                : [],
            AcceptedAnswers = objective ? [.. paper.AcceptedAnswers] : [],
            ImportFlags = [.. paper.Flags],
            DroppedOptions = objective ? [.. paper.DroppedOptions] : [],
            Status = QuestionStatus.Draft,
            Origin = QuestionOrigin.Imported,
            Language = paper.Language,
            SourceExcerpt = paper.Excerpt,
            CreatedAt = now,
            UpdatedAt = now,
        };
    }
}
