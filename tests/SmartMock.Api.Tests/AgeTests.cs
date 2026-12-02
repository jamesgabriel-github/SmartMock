using System.Globalization;
using Microsoft.Extensions.Options;
using SmartMock.Api.Auth;
using SmartMock.Api.Config;

namespace SmartMock.Api.Tests;

public class AgeTests
{
    private static DateOnly Date(string text) => DateOnly.ParseExact(text, "yyyy-MM-dd", CultureInfo.InvariantCulture);

    [Theory]
    [InlineData("2013-12-02", "2026-12-01", 12)]
    [InlineData("2013-12-02", "2026-12-02", 13)]
    [InlineData("2013-12-02", "2026-12-03", 13)]
    [InlineData("2012-02-29", "2025-02-27", 12)]
    [InlineData("2012-02-29", "2025-02-28", 13)]
    [InlineData("2012-02-29", "2028-02-29", 16)]
    public void Counts_whole_years(string birthdate, string day, int age)
    {
        Assert.Equal(age, Age.On(Date(birthdate), Date(day)));
    }

    [Theory]
    [InlineData("2026-12-01T15:59:00Z", "2026-12-01")]
    [InlineData("2026-12-01T16:00:00Z", "2026-12-02")]
    public void Today_is_the_day_in_Manila(string utcNow, string today)
    {
        var clock = new FixedClock(DateTimeOffset.Parse(utcNow, CultureInfo.InvariantCulture));
        var calendar = new AppCalendar(clock, Options.Create(new AppOptions()));

        Assert.Equal(Date(today), calendar.Today());
    }

    private sealed class FixedClock(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }
}
