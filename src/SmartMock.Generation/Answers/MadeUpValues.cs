using System.Globalization;
using SmartMock.Generation.Detection;
using SmartMock.Generation.Rules;
using SmartMock.Generation.Terms;

namespace SmartMock.Generation.Answers;

/// <summary>
/// Wrong years, dates and numbers made from the answer, for a text that doesn't have enough of its own.
/// They have to be believable: not in the future, and no percentage over 100, unless the answer is.
/// </summary>
public sealed class MadeUpValues(BasicModeRules rules, TimeProvider time)
{
    // Math.Round takes no more than 28, and nobody writes this many.
    private const int MostDecimals = 10;

    /// <summary>In the order to try them. Some may repeat or equal the answer; the picker drops those.</summary>
    public IEnumerable<string> For(Candidate candidate) => candidate.Kind switch
    {
        AnswerKind.Year => Years(candidate.Answer),
        AnswerKind.Date => Dates(candidate.Answer),
        AnswerKind.Number => Numbers(candidate.Answer),
        _ => [],
    };

    private IEnumerable<string> Years(string answer) =>
        int.TryParse(answer, NumberStyles.None, CultureInfo.InvariantCulture, out var year)
            ? NearbyYears(year).Select(Digits)
            : [];

    // The same day and month, in nearby years.
    private IEnumerable<string> Dates(string answer)
    {
        if (DateAnswer.Read(answer) is not { } date)
        {
            return [];
        }

        return NearbyYears(date.Year)
            .Where(year => year is >= 1000 and <= 9999 && Exists(date, year))
            .Select(year => answer[..^4] + Digits(year));
    }

    private IEnumerable<int> NearbyYears(int year)
    {
        var thisYear = time.GetUtcNow().Year;

        return rules.Distractors.YearOffsets
            .Select(offset => year + offset)
            .Where(nearby => nearby <= thisYear || year > thisYear);
    }

    // There's no February 29 in most years.
    private bool Exists(DateAnswer date, int year)
    {
        var month = MonthNumber(date.Month);

        return date.Day is not { } day
            || month == 0
            || date.Year == 0
            || day > DateTime.DaysInMonth(date.Year, month)
            || day <= DateTime.DaysInMonth(year, month);
    }

    // 1 to 12, or 0 for a word that isn't a month.
    private int MonthNumber(string name)
    {
        var english = rules.Languages.En.Months.ToList().IndexOf(name);
        return (english >= 0 ? english : rules.Languages.Fil.Months.ToList().IndexOf(name)) + 1;
    }

    private IEnumerable<string> Numbers(string answer)
    {
        if (NumberAnswer.Read(answer) is not { } number)
        {
            yield break;
        }

        // A whole number gets whole numbers.
        var decimals = number.Decimals == 0 ? 0 : Math.Clamp(number.Decimals, 2, MostDecimals);
        var most = rules.Distractors.MaxPercent;
        var percent = rules.Languages.En.PercentUnits.Contains(number.Unit)
            || rules.Languages.Fil.PercentUnits.Contains(number.Unit);
        var capped = percent && number.Value <= most;
        var commas = number.HasCommas || number.Value < 1000;

        foreach (var factor in rules.Distractors.NumberFactors)
        {
            if (number.Value > decimal.MaxValue / Math.Max(factor, 1))
            {
                continue;
            }

            var made = Math.Round(number.Value * factor, decimals, MidpointRounding.AwayFromZero);
            if (made > 0 && !(capped && made > most))
            {
                yield return NumberAnswer.Write(made, commas) + number.UnitText;
            }
        }
    }

    private static string Digits(int year) => year.ToString(CultureInfo.InvariantCulture);
}
