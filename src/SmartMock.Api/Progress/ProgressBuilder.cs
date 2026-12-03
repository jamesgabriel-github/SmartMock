using SmartMock.Api.Contracts;

namespace SmartMock.Api.Progress;

/// <summary>One finished test, as progress counts it.</summary>
/// <param name="Day">The calendar day it finished on.</param>
/// <param name="Questions">How many questions it had.</param>
public readonly record struct StudyDay(DateOnly Day, int Questions);

/// <summary>Works out the streak, the 7-day chart and the recent average from finished tests
/// (docs/06 section 4.3). Nothing of it is stored.</summary>
public static class ProgressBuilder
{
    private const int ChartDays = 7;

    /// <param name="tests">Every finished test of one user.</param>
    /// <param name="recentPercents">The percents of the latest few of them.</param>
    public static ProgressResponse Build(
        DateOnly today,
        IReadOnlyCollection<StudyDay> tests,
        IReadOnlyCollection<int> recentPercents,
        LastAttemptResponse? lastAttempt)
    {
        var answered = tests
            .GroupBy(test => test.Day)
            .ToDictionary(day => day.Key, day => day.Sum(test => test.Questions));
        var week = Enumerable.Range(0, ChartDays)
            .Select(index => today.AddDays(index - (ChartDays - 1)))
            .Select(date => new DayAnsweredResponse(date, answered.GetValueOrDefault(date)))
            .ToList();

        return new(
            today,
            Streak(answered.ContainsKey, today),
            week,
            week.Sum(day => day.Answered),
            new RecentAverageResponse(Average(recentPercents), recentPercents.Count),
            lastAttempt);
    }

    /// <summary>The days in a row with a finished test. With none yet today, they're counted back from
    /// yesterday, so a streak only ends after a whole day without one.</summary>
    private static StreakResponse Streak(Func<DateOnly, bool> studied, DateOnly today)
    {
        var studiedToday = studied(today);
        var day = studiedToday ? today : today.AddDays(-1);
        var days = 0;
        while (studied(day))
        {
            days++;
            day = day.AddDays(-1);
        }

        return new StreakResponse(days, studiedToday);
    }

    /// <summary>Rounded, halves up. Null with no tests.</summary>
    private static int? Average(IReadOnlyCollection<int> percents) =>
        percents.Count == 0
            ? null
            : (int)Math.Round((decimal)percents.Sum() / percents.Count, MidpointRounding.AwayFromZero);
}
