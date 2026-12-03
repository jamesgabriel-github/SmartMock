using System.Text.RegularExpressions;
using SmartMock.Generation.Answers;
using SmartMock.Generation.Detection;
using SmartMock.Generation.Rules;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Selection;

/// <summary>
/// Turns every third question into true or false, if it's a fill-in-the-blank with wrong options.
/// It replaces the blank, so no fact is asked twice. A false statement has a wrong option in the blank.
/// </summary>
public sealed partial class TrueFalseMaker(BasicModeRules rules)
{
    private const string True = "True";
    private const string False = "False";

    private readonly string _blank = rules.Languages.En.Templates.Blank;

    /// <param name="picked">Each picked candidate and the question made from it, in the order of the text.</param>
    public IReadOnlyList<GeneratedQuestion> Apply(IReadOnlyList<(Candidate Candidate, GeneratedQuestion Question)> picked)
    {
        var questions = picked.Select(pair => pair.Question).ToList();
        var every = rules.TrueFalse.Every;
        var isTrue = rules.TrueFalse.FirstIsTrue;

        for (var index = every - 1; index < picked.Count; index += every)
        {
            if (Make(picked[index].Candidate, picked[index].Question, isTrue) is { } statement)
            {
                questions[index] = statement;
                isTrue = !isTrue;
            }
        }

        return questions;
    }

    private GeneratedQuestion? Make(Candidate candidate, GeneratedQuestion question, bool isTrue)
    {
        if (candidate.Blank is not { } blank || !candidate.CanBeMultipleChoice)
        {
            return null;
        }

        var before = candidate.Prompt[..blank.At];
        var after = candidate.Prompt[(blank.At + _blank.Length)..];
        var filling = blank.Written;
        var change = $"'{candidate.Answer}' put back";

        if (!isTrue)
        {
            // "a" or "an" is English only.
            var english = candidate.Language == LanguageCodes.English;
            if (candidate.Options.FirstOrDefault(option => !english || FitsArticle(before, option)) is not { } wrong)
            {
                return null;
            }

            // With no letter or digit before it, the blank opens the sentence.
            filling = Words.FirstLetter(before) == before.Length ? OpeningASentence(wrong) : wrong;
            change = $"'{candidate.Answer}' swapped for '{filling}'";
        }

        var answer = isTrue ? True : False;

        return question with
        {
            Format = QuestionFormat.TrueFalse,
            Prompt = before + filling + after,
            Answer = answer,
            AcceptedAnswers = [answer],
            Options = [],
            CanBeMultipleChoice = false,
            Rule = RuleNames.TrueFalse,
            Score = Score.Round(candidate.Score * rules.TrueFalse.ScoreFactor),
            Notes = [.. question.Notes, $"made from the {InWords(candidate.Rule)} question; {change}"],
        };
    }

    // "a organized collection" would show at once that the statement is false. A vowel stands for the sound.
    private static bool FitsArticle(string before, string option)
    {
        var match = ArticleBefore().Match(before);
        if (!match.Success)
        {
            return true;
        }

        var startsWithVowel = "aeiou".Contains(WordForms.Fold(option)[0]);
        return startsWithVowel == (match.Groups["article"].Length == 2);
    }

    // "chlorophyll" becomes "Chlorophyll", but "pH" is written as it is.
    private static string OpeningASentence(string option) =>
        Words.Split(option)[0].Any(char.IsUpper) ? option : Words.Capitalize(option);

    // "keyTerm" is "key term".
    private static string InWords(string rule) => CapitalInside().Replace(rule, " $0").ToLowerInvariant();

    // "a" or "an" right before the blank. With a capital it only counts at the start: "vitamin A" isn't one.
    [GeneratedRegex(@"(?:(?<![\p{L}\p{Nd}\-])(?<article>an?)|^[""'(]?(?<article>An?))\s+$")]
    private static partial Regex ArticleBefore();

    [GeneratedRegex(@"\p{Lu}")]
    private static partial Regex CapitalInside();
}
